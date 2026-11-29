# MathHero 1.3 delivery record

## Scope and baseline

Implementation authorized on 29 November 2026. The design chat is
`01a226e2-a181-79a2-bab6-57be9123193e`. Its human decisions and coordinator-selected
pilot defaults are recorded in [the requirements](product/REQUIREMENTS-LONG-DIVISION.md).
The completed interactive design is a proposal, not separate human UX acceptance.

Release version: 1.3.0. Integration branch: `codex/release-1.3`.
Baseline: accepted MathHero 1.2, main commit
`6ba135b121bdd398a871376e7a4dd262ea639c19`.
Published 1.2 artifact baseline: tag `v1.2.0`, source
`f992f04372481c422a46e62d45b98dc608d84ac3`, service-worker version
`d8377b92265b069a569b`.

Live distribution is recorded by [GitHub Releases](https://github.com/DmitryGaravsky/MathHero/releases)
and [deployment CI](https://github.com/DmitryGaravsky/MathHero/actions/workflows/deploy.yml).
The dated evidence below identifies tested candidates. The release and deployment
records identify distributed artifacts and subsequent hosted verification.
Physical acceptance on iPhone 13 or later and iPad is recorded separately in
[the 1.3 device checklist](DEVICE-ACCEPTANCE-1.3.md); earlier device sign-offs
apply only to their respective releases.

## Sequential stages

| Stage | Scope | Chat | Review |
| --- | --- | --- | --- |
| 1 | Pure arithmetic, draft/session, generation and evidence replay | `01a226ea-57df-77c2-ad07-3f56e6360eb0` | Accepted; [PR #14](https://github.com/DmitryGaravsky/MathHero/pull/14) merged |
| 2 | Additive persistence, ownership and backup compatibility | `01a22703-e973-72d2-9440-f97990b436f6` | Accepted; [PR #15](https://github.com/DmitryGaravsky/MathHero/pull/15) merged |
| 3 | Child notebook UI, input, lifecycle and offline resume | `01a22729-75f5-7bb3-be99-7f525e895859` | Accepted; [PR #16](https://github.com/DmitryGaravsky/MathHero/pull/16) merged |
| 4 | Parent reporting, evidence presentation and accessibility | `01a22760-beb9-7e70-a02b-69d0c6c57b7e` | Accepted; [PR #17](https://github.com/DmitryGaravsky/MathHero/pull/17) merged |
| 5 | Release documentation, native upgrades and complete regression | `01a22856-a757-73a3-885e-3c80b82fa2a4` | Accepted; [PR #18](https://github.com/DmitryGaravsky/MathHero/pull/18) merged |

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
At this stage, the engine had not yet been connected to the application UI.
The full [stage CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46255249710)
passed against `15b5050c630cca57638b23d047c27c1e6618a85f` before integration.
It reported 130 unit tests, 306 browser scenarios, 10 PWA checks and 12 native
upgrade checks passed. Six intentionally duplicated diagnostic scenarios were
skipped, as in the accepted baseline.
The stage was merged into `codex/release-1.3` as `952be3a`.

After this stage, the human explicitly approved the thin selected first-block
bracket in the design chat. The coordinator independently read that decision;
the requirement and theme/independence acceptance check are included for stage 3.

### Stage 2 evidence — 29 November 2026

The coordinator reviewed additive schema 6, generation/owner/revision checks,
transactional commands and full backup v4 validation. V1/v2/v3 restore scopes
remain bounded to their original modules. The published 1.2 fixture reproduces
its worker revision and preserves all fourteen old native stores and indexes.
Local lint, typecheck and build passed, with 138 unit tests, 112 affected browser
checks, 10 PWA checks and 16 native upgrade checks passed. See
[the stage handoff](stages/division-02-storage.md). These are candidate checks;
natural 1.2 worker activation and full release acceptance remain later work.
Full [stage CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46258631225)
passed against `de21d297dbf8a199932cf221d597f875c934e141` before integration as
`9ac573a137ec57c2a36007d85db83cc714498960`.

The coordinator independently fetched the public 1.2 worker on 29 November 2026:
revision `d8377b92265b069a569b`, SHA-256
`c5a74c317d8f43ddf06dca85def7da303060902371297d80638c776efcad2b23`.
The hosted baseline still matched the accepted 1.2 artifact during development.

### Stage 3 review — 29 November 2026

The coordinator reviewed the controller's queued checkpoints, ownership and
feedback guards, route integration and notebook rendering. Review corrections
retained the familiar three-column keypad, added a neutral first-block selection
prompt after a prefix error, and tightened short landscape spacing. The coordinator
visually inspected the current row and keypad together at 320 × 568 and 568 × 320,
the explicit quotient zero, and the bracket retained after a committed first step.
The band and input outline remain distinct. Browser evidence is emulation,
not physical-device acceptance. Local lint, typecheck and build passed, with
147 unit tests, 56 division browser scenarios, 168 existing affected browser
scenarios and 12 built-worker PWA checks passed. Sixteen targeted screenshot
scenarios passed after synchronizing captures with committed rows and locale
changes. The coordinator inspected the refreshed Russian dark-theme bracket.
See [the stage handoff](stages/division-03-child.md).
The first [stage CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46262210125)
passed 360 browser scenarios but found 334 px document overflow at a 320 px
viewport in both Linux browser engines. Six diagnostic duplicates were skipped.
The coordinator returned the stage for correction. Wider-font local reproduction
isolated the parent-mode button in the compact header. The corrected header
passed eight targeted browser scenarios, including the 320 px regression and
both iPhone 13 browser viewport sizes. The coordinator inspected its wider-font
capture and the iPhone 13 landscape browser capture. Lint, typecheck and build
passed again. Corrected [full CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46263733867)
passed against `ca0d85dbde17f5041a3c1b5a3626ac0a59275307`: 147 unit tests,
362 browser scenarios, 12 PWA checks and 16 native upgrade checks. Six intentional
diagnostic duplicates were skipped. The stage was accepted and merged into
integration as `e1fbf0a4de79a7860ba42eb8049d6aefbaed49e7`.

### Stage 4 review — 29 November 2026

The coordinator reviewed whole-example totals from the two exclusive start
groups, the five-row overview query, indexed session paging, lazy historical
proof reconstruction and cumulative example timing. Review requested the
existing one-decimal time display and additional reset-boundary coverage for
historical proof. Both corrections passed. Visual review requested whole-word
operation links on narrow screens and accepted the corrected layout. The
coordinator inspected tablet light totals, narrow dark Russian navigation,
historical proof after a miss and the final Russian current-proof capture.
Local lint, typecheck and build passed with 153 unit tests. The affected browser
matrices passed 72 initial and 64 later scenarios; eight proof scenarios passed
again on the final punctuation-corrected build. See [the stage handoff](stages/division-04-parent.md)
for exact candidate builds and commands. Full [stage CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46287969644)
passed against `48bf1811a42a2836da1f05d19c33b172fa1b3ca0`: 153 unit tests,
386 browser scenarios, 12 PWA checks and 16 native upgrade checks, with six
intentional diagnostic duplicates skipped. Integration merged as
`0c129e06660a314b2543b5b253f13fef47c35d9c`.

### Stage 5 review — 29 November 2026

The coordinator reviewed the 1.3.0 version metadata, updated English guides,
v4 backup scope and real 1.2 worker-update scenario. The update test uses two
clients of the actual published 1.2 artifact. Both retain the old code while
the candidate waits; closing the final client permits natural activation.
A new offline window verifies exact cached candidate bytes and preserved
old data. A second offline launch resumes a division draft, and restoring
the real old v3 backup leaves all division stores and the local PIN unchanged.
The coordinator inspected all four new built-app documentation screenshots:
the checked first-block bracket, explicit quotient zero, report totals and
full corrected-example history. Their data is synthetic.

The candidate identifies itself as 1.3.0, with Dexie schema 6, native
IndexedDB version 60 and backup format v4. Worker revision
`160360311f952c20b471` has SHA-256
`53a41576991539d868bcb416655564fb6b5dfac136fa90d5af152530bba12127`.
Its nine precached assets include `assets/index-BdLlbqrv.js` and
`assets/index-BOaBkAUF.css`. The ten distribution files total 667,508 raw
bytes. The JS bundle is 591,509 raw bytes and 176,676 gzip bytes with Node's
defaults; the existing Vite warning above 500 kB remains. See the
[release handoff](stages/division-05-release.md) for package checks and limits.

Local lint, typecheck, 153 unit tests, 12 PWA checks and 18 native upgrade
checks passed. The full Windows browser matrix reported 379 passed,
7 failed and 6 intentional duplicate skips. Isolated runs passed the tablet
cases, including two restore scenarios that had reached the test timeout.
Three phone-landscape parent-report cases still missed native fragment
navigation with tracing enabled. The original cases passed with tracing
disabled. An experimental click handler did not resolve all traced cases
and was removed. Production JS and CSS remain byte-identical to the accepted
stage 4 build. This is an unresolved Windows traced-WebKit testing boundary,
not a claim that the full local matrix passed. Independent
[full Linux CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46293648973)
passed against `c4d84bf82fddbb15edb4456a9ad3d07bd6ac4e72`: 153 unit tests,
386 browser scenarios with normal tracing, 12 PWA checks and 18 native
upgrade checks. Six duplicate diagnosis cases were intentionally skipped.
The coordinator accepted the stage and integrated it as
`70364eb8f61c92e43552de548a26c34e4c7b3573`.

All five engineering stages have coordinator acceptance. The complete
1.3.0 release contains the reviewed implementation, compatibility checks,
English documentation and separately pending physical-device checklist.
The release PR and its checks are available in
[GitHub pull requests](https://github.com/DmitryGaravsky/MathHero/pulls?q=is%3Apr+%22Release+MathHero+1.3.0%22).

Automated scenarios cover 648/3, 156/3, 816/4, 840/4 and correction of 100/4,
zero versus blank, first-block selection, brought-down digits, frozen
feedback, help exposure, active timing, stale ownership, transactional restore
and old backup scopes. Browser emulation is separate from physical-device
acceptance. The dated [device checklist](DEVICE-ACCEPTANCE-1.3.md) records
that boundary. Independently verified hosted results belong in the linked
release or deployment record; mechanical publication requires no status edit
to this document. Only the human may approve a manual publication gate.
