import { expect, type Page } from "@playwright/test";
import es from "../../src/locales/es.json" with { type: "json" };
import ru from "../../src/locales/ru.json" with { type: "json" };

export type Locale = typeof es | typeof ru;
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const notebook = (page: Page) => page.getByRole("group", { name: /^\d{3} (dividido entre|разделить на) \d$/ });
export const field = (page: Page, label: string) => notebook(page).getByRole("button", { name: new RegExp(`^${label} · `) });
export const status = (page: Page) => page.getByRole("status");

export async function chooseDivision(page: Page, locale: Locale = es) {
  await page.getByRole("link", { name: new RegExp(`^${locale.columnTitle}`) }).click();
  await page.getByRole("button", { name: new RegExp(`^${locale.divisionTitle}`) }).click();
  await expect(notebook(page)).toBeVisible();
}

export async function enterStep(
  page: Page, [q, p, r]: [string, string, string], locale: Locale = es, touch = false,
) {
  const keys = page.getByRole("group", { name: locale.keypad });
  const quotient = field(page, locale.divisionQuotient);
  const remainder = field(page, locale.divisionRemainder);
  if (touch) {
    await quotient.tap();
    for (const digit of q + p) await keys.getByRole("button", { name: digit, exact: true }).tap();
    await remainder.tap();
    for (const digit of r) await keys.getByRole("button", { name: digit, exact: true }).tap();
    await button(page, locale.confirm).tap();
  } else {
    await quotient.focus();
    for (const digit of q + p) await page.keyboard.press(digit);
    await remainder.focus();
    for (const digit of r) await page.keyboard.press(digit);
    await page.keyboard.press("Enter");
  }
}

export async function bring(page: Page, digit: string, locale: Locale = es, touch = false) {
  const control = notebook(page).getByRole("button", { name: new RegExp(`^${locale.divisionBringDigit.split("{digit}")[0]}${digit} `) });
  await expect(control).toBeEnabled();
  if (touch) await control.tap();
  else await control.press("Enter");
}
