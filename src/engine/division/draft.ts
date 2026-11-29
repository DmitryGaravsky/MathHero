import { divisionDigits, divisionPlaces, divisionWork, type DivisionExercise, type DivisionPlace, type FirstBlock } from "./arithmetic";
import { hasFields, isDigit, record } from "./validation";

export const divisionFields = ["quotient", "product", "remainder"] as const;
export type DivisionField = (typeof divisionFields)[number];
export type DivisionMismatch = "firstBlock" | DivisionField;

export interface DivisionInput {
  readonly firstBlock: FirstBlock;
  readonly quotient: number | null;
  readonly product: string;
  readonly remainder: string;
  readonly marks: readonly [boolean, boolean, boolean];
  readonly activeField: DivisionMismatch;
  readonly appendDigit: boolean;
}

export interface PassedDivisionStep {
  readonly checkId: string;
  readonly place: DivisionPlace;
  readonly input: DivisionInput;
}

export interface DivisionDraft {
  readonly input: DivisionInput;
  readonly passed: readonly PassedDivisionStep[];
  /** Source digit for this row. The first row uses the child's firstBlock instead. */
  readonly broughtDown: DivisionPlace | null;
  readonly checksInRow: number;
  readonly feedback: DivisionMismatch | null;
  readonly phase: "answering" | "incorrect" | "bring-down" | "correct";
}

export function blankDivisionInput(firstBlock: FirstBlock = 1): DivisionInput {
  return { firstBlock, quotient: null, product: "", remainder: "", marks: [false, false, false], activeField: "quotient", appendDigit: false };
}

export function newDivisionDraft(): DivisionDraft {
  return { input: blankDivisionInput(), passed: [], broughtDown: null, checksInRow: 0, feedback: null, phase: "answering" };
}

export function isDivisionInput(value: unknown): value is DivisionInput {
  const row = record(value);
  if (!row || !hasFields(row, ["firstBlock", "quotient", "product", "remainder", "marks", "activeField", "appendDigit"])) return false;
  const { firstBlock, quotient, product, remainder, marks, activeField, appendDigit } = row;
  const digits = (field: unknown): field is string => typeof field === "string" && !/[^0-9]/.test(field) && field.length <= 2;
  return (firstBlock === 1 || firstBlock === 2) && (quotient === null || isDigit(quotient)) &&
    digits(product) && digits(remainder) &&
    Array.isArray(marks) && marks.length === 3 && Object.keys(marks).length === 3 &&
    divisionPlaces.every((place) => Object.hasOwn(marks, place) && typeof marks[place] === "boolean") &&
    (activeField === "firstBlock" || divisionFields.some((field) => field === activeField)) &&
    (appendDigit === false || (appendDigit === true &&
      ((activeField === "product" && product.length === 1) || (activeField === "remainder" && remainder.length === 1))));
}

export type DivisionEdit =
  | { readonly type: "select-block"; readonly width: FirstBlock }
  | { readonly type: "select-field"; readonly field: DivisionField }
  | { readonly type: "mark"; readonly place: DivisionPlace }
  | { readonly type: "digit"; readonly digit: number }
  | { readonly type: "erase" };

/** Returns the editable input for a checkpoint. Rule and phase changes use journal events. */
export function editDivisionInput(draft: DivisionDraft, edit: DivisionEdit): DivisionInput {
  if (draft.phase !== "answering") throw new Error("Division row is frozen");
  const { input } = draft;
  const { activeField } = input;
  switch (edit.type) {
    case "select-block":
      if (draft.broughtDown !== null || (edit.width !== 1 && edit.width !== 2)) throw new Error("Invalid division first block edit");
      return { ...input, firstBlock: edit.width, activeField: "quotient", appendDigit: false };
    case "select-field":
      if (!divisionFields.includes(edit.field)) throw new Error("Invalid division field");
      return { ...input, activeField: edit.field, appendDigit: false };
    case "mark": {
      if (!divisionPlaces.includes(edit.place)) throw new Error("Invalid division mark place");
      const marks: [boolean, boolean, boolean] = [...input.marks];
      marks[edit.place] = !marks[edit.place];
      return { ...input, marks };
    }
    case "digit": {
      if (!isDigit(edit.digit) || activeField === "firstBlock") throw new Error("Invalid division digit entry");
      if (activeField === "quotient") return { ...input, quotient: edit.digit, activeField: "product", appendDigit: false };
      const digits = (input.appendDigit ? input[activeField] : "") + edit.digit;
      return {
        ...input, [activeField]: digits, appendDigit: digits.length === 1,
        activeField: activeField === "product" && digits.length === 2 ? "remainder" : activeField,
      };
    }
    case "erase": {
      if (activeField === "firstBlock") return input;
      if (activeField === "quotient") return { ...input, quotient: null, appendDigit: false };
      const remaining = input[activeField].slice(0, -1);
      return { ...input, [activeField]: remaining, appendDigit: remaining.length === 1 };
    }
  }
}

export function nextDivisionPlace(draft: DivisionDraft): DivisionPlace | null {
  if (draft.phase !== "bring-down") return null;
  return divisionPlaces[draft.passed.at(-1)!.place + 1] ?? null;
}

/** Projects the visible current subtraction from operands and the child's committed work. */
export function divisionRow(exercise: DivisionExercise, draft: DivisionDraft) {
  const digits = divisionDigits(exercise);
  const { firstBlock } = draft.input;
  if (draft.broughtDown === null) {
    return { place: divisionPlaces[firstBlock - 1]!, partialDividend: firstBlock === 1 ? digits[0] : digits[0] * 10 + digits[1] };
  }
  const place = draft.broughtDown;
  const preceding = draft.passed.find((step) => step.place === place - 1)!;
  return { place, partialDividend: Number(preceding.input.remainder) * 10 + digits[place] };
}

/** The neutral place cue stays on the completed row until the next digit is brought down. */
export function activeDivisionPlace(exercise: DivisionExercise, draft: DivisionDraft): DivisionPlace | null {
  return draft.phase === "correct" ? null : divisionRow(exercise, draft).place;
}

export function hasDivisionAnswer(input: DivisionInput): boolean {
  return input.quotient !== null || input.product !== "" || input.remainder !== "";
}

export function evaluateDivisionStep(exercise: DivisionExercise, index: number, input: DivisionInput): DivisionMismatch | null {
  const work = divisionWork(exercise);
  const step = work.steps[index];
  if (!step || !isDivisionInput(input)) throw new Error("Invalid division step input");
  if (input.firstBlock !== work.firstBlock) return "firstBlock";
  for (const field of divisionFields) {
    const value = input[field];
    if (value === null || value === "" || Number(value) !== step[field]) return field;
  }
  return null;
}

export function divisionCountsActiveTime(draft: DivisionDraft): boolean {
  return draft.phase === "answering" || draft.phase === "bring-down";
}
