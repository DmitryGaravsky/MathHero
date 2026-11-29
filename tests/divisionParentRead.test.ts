import { afterEach, expect, it, vi } from "vitest";
import { parseBackup, restoreBackup, type FullBackup } from "../src/database/backup";
import { MathHeroDB } from "../src/database/db";
import {
  readCurrentDivisionProof, readDivisionHistory, readDivisionOverview, readDivisionSession,
  readDivisionTiming, readHistoricalDivisionProofs,
} from "../src/database/divisionParentRead";
import { divisionFeatures, divisionWork } from "../src/engine/division/arithmetic";
import { summarizeDivisionExamples } from "../src/engine/division/evidence";
import { divisionProofBackup, mixedDivisionReportBackup, rebuiltDivisionProofBackup, reportHour } from "./support/divisionReportFixtures";

const databases: MathHeroDB[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const db of databases.splice(0)) await db.delete();
});

async function load(backup: FullBackup) {
  const db = new MathHeroDB(`division-report-${crypto.randomUUID()}`);
  databases.push(db);
  await restoreBackup(parseBackup(JSON.stringify(backup)), true, db);
  return db;
}

it("partitions all supported exact pairs into exactly one start tag", () => {
  for (let dividend = 100; dividend <= 999; dividend++) {
    for (let divisor = 1; divisor <= 9; divisor++) {
      if (dividend % divisor !== 0) continue;
      const { features, firstBlock } = divisionWork({ dividend, divisor });
      expect(features.filter((feature) => feature === "one-digit-start" || feature === "two-digit-start"))
        .toEqual([divisionFeatures[firstBlock - 1]]);
    }
  }
});

it("reads only the five aggregate rows and reconciles exact whole-example counts with overlapping feature rows", async () => {
  const backup = mixedDivisionReportBackup();
  const db = await load(backup);
  const observed = vi.spyOn(db.divisionProgress, "bulkGet");
  const tables = [db.divisionChecks, db.divisionJournal, db.divisionSessions].map((table) => vi.spyOn(table, "where"));
  const result = await readDivisionOverview(db);
  expect(observed).toHaveBeenCalledExactlyOnceWith([...divisionFeatures]);
  for (const spy of tables) expect(spy).not.toHaveBeenCalled();
  expect(result.results).toMatchObject({
    ...summarizeDivisionExamples(backup.tables.divisionSessions.flatMap(({ examples }) => examples)),
    presented: 6, solved: 3, independent: 1, helped: 2, corrected: 1,
    firstPass: 2, firstMiss: 3, known: 5, accuracy: 2 / 5, open: 1, pending: 1, skipped: 1, endedEarly: 1,
  });
  for (const { feature, progress } of result.features) {
    expect(progress?.counts ?? summarizeDivisionExamples([])).toEqual(summarizeDivisionExamples(
      backup.tables.divisionSessions.flatMap(({ examples }) => examples.filter(({ selection }) => selection.features.includes(feature))),
    ));
  }
  expect(result.features.reduce((sum, { progress }) => sum + (progress?.counts.presented ?? 0), 0)).toBeGreaterThan(6);
});

it("reports an open first miss immediately and keeps correct partial work pending", async () => {
  const db = await load(mixedDivisionReportBackup({ openMiss: true }));
  expect((await readDivisionOverview(db)).results).toMatchObject({ open: 1, pending: 0, known: 6, firstMiss: 4 });
  const detail = await readDivisionSession("open", db);
  expect(detail?.examples[0]?.example.firstCheck).toBe("miss");
  expect(detail?.examples[0]?.phase).toBe("incorrect");
  const partial = await readDivisionSession("open", await load(mixedDivisionReportBackup()));
  expect(partial?.examples[0]?.example.firstCheck).toBe("pending");
  expect(partial?.examples[0]?.phase).toBe("bring-down");
  expect(partial?.examples[0]?.unsubmitted).toBeNull();
  expect(partial?.activeMs).toBe(845);
  const nextStep = await readDivisionSession("open", await load(mixedDivisionReportBackup({ nextStepDraft: true })));
  expect(nextStep?.examples[0]).toMatchObject({
    phase: "answering", unsubmitted: { input: { quotient: 0, product: "", marks: [false, true, false] }, firstStep: false },
  });
});

