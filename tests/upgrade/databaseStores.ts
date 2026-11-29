import { expect } from "@playwright/test";
import type { nativeSnapshot } from "../support/nativeSnapshot";

const columns = ["columnAttempts", "columnJournal", "columnProgress", "columnSeen", "columnSessions", "columnState"];
const division = ["divisionChecks", "divisionJournal", "divisionProgress", "divisionSeen", "divisionSessions", "divisionState"];

function expectEmptyStores(upgraded: Awaited<ReturnType<typeof nativeSnapshot>>, names: string[]) {
  expect(upgraded.version).toBe(60);
  const stores = upgraded.stores.filter(({ name }) => names.includes(name));
  expect(stores.map(({ name }) => name)).toEqual(names);
  expect(stores.map(({ rows }) => rows)).toEqual(names.map(() => []));
  return upgraded.stores.filter(({ name }) => !names.includes(name));
}

export function expectEmptyDivisionStores(upgraded: Awaited<ReturnType<typeof nativeSnapshot>>) {
  return expectEmptyStores(upgraded, division);
}

export function expectEmptyColumnAndDivisionStores(upgraded: Awaited<ReturnType<typeof nativeSnapshot>>) {
  return expectEmptyStores(upgraded, [...columns, ...division]);
}
