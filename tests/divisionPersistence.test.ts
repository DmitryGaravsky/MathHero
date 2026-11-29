import { afterEach, expect, it, vi } from "vitest";
import { exportBackup, parseBackup, restoreBackup, type ColumnBackup, type FullBackup, type LegacyBackup } from "../src/database/backup";
import { ColumnRepository, StaleColumnSessionError, columnTables } from "../src/database/columnRepository";
import { MathHeroDB } from "../src/database/db";
import {
  DivisionRepository, StaleDivisionSessionError, divisionTables, type DivisionCommand, type DivisionSnapshot,
} from "../src/database/divisionRepository";
import { DivisionSeen } from "../src/database/divisionSeen";
import { divisionPairId, divisionWork } from "../src/engine/division/arithmetic";
import { editDivisionInput, nextDivisionPlace, type DivisionInput } from "../src/engine/division/draft";
import { replayDivisionJournal } from "../src/engine/division/replay";

const at = Date.UTC(2026, 10, 29, 12);
const databases: MathHeroDB[] = [];

afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete();
});

function setup(seed = 593) {
  const db = new MathHeroDB(`division-tests-${crypto.randomUUID()}`);
  databases.push(db);
  let next = 0;
  const repository = new DivisionRepository(db, { now: () => at }, { next: () => seed / 2 ** 32 },
    () => String(++next), () => "Europe/Paris");
  return { db, repository };
}

async function claim(repository: DivisionRepository, owner = "notebook") {
  return repository.claim(await repository.readOpen(), owner);
}

const example = ({ session }: DivisionSnapshot) => session.examples.at(-1)!;
const draft = ({ session }: DivisionSnapshot) => session.draft!;
const capture = (view: DivisionSnapshot) => ({ input: draft(view).input, activeMs: example(view).activeMs });

function correctInput(view: DivisionSnapshot): DivisionInput {
  const { firstBlock, steps } = divisionWork(example(view).selection.exercise);
  const { quotient, product, remainder } = steps[draft(view).passed.length]!;
  return { ...draft(view).input, firstBlock, quotient, product: String(product), remainder: String(remainder) };
}

function check(view: DivisionSnapshot, activeMs: number): DivisionCommand {
  return { type: "check", input: correctInput(view), activeMs };
}

function bringDown(view: DivisionSnapshot, activeMs: number): DivisionCommand {
  return { type: "bring-down", place: nextDivisionPlace(draft(view))!, activeMs };
}

function divisionRows(db: MathHeroDB) {
  return Promise.all(divisionTables(db).map((table) => table.toArray()));
}

function allRows(db: MathHeroDB) {
  return Promise.all(db.tables.map((table) => table.toArray()));
}

