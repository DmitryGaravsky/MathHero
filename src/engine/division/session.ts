import { calendarDay } from "../learning/progress";
import { divisionPlaces, type DivisionFeature, type DivisionPlace } from "./arithmetic";
import {
  blankDivisionInput, divisionCountsActiveTime, divisionRow, evaluateDivisionStep, hasDivisionAnswer,
  isDivisionInput, newDivisionDraft, nextDivisionPlace, type DivisionDraft, type DivisionInput, type DivisionMismatch,
} from "./draft";
import { divisionPolicy, recordDivisionExample, type DivisionExample, type DivisionExposure, type DivisionFeatureProgress } from "./evidence";
import { selectDivisionExercise } from "./generator";
import { hasFields, isDivisionActiveTime, record, sameDivisionValue } from "./validation";

export interface DivisionSession {
  readonly schemaVersion: 1;
  readonly policyVersion: 1;
  readonly id: string;
  readonly seed: number;
  readonly timeZone: string;
  readonly startedAt: number;
  readonly startSequence: number;
  readonly examples: readonly DivisionExample[];
  readonly draft: DivisionDraft | null;
  readonly end: { readonly reason: "complete" | "early"; readonly at: number; readonly sequence: number } | null;
}

export interface DivisionCheck {
  readonly id: string;
  readonly sessionId: string;
  readonly ordinal: number;
  readonly stepIndex: number;
  readonly checkNumber: number;
  readonly sequence: number;
  readonly at: number;
  readonly effectiveAt: number;
  readonly day: string;
  readonly activeMs: number;
  readonly place: DivisionPlace;
  readonly input: DivisionInput;
  readonly hintShown: boolean;
  readonly firstMismatch: DivisionMismatch | null;
  readonly correct: boolean;
}

export type DivisionAction =
  | { readonly type: "start"; readonly seed: number; readonly timeZone: string; readonly policyVersion: 1 }
  | { readonly type: "check" | "hint" | "skip" | "finish"; readonly input: DivisionInput; readonly activeMs: number }
  | { readonly type: "bring-down"; readonly place: DivisionPlace; readonly activeMs: number }
  | { readonly type: "retry" | "advance" };

export type DivisionJournalEntry = DivisionAction & {
  readonly sessionId: string;
  readonly sequence: number;
  readonly at: number;
};

export interface DivisionCursor {
  readonly sequence: number;
  readonly effectiveAt: number;
}

export const emptyDivisionCursor: DivisionCursor = { sequence: 0, effectiveAt: 0 };

export interface DivisionEventContext {
  readonly session: DivisionSession | undefined;
  readonly openSessionId: string | null;
  readonly cursor: DivisionCursor;
  readonly progress: ReadonlyMap<DivisionFeature, DivisionFeatureProgress>;
  readonly seen: Pick<ReadonlySet<string>, "has">;
}

interface DivisionEventResult {
  readonly session: DivisionSession;
  readonly cursor: DivisionCursor;
  readonly check: DivisionCheck | null;
  readonly issued: DivisionExample["selection"] | null;
  readonly changedProgress: readonly DivisionFeatureProgress[];
}

