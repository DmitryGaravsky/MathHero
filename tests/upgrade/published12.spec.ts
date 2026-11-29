import { expect, test, type Locator, type Page } from "@playwright/test";
import type { FullBackup } from "../../src/database/backup";
import es from "../../src/locales/es.json" with { type: "json" };
import { divisionWithTwoChecks } from "../support/divisionFixtures";
import { nativeSnapshot, rows } from "../support/nativeSnapshot";
import { openParent } from "../support/parentMode";
import { expectEmptyDivisionStores } from "./databaseStores";
import { attachNative, downloadBackup, expectOldDrafts, populatePublished12, serve } from "./published12Data";

const button = (scope: Page | Locator, name: string) => scope.getByRole("button", { name, exact: true });

test.use({ serviceWorkers: "block" });

test("upgrades the empty native published 1.2 database additively", async ({ page, request }, info) => {
  await serve(request, "published12");
  await page.goto("./");
  await expect(page.locator(".app-shell")).toHaveAttribute("data-mode", "child");
  const old = await nativeSnapshot(page);
  expect(old.version).toBe(50);
  expect(old.stores).toHaveLength(14);
  expect(old.stores.every(({ rows }) => rows.length === 0)).toBe(true);
  await attachNative(info, "published-1.2-native-empty.json", old);

  await serve(request, "candidate");
  await page.reload();
  await expect(page.locator(".app-shell")).toHaveAttribute("data-mode", "child");
  expect(expectEmptyDivisionStores(await nativeSnapshot(page))).toEqual(old.stores);
});

test("preserves populated native 1.2 data and imports its real v3 backup within the old scope", async ({ page, request }, info) => {
  await serve(request, "published12");
  const { old, path, backup, additionLabel, subtractionLabel, wrong } = await populatePublished12(page, info);

  await serve(request, "candidate");
  await page.reload();
  await openParent(page, undefined, "4321");
  expect(expectEmptyDivisionStores(await nativeSnapshot(page))).toEqual(old.stores);
  const { backup: upgraded } = await downloadBackup(page, info, "candidate-v4.json");
  expect(upgraded).toMatchObject({ version: 4, databaseVersion: 6 });
  expect(upgraded.tables).toEqual({
    ...backup.tables,
    divisionSessions: [], divisionChecks: [], divisionProgress: [], divisionJournal: [],
  });
  if (upgraded.version !== 4) throw new Error("Missing v4 export");
  const division = divisionWithTwoChecks(backup.exportedAt);
  const withDivision: FullBackup = {
    ...upgraded, tables: {
      ...upgraded.tables, ...division,
      columnSessions: [], columnAttempts: [], columnProgress: [], columnJournal: [],
    },
  };
  const file = page.locator('input[type="file"]');
  await file.setInputFiles({
    name: "with-division.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(withDivision)),
  });
  const dialog = page.getByRole("dialog");
  await button(dialog, es.confirmRestore).click();
  await expect(page.getByRole("status")).toContainText(es.backupRestored);
  const readDivision = async () => (await nativeSnapshot(page)).stores.filter(({ name }) => name.startsWith("division"));
  const before = await readDivision();
  expect(before.every(({ rows }) => rows.length > 0)).toBe(true);

  await file.setInputFiles(path);
  await expect(dialog).toContainText(es.replaceColumnWarning);
  await button(dialog, es.confirmRestore).click();
  await expect(page.getByRole("status")).toContainText(es.backupRestored);
  expect(await readDivision()).toEqual(before);
  expect(rows(await nativeSnapshot(page), "parentGate")).toEqual(rows(old, "parentGate"));
  const { backup: restored } = await downloadBackup(page, info, "restored-v4.json");
  expect(restored.tables).toEqual({ ...backup.tables, ...division });

  await expectOldDrafts(page, { additionLabel, subtractionLabel, wrong });
});