it("resumes 816 ÷ 4 from every draft phase, keeping typed zero, edit mode, marks, help and elapsed time", async () => {
  const { db, repository } = setup(1422);
  const otherDB = new MathHeroDB(db.name);
  const other = new DivisionRepository(otherDB, { now: () => at });
  const suspend = async (view: DivisionSnapshot, input = draft(view).input, activeMs = example(view).activeMs) => {
    const saved = await repository.release(view.token, { input, activeMs });
    const backup = await exportBackup(db, at);
    await restoreBackup(parseBackup(JSON.stringify(backup)), true, db);
    const observed = await other.readOpen();
    expect(observed.open).toMatchObject({ session: saved.session, token: { owner: null, revision: 0 } });
    const restored = await other.claim(observed, "resumed");
    expect(restored.session).toEqual(saved.session);
    expect(await exportBackup(db, at)).toEqual(backup);
    return restored;
  };
  try {
    let view = await claim(repository);
    for (let i = 0; i < 3; i++) view = await repository.act(view.token, { type: "skip", ...capture(view) });
    expect(divisionPairId(example(view).selection.exercise)).toBe("816/4");
    view = await repository.act(view.token, check(view, 100));
    view = await suspend(view, draft(view).input, 190);
    expect(draft(view)).toMatchObject({ phase: "bring-down", broughtDown: null, passed: [{ place: 0 }] });
    expect(example(view)).toMatchObject({ activeMs: 190, firstCheck: "pending" });
    await expect(repository.act(view.token, bringDown(view, 189))).rejects.toThrow("checkpoint");

    view = await repository.act(view.token, bringDown(view, 200));
    view = await suspend(view);
    expect(draft(view)).toMatchObject({ phase: "answering", broughtDown: 1, input: { quotient: null, product: "" } });
    const zero = editDivisionInput(draft(view), { type: "digit", digit: 0 });
    view = await repository.checkpoint(view.token, zero, 220);
    const marked = editDivisionInput(draft(view), { type: "mark", place: 1 });
    view = await suspend(view, marked, 242);
    expect(draft(view).input).toMatchObject({ quotient: 0, product: "", activeField: "product", marks: [false, true, false] });

    const product = editDivisionInput(draft(view), { type: "digit", digit: 0 });
    view = await suspend(view, product, 260);
    expect(draft(view).input).toMatchObject({ product: "0", remainder: "", appendDigit: true, activeField: "product" });
    expect(editDivisionInput(draft(view), { type: "digit", digit: 0 }).product).toBe("00");
    const replace = editDivisionInput(draft(view), { type: "select-field", field: "product" });
    view = await suspend(view, replace, 280);
    expect(draft(view).input.appendDigit).toBe(false);
    expect(editDivisionInput(draft(view), { type: "digit", digit: 1 }).product).toBe("1");

    view = await repository.act(view.token, { type: "hint", ...capture(view) });
    view = await repository.act(view.token, { type: "check", input: draft(view).input, activeMs: 340 });
    view = await suspend(view);
    expect(draft(view)).toMatchObject({ phase: "incorrect", feedback: "remainder", checksInRow: 1 });
    expect(example(view)).toMatchObject({ hintShown: true, activeMs: 340, firstCheck: "miss" });
    await expect(repository.checkpoint(view.token, draft(view).input, 341)).rejects.toThrow("feedback time");
    view = await repository.act(view.token, { type: "retry" });
    view = await repository.act(view.token, check(view, 400));
    view = await repository.act(view.token, bringDown(view, 420));
    view = await repository.act(view.token, check(view, 510));
    view = await suspend(view);
    expect(draft(view).phase).toBe("correct");
    expect(draft(view).passed.map(({ input }) => input.quotient)).toEqual([2, 0, 4]);
    expect(draft(view).passed[1]?.input.marks).toEqual([false, true, false]);
    expect(example(view)).toMatchObject({ hintShown: true, activeMs: 510, status: "solved" });
    expect((await db.divisionChecks.orderBy("sequence").toArray()).map(({ stepIndex, checkNumber, correct, hintShown }) =>
      [stepIndex, checkNumber, correct, hintShown])).toEqual([
      [0, 1, true, false], [1, 1, false, true], [1, 2, true, true], [2, 1, true, true],
    ]);
    const ended = await repository.act(view.token, { type: "advance" });
    expect(ended.session.end?.reason).toBe("complete");
    expect((await repository.readOpen()).open).toBeNull();
  } finally {
    otherDB.close();
  }
});

it("restores a two-digit first-block selection with an incomplete entry and no journaled help or check", async () => {
  const { db, repository } = setup(107);
  let view = await claim(repository);
  view = await repository.act(view.token, { type: "skip", ...capture(view) });
  expect(divisionPairId(example(view).selection.exercise)).toBe("100/4");
  const selected = editDivisionInput(draft(view), { type: "select-block", width: 2 });
  view = await repository.checkpoint(view.token, selected, 80);
  const edited = editDivisionInput(draft(view), { type: "digit", digit: 2 });
  await repository.release(view.token, { input: edited, activeMs: 120 });
  await restoreBackup(await exportBackup(db, at), true, db);
  view = await claim(repository);
  expect(draft(view)).toMatchObject({
    phase: "answering", broughtDown: null, passed: [],
    input: { firstBlock: 2, quotient: 2, product: "", remainder: "", activeField: "product" },
  });
  expect(example(view)).toMatchObject({ hintShown: false, activeMs: 120, firstCheck: "pending" });
  expect(await db.divisionChecks.count()).toBe(0);
  expect(await db.divisionJournal.count()).toBe(2);
});

