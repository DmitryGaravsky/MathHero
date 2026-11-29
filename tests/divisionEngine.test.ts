import { describe, expect, it } from "vitest";
import { divisionDigits, divisionPairId, divisionWork, isDivisionExercise, type DivisionExercise, type DivisionFeature } from "../src/engine/division/arithmetic";
import {
  activeDivisionPlace, blankDivisionInput, divisionCountsActiveTime, divisionRow, editDivisionInput,
  evaluateDivisionStep, nextDivisionPlace, type DivisionEdit, type DivisionInput,
} from "../src/engine/division/draft";
import { divisionPolicy, divisionReviewDueAt, summarizeDivisionExamples, type DivisionFeatureProgress } from "../src/engine/division/evidence";
import { selectDivisionExercise } from "../src/engine/division/generator";
import { replayDivisionJournal, validateDivisionSessionSnapshot } from "../src/engine/division/replay";
import {
  applyDivisionEvent, checkpointDivisionDraft, emptyDivisionCursor, type DivisionAction, type DivisionCheck,
  type DivisionJournalEntry, type DivisionSession,
} from "../src/engine/division/session";
import { DivisionActiveTimer } from "../src/engine/division/timing";

function practice() {
  const journal: DivisionJournalEntry[] = [];
  const sessions = new Map<string, DivisionSession>();
  const progress = new Map<DivisionFeature, DivisionFeatureProgress>();
  const seen = new Set<string>();
  const checks: DivisionCheck[] = [];
  let cursor = emptyDivisionCursor;
  let openSessionId: string | null = null;
  let sessionId = "fixture";
  const state = () => sessions.get(sessionId)!;
  const current = () => state().examples.at(-1)!;
  const draft = () => state().draft!;
  const run = (action: DivisionAction, at = 1_000, id = sessionId) => {
    const entry = { ...action, sessionId: id, at, sequence: cursor.sequence + 1 };
    const result = applyDivisionEvent({ session: sessions.get(id), openSessionId, cursor, progress, seen }, entry);
    sessionId = id;
    openSessionId = result.session.end ? null : id;
    journal.push(entry);
    cursor = result.cursor;
    sessions.set(id, result.session);
    for (const row of result.changedProgress) progress.set(row.feature, row);
    if (result.issued) seen.add(divisionPairId(result.issued.exercise));
    if (result.check) checks.push(result.check);
    return result.check;
  };
  const start = (seed: number, at?: number, id?: string, timeZone = "UTC") => run({ type: "start", policyVersion: 1, seed, timeZone }, at, id);
  const capture = (type: "check" | "hint" | "skip" | "finish", input = draft().input, activeMs = current().activeMs, at?: number) =>
    run({ type, input, activeMs }, at);
  const checkpoint = (input: DivisionInput, activeMs = current().activeMs) => {
    const next = checkpointDivisionDraft(state(), input, activeMs);
    sessions.set(sessionId, next);
    return next;
  };
  const edit = (edit: DivisionEdit) => checkpoint(editDivisionInput(draft(), edit));
  const nextDigit = (activeMs = current().activeMs, at?: number) => run({ type: "bring-down", place: nextDivisionPlace(draft())!, activeMs }, at);
  const correctInput = (index = draft().passed.length) => {
    const work = divisionWork(current().selection.exercise);
    const step = work.steps[index]!;
    return { ...draft().input, firstBlock: work.firstBlock, quotient: step.quotient, product: String(step.product), remainder: String(step.remainder) };
  };
  const solve = (at?: number) => {
    while (draft().phase !== "correct") {
      if (draft().phase === "bring-down") nextDigit(current().activeMs, at);
      else capture("check", correctInput(), current().activeMs, at);
    }
  };
  const verifyReplay = () => {
    const replayed = replayDivisionJournal([...journal].reverse());
    expect(replayed.openSessionId).toBe(openSessionId);
    expect(replayed.checks).toEqual(checks);
    expect(replayed.progress).toEqual(progress);
    expect(replayed.seen).toEqual(seen);
    expect(replayed.cursor).toEqual(cursor);
    for (const [id, session] of sessions) {
      expect(validateDivisionSessionSnapshot(replayed.sessions.get(id)!, JSON.parse(JSON.stringify(session)))).toEqual(session);
    }
    return replayed;
  };
  return { journal, progress, checks, state, current, draft, run, start, capture, checkpoint, edit, nextDigit, correctInput, solve, verifyReplay };
}

