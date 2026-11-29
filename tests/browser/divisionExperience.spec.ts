import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import type { FullBackup } from "../../src/database/backup";
import type { DivisionSessionRow } from "../../src/database/db";
import { summarizeDivisionExamples } from "../../src/engine/division/evidence";
import type { DivisionCheck } from "../../src/engine/division/session";
import es from "../../src/locales/es.json" with { type: "json" };
import ru from "../../src/locales/ru.json" with { type: "json" };
import { bring, button, chooseDivision, enterStep, field, notebook, status } from "../support/divisionControls";
import { divisionFixture, importDivisionFixture, restoreDivisionFixture } from "../support/divisionFixtures";
import { nativeSnapshot, rows } from "../support/nativeSnapshot";
import { openParent } from "../support/parentMode";

async function divisionState(page: Page) {
  const snapshot = await nativeSnapshot(page);
  const open = rows<DivisionSessionRow>(snapshot, "divisionSessions").find((row) => row.open === "open");
  return { open, checks: rows<DivisionCheck>(snapshot, "divisionChecks").sort((a, b) => a.sequence - b.sequence) };
}

const guide = (page: Page) => notebook(page).locator(".division-guide");
const bracket = (page: Page) => notebook(page).locator(".division-bracket");
const selectBlock = (page: Page, n: number) => button(page, `Seleccionar ${n} como primer grupo`);
const quotient = (page: Page, locale = es) => notebook(page).getByRole("group", { name: locale.divisionQuotient });

async function hidden(page: Page, value: boolean) {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
    document.dispatchEvent(new Event("visibilitychange"));
  }, value);
}

async function pause(page: Page, locale = es) {
  await button(page, locale.pause).click();
  await expect(page.getByRole("heading", { name: locale.paused })).toBeVisible();
}

async function assertGuide(page: Page, place: number) {
  const band = guide(page);
  const digit = notebook(page).locator(".division-source:not(.division-brought)").nth(place);
  await expect(band).toHaveAttribute("data-place", String(place));
  const { x, y, width, height } = (await band.boundingBox())!;
  const source = (await digit.boundingBox())!;
  expect(x).toBeCloseTo(source.x, 0);
  expect(y).toBeCloseTo(source.y, 0);
  expect(width).toBeCloseTo(source.width, 0);
  expect(height).toBeGreaterThan(source.height);
}

async function assertNoOverflow(page: Page) {
  const width = page.viewportSize()!.width;
  const { scrollWidth, elements } = await page.evaluate((width) => {
    const { scrollWidth } = document.documentElement;
    if (scrollWidth <= width) return { scrollWidth, elements: [] };
    const elements = [...document.querySelectorAll("body *")].flatMap((element) => {
      const rect = element.getBoundingClientRect();
      const right = Math.round(rect.right + window.scrollX);
      const contentRight = Math.round(rect.left + window.scrollX + element.scrollWidth);
      if (!rect.width || Math.max(right, contentRight) <= width) return [];
      return [{
        element: `${element.tagName.toLowerCase()} ${element.getAttribute("class") ?? ""}`.trim(),
        right, contentRight, text: element.textContent?.trim().slice(0, 65),
      }];
    }).slice(0, 12);
    return { scrollWidth, elements };
  }, width);
  expect(scrollWidth, `Horizontal overflow at ${width}px: ${JSON.stringify(elements)}`).toBeLessThanOrEqual(width);
}

async function bounds(element: Locator) {
  await expect(element).toBeVisible();
  return (await element.boundingBox())!;
}

