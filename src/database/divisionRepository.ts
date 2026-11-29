import type { Clock, RandomSource } from "../engine/core/Exercise";
import { divisionPairId } from "../engine/division/arithmetic";
import type { DivisionInput } from "../engine/division/draft";
import { divisionPolicy } from "../engine/division/evidence";
import {
  applyDivisionEvent,
  checkpointDivisionDraft,
  emptyDivisionCursor,
  type DivisionAction,
  type DivisionJournalEntry,
  type DivisionSession,
} from "../engine/division/session";
import { db, type DivisionSessionRow, type DivisionStateRow, type MathHeroDB } from "./db";
import { DivisionSeen } from "./divisionSeen";
import { sessionTransaction } from "./sessionTransaction";

export interface DivisionSessionVersion {
  readonly sessionId: string;
  readonly generation: string;
  readonly owner: string | null;
  readonly revision: number;
}

export interface DivisionSnapshot {
  readonly session: DivisionSession;
  readonly token: DivisionSessionVersion;
}

export interface DivisionOpenState {
  readonly generation: string;
  readonly open: DivisionSnapshot | null;
}

export type DivisionCommand = Exclude<DivisionAction, { type: "start" }>;

interface DraftCheckpoint {
  readonly input: DivisionInput;
  readonly activeMs: number;
}

export class StaleDivisionSessionError extends Error {
  constructor() {
    super("Division practice changed in another view");
    this.name = "StaleDivisionSessionError";
  }
}

const initialState: DivisionStateRow = { id: "state", generation: "initial", cursor: emptyDivisionCursor };

function snapshot({ session, owner, revision }: DivisionSessionRow, generation: string): DivisionSnapshot {
  return { session, token: { sessionId: session.id, generation, owner, revision } };
}

function matches(row: DivisionSessionRow, token: DivisionSessionVersion, generation: string) {
  return token.generation === generation && token.sessionId === row.session.id &&
    token.owner === row.owner && token.revision === row.revision;
}

export function divisionSessionRow(session: DivisionSession): DivisionSessionRow {
  return {
    session,
    owner: null,
    revision: 0,
    ...(session.end ? {} : { open: "open" }),
  };
}

export function divisionTables(database: MathHeroDB) {
  return [
    database.divisionSessions, database.divisionState, database.divisionJournal,
    database.divisionChecks, database.divisionProgress, database.divisionSeen,
  ];
}

export class DivisionRepository {
  constructor(
    private readonly database: MathHeroDB = db,
    private readonly clock: Clock = { now: () => Date.now() },
    private readonly random: RandomSource = { next: () => Math.random() },
    private readonly newId: () => string = () => crypto.randomUUID(),
    private readonly timeZone: () => string = () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  ) {}

  private async state() {
    return await this.database.divisionState.get("state") ?? initialState;
  }

  private openRow() {
    return this.database.divisionSessions.get({ open: "open" });
  }

  /** Observe the generation and ownership together before explicit Start or Resume. */
  readOpen(): Promise<DivisionOpenState> {
    const { divisionSessions, divisionState } = this.database;
    return this.database.transaction("r", [divisionSessions, divisionState], async () => {
      const { generation } = await this.state();
      const row = await this.openRow();
      return { generation, open: row ? snapshot(row, generation) : null };
    });
  }

  claim(expected: DivisionOpenState, owner: string, signal?: AbortSignal) {
    return sessionTransaction(this.database, divisionTables(this.database), signal, async () => {
      if (!owner) throw new Error("Division claim needs an owner");
      const state = await this.state();
      const current = await this.openRow();
      const token = expected.open?.token;
      if (state.generation !== expected.generation ||
          (current ? !token || !matches(current, token, state.generation) : token)) {
        throw new StaleDivisionSessionError();
      }
      if (current) return this.write(current.session, owner, current.revision + 1, state.generation);

      const random = this.random.next();
      if (!Number.isFinite(random) || random < 0 || random >= 1) throw new RangeError("RNG must return [0, 1)");
      const entry: DivisionJournalEntry = {
        type: "start", policyVersion: divisionPolicy.version, sessionId: `division:${this.newId()}`,
        sequence: state.cursor.sequence + 1, at: this.clock.now(), seed: Math.floor(random * 2 ** 32),
        timeZone: this.timeZone(),
      };
      const session = await this.append(state, entry);
      return this.write(session, owner, 1, state.generation, true);
    });
  }

