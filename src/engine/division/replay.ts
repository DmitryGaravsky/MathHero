import { divisionPairId, type DivisionFeature } from "./arithmetic";
import { isDivisionInput } from "./draft";
import type { DivisionFeatureProgress } from "./evidence";
import { applyDivisionEvent, checkpointDivisionDraft, emptyDivisionCursor, isDivisionJournalEntry, type DivisionCheck, type DivisionSession } from "./session";
import { isDivisionActiveTime, record, sameDivisionValue } from "./validation";

/** Rebuild all materialized division records using one contiguous commit sequence. */
export function replayDivisionJournal(entries: readonly unknown[]) {
  const journal = Array.from(entries, (entry) => {
    if (!isDivisionJournalEntry(entry)) throw new Error("Invalid division journal entry");
    return entry;
  }).sort((a, b) => a.sequence - b.sequence);
  const sessions = new Map<string, DivisionSession>();
  const progress = new Map<DivisionFeature, DivisionFeatureProgress>();
  const checks: DivisionCheck[] = [];
  const seen = new Set<string>();
  let cursor = emptyDivisionCursor;
  let openSessionId: string | null = null;
  for (const entry of journal) {
    const result = applyDivisionEvent({ session: sessions.get(entry.sessionId), openSessionId, cursor, progress, seen }, entry);
    const { session, check, issued, changedProgress } = result;
    cursor = result.cursor;
    openSessionId = session.end ? null : session.id;
    sessions.set(session.id, session);
    if (check) checks.push(check);
    if (issued) seen.add(divisionPairId(issued.exercise));
    for (const row of changedProgress) progress.set(row.feature, row);
  }
  return { sessions, openSessionId, progress, checks, seen, cursor };
}

/** Accept only canonical replay plus one editable/time checkpoint for the open example. */
export function validateDivisionSessionSnapshot(replayed: DivisionSession, value: unknown): DivisionSession {
  const saved = record(value);
  const draft = record(saved?.draft);
  const example = Array.isArray(saved?.examples) ? record(saved.examples.at(-1)) : undefined;
  let expected = replayed;
  if (replayed.draft && draft && isDivisionInput(draft.input) && isDivisionActiveTime(example?.activeMs)) {
    expected = checkpointDivisionDraft(replayed, draft.input, example.activeMs);
  }
  if (!sameDivisionValue(value, expected)) throw new Error("Division snapshot does not match journal replay");
  return expected;
}

export { sameDivisionValue } from "./validation";