it("orders actual checks and hint events by commit sequence, counting each example duration exactly once", async () => {
  const db = await load(mixedDivisionReportBackup());
  const detail = (await readDivisionSession("mixed", db))!;
  expect(detail.session.end?.reason).toBe("complete");
  expect(detail.activeMs).toBe(8100);
  expect(detail.examples.map(({ example }) => example.activeMs)).toEqual([1300, 2200, 4100, 500]);
  const corrected = detail.examples[2]!;
  expect(corrected.events.map(({ type }) => type).slice(0, 4)).toEqual(["check", "hint", "retry", "check"]);
  const checks = corrected.events.flatMap((event) => event.type === "check" ? [event.check] : []);
  expect(checks.map(({ sequence }) => sequence)).toEqual(checks.map(({ sequence }) => sequence).sort((a, b) => a - b));
  expect(checks[0]).toMatchObject({ stepIndex: 0, checkNumber: 1, firstMismatch: "product", hintShown: false, activeMs: 300 });
  expect(checks[1]).toMatchObject({ stepIndex: 0, checkNumber: 2, firstMismatch: null, hintShown: true });
  expect(detail.examples[1]?.example).toMatchObject({ firstCheck: "success", hintShown: true });
  expect(await readDivisionTiming(db)).toMatchObject([{ count: 1, medianMs: 1300 }]);
});

it("pages on indexed start sequence and preserves dated 24h and 72h proof after a miss", async () => {
  const db = await load(divisionProofBackup({ regress: false }));
  const page1 = await readDivisionHistory(Infinity, db);
  const page2 = await readDivisionHistory(page1.older!, db);
  expect(page1.sessions).toHaveLength(8);
  expect(page1.sessions[0]?.id).toBe("review-72");
  expect(page2.sessions.map(({ id }) => id)).toEqual(["earlier-5"]);
  expect(page2.older).toBeNull();
  const firstProof = {
    feature: "one-digit-start",
    proof: { reviewedDay: "2026-10-03", lastPracticeDay: "2026-10-02", supportDays: ["2026-10-01", "2026-10-02"], gapMs: 25 * reportHour },
  };
  const renewedProof = {
    feature: "one-digit-start",
    proof: { reviewedDay: "2026-10-06", lastPracticeDay: "2026-10-03", supportDays: ["2026-10-02", "2026-10-03"], gapMs: 73 * reportHour },
  };
  expect(await readCurrentDivisionProof("one-digit-start", db)).toEqual(renewedProof.proof);
  expect(await readHistoricalDivisionProofs("review-24", 0, db)).toContainEqual(firstProof);
  expect(await readHistoricalDivisionProofs("review-72", 0, db)).toContainEqual(renewedProof);
  expect(await readHistoricalDivisionProofs("support-a", 0, db)).toEqual([]);

  await restoreBackup(parseBackup(JSON.stringify(divisionProofBackup())), true, db);
  expect(await readCurrentDivisionProof("one-digit-start", db)).toBeNull();
  const feature = (await readDivisionOverview(db)).features[0]?.progress;
  expect(feature?.supporting).toEqual([]);
  expect(feature?.recent.at(-1)?.firstMismatch).toBe("firstBlock");
  expect(await readHistoricalDivisionProofs("review-24", 0, db)).toContainEqual(firstProof);
  expect(await readHistoricalDivisionProofs("review-72", 0, db)).toContainEqual(renewedProof);
});

it("reconstructs proof after a reset without using older, same-day or helped solutions", async () => {
  const before = rebuiltDivisionProofBackup(false);
  const feature = "one-digit-start";
  const engineProof = before.tables.divisionProgress.find((row) => row.feature === feature)!.retained!;
  expect(engineProof.sessionId).toBe("rebuilt");
  const checkById = new Map(before.tables.divisionChecks.map((check) => [check.id, check]));
  const supporting = engineProof.supportingCheckIds.map((id) => checkById.get(id)!);
  expect(supporting.map(({ sessionId }) => sessionId)).toEqual(["new-a", "new-b"]);
  const historical = {
    feature,
    proof: { reviewedDay: engineProof.day, lastPracticeDay: engineProof.previousPractice.day,
      gapMs: engineProof.issuedAt - engineProof.previousPractice.at, supportDays: supporting.map(({ day }) => day) },
  };
  const db = await load(rebuiltDivisionProofBackup(true));
  expect(await readCurrentDivisionProof(feature, db)).toBeNull();
  expect(await readHistoricalDivisionProofs("rebuilt", 0, db)).toContainEqual(historical);
});