  checkpoint(expected: DivisionSessionVersion, input: DivisionInput, activeMs: number, signal?: AbortSignal) {
    return this.saveDraft(expected, { input, activeMs }, false, signal);
  }

  /** Persist the final edit or elapsed time in the same transaction as releasing ownership. */
  release(expected: DivisionSessionVersion, checkpoint?: DraftCheckpoint, signal?: AbortSignal) {
    return this.saveDraft(expected, checkpoint, true, signal);
  }

  private saveDraft(expected: DivisionSessionVersion, checkpoint: DraftCheckpoint | undefined, release: boolean, signal?: AbortSignal) {
    const { divisionSessions, divisionState } = this.database;
    return sessionTransaction(this.database, [divisionSessions, divisionState], signal, async () => {
      const { generation } = await this.state();
      const row = await this.current(expected, generation);
      const session = checkpoint
        ? checkpointDivisionDraft(row.session, checkpoint.input, checkpoint.activeMs)
        : row.session;
      return this.write(session, release ? null : row.owner, row.revision + 1, generation);
    });
  }

  /** Commands consume the last accepted owned revision. They never claim a session. */
  act(expected: DivisionSessionVersion, command: DivisionCommand, signal?: AbortSignal) {
    return sessionTransaction(this.database, divisionTables(this.database), signal, async () => {
      const state = await this.state();
      const row = await this.current(expected, state.generation);
      const session = await this.append(state, {
        ...command, sessionId: row.session.id, sequence: state.cursor.sequence + 1, at: this.clock.now(),
      }, row.session);
      return this.write(session, session.end ? null : row.owner, row.revision + 1, state.generation);
    });
  }

  private async current(expected: DivisionSessionVersion, generation: string) {
    const row = await this.database.divisionSessions.get(expected.sessionId);
    if (!row?.open || !expected.owner || !matches(row, expected, generation)) throw new StaleDivisionSessionError();
    return row;
  }

  private async write(session: DivisionSession, owner: string | null, revision: number, generation: string, insert = false) {
    const row = { ...divisionSessionRow(session), owner, revision };
    if (insert) await this.database.divisionSessions.add(row);
    else await this.database.divisionSessions.put(row);
    return snapshot(row, generation);
  }

  private async append(state: DivisionStateRow, entry: DivisionJournalEntry, session?: DivisionSession) {
    const { divisionProgress, divisionSeen, divisionJournal, divisionChecks, divisionState } = this.database;
    const progress = await divisionProgress.toArray();
    const canIssue = entry.type === "start" ||
      ((entry.type === "advance" || entry.type === "skip") && session!.examples.length < divisionPolicy.sessionLength);
    const seen = canIssue ? new DivisionSeen((await divisionSeen.get("seen"))?.bits) : null;
    const result = applyDivisionEvent({
      session, openSessionId: session?.id ?? null, cursor: state.cursor,
      progress: new Map(progress.map((row) => [row.feature, row])),
      seen: seen ?? { has: () => false },
    }, entry);
    await divisionJournal.add(entry);
    if (result.check) await divisionChecks.add(result.check);
    if (result.changedProgress.length) await divisionProgress.bulkPut(result.changedProgress);
    if (result.issued && seen!.add(divisionPairId(result.issued.exercise))) {
      await divisionSeen.put({ id: "seen", bits: seen!.bits });
    }
    await divisionState.put({ ...state, cursor: result.cursor });
    return result.session;
  }
}
