import {
  StaleDivisionSessionError, type DivisionCommand, type DivisionRepository, type DivisionSessionVersion, type DivisionSnapshot,
} from "../../database/divisionRepository";
import type { Clock } from "../../engine/core/Exercise";
import {
  divisionCountsActiveTime, editDivisionInput, hasDivisionAnswer, nextDivisionPlace, type DivisionEdit,
} from "../../engine/division/draft";
import type { DivisionPlace } from "../../engine/division/arithmetic";
import type { DivisionSession } from "../../engine/division/session";
import { DivisionActiveTimer } from "../../engine/division/timing";

type Repository = Pick<DivisionRepository, "readOpen" | "claim" | "checkpoint" | "act" | "release">;
type Status = "loading" | "ready" | "paused" | "active" | "complete" | "stale" | "error";
type Intent = { type: "bring-down"; place: DivisionPlace } |
  { type: Exclude<DivisionCommand["type"], "bring-down" | "skip" | "finish"> };

interface View {
  status: Status;
  session: DivisionSession | null;
  busy: boolean;
  hintOpen: boolean;
  rowFeedback: boolean;
  canActOnPausedDraft: boolean;
}

function scheduleFeedback(callback: () => void, delayMs: number) {
  const id = setTimeout(callback, delayMs);
  return () => clearTimeout(id);
}

function matches(token: DivisionSessionVersion, observed?: DivisionSessionVersion) {
  return token.generation === observed?.generation && token.sessionId === observed.sessionId &&
    token.owner === observed.owner && token.revision === observed.revision;
}

export class DivisionController {
  private view: View = {
    status: "loading", session: null, busy: false, hintOpen: false, rowFeedback: false, canActOnPausedDraft: false,
  };
  private committed: DivisionSnapshot | null = null;
  private saved: DivisionSnapshot | null = null;
  private timer: DivisionActiveTimer | null = null;
  private tail = Promise.resolve<unknown>(undefined);
  private checkpointQueued = false;
  private releaseWork: Promise<boolean> | null = null;
  private action: AbortController | null = null;
  private foreground: (() => boolean) | null = null;
  private visible = false;
  private exposed = false;
  private feedback: DivisionSnapshot | null = null;
  private cancelFeedback: (() => void) | null = null;
  private listeners = new Set<() => void>();

  constructor(
    private readonly repository: Repository,
    private readonly owner: string,
    private readonly clock: Clock = { now: () => performance.now() },
    private readonly schedule = scheduleFeedback,
  ) {}

  getSnapshot = () => this.view;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private publish(patch: Partial<View>) {
    this.view = { ...this.view, ...patch };
    for (const notify of this.listeners) notify();
  }

  private enqueue<T>(run: () => Promise<T>) {
    const work = this.tail.then(run);
    this.tail = work.catch(() => undefined);
    return work;
  }

  private available() {
    return this.visible && this.foreground?.();
  }

  private owned() {
    return this.committed?.token.owner === this.owner && this.committed.session.draft ? this.committed : null;
  }

  attach(visible: boolean, foreground = () => true) {
    this.foreground = foreground;
    this.visible = visible;
  }

  detach() {
    this.foreground = null;
    return this.pause();
  }

  setVisible(visible: boolean) {
    this.visible = visible;
    if (!visible) void this.pause();
  }

  load() {
    if (!this.foreground || this.actionPending() || (this.owned() && !this.releaseWork)) return Promise.resolve(false);
    return this.runAction(async (signal) => {
      const { open } = await this.repository.readOpen();
      signal.throwIfAborted();
      if (open) this.showPaused(open);
      else {
        this.saved = null;
        this.publish({ status: "ready", session: null, hintOpen: false, rowFeedback: false, canActOnPausedDraft: false });
      }
    });
  }

  enter() {
    if (!this.available() || this.actionPending() || (this.owned() && !this.releaseWork)) return Promise.resolve(false);
    return this.runAction(async (signal) => {
      const observed = await this.repository.readOpen();
      signal.throwIfAborted();
      if (!this.available()) return;
      this.install(await this.repository.claim(observed, this.owner, signal));
    });
  }

