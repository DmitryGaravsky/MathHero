# MathHero 1.3 delivery record

## Scope and baseline

Implementation authorized on 29 November 2026. The design chat is
`01a226e2-a181-79a2-bab6-57be9123193e`. Its human decisions and coordinator-selected
pilot defaults are recorded in [the requirements](product/REQUIREMENTS-LONG-DIVISION.md).
The completed interactive design is a proposal, not separate human UX acceptance.

Target version: 1.3.0. Integration branch: `codex/release-1.3`.
Baseline: accepted MathHero 1.2, main commit
`6ba135b121bdd398a871376e7a4dd262ea639c19`.
Published 1.2 artifact baseline: tag `v1.2.0`, source
`f992f04372481c422a46e62d45b98dc608d84ac3`, service-worker version
`d8377b92265b069a569b`.

Live distribution is recorded by [GitHub Releases](https://github.com/DmitryGaravsky/MathHero/releases)
and [deployment CI](https://github.com/DmitryGaravsky/MathHero/actions/workflows/deploy.yml).
No 1.3 artifact or physical-device check is claimed by this preparation record.

## Sequential stages

| Stage | Scope | Chat | Review |
| --- | --- | --- | --- |
| 1 | Pure arithmetic, draft/session, generation and evidence replay | `01a226ea-57df-77c2-ad07-3f56e6360eb0` | Local review accepted; PR CI pending |
| 2 | Additive persistence, ownership and backup compatibility | Not started | Pending |
| 3 | Child notebook UI, input, lifecycle and offline resume | Not started | Pending |
| 4 | Parent reporting, evidence presentation and accessibility | Not started | Pending |
| 5 | Release documentation, native upgrades and complete regression | Not started | Pending |

Each stage has its own Sol chat and handoff under `docs/stages/`. The coordinator
reviews changes, requests corrections, runs relevant checks and merges the stage
PR into the integration branch before starting its dependent stage.

## Acceptance boundaries

### Stage 1 evidence — 29 November 2026

The coordinator reviewed the pure engine and requested replacement behavior for
one-digit intermediate fields; the worker implemented it with persisted edit
state and regression coverage. The human's subsequent default working-column
highlight decision was verified in the design chat and included in requirements.
Local lint and typecheck passed; all 130 unit tests passed, including 27 division
tests and exhaustive reconstruction of 2,545 exact pairs. The coordinator
independently reran the unit suite. See [the stage handoff](stages/division-01-engine.md).
This stage does not integrate the engine into the distributed application.

Required examples include 648/3, 156/3, 816/4, 840/4 and correction of 100/4.
Exhaustive arithmetic reconstruction covers all supported exact operand pairs.
Verify zero versus blank, first-block selection, brought-down digits, frozen
feedback, help exposure, active timing, stale ownership, transactional restore,
old backup scopes, and natural update of the published 1.2 offline application.
Browser emulation is separate from user acceptance on physical iPhone and iPad.
Never approve a manual publication gate for the user.
