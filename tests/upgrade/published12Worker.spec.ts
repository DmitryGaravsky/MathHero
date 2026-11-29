import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import release from "../../package.json" with { type: "json" };
import type { DivisionSessionRow } from "../../src/database/db";
import { divisionDigits, divisionWork } from "../../src/engine/division/arithmetic";
import es from "../../src/locales/es.json" with { type: "json" };
import { bring, button, chooseDivision, enterStep, field, notebook } from "../support/divisionControls";
import { nativeSnapshot, rows } from "../support/nativeSnapshot";
import { openParent } from "../support/parentMode";
import { expectEmptyDivisionStores } from "./databaseStores";
import { downloadBackup, expectOldDrafts, populatePublished12, serve } from "./published12Data";

const base = "http://127.0.0.1:4175";
const scope = "/MathHero/";
const oldCache = "math-hero:/MathHero/:d8377b92265b069a569b";
const publishedWorkerHash = "c5a74c317d8f43ddf06dca85def7da303060902371297d80638c776efcad2b23";
const appVersion = (page: Page) => page.locator('meta[name="application-version"]');
const entry = (page: Page) => page.locator('script[type="module"][src]');
const appCaches = (page: Page) => page.evaluate(async () =>
  (await caches.keys()).filter((name) => name.startsWith("math-hero:/MathHero/:")).sort());
const waiting = (page: Page) => page.evaluate(async () =>
  (await navigator.serviceWorker.getRegistration())?.waiting?.state);
const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const divisionStores = async (page: Page) =>
  (await nativeSnapshot(page)).stores.filter(({ name }) => name.startsWith("division"));

async function expectController(page: Page) {
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL))
    .toBe(base + scope + "sw.js");
}

