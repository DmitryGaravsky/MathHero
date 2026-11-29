# Long division stage 5 handoff

Local verification of MathHero 1.3.0 on 29 November 2026 (Europe/Paris), on
`codex/division-05-release` based on accepted stage 4 merge
`0c129e06660a314b2543b5b253f13fef47c35d9c`. This record describes the release
candidate built and checked locally.

Coordinator acceptance: 29 November 2026 after independent
[full Linux CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46293648973)
passed at `c4d84bf82fddbb15edb4456a9ad3d07bd6ac4e72`: 153 unit tests,
386 browser scenarios with normal tracing, 12 PWA checks and 18 native
upgrade checks, with six intentional duplicate skips. [PR #18](https://github.com/DmitryGaravsky/MathHero/pull/18)
merged into integration as `70364eb8f61c92e43552de548a26c34e4c7b3573`.
The local Windows findings below remain dated evidence; the full local
matrix is not represented as a pass.

## Changed files

| Paths | Change |
| --- | --- |
| `package.json`, `package-lock.json` | Set 1.3.0 in package metadata and both lockfile root fields. Dependency resolutions and integrity values retain the accepted baseline. |
| `index.html`, `public/manifest.webmanifest` | Add division to the Spanish page and install descriptions. |
| `tests/upgrade/published12Worker.spec.ts` | Exercise the published 1.2 worker's natural update, exact cached bytes, offline draft resume and scoped v3 restore. |
| `tests/upgrade/published12.spec.ts`, `tests/upgrade/published12Data.ts` | Share the published-UI history setup, snapshot and backup evidence, and saved-draft assertions with the existing blocked-worker tests. |
| `README.md`, `CHANGELOG.md`, `AGENTS.md`, `docs/README.md`, `docs/product/{FEATURES,OVERVIEW,POSITIONING,ROADMAP}.md` | Document the 1.3.0 scope, product entry points and release references. |
| `docs/user/{CHILD_GUIDE,DATA_AND_BACKUP,PARENT_GUIDE,SETTINGS}.md` | Document division practice, reporting, update and backup scope. |
| `docs/pedagogy/{LONG_DIVISION,COLUMN_ARITHMETIC,LEARNING_MODEL,ADAPTIVE_TRAINING,DIAGNOSTICS,MASTERY_POLICY}.md` | Explain division practice and evidence and keep the existing learning policies scoped to their operations. |
| `docs/architecture/{APPLICATION_STRUCTURE,COLUMN-ARITHMETIC,DATA_MODEL,ENGINE,LONG-DIVISION,OVERVIEW,STORAGE}.md`, `docs/architecture/DECISIONS/README.md` | Describe the engine boundaries, routes, schema, ownership and replay contracts. |
| `docs/development/{CODE_STYLE,CONTRIBUTING,RELEASE,SETUP,TESTING}.md` | Document verification, release PR preparation and human-only publication approvals. |
| `docs/DEVICE-ACCEPTANCE-1.3.md`, `docs/assets/` | Provide the physical-device checklist and built-app evidence listed below. |

## Candidate distribution

The HTML application version is `1.3.0`. Dexie schema 6 is native IndexedDB
version 60, with twenty stores. Full backup format v4 contains history and
drafts for all four operations and preferences. V3 restores multiplication,
addition, subtraction and preferences while preserving all division state
and ownership. V1/v2 restore multiplication and preferences while preserving
both notebook engine domains. All restores keep the device-local PIN verifier.
Validation precedes atomic replacement of the selected scope.

Worker revision `160360311f952c20b471` has SHA-256
`53a41576991539d868bcb416655564fb6b5dfac136fa90d5af152530bba12127`.
Nine files are precached under `/MathHero/`. They are the shell, web manifest,
favicon, four PNG icons and the following bundles.

| File | Raw bytes | Gzip bytes (Node zlib defaults) | Vite gzip estimate |
| --- | ---: | ---: | ---: |
| `assets/index-BdLlbqrv.js` | 591,509 | 176,676 | 178.13 kB |
| `assets/index-BOaBkAUF.css` | 38,813 | 8,774 | 8.79 kB |

The ten files total 667,508 raw bytes including the worker. The exact file
set and precache paths were checked together with the HTML version and bundle
references. The distribution excludes docs, screenshots, source attachments,
work sketches, test fixtures and source maps. Vite still warns about the
minified JS chunk exceeding 500 kB. Its gzip estimate is 18.08 kB above the
published 1.2 estimate. Exact per-file hashes and sizes are in the ignored
`test-results/division-05-dist.json`.

## Executed checks

| Command | Local result |
| --- | --- |
| `npm run lint` and `npm run typecheck` | Passed with the final upgrade test. |
| `npm test` | 153 passed across 16 files. |
| `npm run build` | Passed, including base, manifest, icon, worker and distribution checks. The final rebuild reproduced all ten originally verified file hashes. The existing Vite chunk warning remains. |
| `npm run test:e2e -- --config test-results/division-04.config.ts` | All eight profiles ran. 379 passed, the six duplicate diagnosis cases were intentionally skipped, and seven WebKit cases failed. See the investigation below. |
| `npm run test:pwa` | 12 passed across Chromium and WebKit. |
| `npm run test:upgrade` | 18 passed across Chromium and WebKit, including natural upgrade coverage for MVP, 1.1 and 1.2. The archived published builds used the local offline npm cache and reproduced all three worker revisions. |
| `git diff --check` and documentation audit | Passed. The audit resolved 251 local documentation links, anchors and image paths and found no untranslated comments or documentation in scope. |

The first browser launch found an existing preview bound to 4173. The suite
uses the stage 4 alternate-port configuration under ignored `test-results/`
with port 44173 and the same eight projects. Initial sandbox fixtures bound
to loopback but were unreachable to the test runner. The stage's stale
fixtures were stopped and the suites ran with approved local process and
network access. The full browser log is
`test-results/division-05-browser-verified.log`. Its traces and screenshots
are in `test-results/test-results/browser/` because the wrapper is itself in
`test-results/`.

Startup samples cover unthrottled desktop HTTP loopback in fresh Windows
browser contexts. Chromium cold samples were 374/459/420/399/407 ms and warm
offline samples were 170/157/165/165/157 ms. WebKit cold samples were
644/661/558/769/618 ms and warm offline samples were 463/394/375/450/406 ms.

### Windows WebKit failures in the full browser run

| Profile | Failed scenario | Trace evidence |
| --- | --- | --- |
| Phone landscape | Column report guards and history navigation | The tap resolved on the Subtraction link. The page still showed Addition. |
| Phone landscape and tablet portrait | Column report counts and exact child draft | The tap resolved on the Russian Subtraction link. The report still showed the Addition counts. |
| Phone landscape and tablet portrait | Dated column report proof and historical evidence | The notebook module link received a tap. Settings remained open, so the expected addition skill disclosure was absent when the test reached its 30-second limit. |
| Tablet portrait and tablet landscape | Full restore invalidates live division feedback in another tab | Both cases reached the 30-second limit. Portrait stopped waiting for restore confirmation in the second tab. Landscape passed the stale-feedback checks and stopped during a native snapshot after loading the restored practice. |

The isolated rerun used one worker with no concurrent suites or probes. It
passed all nine tablet and cross-tab restore cases and reproduced the three
phone-landscape column report failures at the same navigation points.
The log is `test-results/division-05-browser-focused.log`. The exact command
and trace output directory are below.

```powershell
npm run test:e2e -- --config test-results/division-04.config.ts `
  --project webkit-phone-landscape --project webkit-tablet-portrait `
  --project webkit-tablet-landscape --workers 1 `
  --output test-results/division-05-browser-focused `
  --grep 'guards column reports|shows separate counts and history|shows dated current and historical proof|a full restore in a second tab'
```

A local event probe reproduced an intermittent missing fragment change
after a click reached the intended anchor. A separate comparison navigated
in nine native-tap trials and nine trials with explicit fragment assignment.
The three complete phone-landscape scenarios also passed with an event
observer alone and with the observer and explicit fragment assignment.
The logs are `test-results/division-05-touch-{observe,explicit}.log`.

The original three cases on the original build also passed with
`--trace off`, under `test-results/division-05-browser-no-trace/` with a
matching `.log`. As a separate experiment, a narrowly scoped handler on the
report links assigned the hash only after plain primary pointer clicks.
The original tests with normal tracing passed two cases and still failed
the Russian Subtraction tap in the counts-and-history case. That experiment
is recorded in `test-results/division-05-report-link-fixed.log` and was
removed. The rebuilt candidate reproduces the exact initial distribution.

A rebuilt stage 4 archive at `.playwright/division-05-stage4-comparison/`
reproduced worker `eeada8dbd0186a0b4f6b` and had byte-identical JS and CSS to
1.3.0. The reproducible boundary is the original Windows WebKit
phone-landscape report tests with normal tracing. A trace-disabled pass
shows a difference in reproduction conditions. The browser-level cause
remains unresolved. The release candidate retains the accepted routing,
touch coverage and assertion timeouts.

## Natural 1.2 worker update

The source was archived from `f992f04372481c422a46e62d45b98dc608d84ac3`,
built with its own lockfile and reproduced worker `d8377b92265b069a569b`.
The test compared its bytes with the SHA-256 of the public worker fetched
independently by the coordinator on 29 November 2026,
`c5a74c317d8f43ddf06dca85def7da303060902371297d80638c776efcad2b23`.

The old UI saved one multiplication result and a second-answer draft,
an addition draft with a carry mark and opened help, a subtraction draft
with a borrow mark and incorrect feedback, Dark appearance and a custom
PIN. Both clients kept the old HTML version, JS entry and unchanged native
store contents while the full candidate waited. The second client reloaded
on old assets while both clients were present. An out-of-scope observer
confirmed activation and removal of the old cache after the last app
window closed.

A fresh offline window checked 1.3.0, the cache hash of every asset and all
fourteen old native stores, with six new empty stores. It selected Division,
checked a generated step, brought down a source digit, wrote the next
quotient digit and added a mark. A second offline window resumed the same
exercise, committed row, brought-down digit, current entry and selected
product field. The test exported those records in v4, changed a preference
and restored the real v3 file offline. The preference and old backup scope
were restored while native division and the local PIN verifier stayed equal.
All three old drafts were exercised through the updated UI.

## Screenshots

The four Chromium captures use synthetic fixture history in the built 1.3.0
app. The tests wait for the committed working phase and localized controls.
Visual review confirmed the bracket and column band, the typed zero, the
report totals and the full correction sequence are visible.

| Capture | View and observed state |
| --- | --- |
| [First block](../assets/division-first-block-light.png) | Phone portrait, light Spanish. The selected `15` stays bracketed after the first row of `156 ÷ 3`; the next action is bringing down `6`. |
| [Quotient zero](../assets/division-zero-dark.png) | Tablet portrait, dark Russian. A saved and resumed `816 ÷ 4` draft shows the entered zero and tens band, with the product active. |
| [Division report](../assets/division-parent-summary-light.png) | Tablet landscape, light Spanish. Counts show presented and solved examples, first-check accuracy, independence, corrections, help and unfinished outcomes. |
| [Division history](../assets/division-parent-history-dark.png) | Tablet landscape, dark Russian. Expanded recorded work shows the product mismatch, requested help, retry and subsequent checks. |

## Release acceptance boundaries

Distribution status is maintained in
[GitHub Releases](https://github.com/DmitryGaravsky/MathHero/releases) and
[deployment CI](https://github.com/DmitryGaravsky/MathHero/actions/workflows/deploy.yml).
Stage review, PR CI, integration, publication and independent public HTTPS
and offline verification are coordinator work. Full PR CI should record the
Linux browser result separately from the Windows runs above. The
[1.3 physical checklist](../DEVICE-ACCEPTANCE-1.3.md) records separately
pending user results for iPhone 13 or newer and iPad in both orientations.
Only the human user may approve a manual publication gate.