it("serializes competing starts and takeovers, and commits a check, bring-down and advance only once", async () => {
  const { db, repository } = setup();
  const otherDB = new MathHeroDB(db.name);
  const other = new DivisionRepository(otherDB, { now: () => at });
  const oneCommit = async (first: Promise<DivisionSnapshot>, second: Promise<DivisionSnapshot>) => {
    const results = await Promise.allSettled([first, second]);
    const winner = results.find((result) => result.status === "fulfilled");
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(results.find(({ status }) => status === "rejected")).toMatchObject({ reason: expect.any(StaleDivisionSessionError) });
    return winner!.value;
  };
  try {
    const [before, competing] = await Promise.all([repository.readOpen(), other.readOpen()]);
    const started = await oneCommit(repository.claim(before, "original"), other.claim(competing, "competing"));
    const [openA, openB] = await Promise.all([repository.readOpen(), other.readOpen()]);
    let view = await oneCommit(repository.claim(openA, "first"), other.claim(openB, "second"));
    expect(view.session).toEqual(started.session);
    await expect(repository.release(started.token)).rejects.toBeInstanceOf(StaleDivisionSessionError);
    const scans = [db.divisionSessions, db.divisionChecks, db.divisionJournal].map((table) => vi.spyOn(table, "toArray"));
    const seen = vi.spyOn(db.divisionSeen, "get");
    const duplicate = (view: DivisionSnapshot, command: DivisionCommand) =>
      oneCommit(repository.act(view.token, command), other.act(view.token, command));
    view = await duplicate(view, check(view, 10));
    await expect(repository.act(view.token, { type: "bring-down", place: 2, activeMs: 20 })).rejects.toThrow("next unused");
    view = await duplicate(view, bringDown(view, 20));
    view = await repository.act(view.token, check(view, 30));
    view = await repository.act(view.token, bringDown(view, 40));
    const feedback = await repository.act(view.token, check(view, 50));
    expect(seen).not.toHaveBeenCalled();
    const next = await duplicate(feedback, { type: "advance" });
    expect(next.session.examples).toHaveLength(2);
    expect(example(next).activeMs).toBe(0);
    await expect(repository.act(feedback.token, { type: "advance" })).rejects.toBeInstanceOf(StaleDivisionSessionError);
    expect(await db.divisionSessions.count()).toBe(1);
    expect(await db.divisionChecks.count()).toBe(3);
    expect(await db.divisionJournal.orderBy("sequence").primaryKeys()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const scan of scans) expect(scan).not.toHaveBeenCalled();
  } finally {
    otherDB.close();
  }
});

