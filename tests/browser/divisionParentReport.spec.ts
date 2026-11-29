import { devices, expect, test, type Page } from "@playwright/test";
import es from "../../src/locales/es.json" with { type: "json" };
import ru from "../../src/locales/ru.json" with { type: "json" };
import type { FullBackup } from "../../src/database/backup";
import { restoreDivisionFixture } from "../support/divisionFixtures";
import { divisionProofBackup, divisionReportDate, mixedDivisionReportBackup, reportHour } from "../support/divisionReportFixtures";
import { measureContrast } from "../support/contrast";
import { nativeSnapshot } from "../support/nativeSnapshot";
import { button, notebook } from "../support/divisionControls";
import { goParent, openParent } from "../support/parentMode";

const reportHash = "#parent/column-division-report";
const sessions = (page: Page) => page.locator(".column-history-session");
const feature = (page: Page, name: string) => page.locator(".column-report-disclosures > details").filter({
  has: page.locator("summary").filter({ hasText: name }),
});
const operation = (page: Page, name: string) => page.getByRole("navigation", { name: es.columnChooseOperation })
  .getByRole("link", { name, exact: true });
const notebookModule = (page: Page) => page.getByRole("link", { name: es.columnTitle, exact: true });
const tablesModule = (page: Page) => page.getByRole("link", { name: es.childTables, exact: true });
const exerciseAt = (page: Page, hour: number) => sessions(page).filter({
  has: page.locator(`time[datetime="${new Date(divisionReportDate + hour * reportHour).toISOString()}"]`),
});

async function importReport(page: Page, backup: FullBackup) {
  await page.goto("./");
  await openParent(page, "settings");
  await restoreDivisionFixture(page, backup);
}

async function showDivisionReport(page: Page) {
  await notebookModule(page).click();
  await operation(page, es.divisionTitle).click();
  await expect(page.getByRole("heading", { name: es.divisionReportHeading })).toBeVisible();
}