test("published 1.2 updates after both clients close, preserves data and runs division offline", async ({
  page, context, request,
}, info) => {
  await serve(request, "published12");
  // Compare against the public worker retrieved on 29 November 2026.
  const oldWorker = await request.get(base + scope + "sw.js");
  expect(oldWorker.ok()).toBe(true);
  expect(sha256(await oldWorker.body())).toBe(publishedWorkerHash);
  const saved = await populatePublished12(page, info);
  await expectController(page);
  const oldEntry = await entry(page).getAttribute("src");
  expect(await appCaches(page)).toEqual([oldCache]);

  const other = await context.newPage();
  await other.goto("./#parent/settings");
  await expectController(other);
  await openParent(other, undefined, "4321");

  await serve(request, "candidate");
  const workerResponse = await request.get(base + scope + "sw.js");
  expect(workerResponse.ok()).toBe(true);
  const worker = await workerResponse.text();
  const cache = worker.match(/^const CACHE = "(math-hero:\/MathHero\/:[a-f0-9]{20})";$/m)![1]!;
  const files = JSON.parse(worker.match(/^const FILES = (\[.+\]);$/m)![1]!) as string[];
  expect(cache).not.toBe(oldCache);
  const expectedAssets = Object.fromEntries(await Promise.all(files.map(async (file) => {
    const response = await request.get(base + file);
    expect(response.ok()).toBe(true);
    return [file, sha256(await response.body())];
  })));

  await other.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
  await expect.poll(() => waiting(other)).toBe("installed");
  await expect(other.getByTestId("offline-status")).toContainText("actualización preparada");
  expect(await appCaches(other)).toEqual([oldCache, cache].sort());
  await other.reload();
  await openParent(other, undefined, "4321");
  for (const client of [page, other]) {
    await expect(appVersion(client)).toHaveAttribute("content", "1.2.0");
    await expect(entry(client)).toHaveAttribute("src", oldEntry!);
    await expectController(client);
    expect(await nativeSnapshot(client)).toEqual(saved.old);
  }

  // The same-origin observer is outside the scope and cannot delay activation.
  const observer = await context.newPage();
  await observer.goto(base + "/__test/observer");
  expect(await observer.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
  await page.close();
  expect(await waiting(other)).toBe("installed");
  await expect(appVersion(other)).toHaveAttribute("content", "1.2.0");
  await expect(entry(other)).toHaveAttribute("src", oldEntry!);
  expect(await nativeSnapshot(other)).toEqual(saved.old);
  await other.close();
  await expect.poll(() => appCaches(observer)).toEqual([cache]);
  await expect.poll(() => observer.evaluate(async (path) => {
    const registration = await navigator.serviceWorker.getRegistration(path);
    return { active: registration?.active?.state, waiting: !!registration?.waiting };
  }, scope)).toEqual({ active: "activated", waiting: false });
  await observer.close();

  await context.setOffline(true);
  const candidate = await context.newPage();
  await candidate.goto("./");
  await expect(appVersion(candidate)).toHaveAttribute("content", release.version);
  await expectController(candidate);
  await expect(candidate.locator("html")).toHaveCSS("color-scheme", "dark");
  expect(expectEmptyDivisionStores(await nativeSnapshot(candidate))).toEqual(saved.old.stores);
  const script = await entry(candidate).getAttribute("src");
  const style = await candidate.locator('link[rel="stylesheet"]').getAttribute("href");
  expect(script).not.toBe(oldEntry);
  expect(files).toEqual(expect.arrayContaining([script, style]));
  const cachedAssets = await candidate.evaluate(async (name) => {
    const candidateCache = await caches.open(name);
    return Object.fromEntries(await Promise.all((await candidateCache.keys()).map(async (key) => {
      const asset = (await candidateCache.match(key))!;
      const sha = await crypto.subtle.digest("SHA-256", await asset.arrayBuffer());
      return [new URL(key.url).pathname, Array.from(new Uint8Array(sha), (byte) => byte.toString(16).padStart(2, "0")).join("")];
    })));
  }, cache);
  expect(cachedAssets).toEqual(expectedAssets);

  await chooseDivision(candidate);
  const problem = (await notebook(candidate).getAttribute("aria-label"))!;
  const [dividend, divisor] = problem.match(/\d+/g)!.map(Number);
  const exercise = { dividend: dividend!, divisor: divisor! };
  const { firstBlock, steps: [first, second] } = divisionWork(exercise);
  if (firstBlock === 2) {
    await button(candidate, es.divisionSelectBlock.replace("{block}", String(Math.floor(exercise.dividend / 10)))).click();
  }
  await enterStep(candidate, [String(first!.quotient), String(first!.product), String(first!.remainder)]);
  const broughtDigit = String(divisionDigits(exercise)[second!.place]);
  await bring(candidate, broughtDigit);
  await candidate.locator(".division-notes summary").click();
  const markLabel = es.divisionMark.replace("{place}", es.divisionTens);
  await button(candidate, markLabel).click();
  await field(candidate, es.divisionQuotient).focus();
  await candidate.keyboard.press(String(second!.quotient));
  await button(candidate, es.pause).click();
  await expect(candidate.getByRole("heading", { name: es.paused })).toBeVisible();
  const divisionBefore = await divisionStores(candidate);
  const [draft] = rows<DivisionSessionRow>(await nativeSnapshot(candidate), "divisionSessions");
  expect(draft).toMatchObject({
    owner: null,
    session: { draft: { phase: "answering", broughtDown: second!.place, passed: [expect.anything()],
      input: { quotient: second!.quotient, activeField: "product", marks: [false, true, false] } } },
  });
  await candidate.close();

  const reopened = await context.newPage();
  await reopened.goto("./#column-division");
  await expect(reopened.getByRole("heading", { name: es.paused })).toBeVisible();
  expect(await divisionStores(reopened)).toEqual(divisionBefore);
  await button(reopened, es.resumeLearning).click();
  await expect(notebook(reopened)).toHaveAccessibleName(problem);
  await expect(notebook(reopened).getByRole("img", { name: `Cifra bajada · ${broughtDigit}` })).toBeVisible();
  await expect(notebook(reopened).getByRole("img", { name: markLabel })).toBeVisible();
  await expect(field(reopened, es.divisionQuotient)).toHaveText(String(second!.quotient));
  await expect(field(reopened, es.divisionProduct)).toBeFocused();
  await button(reopened, es.pause).click();
  await expect(reopened.getByRole("heading", { name: es.paused })).toBeVisible();

  await openParent(reopened, "settings", "4321");
  const theme = reopened.getByRole("combobox", { name: es.theme });
  await expect(theme).toHaveValue("dark");
  const { backup: exported } = await downloadBackup(reopened, info, "offline-candidate-v4.json");
  expect(exported).toMatchObject({ version: 4, databaseVersion: 6 });
  if (exported.version !== 4) throw new Error("Missing v4 export");
  const { divisionSessions, divisionChecks, divisionJournal, divisionProgress } = exported.tables;
  expect(divisionSessions).toHaveLength(1);
  expect(divisionChecks).toHaveLength(1);
  expect(divisionJournal.map(({ type }) => type)).toEqual(["start", "check", "bring-down"]);
  expect(exported.tables).toEqual({ ...saved.backup.tables, divisionSessions, divisionChecks, divisionJournal, divisionProgress });

  const beforeRestore = await divisionStores(reopened);
  await theme.selectOption("light");
  await expect(reopened.locator("html")).toHaveCSS("color-scheme", "light");
  await reopened.locator('input[type="file"]').setInputFiles(saved.path);
  const dialog = reopened.getByRole("dialog");
  await expect(dialog).toContainText(es.replaceColumnWarning);
  await dialog.getByRole("button", { name: es.confirmRestore, exact: true }).click();
  await expect(reopened.getByRole("status")).toContainText(es.backupRestored);
  await expect(theme).toHaveValue("dark");
  expect(await divisionStores(reopened)).toEqual(beforeRestore);
  expect(rows(await nativeSnapshot(reopened), "parentGate")).toEqual(rows(saved.old, "parentGate"));
  const { backup: restored } = await downloadBackup(reopened, info, "offline-restored-v4.json");
  expect(restored.tables).toEqual(exported.tables);
  await expectOldDrafts(reopened, saved);
});
