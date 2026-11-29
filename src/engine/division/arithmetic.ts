import { record } from "./validation";

export interface DivisionExercise {
  readonly dividend: number;
  readonly divisor: number;
}

/** Dividend places run from hundreds on the left to units on the right. */
export const divisionPlaces = [0, 1, 2] as const;
export type DivisionPlace = (typeof divisionPlaces)[number];
export type FirstBlock = 1 | 2;

export const divisionFeatures = [
  "one-digit-start", "two-digit-start", "intermediate-remainder", "internal-zero", "trailing-zero",
] as const;
export type DivisionFeature = (typeof divisionFeatures)[number];

export interface DivisionStep {
  readonly place: DivisionPlace;
  readonly partialDividend: number;
  readonly quotient: number;
  readonly product: number;
  readonly remainder: number;
}

export function isDivisionExercise(value: unknown): value is DivisionExercise {
  const exercise = record(value);
  if (!exercise) return false;
  const { dividend, divisor } = exercise;
  return typeof dividend === "number" && Number.isInteger(dividend) && dividend >= 100 && dividend <= 999 &&
    typeof divisor === "number" && Number.isInteger(divisor) && divisor >= 1 && divisor <= 9 && dividend % divisor === 0;
}

export function divisionPairId({ dividend, divisor }: DivisionExercise): string {
  return `${dividend}/${divisor}`;
}

export function divisionDigits({ dividend }: DivisionExercise): readonly [number, number, number] {
  return [Math.floor(dividend / 100), Math.floor(dividend / 10) % 10, dividend % 10];
}

export function divisionWork(exercise: DivisionExercise) {
  if (!isDivisionExercise(exercise)) throw new RangeError("Invalid division operands");
  const { divisor } = exercise;
  const digits = divisionDigits(exercise);
  const firstBlock: FirstBlock = digits[0] >= divisor ? 1 : 2;
  let remainder = firstBlock === 1 ? 0 : digits[0];
  let quotient = 0;
  const steps: DivisionStep[] = [];
  for (const place of divisionPlaces.slice(firstBlock - 1)) {
    const partialDividend = remainder * 10 + digits[place];
    const digit = Math.floor(partialDividend / divisor);
    const product = digit * divisor;
    remainder = partialDividend - product;
    quotient = quotient * 10 + digit;
    steps.push({ place, partialDividend, quotient: digit, product, remainder });
  }
  const features: DivisionFeature[] = [firstBlock === 1 ? "one-digit-start" : "two-digit-start"];
  if (steps.some((step) => step.remainder > 0)) features.push("intermediate-remainder");
  if (steps.slice(1, -1).some((step) => step.quotient === 0)) features.push("internal-zero");
  if (steps.at(-1)!.quotient === 0) features.push("trailing-zero");
  return { firstBlock, steps, quotient, features };
}
