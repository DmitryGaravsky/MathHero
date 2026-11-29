import { expect, type Page } from "@playwright/test";
import type { FullBackup } from "../../src/database/backup";
import { divisionPairId, divisionWork } from "../../src/engine/division/arithmetic";
import { blankDivisionInput } from "../../src/engine/division/draft";
import { replayDivisionJournal } from "../../src/engine/division/replay";
import type { DivisionJournalEntry } from "../../src/engine/division/session";
import es from "../../src/locales/es.json" with { type: "json" };
import { openParent } from "./parentMode";

const seeds = {
  "648/3": [593, 0], "156/3": [1187, 1], "816/4": [1422, 3], "840/4": [55, 2], "100/4": [107, 1],
} as const;

export function divisionFixture(pair: keyof typeof seeds): FullBackup {
  const [seed, ordinal] = seeds[pair];
  const at = Date.UTC(2026, 9, 1, 12);
  const sessionId = "division-child-example";
  const divisionJournal: DivisionJournalEntry[] = [
    { type: "start", sequence: 1, at, sessionId, policyVersion: 1, seed, timeZone: "UTC" },
  ];
  for (let index = 0; index < ordinal; index++) {
    divisionJournal.push({ type: "skip", sequence: index + 2, at, sessionId, input: blankDivisionInput(), activeMs: 0 });
  }
  const replay = replayDivisionJournal(divisionJournal);
  const session = replay.sessions.get(sessionId)!;
  expect(divisionPairId(session.examples.at(-1)!.selection.exercise)).toBe(pair);
  return {
    format: "math-hero-backup", version: 4, databaseVersion: 6, exportedAt: at,
    tables: {
      sessions: [], attempts: [], progress: [], settings: [], journal: [], rewards: [], rewardState: [],
      columnSessions: [], columnAttempts: [], columnProgress: [], columnJournal: [],
      divisionSessions: [session], divisionChecks: replay.checks, divisionJournal, divisionProgress: [...replay.progress.values()],
    },
  };
}

export async function restoreDivisionFixture(page: Page, backup: FullBackup) {
  await page.locator('input[type="file"]').setInputFiles({
    name: "division-example.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page.getByRole("dialog").getByRole("button", { name: es.confirmRestore }).click();
  await expect(page.getByRole("status")).toHaveText(es.backupRestored);
}

export async function importDivisionFixture(page: Page, pair: keyof typeof seeds) {
  await page.goto("./");
  await openParent(page, "settings");
  await restoreDivisionFixture(page, divisionFixture(pair));
  await page.getByRole("button", { name: es.childMode }).click();
}

export function divisionWithTwoChecks(at: number) {
  const sessionId = "division-preview";
  const divisionJournal: DivisionJournalEntry[] = [
    { type: "start", sequence: 1, at, sessionId, policyVersion: 1, seed: 593, timeZone: "Europe/Paris" },
  ];
  const session = replayDivisionJournal(divisionJournal).sessions.get(sessionId)!;
  const { steps: [first] } = divisionWork(session.examples[0]!.selection.exercise);
  divisionJournal.push(
    { type: "check", sequence: 2, at, sessionId, activeMs: 60, input: {
      ...blankDivisionInput(), quotient: first!.quotient, product: String(first!.product), remainder: String(first!.remainder),
    } },
    { type: "bring-down", sequence: 3, at, sessionId, activeMs: 95, place: 1 },
    { type: "check", sequence: 4, at, sessionId, activeMs: 150, input: { ...blankDivisionInput(), quotient: 0 } },
  );
  const replay = replayDivisionJournal(divisionJournal);
  return {
    divisionJournal,
    divisionSessions: [...replay.sessions.values()],
    divisionChecks: replay.checks,
    divisionProgress: [...replay.progress.values()].sort((a, b) => a.feature.localeCompare(b.feature)),
  };
}
