import type { FullBackup } from "../../src/database/backup";
import { divisionWork } from "../../src/engine/division/arithmetic";
import { blankDivisionInput, nextDivisionPlace, type DivisionMismatch } from "../../src/engine/division/draft";
import { replayDivisionJournal } from "../../src/engine/division/replay";
import { checkpointDivisionDraft, type DivisionAction, type DivisionJournalEntry } from "../../src/engine/division/session";

export const divisionReportDate = Date.UTC(2026, 9, 1, 10);
export const reportHour = 3_600_000;

function divisionReportFixture() {
  const journal: DivisionJournalEntry[] = [];
  let sessionId = "";
  let at = divisionReportDate;
  let replay = replayDivisionJournal(journal);
  function run(action: DivisionAction) {
    journal.push({ ...action, sessionId, sequence: journal.length + 1, at });
    replay = replayDivisionJournal(journal);
  }
  const session = () => replay.sessions.get(sessionId)!;
  const draft = () => session().draft!;
  const capture = (type: "hint" | "skip" | "finish") => run({
    type, input: draft().input, activeMs: session().examples.at(-1)!.activeMs,
  });
  function check(activeMs: number, mismatch?: DivisionMismatch) {
    const work = divisionWork(session().examples.at(-1)!.selection.exercise);
    const { quotient, product, remainder } = work.steps[draft().passed.length]!;
    run({ type: "check", activeMs, input: {
      ...draft().input, firstBlock: mismatch === "firstBlock" ? work.firstBlock === 1 ? 2 : 1 : work.firstBlock,
      quotient: mismatch === "quotient" ? (quotient + 1) % 10 : quotient,
      product: String(product + Number(mismatch === "product")),
      remainder: String(remainder + Number(mismatch === "remainder")),
    } });
  }
  return {
    start(id: string, seed: number, hour = 0) {
      sessionId = id;
      at = divisionReportDate + hour * reportHour;
      run({ type: "start", seed, timeZone: "UTC", policyVersion: 1 });
    },
    run, check, capture,
    solve(activeMs: number) {
      while (draft().phase !== "correct") {
        if (draft().phase === "bring-down") {
          run({ type: "bring-down", place: nextDivisionPlace(draft())!, activeMs: session().examples.at(-1)!.activeMs });
        } else {
          check(draft().passed.length === divisionWork(session().examples.at(-1)!.selection.exercise).steps.length - 1
            ? activeMs : Math.round(activeMs / 2));
        }
      }
    },
    backup(checkpointMs?: number, input = draft()?.input): FullBackup {
      const sessions = [...replay.sessions.values()];
      if (checkpointMs !== undefined) sessions[sessions.length - 1] = checkpointDivisionDraft(session(), input, checkpointMs);
      return {
        format: "math-hero-backup", version: 4, databaseVersion: 6, exportedAt: at,
        tables: {
          sessions: [], attempts: [], progress: [], settings: [], journal: [], rewards: [], rewardState: [],
          columnSessions: [], columnAttempts: [], columnProgress: [], columnJournal: [],
          divisionSessions: sessions, divisionChecks: replay.checks,
          divisionJournal: journal, divisionProgress: [...replay.progress.values()],
        },
      };
    },
  };
}

export function mixedDivisionReportBackup({ openMiss = false, nextStepDraft = false } = {}) {
  const p = divisionReportFixture();
  p.start("mixed", 1422);
  p.solve(1300);
  p.run({ type: "advance" });
  p.capture("hint");
  p.solve(2200);
  p.run({ type: "advance" });
  p.check(300, "product");
  p.capture("hint");
  p.run({ type: "retry" });
  p.solve(4100);
  p.run({ type: "advance" });
  p.check(500, "remainder");
  p.capture("skip");
  p.start("ended", 593, 1);
  p.check(1150, "quotient");
  p.capture("finish");
  p.start("open", 1187, 2);
  p.check(600, openMiss ? "firstBlock" : undefined);
  if (nextStepDraft) {
    p.run({ type: "bring-down", place: 1, activeMs: 700 });
    return p.backup(845, { ...blankDivisionInput(), quotient: 0, activeField: "product", marks: [false, true, false] });
  }
  return p.backup(openMiss ? undefined : 845);
}

export function divisionProofBackup({ regress = true, earlierSessions = 5 } = {}) {
  const p = divisionReportFixture();
  for (let i = earlierSessions; i > 0; i--) {
    p.start(`earlier-${i}`, i, -i);
    p.capture("finish");
  }
  for (const [id, hour] of [["support-a", 0], ["support-b", 25], ["review-24", 50], ["review-72", 123]] as const) {
    p.start(id, 593, hour);
    p.solve(3200);
    p.capture("finish");
  }
  if (regress) {
    p.start("later-miss", 593, 124);
    p.check(550, "firstBlock");
    p.capture("finish");
  }
  return p.backup();
}

export function rebuiltDivisionProofBackup(regress: boolean) {
  const p = divisionReportFixture();
  for (const [id, hour, mode] of [
    ["old-a", 0, "independent"], ["old-b", 25, "independent"], ["reset", 26, "miss"],
    ["new-a", 27, "independent"], ["same-day", 28, "independent"], ["helped", 52, "helped"],
    ["new-b", 53, "independent"], ["rebuilt", 78, "independent"], ["second-reset", 79, "miss"],
  ] as const) {
    if (id === "second-reset" && !regress) break;
    p.start(id, 593, hour);
    if (mode === "miss") p.check(700, "quotient");
    else {
      if (mode === "helped") p.capture("hint");
      p.solve(2700);
    }
    p.capture("finish");
  }
  return p.backup();
}