async function frameWorkAndKeypad(page: Page, locale = es) {
  const paper = notebook(page);
  const keypad = page.getByRole("group", { name: locale.keypad });
  const keys = keypad.getByRole("button");
  const dimensions = await keys.evaluateAll((nodes) => nodes.map((node) => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return { x, y, width, height };
  }));
  expect(new Set(dimensions.slice(0, 3).map(({ y }) => y)).size).toBe(1);
  expect(dimensions[3]!.y).toBeGreaterThan(dimensions[0]!.y);
  expect(dimensions.every(({ width, height }) => width >= 44 && height >= 44)).toBe(true);
  const nav = page.getByRole("navigation");
  const fixed = await nav.evaluate((node) => getComputedStyle(node).position === "fixed");
  const bottom = fixed ? (await bounds(nav)).y : page.viewportSize()!.height;
  const initial = await bounds(keypad);
  const initialPaper = await bounds(paper);
  if (initialPaper.y < 0 || Math.max(initialPaper.y + initialPaper.height, initial.y + initial.height) > bottom) {
    await paper.evaluate((node) => window.scrollBy(0, node.getBoundingClientRect().top - 8));
  }
  const { y: top, height } = await bounds(paper);
  const pad = await bounds(keypad);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top + height).toBeLessThanOrEqual(bottom);
  expect(pad.y + pad.height).toBeLessThanOrEqual(bottom);
}

test("passive deep link, two-action entry, keyboard focus, erase and rapid mode cover", async ({ page }) => {
  await page.goto("./#column-division");
  await expect(page.getByRole("heading", { name: es.childReady })).toBeVisible();
  expect((await divisionState(page)).open).toBeUndefined();
  await page.getByRole("link", { name: es.home, exact: true }).click();
  await expect(page.getByRole("link", { name: new RegExp(`^${es.columnTitle}`) })).toContainText(es.columnOperations);
  await chooseDivision(page);
  await expect(notebook(page).getByRole("group", { name: es.divisionQuotient })).toHaveText("");
  await expect(button(page, es.confirm)).toBeDisabled();
  const q = field(page, es.divisionQuotient);
  const p = field(page, es.divisionProduct);
  const r = field(page, es.divisionRemainder);
  await expect(q).toBeFocused();
  await page.keyboard.press("7");
  await expect(p).toBeFocused();
  await page.keyboard.press("2");
  await page.keyboard.press("3");
  await expect(r).toBeFocused();
  await page.keyboard.press("0");
  await page.keyboard.press("Backspace");
  await expect(r).toHaveText("");
  await page.evaluate(() => {
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "8", bubbles: true, cancelable: true }));
    document.querySelector<HTMLButtonElement>(".mode-switch")!.click();
  });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel(es.parentPin)).toBeFocused();
  await expect.poll(async () => (await divisionState(page)).open?.owner).toBeNull();
  await dialog.getByLabel(es.parentPin).fill("1234");
  await dialog.getByRole("button", { name: es.parentEnter }).click();
  await expect(page.locator(".app-shell")).toHaveAttribute("data-mode", "parent");
  await expect(notebook(page)).toHaveCount(0);
  await page.evaluate(() => { location.hash = "#parent/map"; });
  await expect(page.locator(".app-shell")).toHaveAttribute("data-screen", "map");
  await page.evaluate(() => { location.hash = "#parent/column-division"; });
  await expect(page.getByRole("heading", { name: es.overview, exact: true })).toBeVisible();
  await expect(notebook(page)).toHaveCount(0);
  await button(page, es.childMode).click();
  await expect(page.getByRole("heading", { name: es.paused })).toBeVisible();
  await button(page, es.resumeLearning).click();
  await expect(q).toHaveText("7");
  await expect(p).toHaveText("23");
  await expect(r).toHaveText("8");
  await expect(r).toBeFocused();
});