const fixtures = {
  "648/3": [593, 0], "156/3": [1187, 1], "816/4": [1422, 3], "840/4": [55, 2], "100/4": [107, 1],
} as const;

function fixture(pair: keyof typeof fixtures) {
  const p = practice();
  const [seed, ordinal] = fixtures[pair];
  p.start(seed);
  for (let skipped = 0; skipped < ordinal; skipped++) p.capture("skip");
  expect(divisionPairId(p.current().selection.exercise)).toBe(pair);
  return p;
}

describe("long division arithmetic", () => {
  it("reconstructs all 2,545 exact pairs from their right-aligned steps", () => {
    let exact = 0;
    for (let dividend = 100; dividend <= 999; dividend++) {
      for (let divisor = 1; divisor <= 9; divisor++) {
        if (dividend % divisor !== 0) continue;
        exact++;
        const exercise = { dividend, divisor };
        const digits = divisionDigits(exercise);
        const { firstBlock, steps, quotient } = divisionWork(exercise);
        const start = Number(String(dividend).slice(0, firstBlock));
        expect(start).toBeGreaterThanOrEqual(divisor);
        if (firstBlock === 2) expect(digits[0]).toBeLessThan(divisor);
        expect(steps[0]!.quotient).toBeGreaterThan(0);
        let partialDividend = start;
        let reconstructed = 0;
        for (const [index, step] of steps.entries()) {
          expect(step.place).toBe(firstBlock - 1 + index);
          expect(step.partialDividend).toBe(partialDividend);
          expect(step.product).toBe(step.quotient * divisor);
          expect(step.remainder).toBe(partialDividend - step.product);
          expect(step.remainder).toBeGreaterThanOrEqual(0);
          expect(step.remainder).toBeLessThan(divisor);
          reconstructed = reconstructed * 10 + step.quotient;
          partialDividend = step.remainder * 10 + (digits[step.place + 1] ?? 0);
          expect(evaluateDivisionStep(exercise, index, {
            ...blankDivisionInput(firstBlock), quotient: step.quotient, product: String(step.product), remainder: String(step.remainder),
          })).toBeNull();
        }
        expect(steps.at(-1)!.remainder).toBe(0);
        expect(reconstructed).toBe(quotient);
        expect(quotient * divisor).toBe(dividend);
      }
    }
    expect(exact).toBe(2545);
  });

  it.each<DivisionExercise>([
    { dividend: 99, divisor: 1 }, { dividend: 1000, divisor: 1 }, { dividend: 101, divisor: 2 },
    { dividend: 300, divisor: 0 }, { dividend: 300, divisor: 10 }, { dividend: 300.5, divisor: 1 },
    { dividend: 300, divisor: 1.5 }, { dividend: Infinity, divisor: 1 },
  ])("rejects unsupported operands $dividend / $divisor", (exercise) => {
    expect(() => divisionWork(exercise)).toThrow();
  });

  it("rejects malformed operand records without coercion", () => {
    expect(isDivisionExercise(null)).toBe(false);
    expect(isDivisionExercise({ dividend: "648", divisor: 3 })).toBe(false);
    expect(isDivisionExercise({ dividend: 648, divisor: 3 })).toBe(true);
  });
});