  actOnPausedDraft(type: "finish" | "skip") {
    const saved = this.saved;
    if (!this.available() || this.view.busy || this.view.status !== "paused" || !saved || saved.token.owner !== null ||
        (type === "skip" && saved.session.draft?.phase === "correct")) return Promise.resolve(false);
    return this.runAction(async (signal) => {
      if (!this.available()) return;
      const claimed = await this.repository.claim({ open: saved, generation: saved.token.generation }, this.owner, signal);
      this.install(claimed);
      signal.throwIfAborted();
      if (!this.available()) return;
      this.install(await this.repository.act(claimed.token, { type, ...this.capture() }, signal));
    });
  }

  private actionPending() {
    return this.action && !this.action.signal.aborted;
  }

  private runAction(work: (signal: AbortSignal) => Promise<void>) {
    const action = new AbortController();
    this.action = action;
    this.publish({ busy: true });
    return this.enqueue(async () => {
      try {
        action.signal.throwIfAborted();
        await work(action.signal);
        return !action.signal.aborted;
      } catch (error) {
        if (!action.signal.aborted) this.fail(error);
        return false;
      } finally {
        if (this.action === action) this.action = null;
        this.publish({ busy: !!(this.action || this.releaseWork) });
      }
    });
  }

  private install(snapshot: DivisionSnapshot, hintOpen = false, liveCheck = false) {
    const { session } = snapshot;
    const phase = session.draft?.phase;
    this.committed = snapshot;
    this.saved = null;
    this.timer = new DivisionActiveTimer(this.clock, session.examples.at(-1)!.activeMs);
    this.feedback = liveCheck && (phase === "correct" || phase === "bring-down") ? snapshot : null;
    this.publish({
      status: session.end ? "complete" : "active", session, hintOpen,
      rowFeedback: !!this.feedback && phase === "bring-down", canActOnPausedDraft: false,
    });
  }

  private showPaused(saved: DivisionSnapshot) {
    this.saved = saved;
    this.publish({
      status: "paused", session: saved.session, hintOpen: false, rowFeedback: false, canActOnPausedDraft: saved.token.owner === null,
    });
  }

  private stopFeedback() {
    this.cancelFeedback?.();
    this.cancelFeedback = null;
    this.feedback = null;
  }

  private fail(error: unknown) {
    this.conceal();
    this.stopFeedback();
    this.action?.abort();
    this.timer = null;
    this.committed = null;
    this.saved = null;
    this.publish({
      status: error instanceof StaleDivisionSessionError ? "stale" : "error", session: null,
      hintOpen: false, rowFeedback: false, canActOnPausedDraft: false,
    });
  }

  /** Called after the matching view is committed to the DOM. */
  reveal() {
    this.exposed = true;
    this.syncTimer();
    const feedback = this.feedback;
    if (!this.available() || this.view.busy || !feedback || this.cancelFeedback) return;
    this.cancelFeedback = this.schedule(() => {
      if (!this.exposed || !this.available() || this.feedback !== feedback || this.owned() !== feedback) return;
      this.stopFeedback();
      if (feedback.session.draft?.phase === "correct") void this.act({ type: "advance" });
      else this.publish({ rowFeedback: false });
    }, this.view.rowFeedback ? 450 : 800);
  }

  conceal() {
    this.exposed = false;
    this.timer?.pause();
  }

  private syncTimer() {
    const { busy, rowFeedback, hintOpen, session } = this.view;
    if (this.exposed && this.available() && this.owned() && !busy &&
        !this.checkpointQueued && !rowFeedback && !hintOpen && session?.draft && divisionCountsActiveTime(session.draft)) {
      this.timer?.resume();
    }
  }

