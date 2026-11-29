import { divisionFeatures, divisionWork, type DivisionFeature } from "../engine/division/arithmetic";
import {
  divisionPolicy, isIndependentDivisionExample, recordDivisionExample, summarizeDivisionExamples,
  type DivisionExample, type DivisionFeatureProgress, type DivisionCounts,
} from "../engine/division/evidence";
import { blankDivisionInput, type DivisionDraft, type DivisionInput } from "../engine/division/draft";
import type { DivisionCheck, DivisionJournalEntry, DivisionSession } from "../engine/division/session";
import { median } from "../engine/learning/progress";
import { db, type MathHeroDB } from "./db";

type RetainedProof = NonNullable<DivisionFeatureProgress["retained"]>;

function recordedProof(proof: RetainedProof, checks: ReadonlyMap<string, DivisionCheck>) {
  return {
    reviewedDay: proof.day,
    lastPracticeDay: proof.previousPractice.day,
    supportDays: proof.supportingCheckIds.map((id) => checks.get(id)!.day),
    gapMs: proof.issuedAt - proof.previousPractice.at,
  };
}

export type DivisionProof = ReturnType<typeof recordedProof>;

export function divisionResults(counts: DivisionCounts) {
  const known = counts.firstPass + counts.firstMiss;
  return {
    ...counts, known,
    open: counts.presented - counts.solved - counts.skipped - counts.endedEarly,
    accuracy: known ? counts.firstPass / known : null,
  };
}

export function readDivisionOverview(database: MathHeroDB = db) {
  return database.divisionProgress.bulkGet([...divisionFeatures]).then((rows) => {
    const counts = summarizeDivisionExamples([]);
    // Each issued example has exactly one start tag. The other tags can overlap.
    for (const row of rows) {
      if (row?.feature !== "one-digit-start" && row?.feature !== "two-digit-start") continue;
      for (const field of Object.keys(counts) as (keyof DivisionCounts)[]) counts[field] += row.counts[field];
    }
    return {
      results: divisionResults(counts),
      features: divisionFeatures.map((feature, index) => ({ feature, progress: rows[index] })),
    };
  });
}

export function readCurrentDivisionProof(feature: DivisionFeature, database: MathHeroDB = db) {
  return database.transaction("r", [database.divisionProgress, database.divisionChecks], async () => {
    const proof = (await database.divisionProgress.get(feature))?.retained;
    if (!proof) return null;
    const checks = await database.divisionChecks.bulkGet([...proof.supportingCheckIds]);
    return recordedProof(proof, new Map(checks.map((check) => [check!.id, check!])));
  });
}

const historyPageSize = 8;
export const divisionTimingSessionLimit = 24;

function sessionRowsBefore(database: MathHeroDB, before: number) {
  return database.divisionSessions.where("session.startSequence").below(before).reverse();
}

export async function readDivisionHistory(before: number, database: MathHeroDB = db) {
  const rows = await sessionRowsBefore(database, before).limit(historyPageSize + 1).toArray();
  const sessions = rows.slice(0, historyPageSize).map(({ session }) => session);
  return { sessions, older: rows.length > historyPageSize ? sessions.at(-1)!.startSequence : null };
}

type HistoryEvent =
  | { type: "check"; check: DivisionCheck; phase: DivisionDraft["phase"] }
  | { type: "hint" | "retry"; sequence: number; at: number; stepIndex: number }
  | { type: "bring-down"; sequence: number; at: number; place: DivisionCheck["place"] };

function unsubmittedEntry(input: DivisionInput | null, events: readonly HistoryEvent[]) {
  if (!input) return null;
  const lastRowEvent = events.findLast(({ type }) => type === "check" || type === "bring-down");
  const baseline = lastRowEvent?.type === "check" ? lastRowEvent.check.input : blankDivisionInput();
  const firstStep = lastRowEvent === undefined || (lastRowEvent.type === "check" && lastRowEvent.check.stepIndex === 0);
  const changed = (firstStep && input.firstBlock !== baseline.firstBlock) ||
    input.quotient !== baseline.quotient || input.product !== baseline.product || input.remainder !== baseline.remainder ||
    input.marks.some((mark, place) => mark !== baseline.marks[place]);
  return changed ? { input, firstStep } : null;
}

function sessionDetails(session: DivisionSession, checks: DivisionCheck[], journal: DivisionJournalEntry[]) {
  const examples = session.examples.map((example) => ({
    example, events: [] as HistoryEvent[], saved: null as DivisionInput | null, phase: "answering" as DivisionDraft["phase"],
  }));
  const bySequence = new Map(checks.map((check) => [check.sequence, check]));
  let ordinal = 0;
  let stepIndex = 0;
  for (const event of journal.sort((a, b) => a.sequence - b.sequence)) {
    const detail = examples[ordinal]!;
    switch (event.type) {
      case "check": {
        const check = bySequence.get(event.sequence)!;
        detail.phase = check.correct ? check.place === 2 ? "correct" : "bring-down" : "incorrect";
        detail.events.push({ type: "check", check, phase: detail.phase });
        break;
      }
      case "hint":
        detail.events.push({ type: "hint", sequence: event.sequence, at: event.at, stepIndex });
        break;
      case "retry":
        detail.phase = "answering";
        detail.events.push({ type: "retry", sequence: event.sequence, at: event.at, stepIndex });
        break;
      case "bring-down":
        detail.phase = "answering";
        stepIndex++;
        detail.events.push({ type: "bring-down", sequence: event.sequence, at: event.at, place: event.place });
        break;
      case "skip":
        detail.saved = event.input;
        // Skipping also issues the next example when there is room.
        ordinal++;
        stepIndex = 0;
        break;
      case "advance":
        ordinal++;
        stepIndex = 0;
        break;
      case "finish":
        if (detail.example.status !== "solved") detail.saved = event.input;
        break;
    }
  }
  if (session.draft) {
    const detail = examples.at(-1)!;
    detail.phase = session.draft.phase;
    if (detail.example.status === "open") detail.saved = session.draft.input;
  }
  return {
    session,
    examples: examples.map(({ saved, ...detail }) => ({ ...detail, unsubmitted: unsubmittedEntry(saved, detail.events) })),
    activeMs: session.examples.reduce((sum, { activeMs }) => sum + activeMs, 0),
  };
}