async function fits(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test("guards division reports and returns to the exact child route", async ({ page }) => {
  const main = page.getByRole("main");
  const shell = page.locator(".app-shell");
  await page.goto("./#column-division-report");
  await expect(shell).toHaveAttribute("data-mode", "child");
  await expect(main.getByRole("heading", { name: es.divisionReportHeading })).toHaveCount(0);
  await expect(page.getByRole("link", { name: es.divisionTitle, exact: true })).toHaveCount(0);
  await button(page, es.parentMode).click();
  const pin = page.getByRole("dialog");
  await expect(pin.getByLabel(es.parentPin)).toBeFocused();
  await pin.getByLabel(es.parentPin).fill("9999");
  await pin.getByRole("button", { name: es.parentEnter, exact: true }).click();
  await expect(pin.getByRole("alert")).toHaveText(es.pinWrong);
  await pin.getByRole("button", { name: es.cancel, exact: true }).click();
  await expect(button(page, es.parentMode)).toBeFocused();
  await expect(main.getByRole("heading", { name: es.divisionReportHeading })).toHaveCount(0);
  await openParent(page);
  await expect(page).toHaveURL(new RegExp(reportHash + "$"));
  await expect(main.getByRole("heading", { name: es.divisionReportHeading })).toBeVisible();
  await expect(main.getByText(es.divisionNoKnownResults)).toBeVisible();
  await expect(main).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(tablesModule(page)).toBeFocused();
  await expect(tablesModule(page)).toHaveCSS("outline-style", "solid");
  await page.reload();
  await expect(shell).toHaveAttribute("data-mode", "child");
  await expect(main.getByRole("heading", { name: es.divisionReportHeading })).toHaveCount(0);
  await openParent(page);
  await tablesModule(page).click();
  await expect(shell).toHaveAttribute("data-screen", "home");
  await goParent(page, "settings");
  const backup = mixedDivisionReportBackup({ openMiss: true });
  await restoreDivisionFixture(page, backup);
  await button(page, es.childMode).click();
  await page.goto("./#column-division");
  await expect(button(page, es.resumeLearning)).toBeVisible();
  const before = await nativeSnapshot(page);
  await page.evaluate((hash) => { location.hash = hash; }, reportHash);
  await expect(main.getByRole("heading", { name: es.divisionReportHeading })).toHaveCount(0);
  await openParent(page);
  const totals = page.getByRole("region", { name: es.practiceTotals });
  await expect(totals).toContainText(es.divisionFirstOutcomeCounts.replace("{known}", "6").replace("{miss}", "4"));
  await expect(totals.locator(".division-outcome-counts dd")).toHaveText(["1", "0", "1", "1"]);
  await operation(page, es.columnAddition).press("Enter");
  await expect(shell).toHaveAttribute("data-screen", "column-addition-report");
  await operation(page, es.columnSubtraction).press("Enter");
  await expect(shell).toHaveAttribute("data-screen", "column-subtraction-report");
  await page.goBack();
  await expect(shell).toHaveAttribute("data-screen", "column-addition-report");
  await operation(page, es.divisionTitle).press("Enter");
  await expect(operation(page, es.divisionTitle)).toHaveAttribute("aria-current", "page");
  await tablesModule(page).click();
  await expect(shell).toHaveAttribute("data-screen", "home");
  await goParent(page, "results");
  await expect(main.getByRole("heading", { name: es.analytics })).toBeVisible();
  expect(await nativeSnapshot(page)).toEqual(before);
  await button(page, es.childMode).click();
  await expect(page).toHaveURL(/#column-division$/);
  await button(page, es.resumeLearning).click();
  const { dividend, divisor } = backup.tables.divisionSessions.at(-1)!.examples[0]!.selection.exercise;
  await expect(notebook(page)).toHaveAccessibleName(es.divisionProblem.replace("{dividend}", String(dividend)).replace("{divisor}", String(divisor)));
  await expect(page.getByText(es.divisionMismatch.replace("{field}", es.divisionFirstBlock))).toBeVisible();
});

test("shows example totals, timing and check history in both locales and themes", async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await importReport(page, mixedDivisionReportBackup());
  await showDivisionReport(page);
  const totals = page.getByRole("region", { name: es.practiceTotals });
  await expect(totals.locator(".division-report-counts dd")).toHaveText(["6", "3", "40 % (2 de 5)", "1", "1", "2"]);
  await expect(totals.locator(".division-outcome-counts dd")).toHaveText(["1", "1", "1", "1"]);
  await expect(totals).toContainText(es.divisionFirstOutcomeCounts.replace("{known}", "5").replace("{miss}", "3"));
  const counting = totals.getByText(es.columnCountingTitle, { exact: true });
  await counting.press("Enter");
  await expect(totals.getByText(es.divisionCountingHelp)).toBeVisible();
  await counting.press("Enter");
  for (const name of [es.columnAddition, es.columnSubtraction, es.divisionTitle]) {
    const link = operation(page, name);
    const { width, height } = (await link.boundingBox())!;
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
  }
  await measureContrast(operation(page, es.divisionTitle), "Selected division, light", 4.5);
  await fits(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath("division-report-light-es.png") });

  const features = page.getByRole("region", { name: es.divisionReportFeatures });
  await expect(features.locator(".column-report-disclosures > details > summary")).toHaveCount(5);
  await feature(page, es.divisionOneDigitStart).locator(":scope > summary").press("Enter");
  await expect(features.getByText(es.columnRecentMisses.split("{count}")[0]!, { exact: false })).toBeVisible();
  await expect(features.locator(".division-field-observations li").first()).toBeVisible();

  const timing = page.locator(".column-timing");
  await expect(timing.locator("dl")).toHaveCount(0);
  await timing.locator(":scope > summary").press("Enter");
  await expect(timing.locator("dl")).toContainText(es.divisionTimingSample.replace("{time}", "1,3 s").replace("{count}", "1"));
  const mixed = exerciseAt(page, 0);
  await expect(mixed.locator(".column-history-examples")).toHaveCount(0);
  await mixed.locator(":scope > summary").press("Enter");
  const examples = mixed.locator(".column-history-examples > li");
  await expect(examples).toHaveCount(4);
  await expect(mixed.locator(".division-session-time")).toHaveText("Tiempo activo: 8,1 s");
  await expect(examples.nth(1)).toContainText(es.divisionFirstPass);
  await expect(examples.nth(1)).toContainText(es.divisionHintOpened);
  await expect(examples.nth(1)).not.toContainText(es.divisionIndependent);
  const corrected = examples.nth(2);
  const recorded = corrected.locator(".column-history-checks > li");
  await expect(corrected).toContainText(es.divisionCorrectedSolve);
  await expect(recorded.nth(0)).toContainText(es.divisionCheckMismatch.replace("{field}", es.divisionProduct));
  await expect(recorded.nth(0)).toContainText(es.columnNoHelpAtCheck);
  await expect(recorded.nth(0)).toContainText("Producto · 21");
  await expect(recorded.nth(1)).toContainText(es.divisionHistoryHint.replace("{step}", "1"));
  await expect(recorded.nth(2)).toContainText(es.divisionHistoryRetry.replace("{step}", "1"));
  await expect(recorded.nth(3)).toContainText(es.columnHelpAtCheck);
  await expect(recorded.nth(3)).toContainText("Producto · 20");
  await expect(recorded.nth(3)).toContainText(es.divisionPhaseBringDown);
  await expect(examples.nth(3)).toContainText(es.columnStatusSkipped);
  await expect(examples.nth(3)).toContainText(es.divisionFirstMiss);
  const ended = exerciseAt(page, 1);
  await ended.locator(":scope > summary").press("Enter");
  await expect(ended).toContainText(es.divisionExampleEnded);
  await expect(ended).toContainText(es.divisionFirstMiss);
  const open = exerciseAt(page, 2);
  await open.locator(":scope > summary").press("Enter");
  await expect(open).toContainText(es.divisionFirstUnknown);
  await expect(open).toContainText(es.divisionPhaseBringDown);
  await expect(open.locator(".division-history-check")).toHaveCount(1);
  await expect(open.getByText(es.columnLastDraft)).toHaveCount(0);
  await open.screenshot({ path: info.outputPath("division-history-partial-light-es.png") });

  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByRole("button", { name: ru.russian, exact: true }).first().click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.getByRole("heading", { name: ru.divisionReportHeading })).toBeVisible();
  await expect(page.getByRole("region", { name: ru.practiceTotals }).locator(".division-report-counts dd"))
    .toHaveText(["6", "3", "40 % (2 из 5)", "1", "1", "2"]);
  await expect(corrected).toContainText(ru.divisionCorrectedSolve);
  await measureContrast(recorded.nth(0).locator("span").first(), "Check details, dark", 4.5);
  await page.evaluate(() => window.scrollTo(0, 0));
  await fits(page);
  await page.screenshot({ path: info.outputPath("division-report-dark-ru.png") });
  await corrected.screenshot({ path: info.outputPath("division-history-corrected-help-dark-ru.png") });

  if (info.project.name.endsWith("phone-portrait")) {
    await page.setViewportSize(devices["iPhone 13"]!.viewport);
    await fits(page);
    await page.setViewportSize(devices["iPhone 13 landscape"]!.viewport);
    await fits(page);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addStyleTag({ content: "body, button { font-family: Verdana, sans-serif !important; }" });
    const header = (await page.locator(".app-header").boundingBox())!;
    const mode = (await button(page, ru.childMode).boundingBox())!;
    expect(mode.x + mode.width).toBeLessThanOrEqual(header.x + header.width + 0.5);
    const operations = page.getByRole("navigation", { name: ru.columnChooseOperation });
    for (const label of [ru.columnAddition, ru.columnSubtraction, ru.divisionTitle]) {
      const link = operations.getByRole("link", { name: label, exact: true });
      expect(await link.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getClientRects().length;
      })).toBe(1);
      const { width, height } = (await link.boundingBox())!;
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    }
    await fits(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("division-report-320-dark-ru.png") });
  }
});