it("aborts a paused start or takeover and rolls back partially executed commands", async () => {
  const { db, repository } = setup();
  const empty = await divisionRows(db);
  const before = await repository.readOpen();
  const startPause = new AbortController();
  const insert = db.divisionSessions.add.bind(db.divisionSessions);
  const interruptedStart = vi.spyOn(db.divisionSessions, "add").mockImplementationOnce((...args) => insert(...args).then((key) => {
    startPause.abort();
    return key;
  }));
  await expect(repository.claim(before, "paused", startPause.signal)).rejects.toThrow();
  interruptedStart.mockRestore();
  expect(await divisionRows(db)).toEqual(empty);

  const view = await repository.claim(before, "active");
  const rows = await divisionRows(db);
  const open = await repository.readOpen();
  const takeoverPause = new AbortController();
  const save = db.divisionSessions.put.bind(db.divisionSessions);
  const interruptedTakeover = vi.spyOn(db.divisionSessions, "put").mockImplementationOnce((...args) => save(...args).then((key) => {
    takeoverPause.abort();
    return key;
  }));
  await expect(repository.claim(open, "paused", takeoverPause.signal)).rejects.toThrow();
  interruptedTakeover.mockRestore();
  await expect(repository.release(view.token, capture(view), takeoverPause.signal)).rejects.toThrow();
  expect(await divisionRows(db)).toEqual(rows);

  const stateWrite = db.divisionState.put.bind(db.divisionState);
  const pausedCheck = new AbortController();
  const interruptedCheck = vi.spyOn(db.divisionState, "put").mockImplementationOnce((...args) => stateWrite(...args).then((key) => {
    pausedCheck.abort();
    return key;
  }));
  await expect(repository.act(view.token, check(view, 500), pausedCheck.signal)).rejects.toThrow();
  interruptedCheck.mockRestore();
  const failure = vi.spyOn(db.divisionSessions, "put").mockRejectedValueOnce(new Error("Could not write session"));
  await expect(repository.act(view.token, { type: "skip", ...capture(view) })).rejects.toThrow("Could not write session");
  failure.mockRestore();
  expect(await divisionRows(db)).toEqual(rows);
  await repository.act(view.token, check(view, 500));
  expect(await db.divisionChecks.orderBy("sequence").primaryKeys()).toEqual([`${view.session.id}:0:0:1`]);
});

async function populated() {
  const context = setup();
  const { db, repository } = context;
  const current = await claim(repository);
  const checked = await repository.act(current.token, check(current, 100));
  const division = await repository.act(checked.token, bringDown(checked, 200));
  const columns = new ColumnRepository(db, { now: () => at });
  const add = await columns.claim("addition", await columns.readOpen("addition"), "add");
  const subtract = await columns.claim("subtraction", await columns.readOpen("subtraction"), "subtract");
  await db.parentGate.add({ id: "parent", version: 1, salt: new Uint8Array(16).fill(3), hash: new Uint8Array(32).fill(7) });
  const pin = await db.parentGate.get("parent");
  const backup = await exportBackup(db, at);
  return { ...context, backup, division, columns, add, subtract, pin };
}

function emptyLegacy(version: 1 | 2): LegacyBackup {
  const tables: LegacyBackup["tables"] = {
    sessions: [], attempts: [], progress: [], journal: [], rewards: [], rewardState: [], settings: [],
  };
  const common = { format: "math-hero-backup", exportedAt: at, tables } as const;
  return version === 1
    ? { ...common, version: 1, databaseVersion: 3 }
    : { ...common, version: 2, databaseVersion: 4 };
}

it("preserves every out-of-scope record and live token on v1/v2/v3 import", async () => {
  const { db, division, repository, columns, add, subtract, pin } = await populated();
  const before = await divisionRows(db);
  const columnRows = () => Promise.all(columnTables(db).map((table) => table.toArray()));
  const beforeColumns = await columnRows();
  for (const version of [1, 2] as const) {
    const legacy = emptyLegacy(version);
    legacy.tables.settings.push({ id: "preferences", value: {
      ...(version === 2 ? { theme: "dark" as const } : {}),
      language: "ru", soundEnabled: false, animationsEnabled: true, dailyGoalMinutes: version === 1 ? 5 : 10,
    } });
    await restoreBackup(parseBackup(JSON.stringify(legacy)), true, db);
    expect(await divisionRows(db)).toEqual(before);
    expect(await columnRows()).toEqual(beforeColumns);
    expect(await db.settings.get("preferences")).toEqual(legacy.tables.settings[0]);
    expect(await db.parentGate.get("parent")).toEqual(pin);
  }

  const legacy = emptyLegacy(2);
  const v3: ColumnBackup = { ...legacy, version: 3, databaseVersion: 5,
    tables: { ...legacy.tables, columnSessions: [], columnAttempts: [], columnProgress: [], columnJournal: [] },
  };
  expect(parseBackup(JSON.stringify(v3)).version).toBe(3);
  await restoreBackup(v3, true, db);
  expect(await divisionRows(db)).toEqual(before);
  expect(await db.settings.count()).toBe(0);
  expect(await db.columnSessions.count()).toBe(0);
  await expect(columns.release(add.token)).rejects.toBeInstanceOf(StaleColumnSessionError);
  await expect(columns.release(subtract.token)).rejects.toBeInstanceOf(StaleColumnSessionError);
  expect((await repository.readOpen()).open).toEqual(division);
  await repository.checkpoint(division.token, correctInput(division), 220);
  expect(await db.parentGate.get("parent")).toEqual(pin);
});

