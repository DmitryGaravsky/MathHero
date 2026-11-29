import { readFile } from "node:fs/promises";
import { expect, type APIRequestContext, type Locator, type Page, type TestInfo } from "@playwright/test";
import type { Backup } from "../../src/database/backup";
import type { ColumnSessionRow } from "../../src/database/db";
import type { ColumnAttempt } from "../../src/engine/column/session";
import type { LearningSession } from "../../src/engine/learning/session";
import es from "../../src/locales/es.json" with { type: "json" };
import { nativeSnapshot, rows } from "../support/nativeSnapshot";
import { goParent, openParent } from "../support/parentMode";

const provenance = {
  commit: "f992f04372481c422a46e62d45b98dc608d84ac3",
  workerRevision: "d8377b92265b069a569b",
  historySource: "Scripted answers and edits through the published 1.2 UI",
};

export async function serve(request: APIRequestContext, release: "published12" | "candidate") {
  expect((await request.post(`http://127.0.0.1:4175/__test/release?version=${release}`)).ok()).toBe(true);
}

const button = (scope: Page | Locator, name: string | RegExp) => scope.getByRole("button", { name, exact: typeof name === "string" });
const board = (page: Page) => page.locator(".column-board");
const cell = (page: Page, place: number) => board(page).locator(`[data-column-place="${place}"]`);
const mark = (page: Page, place: number) => board(page).locator(`[data-column-mark="${place}"]`);

async function choose(page: Page, operation: "addition" | "subtraction") {
  await button(page, operation === "addition" ? /^Suma/ : /^Resta/).click();
  await expect(board(page)).toHaveAttribute("data-operation", operation);
}

export async function downloadBackup(page: Page, info: TestInfo, name: string) {
  const download = page.waitForEvent("download");
  await button(page, es.exportBackup).click();
  const path = info.outputPath(name);
  await (await download).saveAs(path);
  await info.attach(name, { path, contentType: "application/json" });
  return { path, backup: JSON.parse(await readFile(path, "utf8")) as Backup };
}

export function attachNative(info: TestInfo, name: string, snapshot: Awaited<ReturnType<typeof nativeSnapshot>>) {
  return info.attach(name, { body: JSON.stringify({ provenance, ...snapshot }, null, 2), contentType: "application/json" });
}

export async function populatePublished12(page: Page, info: TestInfo) {
  await page.goto("./#parent/settings");
  await openParent(page);
  await page.getByRole("combobox", { name: es.theme }).selectOption("dark");
  await page.getByLabel(es.pinNew).fill("4321");
  await button(page, es.pinChange).click();
  await expect(page.getByRole("status").filter({ hasText: es.pinChanged })).toBeVisible();
  await goParent(page, "training");
  await button(page, es.startLearning).click();
  const input = page.getByRole("textbox", { name: es.answer });
  await expect(input).toBeEnabled();
  const [left, right] = (await page.locator(".equation").getAttribute("aria-label"))!.split(" × ").map(Number);
  await input.fill(String(left! * right!));
  await input.press("Enter");
  await expect(page.getByRole("status")).toContainText(es.correct);
  await expect(input).toBeEnabled();
  await input.fill("42");
  await button(page, es.pause).click();
  await expect(page.getByRole("heading", { name: es.paused })).toBeVisible();

  await button(page, es.childMode).click();
  await page.goto("./#columns");
  await choose(page, "addition");
  const additionLabel = (await board(page).getAttribute("aria-label"))!;
  await mark(page, 1).click();
  await cell(page, 0).press("5");
  await page.keyboard.press("0");
  await page.keyboard.press("2");
  await button(page, es.columnHint).click();
  await expect(page.locator("#column-explanation")).toBeVisible();
  await button(page, es.columnHideHint).click();
  await button(page, es.childSaveAndExit).click();

  await choose(page, "subtraction");
  const subtractionLabel = (await board(page).getAttribute("aria-label"))!;
  await mark(page, 2).click();
  const [top, bottom] = subtractionLabel.match(/\d+/g)!.map(Number);
  const wrong = String((top! - bottom! + 1) % 10);
  await cell(page, 0).press(wrong);
  await button(page, es.confirm).click();
  await expect(button(page, es.columnRetry)).toBeVisible();
  await button(page, es.childSaveAndExit).click();
  await openParent(page, "settings", "4321");
  const { path, backup } = await downloadBackup(page, info, "published-1.2-v3.json");
  expect(backup).toMatchObject({ version: 3, databaseVersion: 5 });

  const old = await nativeSnapshot(page);
  expect(old.version).toBe(50);
  expect(old.stores).toHaveLength(14);
  const columns = rows<ColumnSessionRow>(old, "columnSessions");
  expect(columns).toHaveLength(2);
  expect(columns.find(({ openOperation }) => openOperation === "addition")).toMatchObject({
    owner: null, session: { draft: { phase: "answering", digits: [5, 0, 2, null], marks: [false, true, false, false], hintShown: true } },
  });
  expect(columns.find(({ openOperation }) => openOperation === "subtraction")).toMatchObject({
    owner: null, session: { draft: { phase: "incorrect", marks: [false, false, true, false] } },
  });
  expect(columns.every(({ session }) => session.activeMs > 0)).toBe(true);
  expect(rows<ColumnAttempt>(old, "columnAttempts")).toEqual([
    expect.objectContaining({ operation: "subtraction", correct: false }),
  ]);
  expect(rows(old, "attempts")).toHaveLength(1);
  expect(rows(old, "progress")).not.toHaveLength(0);
  expect(rows<LearningSession>(old, "sessions")).toEqual([
    expect.objectContaining({ mode: "adaptive", phase: "question", draft: "42", cursor: 1 }),
  ]);
  expect(rows(old, "parentGate")).toHaveLength(1);
  await attachNative(info, "published-1.2-native-populated.json", old);
  return { old, path, backup, additionLabel, subtractionLabel, wrong };
}

export async function expectOldDrafts(page: Page, { additionLabel, subtractionLabel, wrong }: {
  additionLabel: string; subtractionLabel: string; wrong: string;
}) {
  const input = page.getByRole("textbox", { name: es.answer });
  await goParent(page, "training");
  await button(page, es.resumeLearning).click();
  await expect(input).toHaveValue("42");
  await button(page, es.childMode).click();
  await page.goto("./#columns");
  await choose(page, "addition");
  await expect(board(page)).toHaveAccessibleName(additionLabel);
  await expect(cell(page, 1)).toHaveText("0");
  await expect(mark(page, 1)).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, es.columnExplanation)).toBeVisible();
  await button(page, es.childSaveAndExit).click();
  await choose(page, "subtraction");
  await expect(board(page)).toHaveAccessibleName(subtractionLabel);
  await expect(cell(page, 0)).toHaveText(wrong);
  await expect(mark(page, 2)).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, es.columnRetry)).toBeVisible();
}