test("opens dated proof on demand, pages through sessions and retains earlier proof after a miss", async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await importReport(page, divisionProofBackup({ regress: false }));
  await showDivisionReport(page);
  const starting = feature(page, es.divisionOneDigitStart);
  await expect(starting).toContainText(es.columnVerified);
  await expect(starting.locator(".division-review-proof")).toHaveCount(0);
  await starting.locator(":scope > summary").press("Enter");
  const current = starting.locator(".division-review-proof");
  await expect(current).toBeVisible();
  await expect(current).not.toContainText("73 h");
  await current.locator("summary").press("Enter");
  await expect(current).toContainText("73 h");
  await expect(current).toContainText("2 oct");
  await expect(current).toContainText("3 oct");
  await expect(current).toContainText("6 oct");
  await page.getByRole("region", { name: es.divisionReportFeatures }).screenshot({ path: info.outputPath("division-current-proof-light-es.png") });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByRole("button", { name: ru.russian, exact: true }).first().click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  const currentRussian = feature(page, ru.divisionOneDigitStart);
  await expect(currentRussian).toContainText("73 ч");
  await expect(currentRussian).not.toContainText("г..");
  await currentRussian.screenshot({ path: info.outputPath("division-current-proof-dark-ru.png") });
  await page.getByRole("button", { name: es.spanish, exact: true }).first().click();
  await expect(current).toContainText("73 h");
  await page.emulateMedia({ colorScheme: "light" });

  await expect(sessions(page)).toHaveCount(8);
  await button(page, es.columnOlderSessions).press("Enter");
  await expect(page.getByRole("heading", { name: es.sessionHistory })).toBeFocused();
  await expect(sessions(page)).toHaveCount(1);
  await button(page, es.columnNewerSessions).press("Enter");
  await expect(sessions(page)).toHaveCount(8);
  await tablesModule(page).click();
  await expect(page.locator(".app-shell")).toHaveAttribute("data-screen", "home");
  await goParent(page, "settings");
  await restoreDivisionFixture(page, divisionProofBackup());
  await showDivisionReport(page);
  await expect(starting).toContainText(es.columnNoProof);
  await starting.locator(":scope > summary").press("Enter");
  await expect(starting).toContainText(es.divisionFirstBlock);
  await expect(starting.locator(".division-review-proof")).toHaveCount(0);
  const review = exerciseAt(page, 50);
  await review.locator(":scope > summary").press("Enter");
  await expect(review).toContainText(es.divisionFreshPair);
  const historical = review.locator(".division-review-proof");
  await expect(historical).not.toContainText(es.divisionHistoricalNote);
  await historical.locator(":scope > summary").press("Enter");
  await expect(historical).toContainText(es.divisionHistoricalNote);
  await expect(historical).toContainText("25 h antes");
  await expect(historical).toContainText("1 oct");
  await expect(historical).toContainText("2 oct");
  await fits(page);
  await historical.screenshot({ path: info.outputPath("division-historical-proof-after-miss-light-es.png") });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByRole("button", { name: ru.russian, exact: true }).first().click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(historical).toContainText(ru.divisionHistoricalNote);
  await expect(historical).toContainText("25 ч");
  await expect(historical).not.toContainText("г..");
  await fits(page);
  await historical.screenshot({ path: info.outputPath("division-historical-proof-after-miss-dark-ru.png") });
});
