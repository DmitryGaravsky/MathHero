# MathHero 1.3 stage 1 — division engine handoff

Implemented and verified locally on 29 November 2026 (Europe/Paris), on the
`codex/division-01-engine` checkout. The coordinator reviewed the arithmetic,
entry, evidence and replay contracts and accepted the local implementation on
29 November 2026. [PR #14](https://github.com/DmitryGaravsky/MathHero/pull/14)
passed [full CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46255249710)
and was merged into the integration branch before stage 2 began.

## Changed files

| File | Change |
| --- | --- |
| `src/engine/division/arithmetic.ts` | Supported exact pairs, school-corner places, row reconstruction and overlapping features. |
| `src/engine/division/draft.ts` | Entry, replacement, erase, marks, first-block selection, row checking and active place cue. |
| `src/engine/division/session.ts` | Pure transitions, checkpoints, stable check IDs and the journal interface. |
| `src/engine/division/generator.ts` | Seeded four-example selection, coverage, fresh feature review and finite-pool fallback. |
| `src/engine/division/evidence.ts` | Whole-example counts, feature observations and independent delayed evidence. |
| `src/engine/division/replay.ts`, `validation.ts` | Strict journal replay and snapshot validation for transactional backup restore. |
| `src/engine/division/timing.ts` | Injected active timer that clamps backwards samples. |
| `tests/divisionEngine.test.ts` | Arithmetic, interaction, evidence, timing and replay tests. |
| `docs/architecture/LONG-DIVISION.md`, this handoff | Engine conventions, verification and integration boundaries. |

## Verified locally

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm test` | Passed all 130 tests across 13 files, including 27 new division tests. |
| Exhaustive reconstruction in `tests/divisionEngine.test.ts` | All 2,545 supported exact operand pairs reconstruct with valid row remainders and a final remainder of zero. |
| One-off synthetic replay on Node 24.22.1 | Rebuilt 250 four-example sessions with 5,624 journal events and 2,687 checks in about 0.46 seconds on the development machine. Journal JSON was 925,948 bytes. This measures the reducer only. |

The fixture checks cover `648 ÷ 3`, `156 ÷ 3`, `816 ÷ 4`, `840 ÷ 4` and
`100 ÷ 4`, including the last-row correction from `6, 20, 0` to `5, 20, 0`.
The `816 ÷ 4` replay tests preserve the pending digit, an empty tens cell, the
typed zero, marks and active time. The engine keeps the cue on tens after the
zero row passes, moves it to units when 6 is brought down and clears it on the
final solve. Tests also cover invalid or duplicate events, forged snapshots,
backwards time, fresh delayed reviews, time-zone changes and overlapping tags.

## Contract decisions

- Places are `0` through `2` from hundreds to units. The default first block
  contains the leftmost digit. A wrong first-block choice remains visible and
  takes priority over numeric mismatches. `activeDivisionPlace` supplies the
  neutral working-column cue from the persisted draft and operands.
- Products and remainders preserve one or two typed digits, including any
  leading zero. Direct selection and correction replace the selected value at
  the first keypress. The checkpoint preserves whether a further digit appends.
  Notes are optional per-row boolean marks at the three dividend places.
- The first failed step establishes the example miss immediately. A final
  first-pass solve establishes the success. The example status, accuracy
  outcome, help and elapsed time survive separately. A skipped or ended-early
  example can retain an earlier miss. The optional hint panel remains view
  state while its exposure is journaled.
- The first slot is ordinary. A full session guarantees both first-block
  lengths and a quotient-zero example. Internal and trailing zero targets vary
  with the seed and evidence. A missed feature can be revisited on fresh
  operands with a separating exercise when the slot permits it. The 24- and
  72-hour review gaps use independent solutions on fresh pairs and distinct
  days and sessions. Durations are descriptive.

## Outstanding integration and acceptance

- Stage 2 owns additive IndexedDB migration, transactional command and
  checkpoint ownership, and full backup versioning. Keep division's sequence,
  cursor and seen index separate. Commit each event with its materialized
  changes. Match snapshot, check and feature keys and coverage against replay
  before replacing data. Preserve prior backup scopes and verify on a real
  1.2 schema with existing data. The pure reducer handles legal transitions,
  while the repository must reject stale commands that could otherwise apply
  to a later exercise in the same session.
- Stage 3 owns ES/RU notebook input, styling and interaction, explicit
  bring-down, lifecycle timer pauses and offline resume. Use the active place
  cue through the pending bring-down phase. Commit help before opening the
  explanation and use owned live feedback for auto-advance. Restored feedback
  waits for deliberate continuation.
- Stage 4 owns parent presentation. Use one example per whole-problem outcome
  and use check sequence for row history. Avoid aggregating the counts of
  overlapping feature rows as if each represented a distinct example.
- Native upgrade, browser, offline, hosted and physical-device evidence remain
  outstanding for the complete candidate. The school convention for the full
  subtract-zero row remains a pilot assumption.

See the [architecture contract](../architecture/LONG-DIVISION.md) for reducer
inputs, replay checks and the stable v1 policy.