test("648 / 3 keeps two-digit misses on paper and corrects the product and remainder independently", async ({ page }) => {
  await importDivisionFixture(page, "648/3");
  await chooseDivision(page);
  const p = field(page, es.divisionProduct);
  const r = field(page, es.divisionRemainder);
  await enterStep(page, ["2", "98", "12"]);
  await expect(status(page)).toHaveText("Revisa este campo · Producto");
  await expect(p).toBeDisabled();
  for (const cell of [p, r]) {
    const rect = await bounds(cell);
    const paper = await bounds(notebook(page));
    const written = await cell.locator("span").evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
    expect(written).toHaveLength(2);
    expect(written[0]!.x).toBeGreaterThan(paper.x);
    expect(written[1]!.x + written[1]!.width).toBeCloseTo(rect.x + rect.width, 0);
  }
  await button(page, es.columnRetry).click();
  await expect(p).toBeFocused();
  await page.keyboard.press("6");
  await expect(r).toHaveText("12");
  await page.keyboard.press("Enter");
  await expect(status(page)).toHaveText("Revisa este campo · Resto");
  await button(page, es.columnRetry).click();
  await expect(r).toBeFocused();
  await page.keyboard.press("0");
  await page.keyboard.press("Enter");
  await bring(page, "4");
  await enterStep(page, ["1", "3", "1"]);
  await bring(page, "8");
  await expect(notebook(page).getByRole("img", { name: "Cifra bajada · 8" })).toBeVisible();
  await expect(notebook(page).getByRole("img", { name: "Resto · 1" })).toBeVisible();
  await enterStep(page, ["6", "18", "0"]);
  await expect(quotient(page)).toHaveText("216");
  await expect(page.getByText("Ejercicio 2 de 4")).toBeVisible();
  const { open, checks } = await divisionState(page);
  expect(checks.map(({ firstMismatch }) => firstMismatch)).toEqual(["product", "remainder", null, null, null]);
  expect(summarizeDivisionExamples(open!.session.examples)).toMatchObject({ solved: 1, corrected: 1, independent: 0, helped: 0 });
});

test("156 / 3 brackets only the chosen block, keeps it through checking, and earns independent credit", async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await importDivisionFixture(page, "156/3");
  await chooseDivision(page);
  await expect(bracket(page)).toHaveCount(0);
  await expect(selectBlock(page, 1)).toHaveAttribute("aria-pressed", "true");
  await assertGuide(page, 0);
  await selectBlock(page, 15).tap();
  await assertGuide(page, 1);
  const line = await bounds(bracket(page));
  const firstDigit = await bounds(selectBlock(page, 1));
  const secondDigit = await bounds(selectBlock(page, 15));
  expect(line.x).toBeGreaterThan(firstDigit.x);
  expect(line.x + line.width).toBeLessThan(secondDigit.x + secondDigit.width);
  expect(line.width).toBeGreaterThan(firstDigit.width);
  await enterStep(page, ["5", "15", "0"], es, true);
  await expect(button(page, "Baja el 6 de las unidades")).toBeEnabled();
  await expect(notebook(page).getByRole("img", { name: "Producto · 15" })).toBeVisible();
  await expect(bracket(page)).toBeVisible();
  await assertGuide(page, 1);
  await page.screenshot({ path: info.outputPath("156-bracket-light-es.png"), fullPage: true });

  await page.emulateMedia({ colorScheme: "dark" });
  await button(page, es.russian).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(status(page)).toHaveText("Снеси 6 из разряда «единицы»");
  await page.screenshot({ path: info.outputPath("156-bracket-dark-ru.png"), fullPage: true });
  await bring(page, "6", ru, true);
  await expect(bracket(page)).toHaveCount(0);
  await assertGuide(page, 2);
  await enterStep(page, ["2", "6", "0"], ru, true);
  await expect(status(page)).toHaveText(ru.correct);
  await expect(quotient(page, ru)).toHaveText("52");
  const { open, checks } = await divisionState(page);
  expect(checks.map(({ hintShown }) => hintShown)).toEqual([false, false]);
  expect(summarizeDivisionExamples(open!.session.examples)).toMatchObject({ solved: 1, firstPass: 1, independent: 1 });
});

