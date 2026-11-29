# MathHero 1.3 stage 2 — division storage and backup

Implemented on 29 November 2026 (Europe/Paris) in `codex/division-02-storage`.
The stage candidate builds with the existing application version `1.2.0`,
Dexie schema 6 (native version 60) and backup format 4.

## Changes

| Files | Change |
| --- | --- |
| `src/database/db.ts`, `divisionRepository.ts`, `divisionSeen.ts` | Six additive division stores, one-open-session constraint, transactional ownership and commands, revision and generation checks, and an operand bitset for selection. |
| `src/database/backup.ts` | Consistent, self-validating v4 export and replay validation before restore. Full restore rebuilds derived division state and rotates both arithmetic generations. Each legacy format keeps its original restore scope. |
| `src/features/settings/BackupControls.tsx`, `src/locales/es.json`, `src/locales/ru.json` | Warnings for three restore scopes and separate counts of division examples, step checks and sessions. |
| `tests/divisionPersistence.test.ts`, `tests/columnPersistence.test.ts`, `tests/learningPersistence.test.ts` | Database and backup regressions for resume phases, ownership, aborts, strict validation, atomic replacement and legacy data preservation. |
| `tests/browser/progressBackup.spec.ts`, `columnParentReport.spec.ts`, `tests/support/` | Cover v4 exports and the three UI restore scopes. Column-only fixtures remain v3 files. |
| `scripts/test-upgrade.mjs`, `playwright.upgrade.config.ts`, `tests/pwa/server.mjs`, `tests/upgrade/` | Build the published 1.2 source fixture and verify its worker. Compare native database versions, store definitions and values before and after the upgrade. Retain MVP and 1.1 fixtures and checks. |
| `docs/architecture/LONG-DIVISION.md` | Document the store layout, controller contract and backup scope. |

## Decisions

- `readOpen` followed by `claim` is the entry point for both Start and Resume.
  A stale observation or command fails with `StaleDivisionSessionError`.
  Pause can commit the final input and accrued time with `release`. A claim
  cancelled before commit rolls back. If it has committed when the view
  departs, use the returned token to release it.
- Journal sequence and effective time belong to division. Claiming an
  existing session, editing and releasing use the session row and leave the
  journal cursor alone. Issuance reads at most five feature rows and one
  1,013-byte seen bitset. Check, bring-down and other commands use the current
  session and commit the event with materialized changes.
- Version 4 carries four portable division tables. The replay validator
  checks unique keys and exact coverage, and accepts the current editable or
  elapsed-time checkpoint when permitted by the replayed phase. Portable
  multiplication sessions keep their `owner: null` field.
  Arithmetic owners, revisions, generation, cursors and seen indexes remain
  local. The hashed PIN is held in the device's separate store.
- An empty v4 replacement also rotates both arithmetic generations. V3
  replaces multiplication and column arithmetic plus preferences, leaving the
  entire division state available to the active controller. V1/v2 replace
  multiplication and preferences while preserving both arithmetic domains.

## Local verification on 29 November 2026

| Command | Result |
| --- | --- |
| `npm run lint`, `npm run typecheck` | Passed. |
| `npm test` | 138 tests passed in 14 files, including eight division persistence and backup tests. |
| `npm run build` | Passed. Local worker revision `4848d20f2302e8e5a16b` precached 9 application assets at `/MathHero/`. The existing Vite chunk-size warning remains (536.26 kB minified, 165.35 kB gzip). |
| `npm run test:e2e -- progressBackup.spec.ts columnExperience.spec.ts columnParentReport.spec.ts` | 112 passed across phone and tablet projects in Chromium and WebKit. |
| `npm run test:pwa` | 10 passed across Chromium and WebKit. |
| `npm run test:upgrade` | 16 passed across Chromium and WebKit, including four native 1.2 scenarios and all twelve prior upgrade checks. |

The 1.2 fixture is built from
`f992f04372481c422a46e62d45b98dc608d84ac3` and asserts worker
`d8377b92265b069a569b`. The empty and populated tests start with the
fourteen native version 50 stores created by the 1.2 application. The
populated test enters multiplication history and a paused draft, marked and
helped addition work, and marked subtraction feedback through the 1.2 UI.
It compares every old native store, including its key paths and indexes,
then imports the v3 export downloaded from that UI. It verifies the
division records and the PIN after replacement and resumes the restored
arithmetic practice.

## Outstanding acceptance

- Coordinator source and contract review accepted on 29 November 2026;
  [PR #15](https://github.com/DmitryGaravsky/MathHero/pull/15) passed
  [full CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46258631225)
  and was merged into the integration branch before stage 3 began.
- Stage 3 owns the child notebook and its command queue, visibility-aware
  timer and offline resume. Preserve the current token through the queue,
  journal help before opening the panel, cancel pending claims on departure,
  and leave restored correct feedback waiting for deliberate continuation.
- Stage 4 owns division reports and uses whole examples for outcome totals
  and individual checks for step history.
- The 1.2 native tests switch real local builds and reload with workers
  blocked. Natural service-worker activation from 1.2, full release checks,
  hosted verification and physical iPhone/iPad acceptance are still pending.
