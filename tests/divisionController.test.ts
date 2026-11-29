import { afterEach, expect, it, vi } from "vitest";
import { exportBackup, restoreBackup } from "../src/database/backup";
import { MathHeroDB } from "../src/database/db";
import { DivisionRepository } from "../src/database/divisionRepository";
import { divisionWork } from "../src/engine/division/arithmetic";
import { DivisionController } from "../src/features/division/DivisionController";

const databases: MathHeroDB[] = [];
afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete();
});

function setup() {
  const db = new MathHeroDB("division-controller-" + crypto.randomUUID());
  databases.push(db);
  const repository = new DivisionRepository(db, { now: () => 1000 }, { next: () => 593 / 2 ** 32 },
    () => crypto.randomUUID(), () => "UTC");
  const scheduled: { callback: () => void; delay: number; cancel: () => void }[] = [];
  let time = 0;
  let visible = true;
  const view = new DivisionController(repository, "first", { now: () => time }, (callback, delay) => {
    const cancel = vi.fn();
    scheduled.push({ callback, delay, cancel });
    return cancel;
  });
  const attach = () => view.attach(true, () => visible);
  attach();
  return { db, repository, view, scheduled, attach, time: (ms: number) => { time = ms; }, visible: (next: boolean) => { visible = next; } };
}

function barrier() {
  let started!: () => void;
  let go!: () => void;
  const start = new Promise<void>((resolve) => { started = resolve; });
  const proceed = new Promise<void>((resolve) => { go = resolve; });
  return { start, go, wait: () => { started(); return proceed; } };
}

function digit(view: DivisionController, digit: number) {
  view.edit({ type: "digit", digit });
}

function checkRow(view: DivisionController) {
  const session = view.getSnapshot().session!;
  const step = divisionWork(session.examples.at(-1)!.selection.exercise).steps[session.draft!.passed.length]!;
  digit(view, step.quotient);
  for (const n of String(step.product)) digit(view, Number(n));
  view.edit({ type: "select-field", field: "remainder" });
  digit(view, step.remainder);
  return view.act({ type: "check" });
}

async function reachFinalFeedback({ view, scheduled }: ReturnType<typeof setup>) {
  await view.enter();
  for (const place of [1, 2] as const) {
    await checkRow(view);
    view.reveal();
    scheduled.at(-1)!.callback();
    await view.act({ type: "bring-down", place });
  }
  await checkRow(view);
  view.reveal();
  const final = scheduled.at(-1)!;
  expect(final.delay).toBe(800);
  return final;
}

it("passively observes until explicit entry, and cancels a claim that has not committed", async () => {
  const { db, repository, view, attach } = setup();
  await view.load();
  expect(view.getSnapshot().status).toBe("ready");
  expect(await db.divisionJournal.count()).toBe(0);
  const original = repository.claim.bind(repository);
  const gate = barrier();
  vi.spyOn(repository, "claim").mockImplementationOnce(async (...args) => {
    await gate.wait();
    return original(...args);
  });
  const entering = view.enter();
  await gate.start;
  const departure = view.detach();
  attach();
  const loading = view.load();
  gate.go();
  await expect(entering).resolves.toBe(false);
  await expect(departure).resolves.toBe(true);
  await expect(loading).resolves.toBe(true);
  expect(view.getSnapshot().status).toBe("ready");
  expect(await db.divisionJournal.count()).toBe(0);
});

it("releases a late claim that committed before departure without revealing or timing it", async () => {
  const { repository, view, time } = setup();
  const original = repository.claim.bind(repository);
  const gate = barrier();
  vi.spyOn(repository, "claim").mockImplementationOnce(async (...args) => {
    const committed = await original(...args);
    await gate.wait();
    return committed;
  });
  const entering = view.enter();
  await gate.start;
  const departure = view.detach();
  time(4000);
  view.reveal();
  gate.go();
  await expect(entering).resolves.toBe(false);
  await expect(departure).resolves.toBe(true);
  const saved = (await repository.readOpen()).open!;
  expect(saved.token.owner).toBeNull();
  expect(saved.session.examples[0]!.activeMs).toBe(0);
  expect(view.getSnapshot().status).toBe("paused");
});

it("drains rapid edits behind an in-flight checkpoint and release before reentry, excluding saving time", async () => {
  const { repository, view, time, attach } = setup();
  await view.enter();
  view.reveal();
  const original = repository.checkpoint.bind(repository);
  const gate = barrier();
  vi.spyOn(repository, "checkpoint").mockImplementationOnce(async (...args) => {
    await gate.wait();
    return original(...args);
  });
  time(25);
  digit(view, 2);
  await gate.start;
  time(2000);
  digit(view, 0);
  digit(view, 6);
  digit(view, 0);
  view.edit({ type: "mark", place: 2 });
  const exit = view.detach();
  attach();
  const enter = view.enter();
  gate.go();
  await expect(exit).resolves.toBe(true);
  await expect(enter).resolves.toBe(true);
  const open = (await repository.readOpen()).open!;
  expect(open.session.draft?.input).toMatchObject({
    quotient: 2, product: "06", remainder: "0", activeField: "remainder", appendDigit: true, marks: [false, false, true],
  });
  expect(open.session.examples[0]!.activeMs).toBe(25);
});

