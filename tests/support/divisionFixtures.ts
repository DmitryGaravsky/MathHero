import { divisionWork } from "../../src/engine/division/arithmetic";
import { blankDivisionInput } from "../../src/engine/division/draft";
import { replayDivisionJournal } from "../../src/engine/division/replay";
import type { DivisionJournalEntry } from "../../src/engine/division/session";

export function divisionWithTwoChecks(at: number) {
  const sessionId = "division-preview";
  const divisionJournal: DivisionJournalEntry[] = [
    { type: "start", sequence: 1, at, sessionId, policyVersion: 1, seed: 593, timeZone: "Europe/Paris" },
  ];
  const session = replayDivisionJournal(divisionJournal).sessions.get(sessionId)!;
  const { steps: [first] } = divisionWork(session.examples[0]!.selection.exercise);
  divisionJournal.push(
    { type: "check", sequence: 2, at, sessionId, activeMs: 60, input: {
      ...blankDivisionInput(), quotient: first!.quotient, product: String(first!.product), remainder: String(first!.remainder),
    } },
    { type: "bring-down", sequence: 3, at, sessionId, activeMs: 95, place: 1 },
    { type: "check", sequence: 4, at, sessionId, activeMs: 150, input: { ...blankDivisionInput(), quotient: 0 } },
  );
  const replay = replayDivisionJournal(divisionJournal);
  return {
    divisionJournal,
    divisionSessions: [...replay.sessions.values()],
    divisionChecks: replay.checks,
    divisionProgress: [...replay.progress.values()].sort((a, b) => a.feature.localeCompare(b.feature)),
  };
}