describe("division notebook replay", () => {
  it("uses the child's checked remainder and explicit bring-down in 648 / 3", () => {
    const p = fixture("648/3");
    const exercise = p.current().selection.exercise;
    expect(p.capture("check", p.correctInput(), 200)).toMatchObject({ correct: true, stepIndex: 0, checkNumber: 1 });
    expect(p.current().firstCheck).toBe("pending");
    expect(p.draft().phase).toBe("bring-down");
    expect(activeDivisionPlace(exercise, p.draft())).toBe(0);
    expect(divisionCountsActiveTime(p.draft())).toBe(true);
    expect(() => p.run({ type: "bring-down", place: 2, activeMs: 200 })).toThrow();
    p.nextDigit(350);
    expect(() => p.run({ type: "bring-down", place: 1, activeMs: 350 })).toThrow();
    expect(divisionRow(exercise, p.draft())).toEqual({ place: 1, partialDividend: 4 });
    p.capture("check", p.correctInput(), 600);
    p.nextDigit(700);
    expect(divisionRow(exercise, p.draft())).toEqual({ place: 2, partialDividend: 18 });
    p.solve();
    expect(p.draft().passed.map((row) => row.input.quotient)).toEqual([2, 1, 6]);
    expect(activeDivisionPlace(exercise, p.draft())).toBeNull();
    expect(summarizeDivisionExamples(p.state().examples)).toMatchObject({ presented: 1, firstPass: 1, independent: 1 });
    expect(() => p.capture("check")).toThrow();
    p.run({ type: "advance" });
    expect(() => p.run({ type: "advance" })).toThrow();
    p.verifyReplay();
  });

  it("retains a too-short choice on 156 / 3 until the child corrects it", () => {
    const p = fixture("156/3");
    const input = { ...p.correctInput(), firstBlock: 1 } as const;
    expect(p.capture("check", input)).toMatchObject({ firstMismatch: "firstBlock", place: 0 });
    expect(p.current().firstCheck).toBe("miss");
    expect(p.draft().input).toEqual(input);
    expect(() => p.edit({ type: "select-block", width: 2 })).toThrow();
    p.run({ type: "retry" });
    expect(p.draft().input.activeField).toBe("firstBlock");
    expect(p.capture("check")?.firstMismatch).toBe("firstBlock");
    p.run({ type: "retry" });
    p.edit({ type: "select-block", width: 2 });
    expect(p.draft().input).toEqual({ ...input, firstBlock: 2 });
    p.solve();
    expect(p.draft().passed.map((row) => [row.place, row.input.quotient])).toEqual([[1, 5], [2, 2]]);
    expect(p.current()).toMatchObject({ status: "solved", firstCheck: "miss" });
    p.verifyReplay();
  });

  it("also rejects a too-long first block that retains the expected numbers", () => {
    const p = fixture("648/3");
    const input = { ...p.correctInput(), firstBlock: 2 } as const;
    expect(p.capture("check", input)).toMatchObject({ firstMismatch: "firstBlock", place: 1 });
    expect(p.draft().input.firstBlock).toBe(2);
    expect(() => p.run({ type: "bring-down", place: 1, activeMs: 0 })).toThrow();
    p.verifyReplay();
  });

  it("restores the three different interruption points of the explicit internal zero in 816 / 4", () => {
    const p = fixture("816/4");
    const exercise = p.current().selection.exercise;
    p.capture("check", p.correctInput(), 100);
    p.checkpoint(p.draft().input, 190);
    expect(p.draft().phase).toBe("bring-down");
    expect(nextDivisionPlace(p.draft())).toBe(1);
    p.verifyReplay();
    p.nextDigit(200);
    expect(divisionRow(exercise, p.draft())).toEqual({ place: 1, partialDividend: 1 });
    expect(p.draft().input.quotient).toBeNull();
    expect(evaluateDivisionStep(exercise, 1, { ...p.correctInput(), quotient: null })).toBe("quotient");
    expect(evaluateDivisionStep(exercise, 1, { ...p.correctInput(), product: "" })).toBe("product");
    p.verifyReplay();
    p.edit({ type: "digit", digit: 0 });
    p.edit({ type: "mark", place: 1 });
    p.checkpoint(p.draft().input, 242);
    expect(p.draft()).toMatchObject({ broughtDown: 1, input: { quotient: 0, product: "", activeField: "product", marks: [false, true, false] } });
    p.verifyReplay();
    p.edit({ type: "digit", digit: 0 });
    p.edit({ type: "select-field", field: "remainder" });
    p.edit({ type: "digit", digit: 1 });
    p.capture("check");
    expect(nextDivisionPlace(p.draft())).toBe(2);
    expect(activeDivisionPlace(exercise, p.draft())).toBe(1);
    p.nextDigit();
    expect(activeDivisionPlace(exercise, p.draft())).toBe(2);
    expect(divisionRow(exercise, p.draft()).partialDividend).toBe(16);
    p.solve();
    expect(p.draft().passed.map((row) => row.input.quotient)).toEqual([2, 0, 4]);
    expect(summarizeDivisionExamples(p.state().examples).independent).toBe(1);
    p.verifyReplay();
  });

  it("requires a trailing zero as the third quotient place in 840 / 4", () => {
    const p = fixture("840/4");
    for (let index = 0; index < 2; index++) {
      p.capture("check", p.correctInput());
      p.nextDigit();
    }
    p.checkpoint({ ...p.correctInput(), quotient: null }, 64);
    expect(divisionRow(p.current().selection.exercise, p.draft())).toEqual({ place: 2, partialDividend: 0 });
    p.verifyReplay();
    p.edit({ type: "digit", digit: 0 });
    expect(p.capture("check")).toMatchObject({ correct: true, place: 2 });
    expect(p.draft().passed.map((row) => row.input.quotient)).toEqual([2, 1, 0]);
    p.verifyReplay();
  });

  it("corrects only the quotient in 100 / 4 and keeps the original miss plus help", () => {
    const p = fixture("100/4");
    p.capture("check", p.correctInput());
    p.nextDigit(25);
    const wrong = { ...p.correctInput(), quotient: 6 };
    expect(p.capture("check", wrong, 50)).toMatchObject({ firstMismatch: "quotient", checkNumber: 1 });
    expect(p.draft().input).toMatchObject({ quotient: 6, product: "20", remainder: "0" });
    expect(summarizeDivisionExamples(p.state().examples)).toMatchObject({ firstMiss: 1, firstPass: 0, pending: 0 });
    expect(() => p.capture("hint", wrong, 51)).toThrow();
    expect(() => p.capture("hint", { ...wrong, quotient: 5 })).toThrow();
    p.capture("hint");
    p.capture("hint");
    expect(p.current().hintShown).toBe(true);
    expect(p.draft().phase).toBe("incorrect");
    p.verifyReplay();
    p.run({ type: "retry" });
    expect(() => p.run({ type: "retry" })).toThrow();
    p.edit({ type: "digit", digit: 5 });
    expect(p.draft().input).toMatchObject({ quotient: 5, product: "20", remainder: "0" });
    expect(p.capture("check", p.draft().input, 64)).toMatchObject({ correct: true, stepIndex: 1, checkNumber: 2, hintShown: true });
    expect(summarizeDivisionExamples(p.state().examples)).toMatchObject({ firstMiss: 1, firstPass: 0, solved: 1, corrected: 1, helped: 1, independent: 0 });
    p.verifyReplay();
  });

  it("supports replacement and erase without value-dependent focus or penalties for edits", () => {
    const p = fixture("648/3");
    p.edit({ type: "digit", digit: 2 });
    p.edit({ type: "digit", digit: 4 });
    expect(p.draft().input).toMatchObject({ product: "4", activeField: "product", appendDigit: true });
    p.verifyReplay();
    p.edit({ type: "digit", digit: 9 });
    expect(p.draft().input).toMatchObject({ product: "49", activeField: "remainder" });
    p.edit({ type: "select-field", field: "product" });
    p.edit({ type: "erase" });
    p.edit({ type: "digit", digit: 8 });
    expect(p.draft().input.product).toBe("48");
    p.edit({ type: "select-field", field: "product" });
    p.edit({ type: "digit", digit: 6 });
    expect(p.draft().input.product).toBe("6");
    p.edit({ type: "select-field", field: "remainder" });
    p.edit({ type: "digit", digit: 3 });
    expect(p.capture("check")?.firstMismatch).toBe("remainder");
    p.run({ type: "retry" });
    p.edit({ type: "digit", digit: 0 });
    p.capture("check");
    expect(p.draft().phase).toBe("bring-down");
    expect(p.current().firstCheck).toBe("miss");
    expect(p.current().firstMiss?.field).toBe("remainder");
    p.verifyReplay();
  });

  it("replaces a mismatched one-digit product while preserving the other fields", () => {
    const p = fixture("648/3");
    expect(p.capture("check", { ...p.correctInput(), product: "7" })?.firstMismatch).toBe("product");
    p.run({ type: "retry" });
    p.edit({ type: "digit", digit: 6 });
    expect(p.draft().input).toMatchObject({ quotient: 2, product: "6", remainder: "0" });
    expect(p.capture("check")?.correct).toBe(true);
    p.verifyReplay();
  });
});