  edit(edit: DivisionEdit) {
    const { session, busy, hintOpen } = this.view;
    const draft = session?.draft;
    if (!this.available() || busy || hintOpen || !this.owned() || !draft || draft.phase !== "answering" ||
        (edit.type === "digit" && draft.input.activeField === "firstBlock")) return;
    const input = editDivisionInput(draft, edit);
    this.publish({ session: { ...session, draft: { ...draft, input } } });
    this.checkpoint();
  }

  private capture() {
    return { input: this.view.session!.draft!.input, activeMs: this.timer!.read() };
  }

  private checkpoint() {
    this.timer?.pause();
    if (this.checkpointQueued) return;
    this.checkpointQueued = true;
    void this.enqueue(async () => {
      this.checkpointQueued = false;
      const owned = this.owned();
      if (owned?.session.draft?.phase !== "answering") return;
      const { input, activeMs } = this.capture();
      try {
        this.committed = await this.repository.checkpoint(owned.token, input, activeMs);
        // The next checkpoint can already be queued with later input.
        this.syncTimer();
      } catch (error) {
        this.fail(error);
      }
    });
  }

  toggleHint() {
    if (!this.available() || this.view.busy || !this.owned()) return;
    if (this.view.hintOpen) this.publish({ hintOpen: false });
    else void this.act({ type: "hint" });
  }

  act(intent: Intent) {
    const { busy, session, hintOpen, rowFeedback } = this.view;
    const draft = session?.draft;
    const { type } = intent;
    if (!this.available() || busy || hintOpen || !this.owned() || !draft ||
        (type === "check" && (draft.phase !== "answering" || !hasDivisionAnswer(draft.input))) ||
        (type === "retry" && draft.phase !== "incorrect") ||
        (type === "advance" && draft.phase !== "correct") ||
        (type === "hint" && draft.phase !== "answering" && draft.phase !== "incorrect") ||
        (type === "bring-down" && (rowFeedback || intent.place !== nextDivisionPlace(draft)))) return Promise.resolve(false);

    this.stopFeedback();
    this.conceal();
    return this.runAction(async (signal) => {
      const owned = this.owned();
      if (!this.available() || !owned) return;
      const command: DivisionCommand = type === "advance" || type === "retry" ? { type } :
        type === "bring-down" ? { ...intent, activeMs: this.timer!.read() } : { type, ...this.capture() };
      const snapshot = await this.repository.act(owned.token, command, signal);
      const active = !signal.aborted && this.available();
      this.install(snapshot, active && type === "hint", active && type === "check");
    });
  }

  /** Let accepted edits drain, then release the last committed revision. */
  pause() {
    this.conceal();
    this.stopFeedback();
    const pendingAction = this.action;
    pendingAction?.abort();
    if (this.releaseWork) return this.releaseWork;
    if (!this.owned() && !pendingAction) return Promise.resolve(this.view.status !== "error" && this.view.status !== "stale");
    this.publish({ busy: true, hintOpen: false, rowFeedback: false });
    this.releaseWork = this.enqueue(async () => {
      try {
        const owned = this.owned();
        if (!owned) return this.view.status !== "error" && this.view.status !== "stale";
        const checkpoint = divisionCountsActiveTime(owned.session.draft!) ? this.capture() : undefined;
        const saved = await this.repository.release(owned.token, checkpoint);
        this.committed = null;
        this.timer = null;
        this.showPaused(saved);
        return true;
      } catch (error) {
        this.fail(error);
        return false;
      } finally {
        this.releaseWork = null;
        this.publish({ busy: !!this.action });
      }
    });
    return this.releaseWork;
  }

  /** Dexie notifications also include writes from this controller. Compare after the queue drains. */
  verifyOwnership(observed?: DivisionSessionVersion) {
    const owned = this.owned();
    if (!owned || matches(owned.token, observed)) return;
    return this.enqueue(async () => {
      const current = this.owned();
      if (!current) return;
      try {
        const { open } = await this.repository.readOpen();
        if (!matches(current.token, open?.token)) this.fail(new StaleDivisionSessionError());
      } catch (error) {
        this.fail(error);
      }
    });
  }
}