it("rebuilds derived division state and rejects identical owner/revision tokens from a previous generation", async () => {
  const { db, repository, backup, division, columns, add, pin } = await populated();
  expect(backup).toMatchObject({ version: 4, databaseVersion: 6 });
  for (const key of ["divisionSeen", "divisionState", "parentGate"]) expect(backup.tables).not.toHaveProperty(key);
  for (const key of ["owner", "revision", "open"]) expect(backup.tables.divisionSessions[0]).not.toHaveProperty(key);
  const replay = replayDivisionJournal(backup.tables.divisionJournal);

  // Corrupt derived state that is absent from portable data.
  await db.divisionSeen.clear();
  await db.divisionState.put({ id: "state", generation: "local", cursor: { sequence: 0, effectiveAt: 0 } });
  await restoreBackup(backup, true, db);
  const first = await repository.readOpen();
  expect(first.open).toMatchObject({ session: division.session, token: { owner: null, revision: 0 } });
  await expect(columns.release(add.token)).rejects.toBeInstanceOf(StaleColumnSessionError);
  const rebuilt = new DivisionSeen();
  for (const pair of replay.seen) rebuilt.add(pair);
  expect(Array.from((await db.divisionSeen.get("seen"))!.bits)).toEqual(Array.from(rebuilt.bits));
  expect((await db.divisionState.get("state"))?.cursor).toEqual(replay.cursor);
  const claimOne = await repository.claim(first, "same");

  await restoreBackup(backup, true, db);
  await expect(repository.claim(first, "stale")).rejects.toBeInstanceOf(StaleDivisionSessionError);
  const claimTwo = await claim(repository, "same");
  expect(claimTwo.token).toEqual({ ...claimOne.token, generation: claimTwo.token.generation });
  expect(claimTwo.token.generation).not.toBe(claimOne.token.generation);
  await expect(repository.act(claimOne.token, check(claimOne, 240))).rejects.toBeInstanceOf(StaleDivisionSessionError);
  expect(await exportBackup(db, at)).toEqual(backup);

  await restoreBackup(await exportBackup(setup().db, at), true, db);
  const reset = await repository.readOpen();
  expect(reset.open).toBeNull();
  expect(reset.generation).not.toBe(claimTwo.token.generation);
  await expect(repository.release(claimTwo.token)).rejects.toBeInstanceOf(StaleDivisionSessionError);
  expect(await db.divisionSeen.count()).toBe(0);
  expect((await db.divisionState.get("state"))?.cursor.sequence).toBe(0);
  expect(await db.parentGate.get("parent")).toEqual(pin);
});