it("aborts an in-flight check on pagehide and saves the last entered values without a check event", async () => {
  const { db, repository, view, time } = setup();
  await view.enter();
  view.reveal();
  const original = repository.act.bind(repository);
  const gate = barrier();
  vi.spyOn(repository, "act").mockImplementationOnce(async (...args) => {
    await gate.wait();
    return original(...args);
  });
  time(200);
  const checking = checkRow(view);
  await gate.start;
  view.setVisible(false);
  time(5000);
  gate.go();
  await expect(checking).resolves.toBe(false);
  await view.pause();
  const saved = (await repository.readOpen()).open!;
  expect(saved.token.owner).toBeNull();
  expect(saved.session.draft).toMatchObject({ phase: "answering", input: { quotient: 2, product: "6", remainder: "0" } });
  expect(saved.session.examples[0]!.activeMs).toBe(200);
  expect(await db.divisionChecks.count()).toBe(0);
});

it("excludes the hint transaction and panel, nonfinal feedback, hidden time and pause, then times deliberate bring-down", async () => {
  const { repository, view, time, scheduled } = setup();
  await view.enter();
  view.reveal();
  const original = repository.act.bind(repository);
  const gate = barrier();
  vi.spyOn(repository, "act").mockImplementationOnce(async (...args) => {
    await gate.wait();
    return original(...args);
  });
  time(20);
  const hint = view.act({ type: "hint" });
  await gate.start;
  time(700);
  expect(view.getSnapshot().hintOpen).toBe(false);
  gate.go();
  await hint;
  expect(view.getSnapshot().hintOpen).toBe(true);
  expect((await repository.readOpen()).open!.session.examples[0]).toMatchObject({ activeMs: 20, hintShown: true });
  time(800);
  view.toggleHint();
  view.reveal();
  time(900);
  await checkRow(view);
  view.reveal();
  expect(view.getSnapshot().rowFeedback).toBe(true);
  await expect(view.act({ type: "bring-down", place: 1 })).resolves.toBe(false);
  time(1350);
  expect(scheduled[0]!.delay).toBe(450);
  scheduled[0]!.callback();
  expect(view.getSnapshot().session?.draft?.broughtDown).toBeNull();
  view.reveal();
  time(1550);
  view.setVisible(false);
  time(3000);
  await view.pause();
  expect((await repository.readOpen()).open!.session.examples[0]).toMatchObject({ activeMs: 320, hintShown: true });
  view.setVisible(true);
  await view.enter();
  view.reveal();
  time(3100);
  await view.act({ type: "bring-down", place: 1 });
  expect((await repository.readOpen()).open!.session.examples[0]!.activeMs).toBe(420);
});

it("advances only live owned final feedback and ignores repeated callbacks", async () => {
  const setupResult = setup();
  const { db, view } = setupResult;
  const final = await reachFinalFeedback(setupResult);
  final.callback();
  final.callback();
  await vi.waitFor(() => expect(view.getSnapshot().session?.examples).toHaveLength(2));
  expect(await db.divisionJournal.where("sequence").above(0).filter(({ type }) => type === "advance").count()).toBe(1);
});

it("ignores final feedback callbacks after visibility loss, route change and restored feedback", async () => {
  const setupResult = setup();
  const { repository, view, scheduled, visible, attach } = setupResult;
  const final = await reachFinalFeedback(setupResult);
  visible(false);
  final.callback();
  await view.detach();
  expect(final.cancel).toHaveBeenCalled();
  const saved = (await repository.readOpen()).open!;
  expect(saved.session.draft?.phase).toBe("correct");
  expect(saved.token.owner).toBeNull();
  visible(true);
  attach();
  await view.load();
  expect(view.getSnapshot().status).toBe("paused");
  await view.enter();
  view.reveal();
  final.callback();
  expect(scheduled).toHaveLength(3);
  expect(view.getSnapshot().session?.examples).toHaveLength(1);
  await expect(view.act({ type: "advance" })).resolves.toBe(true);
});

it.each(["other tab", "backup restore"])("rejects stale live advancement after %s before the storage notification", async (event) => {
  const setupResult = setup();
  const { db, repository, view } = setupResult;
  const final = await reachFinalFeedback(setupResult);
  const before = await repository.readOpen();
  if (event === "other tab") await repository.claim(before, "second");
  else await restoreBackup(await exportBackup(db, 1000), true, db);
  const current = await repository.readOpen();
  final.callback();
  await vi.waitFor(() => expect(view.getSnapshot().status).toBe("stale"));
  expect(await repository.readOpen()).toEqual(current);
  expect(await db.divisionChecks.count()).toBe(3);
});