describe("division outcomes and evidence", () => {
  it("keeps helped success, skipped pending, partial miss and ended early distinct", () => {
    const p = fixture("648/3");
    p.capture("check", p.correctInput(), 10);
    expect(summarizeDivisionExamples(p.state().examples)).toMatchObject({ pending: 1, firstPass: 0, firstMiss: 0 });
    p.capture("skip", p.draft().input, 11);
    expect(p.state().examples[0]).toMatchObject({ firstCheck: "pending", status: "skipped", activeMs: 11 });
    p.capture("hint");
    p.solve();
    expect(p.current()).toMatchObject({ firstCheck: "success", status: "solved", hintShown: true });
    p.run({ type: "advance" });
    p.capture("check", { ...p.correctInput(), product: "", remainder: "" });
    expect(p.current().firstMiss?.field).toBe("product");
    p.capture("finish");
    expect(p.current()).toMatchObject({ firstCheck: "miss", status: "ended-early" });
    expect(summarizeDivisionExamples(p.state().examples)).toEqual({
      presented: 3, pending: 0, firstPass: 1, firstMiss: 1, solved: 1, corrected: 0, independent: 0, helped: 1, skipped: 1, endedEarly: 1,
    });
    expect(p.state().draft).toBeNull();
    expect(p.state().end?.reason).toBe("early");
    for (const [feature, row] of p.progress) {
      expect(row.counts).toEqual(summarizeDivisionExamples(p.state().examples.filter((example) => example.selection.features.includes(feature))));
    }
    p.verifyReplay();
  });

  it("plans four distinct exercises with seeded coverage and occasional division by one", () => {
    const orderFor = (seed: number) => {
      const p = practice();
      p.start(seed);
      for (let index = 0; index < 4; index++) p.capture("skip");
      expect(p.state().end?.reason).toBe("complete");
      const order = p.state().examples.map((example) => example.selection);
      expect(new Set(order.map((item) => divisionPairId(item.exercise))).size).toBe(4);
      expect(order[0]?.exercise.divisor).toBeGreaterThan(1);
      expect(order[0]?.features).toContain("one-digit-start");
      expect(order[0]?.features).not.toContain("internal-zero");
      expect(order[0]?.features).not.toContain("trailing-zero");
      const covered = new Set(order.flatMap((item) => item.features));
      expect(covered.has("two-digit-start")).toBe(true);
      expect(covered.has("internal-zero") || covered.has("trailing-zero")).toBe(true);
      p.verifyReplay();
      return order;
    };
    const sample = Array.from({ length: 24 }, (_, seed) => orderFor(seed)).flat();
    expect(sample.filter((item) => item.exercise.divisor === 1)).toHaveLength(3);
    for (const feature of ["internal-zero", "trailing-zero", "intermediate-remainder"]) {
      expect(sample.some((item) => item.features.includes(feature as DivisionFeature))).toBe(true);
    }
    expect(orderFor(11)).toEqual(orderFor(11));
  });

  it("falls back to a known pair after exhaustion without fresh or review credit", () => {
    const selection = selectDivisionExercise({
      seed: 3, exposure: { at: 0, day: "1970-01-01", ordinal: 0, sessionId: "full" }, order: [],
      timeZone: "UTC", wallTimeReliable: true, progress: new Map(), seen: { has: () => true },
    });
    expect(selection).toMatchObject({ fresh: false, focus: null, reviews: {} });
  });

  it("uses fresh, separated practice to revisit a missed feature", () => {
    const p = fixture("648/3");
    p.capture("check", { ...p.correctInput(), quotient: 9 });
    p.capture("skip");
    expect(p.current().selection.features).not.toContain("intermediate-remainder");
    p.capture("skip");
    expect(p.current().selection.fresh).toBe(true);
    expect(divisionPairId(p.current().selection.exercise)).not.toBe("648/3");
    expect(p.current().selection.features).toContain("intermediate-remainder");
    p.verifyReplay();
  });

  it("requires multiple distinct fresh days and eligible 24h/72h reviews before renewing proof", () => {
    const p = practice();
    const firstAt = Date.UTC(2026, 10, 24, 10);
    const { initialReviewGapMs: day, retainedReviewGapMs: threeDays } = divisionPolicy;
    const feature = "one-digit-start";
    const row = () => p.progress.get(feature)!;
    const start = (id: string, at: number) => p.start(593, at, id);
    const complete = (at: number) => { p.solve(at); p.capture("finish", p.draft().input, 0, at); };
    start("first", firstAt);
    complete(firstAt);
    const firstCheck = row().supporting[0]?.checkId;
    start("same-day", firstAt + 1000);
    complete(firstAt + 1000);
    expect(row().supporting.map((item) => item.checkId)).toEqual([firstCheck]);
    start("too-soon", firstAt + day);
    expect(p.current().selection.reviews[feature]).toBeUndefined();
    complete(firstAt + day + 1000);
    expect(row().supporting).toHaveLength(2);
    expect(row().retained).toBeNull();
    const due = firstAt + 2 * day + 1000;
    start("review", due);
    expect(p.current().selection.reviews[feature]?.issuedAt).toBe(due);
    complete(due);
    expect(row().retained).toMatchObject({ sessionId: "review", supportingCheckIds: [firstCheck, expect.any(String)] });
    expect(divisionReviewDueAt(row())).toBe(due + threeDays);

    start("renew", due + threeDays);
    expect(p.current().selection.reviews[feature]?.issuedAt).toBe(due + threeDays);
    complete(due + threeDays);
    expect(row().retained?.sessionId).toBe("renew");

    start("miss", due + threeDays + 1);
    p.capture("check", { ...p.correctInput(), quotient: 0 }, 0, due + threeDays + 1);
    expect(row().retained).toBeNull();
    expect(row().supporting).toEqual([]);
    expect(new Set(p.verifyReplay().seen).size).toBe(6);
  });

  it("does not gain another supporting day just by changing time zones", () => {
    const p = practice();
    const at = Date.UTC(2026, 10, 29, 21);
    p.start(593, at, "first", "UTC");
    p.solve(at);
    p.capture("finish", p.draft().input, 0, at);
    p.start(593, at + 1000, "second", "Asia/Tokyo");
    p.solve(at + 1000);
    const row = p.progress.get("one-digit-start");
    expect(row?.supporting.map((item) => item.day)).toEqual(["2026-11-29"]);
    expect(row?.lastPractice.day).toBe("2026-11-30");
    p.verifyReplay();
  });

  it("clamps reversed wall time and excludes unreliable examples from dated evidence", () => {
    const p = practice();
    const at = Date.UTC(2026, 10, 29, 10);
    p.start(593, at);
    p.capture("hint", p.draft().input, 40, at - 500);
    p.solve(at - 100);
    expect(p.checks[0]).toMatchObject({ at: at - 100, effectiveAt: at, activeMs: 40 });
    expect(p.current()).toMatchObject({ firstCheck: "success", wallTimeReliable: false });
    p.capture("finish", p.draft().input, 40, at);
    p.start(593, at - 40, "backward");
    p.solve(at + 1);
    expect(p.current()).toMatchObject({ firstCheck: "success", hintShown: false, wallTimeReliable: false });
    expect([...p.progress.values()].every((row) => row.supporting.length === 0)).toBe(true);
    p.verifyReplay();
  });
});