it("rejects malformed journal, forged snapshots, and missing or inconsistent replay rows before writing", async () => {
  const { db, backup, repository, division } = await populated();
  await repository.act(division.token, { type: "hint", ...capture(division) });
  const before = await allRows(db);
  const mutate: [string, (tables: FullBackup["tables"]) => unknown][] = [
    ["unknown table", (t) => Object.assign(t, { divisionState: [] })],
    ["wrong policy", (t) => Object.assign(t.divisionJournal[0]!, { policyVersion: 2 })],
    ["wrong sequence", (t) => Object.assign(t.divisionJournal[0]!, { sequence: 4 })],
    ["duplicate event", (t) => t.divisionJournal.push(t.divisionJournal[0]!)],
    ["missing event", (t) => t.divisionJournal.splice(1, 1)],
    ["sparse journal", (t) => delete t.divisionJournal[1]],
    ["dangling event", (t) => Object.assign(t.divisionJournal[1]!, { sessionId: "missing" })],
    ["invalid phase transition", (t) => Object.assign(t.divisionJournal[2]!, { place: 2 })],
    ["invalid time", (t) => Object.assign(t.divisionJournal[1]!, { activeMs: -1 })],
    ["missing session", (t) => t.divisionSessions.pop()],
    ["duplicate session", (t) => t.divisionSessions.push(t.divisionSessions[0]!)],
    ["local metadata", (t) => Object.assign(t.divisionSessions[0]!, { revision: 0 })],
    ["altered phase", (t) => Object.assign(t.divisionSessions[0]!.draft!, { phase: "bring-down" })],
    ["altered passed row", (t) => Object.assign(t.divisionSessions[0]!.draft!.passed[0]!.input, { product: "00" })],
    ["forged hint history", (t) => Object.assign(t.divisionSessions[0]!.examples[0]!, { hintShown: true })],
    ["missing check", (t) => t.divisionChecks.pop()],
    ["duplicate check", (t) => t.divisionChecks.push(t.divisionChecks[0]!)],
    ["dangling check", (t) => Object.assign(t.divisionChecks[0]!, { id: "missing" })],
    ["forged check", (t) => Object.assign(t.divisionChecks[0]!, { correct: false })],
    ["missing progress", (t) => t.divisionProgress.pop()],
    ["duplicate progress", (t) => t.divisionProgress.push(t.divisionProgress[0]!)],
    ["unknown feature key", (t) => Object.assign(t.divisionProgress[0]!, { feature: "unknown" })],
    ["forged aggregate", (t) => Object.assign(t.divisionProgress[0]!.counts, { solved: 1 })],
  ];
  const clear = vi.spyOn(db.sessions, "clear");
  for (const [label, change] of mutate) {
    const invalid = structuredClone(backup);
    change(invalid.tables);
    await expect(restoreBackup(invalid, true, db), label).rejects.toThrow();
    expect(await allRows(db), label).toEqual(before);
  }
  await expect(restoreBackup({ ...backup, version: 3, databaseVersion: 5 }, true, db)).rejects.toThrow();
  expect(clear).not.toHaveBeenCalled();
  clear.mockRestore();
  await db.divisionChecks.clear();
  await expect(exportBackup(db, at)).rejects.toThrow();
});

it("rolls back every module when full restore fails or is aborted during the final division write", async () => {
  const { db } = await populated();
  const rows = await allRows(db);
  const empty = await exportBackup(setup().db, at);
  empty.tables.settings.push({ id: "preferences", value: {
    theme: "dark", language: "ru", animationsEnabled: false, soundEnabled: false, dailyGoalMinutes: 5,
  } });
  expect(await restoreBackup(empty, false, db)).toBe(false);
  expect(await allRows(db)).toEqual(rows);
  const failure = vi.spyOn(db.divisionState, "add").mockRejectedValueOnce(new Error("State unavailable"));
  await expect(restoreBackup(empty, true, db)).rejects.toThrow("State unavailable");
  failure.mockRestore();
  expect(await allRows(db)).toEqual(rows);

  const signal = new AbortController();
  const write = db.divisionState.add.bind(db.divisionState);
  const abort = vi.spyOn(db.divisionState, "add").mockImplementationOnce((...args) => write(...args).then((key) => {
    signal.abort();
    return key;
  }));
  await expect(restoreBackup(empty, true, db, signal.signal)).rejects.toThrow();
  abort.mockRestore();
  expect(await allRows(db)).toEqual(rows);
});