export function readDivisionSession(id: string, database: MathHeroDB = db) {
  return database.transaction("r", [database.divisionSessions, database.divisionChecks, database.divisionJournal], async () => {
    const row = await database.divisionSessions.get(id);
    if (!row) return null;
    const [checks, journal] = await Promise.all([
      database.divisionChecks.where("sessionId").equals(id).toArray(),
      database.divisionJournal.where("sessionId").equals(id).toArray(),
    ]);
    return sessionDetails(row.session, checks, journal);
  });
}

export function divisionReviewFeatures(example: DivisionExample) {
  return isIndependentDivisionExample(example) && example.selection.fresh && example.wallTimeReliable ?
    example.selection.features.filter((feature) => example.selection.reviews[feature]) : [];
}

// Only misses and fresh independent completions can change support. A miss is
// a reset boundary for that feature, so earlier sessions cannot affect its proof.
export function readHistoricalDivisionProofs(id: string, ordinal: number, database: MathHeroDB = db) {
  return database.transaction("r", [database.divisionSessions, database.divisionChecks], async () => {
    const row = await database.divisionSessions.get(id);
    const target = row?.session.examples[ordinal];
    if (!row || !target) return [];
    const unresolved = new Set(divisionReviewFeatures(target));
    if (!unresolved.size) return [];

    const candidates: { example: DivisionExample; timeZone: string; features: DivisionFeature[] }[] = [];
    function collect(session: DivisionSession, lastOrdinal = session.examples.length - 1) {
      for (let i = lastOrdinal; i >= 0 && unresolved.size; i--) {
        const example = session.examples[i]!;
        const features = example.selection.features.filter((feature) => unresolved.has(feature));
        if (example.firstCheck === "miss") {
          for (const feature of features) unresolved.delete(feature);
        } else if (features.length && isIndependentDivisionExample(example) && example.selection.fresh && example.wallTimeReliable) {
          candidates.push({ example, timeZone: session.timeZone, features });
        }
      }
    }
    collect(row.session, ordinal);
    let before = row.session.startSequence;
    const batchSize = 64;
    while (unresolved.size) {
      const batch = await sessionRowsBefore(database, before).limit(batchSize).toArray();
      for (const { session } of batch) collect(session);
      if (batch.length < batchSize) break;
      before = batch.at(-1)!.session.startSequence;
    }

    candidates.reverse();
    const checks = await database.divisionChecks.bulkGet(candidates.map(({ example }) => example.finalCheckId!));
    const progress = new Map<DivisionFeature, DivisionFeatureProgress>();
    const checkById = new Map<string, DivisionCheck>();
    for (const [index, { example, timeZone, features }] of candidates.entries()) {
      const check = checks[index]!;
      checkById.set(check.id, check);
      const exposure = { sessionId: check.sessionId, ordinal: check.ordinal, at: check.effectiveAt, day: check.day };
      for (const feature of features) {
        // Pass the recorded transition into the engine. Review eligibility was frozen at issue time.
        progress.set(feature, recordDivisionExample(feature, progress.get(feature), exposure, timeZone, example,
          { ...example, status: "open", firstCheck: "pending", finalCheckId: null }));
      }
    }

    return target.selection.features.flatMap((feature) => {
      const proof = progress.get(feature)?.retained;
      return proof?.checkId === target.finalCheckId ? [{ feature, proof: recordedProof(proof, checkById) }] : [];
    });
  });
}

export async function readDivisionTiming(database: MathHeroDB = db) {
  const sessions = await sessionRowsBefore(database, Infinity).limit(divisionTimingSessionLimit).toArray();
  const groups = new Map<string, {
    firstBlock: number; zeroPlaces: DivisionCheck["place"][]; remainderPlaces: DivisionCheck["place"][]; twoDigitPlaces: DivisionCheck["place"][];
    times: number[];
  }>();
  for (const { session } of sessions) {
    for (const example of session.examples) {
      if (!isIndependentDivisionExample(example)) continue;
      const { firstBlock, steps } = divisionWork(example.selection.exercise);
      const zeroPlaces = steps.filter((step) => step.quotient === 0).map((step) => step.place);
      const remainderPlaces = steps.filter((step) => step.remainder > 0).map((step) => step.place);
      const twoDigitPlaces = steps.filter((step) => step.product >= 10).map((step) => step.place);
      const key = [firstBlock, zeroPlaces.join(""), remainderPlaces.join(""), twoDigitPlaces.join("")].join(":");
      const group = groups.get(key) ?? { firstBlock, zeroPlaces, remainderPlaces, twoDigitPlaces, times: [] };
      group.times.push(example.activeMs);
      groups.set(key, group);
    }
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, { times, ...pattern }]) => ({
    ...pattern, key, count: times.length, medianMs: median(times),
  }));
}

export function divisionObservedMisses(progress: DivisionFeatureProgress) {
  const recent = progress.recent.slice(-divisionPolicy.difficultyWindow);
  return recent.flatMap(({ firstMismatch }) => firstMismatch === null ? [] : [firstMismatch]);
}