test("816 / 4 keeps blank and typed zero distinct across pause, layout changes and full backup replacement", async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await importDivisionFixture(page, "816/4");
  await chooseDivision(page);
  await enterStep(page, ["2", "8", "0"]);
  await expect(notebook(page).getByRole("img", { name: "Cifra bajada · 1" })).toHaveCount(0);
  await bring(page, "1", es, true);
  await assertGuide(page, 1);
  await expect(field(page, es.divisionQuotient)).toHaveAccessibleName(`Cociente · ${es.columnEmpty}`);
  const zero = await bounds(notebook(page).getByRole("img", { name: "Resto · 0" }));
  const one = await bounds(notebook(page).getByRole("img", { name: "Cifra bajada · 1" }));
  expect(zero.y).toBeCloseTo(one.y, 0);
  expect(zero.x + zero.width).toBeCloseTo(one.x, 0);
  await pause(page);
  await page.getByRole("link", { name: es.columnChooseOperation }).click();
  await page.getByRole("button", { name: new RegExp(`^${es.columnAddition}`) }).click();
  await expect(page.locator(".column-board")).toBeVisible();
  await button(page, es.childSaveAndExit).click();
  await page.getByRole("button", { name: new RegExp(`^${es.divisionTitle}`) }).click();
  await expect(field(page, es.divisionQuotient)).toHaveText("");
  await page.getByText(es.divisionMarks, { exact: true }).click();
  await button(page, "Marca en las decenas").tap();
  await page.getByText(es.divisionMarks, { exact: true }).first().click();
  await field(page, es.divisionQuotient).focus();
  await page.keyboard.press("0");
  await expect(field(page, es.divisionQuotient)).toHaveText("0");
  await assertNoOverflow(page);
  await page.screenshot({ path: info.outputPath("816-zero-light-es.png"), fullPage: true });
  if (info.project.name.endsWith("phone-portrait")) {
    const original = page.viewportSize()!;
    await page.setViewportSize({ width: 320, height: 568 });
    await assertNoOverflow(page);
    await frameWorkAndKeypad(page);
    await page.screenshot({ path: info.outputPath("816-zero-320-light-es.png") });
    await page.setViewportSize(original);
  }
  await pause(page);
  await openParent(page, "settings");
  const downloading = page.waitForEvent("download");
  await button(page, es.exportBackup).click();
  const file = await (await downloading).path();
  const saved = JSON.parse(await readFile(file!, "utf8")) as FullBackup;
  await restoreDivisionFixture(page, divisionFixture("648/3"));
  await restoreDivisionFixture(page, saved);
  await button(page, es.childMode).click();
  await expect(page.getByRole("heading", { name: es.paused })).toBeVisible();
  await button(page, es.resumeLearning).click();
  await expect(notebook(page)).toHaveAccessibleName("816 dividido entre 4");
  await expect(field(page, es.divisionQuotient)).toHaveText("0");
  await expect(field(page, es.divisionProduct)).toBeFocused();
  await expect(notebook(page).getByRole("img", { name: "Marca en las decenas" })).toBeVisible();
  await page.emulateMedia({ colorScheme: "dark" });
  await button(page, es.russian).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.screenshot({ path: info.outputPath("816-zero-dark-ru.png"), fullPage: true });
  await enterStep(page, ["0", "0", "1"], ru);
  await expect(button(page, "Снеси 6 из разряда «единицы»")).toBeEnabled();
  await assertGuide(page, 1);
  await page.screenshot({ path: info.outputPath("816-zero-checked-dark-ru.png"), fullPage: true });
  await bring(page, "6", ru);
  await assertGuide(page, 2);
  await expect(notebook(page).getByRole("img", { name: "Остаток · 1" })).toBeVisible();
  await expect(notebook(page).getByRole("img", { name: "Снесённая цифра · 6" })).toBeVisible();
  await frameWorkAndKeypad(page, ru);
  await page.screenshot({ path: info.outputPath("816-final-entry-dark-ru.png") });
  if (info.project.name.endsWith("phone-portrait")) {
    const original = page.viewportSize()!;
    for (const [profile, orientation] of [["iPhone 13", "portrait"], ["iPhone 13 landscape", "landscape"]] as const) {
      await page.setViewportSize(devices[profile].viewport);
      await assertNoOverflow(page);
      await frameWorkAndKeypad(page, ru);
      await page.screenshot({ path: info.outputPath(`816-final-entry-iphone-13-${orientation}-ru.png`) });
    }
    await page.setViewportSize({ width: 320, height: 568 });
    await assertNoOverflow(page);
    await frameWorkAndKeypad(page, ru);
    await page.screenshot({ path: info.outputPath("816-final-entry-320-dark-ru.png") });
    const widerFont = await page.addStyleTag({ content: ":root { font-family: Verdana, 'DejaVu Sans', sans-serif; }" });
    await assertNoOverflow(page);
    const header = page.getByRole("banner");
    const headerButton = await bounds(header.getByRole("button", { name: ru.parentMode }));
    const headerBounds = await bounds(header);
    expect(headerButton.x + headerButton.width).toBeLessThanOrEqual(headerBounds.x + headerBounds.width);
    await header.screenshot({ path: info.outputPath("816-header-320-wide-font-ru.png") });
    const notes = page.getByText(ru.divisionMarks, { exact: true });
    await notes.click();
    await expect(button(page, "Пометка в разряде «единицы»")).toBeVisible();
    await assertNoOverflow(page);
    await notes.click();
    await frameWorkAndKeypad(page, ru);
    await widerFont.evaluate((style) => { style.parentNode?.removeChild(style); });
    await page.setViewportSize({ width: 568, height: 320 });
    await assertNoOverflow(page);
    await frameWorkAndKeypad(page, ru);
    await page.screenshot({ path: info.outputPath("816-final-entry-568x320-dark-ru.png") });
    await page.setViewportSize(original);
  }
  await enterStep(page, ["4", "16", "0"], ru);
  await expect(status(page)).toHaveText(ru.correct);
  await expect(quotient(page, ru)).toHaveText("204");
  await hidden(page, true);
  await expect(page.getByRole("heading", { name: ru.paused })).toBeVisible();
  await hidden(page, false);
  await button(page, ru.resumeLearning).click();
  await expect(quotient(page, ru)).toHaveText("204");
  await expect(guide(page)).toHaveCount(0);
  await assertNoOverflow(page);
  await page.screenshot({ path: info.outputPath("816-complete-dark-ru.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "light" });
  await button(page, ru.spanish).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.screenshot({ path: info.outputPath("816-complete-light-es.png"), fullPage: true });
  const { open, checks } = await divisionState(page);
  expect(open!.session.draft?.phase).toBe("correct");
  expect(checks.map(({ input, hintShown }) => [input.quotient, input.product, input.remainder, hintShown])).toEqual([
    [2, "8", "0", false], [0, "0", "1", false], [4, "16", "0", false],
  ]);
  expect(summarizeDivisionExamples(open!.session.examples)).toMatchObject({ solved: 1, firstPass: 1, independent: 1 });
  await button(page, es.viewSummary).click();
  await expect(page.getByRole("heading", { name: es.columnComplete })).toBeVisible();
});

test("a full restore in a second tab invalidates live final feedback before it can advance", async ({ page, context }) => {
  await page.clock.install();
  await importDivisionFixture(page, "156/3");
  await chooseDivision(page);
  await hidden(page, false);
  const other = await context.newPage();
  await other.goto("./");
  await openParent(other, "settings");
  await selectBlock(page, 15).press("Enter");
  await enterStep(page, ["5", "15", "0"]);
  await bring(page, "6");
  await enterStep(page, ["2", "6", "0"]);
  await expect(status(page)).toHaveText(es.correct);
  await restoreDivisionFixture(other, divisionFixture("648/3"));
  await expect(page.getByRole("alert")).toHaveText(es.divisionStale);
  const restored = await divisionState(page);
  expect(restored.open?.owner).toBeNull();
  expect(restored.checks).toEqual([]);
  await page.clock.fastForward(5000);
  expect(await divisionState(page)).toEqual(restored);
  await button(page, es.retryLoad).click();
  await expect(page.getByRole("heading", { name: es.paused })).toBeVisible();
  expect(await divisionState(page)).toEqual(restored);
  await button(page, es.resumeLearning).click();
  await expect(notebook(page)).toHaveAccessibleName("648 dividido entre 3");
});

test("840 / 4 requires the final zero and can record a helped first-pass solution", async ({ page }) => {
  await importDivisionFixture(page, "840/4");
  await chooseDivision(page);
  await enterStep(page, ["2", "8", "0"]);
  await bring(page, "4");
  await button(page, es.columnHint).click();
  const help = page.getByRole("region", { name: es.columnExplanation });
  await expect(help.getByText("4 − 4 = 0")).toBeVisible();
  await expect(help.locator("p")).toHaveCount(3);
  expect((await divisionState(page)).open?.session.examples.at(-1)?.hintShown).toBe(true);
  await expect(field(page, es.divisionProduct)).toHaveText("");
  await button(page, es.columnHideHint).click();
  await enterStep(page, ["1", "4", "0"]);
  await bring(page, "0");
  await expect(field(page, es.divisionQuotient)).toHaveText("");
  await expect(button(page, es.confirm)).toBeDisabled();
  await enterStep(page, ["0", "0", "0"]);
  await expect(status(page)).toHaveText(es.correct);
  await expect(quotient(page)).toHaveText("210");
  expect(summarizeDivisionExamples((await divisionState(page)).open!.session.examples)).toMatchObject({
    solved: 1, firstPass: 1, independent: 0, helped: 1, corrected: 0,
  });
});

test("100 / 4 freezes a wrong prefix, then replaces 6 with 5 without retyping 20 or 0", async ({ page }) => {
  await importDivisionFixture(page, "100/4");
  await chooseDivision(page);
  await enterStep(page, ["2", "8", "2"]);
  await expect(status(page)).toHaveText("Revisa este campo · primer grupo de cifras");
  await expect(selectBlock(page, 10)).toBeDisabled();
  await button(page, es.columnRetry).click();
  await expect(selectBlock(page, 1)).toBeFocused();
  await expect(status(page)).toHaveText(es.divisionChooseBlock);
  await expect(button(page, es.confirm)).toBeDisabled();
  await selectBlock(page, 10).press("Enter");
  await expect(status(page)).toHaveText(es.divisionEnterStep);
  await expect(button(page, es.confirm)).toBeEnabled();
  await expect(field(page, es.divisionProduct)).toHaveText("8");
  await expect(field(page, es.divisionRemainder)).toHaveText("2");
  await button(page, es.confirm).click();
  await bring(page, "0");
  await enterStep(page, ["6", "20", "0"]);
  await expect(status(page)).toHaveText("Revisa este campo · Cociente");
  await button(page, es.columnRetry).click();
  await expect(field(page, es.divisionQuotient)).toBeFocused();
  await page.keyboard.press("5");
  await expect(field(page, es.divisionProduct)).toHaveText("20");
  await expect(field(page, es.divisionRemainder)).toHaveText("0");
  await page.keyboard.press("Enter");
  await expect(status(page)).toHaveText(es.correct);
  await expect(quotient(page)).toHaveText("25");
  const { open, checks } = await divisionState(page);
  expect(checks.map(({ firstMismatch }) => firstMismatch)).toEqual(["firstBlock", null, "quotient", null]);
  expect(summarizeDivisionExamples(open!.session.examples)).toMatchObject({ solved: 1, corrected: 1, helped: 0, independent: 0 });
});
