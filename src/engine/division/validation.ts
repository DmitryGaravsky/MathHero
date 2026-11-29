export function record(value: unknown): Record<string, unknown> | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return undefined;
  return value as Record<string, unknown>;
}

export function hasFields(row: Record<string, unknown>, fields: readonly string[]): boolean {
  return Object.keys(row).length === fields.length && fields.every((field) => Object.hasOwn(row, field));
}

export function isDigit(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 9;
}

export function isDivisionActiveTime(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
}

export function sameDivisionValue(actual: unknown, expected: unknown): boolean {
  if (actual === expected) return true;
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length && Object.keys(actual).length === expected.length &&
      expected.every((value, index) => Object.hasOwn(actual, index) && sameDivisionValue(actual[index], value));
  }
  const a = record(actual);
  const b = record(expected);
  return !!a && !!b && hasFields(a, Object.keys(b)) && Object.entries(b).every(([key, value]) => sameDivisionValue(a[key], value));
}
