# Testing

Verification instructions for MathHero 1.3.0.

From the repository root, install dependencies and run:

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run browsers:install
npm run test:e2e
npm run test:pwa
npm run test:upgrade
```

On Linux CI, install Chromium and WebKit with their system dependencies by
running `npx playwright install --with-deps chromium webkit`. Stop standalone
preview processes when using the acceptance fixtures. The browser suite serves
the candidate build on port 4173. The PWA and native-upgrade fixtures use
4174 and 4175. Check ignored `test-results/` and `playwright-report/` for
local browser artifacts.

| Suite | Scope |
| --- | --- |
| Vitest | Multiplication facts and mastery, column regrouping, all 2,545 exact division pairs, seeded selection and replay, evidence, repositories, stale writes, v1–v4 backup and rollback |
| Browser | Chromium and WebKit, phone and tablet in both orientations, ES/RU, both themes, route and PIN guards, real input and correction, saved drafts, report history and contrast |
| PWA | Install, scoped caches, offline division and explicit zero resume, multi-client updates, failed downloads and desktop loopback startup samples |
| Native upgrade | Empty and populated published databases, preserved drafts and PIN, scoped legacy restore and natural worker updates with offline resume |

The full baseline diagnosis runs once per engine. Six duplicate runs in other
viewport projects are deliberately skipped. The native harness archives and
builds the three pinned commits under ignored `.playwright/`. It installs an archive's
original lockfile in isolation when it differs from the current one and verifies
the published worker revision before starting Playwright.

| Published build | Commit | Worker revision |
| --- | --- | --- |
| MVP | `923d1f634047322e688eafb38679ad3dba66e1d7` | `7a73513eb82bcfc66d1d` |
| 1.1 | `9309abde58cff9c001e7944f29d2b727965ee093` | `01ee92a8204ef083b478` |
| 1.2 | `f992f04372481c422a46e62d45b98dc608d84ac3` | `d8377b92265b069a569b` |

Keep the pinned commits available in local Git history. Native tests with
workers blocked compare original store indexes and records immediately after
migration, check new stores and restore exports made by published versions.

The natural 1.2 update test starts with the published worker and creates
multiplication, addition and subtraction drafts, preferences and a custom
PIN through the old UI. Both controlled clients stay on 1.2 while the new
worker waits. Activation follows closure of all controlled clients. A new
offline window checks the 1.3.0 HTML version, SHA-256 of each cached asset,
native IndexedDB version 60 and every preserved old store. It saves and resumes a
division draft offline, exports v4 and restores the old v3 file within its
original scope. The MVP and 1.1 upgrade tests remain in the suite.

The browser suite exercises `648 ÷ 3` for intermediate work, `156 ÷ 3`
for the first-block bracket, `816 ÷ 4` for an internal zero, `840 ÷ 4` for
a trailing zero and `100 ÷ 4` for targeted correction. It includes iPhone 13
viewport checks, a separate 320 px regression and tablet coverage.

Use the [1.3 iPhone and iPad checklist](../DEVICE-ACCEPTANCE-1.3.md) on real
hardware. The [release-candidate handoff](../stages/division-05-release.md)
records local runs, compressed sizes, output hashes and screenshots.
