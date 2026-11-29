import { calendarDay, DAY_MS } from "../learning/progress";
import type { DivisionExercise, DivisionFeature } from "./arithmetic";
import type { DivisionMismatch } from "./draft";

export const divisionPolicy = {
  version: 1,
  sessionLength: 4,
  initialReviewGapMs: DAY_MS,
  retainedReviewGapMs: 3 * DAY_MS,
  supportingSolutions: 2,
  difficultyWindow: 4,
} as const;

export interface DivisionExposure {
  readonly sessionId: string;
  readonly ordinal: number;
  readonly at: number;
  readonly day: string;
}

export interface DivisionReview {
  readonly previousPractice: DivisionExposure;
  readonly issuedAt: number;
  readonly issuedDay: string;
}

export interface DivisionSelection {
  readonly exercise: DivisionExercise;
  readonly features: readonly DivisionFeature[];
  readonly fresh: boolean;
  readonly focus: DivisionFeature | null;
  readonly reviews: Readonly<Partial<Record<DivisionFeature, DivisionReview>>>;
}

export interface DivisionExample {
  readonly selection: DivisionSelection;
  readonly issuedAt: number;
  readonly status: "open" | "solved" | "skipped" | "ended-early";
  readonly firstCheck: "pending" | "miss" | "success";
  readonly firstMiss: { readonly checkId: string; readonly field: DivisionMismatch } | null;
  readonly finalCheckId: string | null;
  readonly hintShown: boolean;
  readonly activeMs: number;
  readonly wallTimeReliable: boolean;
}

export function isIndependentDivisionExample(example: DivisionExample): boolean {
  return example.status === "solved" && example.firstCheck === "success" && !example.hintShown;
}

function exampleCounts(example?: DivisionExample) {
  return {
    presented: Number(!!example),
    pending: Number(example?.status === "open" && example.firstCheck === "pending"),
    firstPass: Number(example?.firstCheck === "success"),
    firstMiss: Number(example?.firstCheck === "miss"),
    solved: Number(example?.status === "solved"),
    independent: Number(!!example && isIndependentDivisionExample(example)),
    corrected: Number(example?.status === "solved" && example.firstCheck === "miss"),
    helped: Number(example?.hintShown === true),
    skipped: Number(example?.status === "skipped"),
    endedEarly: Number(example?.status === "ended-early"),
  };
}

export type DivisionCounts = ReturnType<typeof exampleCounts>;
const countFields = Object.keys(exampleCounts()) as (keyof DivisionCounts)[];

function addExample(counts: DivisionCounts, next: DivisionExample, previous?: DivisionExample): DivisionCounts {
  const before = exampleCounts(previous);
  const after = exampleCounts(next);
  const updated = { ...counts };
  for (const key of countFields) updated[key] += after[key] - before[key];
  return updated;
}

export function summarizeDivisionExamples(examples: readonly DivisionExample[]): DivisionCounts {
  return examples.reduce((counts, example) => addExample(counts, example), exampleCounts());
}

interface SupportingSolution extends DivisionExposure {
  readonly checkId: string;
}

export interface DivisionFeatureProgress {
  readonly feature: DivisionFeature;
  readonly counts: Readonly<DivisionCounts>;
  readonly lastPractice: DivisionExposure;
  readonly recent: readonly { readonly checkId: string; readonly firstMismatch: DivisionMismatch | null }[];
  readonly supporting: readonly SupportingSolution[];
  readonly retained: (SupportingSolution & DivisionReview & { readonly supportingCheckIds: readonly string[] }) | null;
}

export function divisionReviewDueAt(progress: DivisionFeatureProgress): number {
  return progress.lastPractice.at + (progress.retained ? divisionPolicy.retainedReviewGapMs : divisionPolicy.initialReviewGapMs);
}

export function eligibleDivisionReview(row: DivisionFeatureProgress, exposure: DivisionExposure, timeZone: string): boolean {
  const previous = row.lastPractice;
  return exposure.sessionId !== previous.sessionId && exposure.at >= divisionReviewDueAt(row) &&
    exposure.day !== previous.day && exposure.day !== calendarDay(previous.at, timeZone);
}

export function recordDivisionExample(
  feature: DivisionFeature,
  current: DivisionFeatureProgress | undefined,
  exposure: DivisionExposure,
  timeZone: string,
  next: DivisionExample,
  previous?: DivisionExample,
): DivisionFeatureProgress {
  const row = current ?? { feature, counts: exampleCounts(), lastPractice: exposure, recent: [], supporting: [], retained: null };
  const counts = addExample(row.counts, next, previous);
  const updated = { ...row, counts, lastPractice: exposure };
  if (!previous || previous.firstCheck !== "pending" || next.firstCheck === "pending") return updated;

  const mismatch = next.firstMiss?.field ?? null;
  const checkId = (next.firstMiss?.checkId ?? next.finalCheckId)!;
  if (next.selection.fresh) {
    updated.recent = [...row.recent, { checkId, firstMismatch: mismatch }].slice(-divisionPolicy.difficultyWindow);
  }
  if (mismatch !== null) return { ...updated, supporting: [], retained: null };
  if (!next.selection.fresh || !next.wallTimeReliable || !isIndependentDivisionExample(next)) return updated;

  if (row.supporting.some((item) => item.sessionId === exposure.sessionId || item.day === exposure.day ||
    calendarDay(item.at, timeZone) === exposure.day)) return updated;
  const proof = { ...exposure, checkId };
  const review = next.selection.reviews[feature];
  if (review && row.supporting.length === divisionPolicy.supportingSolutions) {
    updated.retained = { ...proof, ...review, supportingCheckIds: row.supporting.map((item) => item.checkId) };
  }
  return { ...updated, supporting: [...row.supporting, proof].slice(-divisionPolicy.supportingSolutions) };
}