function validTimeZone(value: unknown): boolean {
  if (typeof value !== "string" || !value.length || value.length > 128) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function isDivisionJournalEntry(value: unknown): value is DivisionJournalEntry {
  const row = record(value);
  if (!row) return false;
  const { sequence, sessionId, at, type } = row;
  if (typeof sequence !== "number" || !Number.isSafeInteger(sequence) || sequence < 1 ||
    typeof sessionId !== "string" || !sessionId.trim().length || sessionId.length > 128 ||
    typeof at !== "number" || !Number.isSafeInteger(at) || at < 0 || at > 8_640_000_000_000_000) return false;
  const exact = (...fields: string[]) => hasFields(row, ["type", "sessionId", "sequence", "at", ...fields]);
  switch (type) {
    case "start":
      return exact("seed", "timeZone", "policyVersion") && row.policyVersion === divisionPolicy.version && validTimeZone(row.timeZone) &&
        typeof row.seed === "number" && Number.isInteger(row.seed) && row.seed >= 0 && row.seed <= 0xffff_ffff;
    case "check":
    case "hint":
    case "skip":
    case "finish":
      return exact("input", "activeMs") && isDivisionInput(row.input) && isDivisionActiveTime(row.activeMs);
    case "bring-down":
      return exact("place", "activeMs") && divisionPlaces.some((place) => place === row.place) && isDivisionActiveTime(row.activeMs);
    case "retry":
    case "advance":
      return exact();
    default:
      return false;
  }
}

function replaceCurrent(session: DivisionSession, example: DivisionExample, draft: DivisionDraft): DivisionSession {
  return { ...session, examples: [...session.examples.slice(0, -1), example], draft };
}

/** Only the current row's editable input and cumulative time can differ from replay. */
export function checkpointDivisionDraft(session: DivisionSession, input: DivisionInput, activeMs: number): DivisionSession {
  const draft = session.draft;
  const example = session.examples.at(-1);
  if (!draft || !example || session.end || !isDivisionInput(input) || !isDivisionActiveTime(activeMs) || activeMs < example.activeMs)
    throw new Error("Invalid division checkpoint");
  if (draft.phase === "answering") {
    if (draft.broughtDown !== null && (input.firstBlock !== draft.input.firstBlock || input.activeField === "firstBlock"))
      throw new Error("Cannot change the first block after bringing down a digit");
    if (input.activeField === "firstBlock" && draft.input.activeField !== "firstBlock")
      throw new Error("First-block focus requires correction feedback");
  } else if (!sameDivisionValue(input, draft.input) || (!divisionCountsActiveTime(draft) && activeMs !== example.activeMs)) {
    throw new Error("Cannot change frozen division input or feedback time");
  }
  return replaceCurrent(session, { ...example, activeMs }, { ...draft, input: { ...input, marks: [...input.marks] } });
}

/** A repository must check generation/owner/revision before applying a command. */
export function applyDivisionEvent(context: DivisionEventContext, entry: DivisionJournalEntry): DivisionEventResult {
  if (!isDivisionJournalEntry(entry) || entry.sequence !== context.cursor.sequence + 1)
    throw new Error("Invalid division journal entry or sequence");
  const at = Math.max(context.cursor.effectiveAt, entry.at);
  const cursor = { sequence: entry.sequence, effectiveAt: at };
  const reliable = at === entry.at;
  const progress = new Map(context.progress);
  const updates = new Map<DivisionFeature, DivisionFeatureProgress>();
  let issued: DivisionExample["selection"] | null = null;
  let check: DivisionCheck | null = null;

  function exposureFor(session: DivisionSession, ordinal: number): DivisionExposure {
    return { sessionId: session.id, ordinal, at, day: calendarDay(at, session.timeZone) };
  }

  function updateEvidence(session: DivisionSession, exposure: DivisionExposure, next: DivisionExample, previous?: DivisionExample) {
    for (const feature of next.selection.features) {
      const row = recordDivisionExample(feature, progress.get(feature), exposure, session.timeZone, next, previous);
      progress.set(feature, row);
      updates.set(feature, row);
    }
  }

  function issueNext(session: DivisionSession): DivisionSession {
    const exposure = exposureFor(session, session.examples.length);
    const previous = session.examples.at(-1);
    issued = selectDivisionExercise({
      seed: session.seed, exposure, timeZone: session.timeZone, wallTimeReliable: reliable,
      progress, order: session.examples.map((example) => example.selection),
      separateFeature: previous?.firstCheck === "miss" ? previous.selection.features.at(-1) : undefined,
      seen: context.seen,
    });
    const next: DivisionExample = {
      selection: issued, issuedAt: entry.at, status: "open", firstCheck: "pending", firstMiss: null,
      finalCheckId: null, hintShown: false, activeMs: 0, wallTimeReliable: reliable,
    };
    updateEvidence(session, exposure, next);
    return { ...session, examples: [...session.examples, next], draft: newDivisionDraft() };
  }

  function end(session: DivisionSession, reason: "complete" | "early"): DivisionSession {
    return { ...session, draft: null, end: { reason, at: entry.at, sequence: entry.sequence } };
  }

  function advance(session: DivisionSession): DivisionSession {
    return session.examples.length === divisionPolicy.sessionLength ? end(session, "complete") : issueNext(session);
  }

  function transition(): DivisionSession {
    if (entry.type === "start") {
      if (context.session || context.openSessionId !== null) throw new Error("Division already has a session with that ID or an open session");
      return issueNext({
        schemaVersion: 1, policyVersion: entry.policyVersion, id: entry.sessionId, seed: entry.seed, timeZone: entry.timeZone,
        startedAt: entry.at, startSequence: entry.sequence, examples: [], draft: null, end: null,
      });
    }

    const original = context.session;
    if (!original?.draft || original.end || original.id !== entry.sessionId || original.id !== context.openSessionId)
      throw new Error("Missing open division session");
    const previous = original.examples.at(-1)!;
    const ordinal = original.examples.length - 1;
    const { selection } = previous;
    for (const feature of selection.features) {
      const last = progress.get(feature)?.lastPractice;
      if (last?.sessionId !== original.id || last.ordinal !== ordinal) throw new Error("Missing current division exposure");
    }

    const session = "activeMs" in entry ? checkpointDivisionDraft(original, "input" in entry ? entry.input : original.draft.input, entry.activeMs) : original;
    const draft = session.draft!;
    const example = { ...session.examples.at(-1)!, wallTimeReliable: previous.wallTimeReliable && reliable };
    const exposure = exposureFor(session, ordinal);

    function save(next: DivisionExample, row: DivisionDraft): DivisionSession {
      updateEvidence(session, exposure, next, previous);
      return replaceCurrent(session, next, row);
    }

    switch (entry.type) {
      case "hint":
        if (draft.phase !== "answering" && draft.phase !== "incorrect") throw new Error("A division hint needs a current unsolved row");
        return save({ ...example, hintShown: true }, draft);
      case "retry":
        if (draft.phase !== "incorrect" || draft.feedback === null) throw new Error("Division retry needs incorrect feedback");
        return save(example, {
          ...draft, phase: "answering", feedback: null, input: { ...draft.input, activeField: draft.feedback, appendDigit: false },
        });
      case "bring-down":
        if (entry.place !== nextDivisionPlace(draft)) throw new Error("Division requires the next unused dividend digit");
        return save(example, {
          ...draft, phase: "answering", broughtDown: entry.place, checksInRow: 0, input: blankDivisionInput(draft.input.firstBlock),
        });
      case "check": {
        if (draft.phase !== "answering" || !hasDivisionAnswer(draft.input)) throw new Error("Division check needs an editable entry");
        const stepIndex = draft.passed.length;
        const checkNumber = draft.checksInRow + 1;
        const firstMismatch = evaluateDivisionStep(selection.exercise, stepIndex, draft.input);
        const id = `${session.id}:${ordinal}:${stepIndex}:${checkNumber}`;
        const { place } = divisionRow(selection.exercise, draft);
        check = {
          id, sessionId: session.id, ordinal, stepIndex, checkNumber, sequence: entry.sequence, at: entry.at, effectiveAt: at,
          day: exposure.day, activeMs: example.activeMs, place, input: draft.input, hintShown: example.hintShown,
          firstMismatch, correct: firstMismatch === null,
        };
        const row = { ...draft, checksInRow: checkNumber };
        if (firstMismatch !== null) {
          return save({ ...example, firstCheck: "miss", firstMiss: example.firstMiss ?? { checkId: id, field: firstMismatch } },
            { ...row, phase: "incorrect", feedback: firstMismatch });
        }

        const passed = [...row.passed, { checkId: id, place, input: draft.input }];
        if (place < 2) return save(example, { ...row, passed, phase: "bring-down" });
        return save({ ...example, status: "solved", firstCheck: example.firstMiss ? "miss" : "success", finalCheckId: id },
          { ...row, passed, phase: "correct" });
      }
      case "advance":
        if (draft.phase !== "correct") throw new Error("Division advance needs correct final feedback");
        return advance(session);
      case "skip":
        if (draft.phase === "correct") throw new Error("A solved division example cannot be skipped");
        return advance(save({ ...example, status: "skipped" }, draft));
      case "finish":
        if (draft.phase === "correct") return end(session, session.examples.length === divisionPolicy.sessionLength ? "complete" : "early");
        return end(save({ ...example, status: "ended-early" }, draft), "early");
    }
  }

  const session = transition();
  return { session, cursor, check, issued, changedProgress: [...updates.values()] };
}