describe("division snapshot validation and timing", () => {
  it("rejects invalid journals, forged outcomes and edits to replayed phases or immutable rows", () => {
    const p = fixture("648/3");
    p.capture("check", p.correctInput(), 50);
    const [start, check] = p.journal;
    const next = { sessionId: "fixture", at: 1001, sequence: 3 };
    for (const journal of [
      [start, check, check], [check], [start, { ...check, sequence: 7 }], [{ ...start, policyVersion: 2 }],
      [{ ...start, timeZone: "invalid" }], [{ ...start, seed: -1 }], [{ ...start, extra: 0 }],
      [start, check, { ...start, ...next, sessionId: "other" }], [start, check, { ...check, ...next }],
      [start, check, { ...next, type: "bring-down", place: 2, activeMs: 60 }],
      [start, check, { ...next, type: "bring-down", place: 1, activeMs: 49 }],
      [start, { ...check, activeMs: Infinity }],
      [start, { ...check, input: { ...p.draft().input, product: "1\n" } }],
      [start, { ...check, input: { ...p.draft().input, marks: Object.assign(new Array<boolean>(3), { 0: true, 2: false }) } }],
    ]) expect(() => replayDivisionJournal(journal)).toThrow();
    p.nextDigit(90);
    const replayed = p.verifyReplay().sessions.get("fixture")!;
    const mutations: ((value: DivisionSession) => unknown)[] = [
      (copy) => ({ ...copy, examples: [{ ...copy.examples[0]!, firstCheck: "success" }] }),
      (copy) => ({ ...copy, examples: [{ ...copy.examples[0]!, activeMs: 89 }] }),
      (copy) => ({ ...copy, examples: [{ ...copy.examples[0]!, hintShown: true }] }),
      (copy) => ({ ...copy, draft: { ...copy.draft!, broughtDown: 2 } }),
      (copy) => ({ ...copy, draft: { ...copy.draft!, phase: "correct" } }),
      (copy) => ({ ...copy, draft: { ...copy.draft!, passed: [] } }),
      (copy) => ({ ...copy, draft: { ...copy.draft!, input: { ...copy.draft!.input, firstBlock: 2 } } }),
      (copy) => ({ ...copy, draft: { ...copy.draft!, input: { ...copy.draft!.input, appendDigit: true } } }),
    ];
    for (const mutate of mutations) expect(() => validateDivisionSessionSnapshot(replayed, mutate(structuredClone(replayed)))).toThrow();
  });

  it("accumulates only active time and ignores repeated or reversed monotonic samples", () => {
    let now = 100;
    const timer = new DivisionActiveTimer({ now: () => now }, 20);
    expect(timer.read()).toBe(20);
    timer.resume();
    now = 150;
    timer.resume();
    expect(timer.read()).toBe(70);
    now = 120;
    expect(timer.read()).toBe(70);
    now = 160;
    expect(timer.pause()).toBe(80);
    now = 1000;
    expect(timer.pause()).toBe(80);
    timer.resume();
    now = 1025;
    expect(timer.pause()).toBe(105);
    const restored = new DivisionActiveTimer({ now: () => now }, timer.read());
    now = 30;
    restored.resume();
    now = 42;
    expect(restored.pause()).toBe(117);
  });
});
