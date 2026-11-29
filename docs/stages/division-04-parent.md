# MathHero 1.3 stage 4 — parent division report

Implemented locally on 29 November 2026 (Europe/Paris) in
`codex/division-04-parent`. This candidate reports app version `1.2.0`,
Dexie schema 6 (native IndexedDB version 60), backup format 4, division
session schema 1 and selection policy 1. Coordinator acceptance is complete.
[PR #17](https://github.com/DmitryGaravsky/MathHero/pull/17) was integrated after
[full CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46287969644)
passed 153 unit tests, 386 browser scenarios, 12 PWA checks and 16 native
upgrade checks, with six intentional diagnostic duplicates skipped.

## Changes

| Files | Change |
| --- | --- |
| `src/app/router.ts`, `src/app/ModeShells.tsx` | Protected division report route in the existing parent shell. |
| `src/features/parent/ParentModules.tsx`, `ParentColumnReport.tsx`, `ColumnProofDetails.tsx` | Shared notebook operation links and localized proof dates. |
| `src/database/divisionParentRead.ts` | Five-row overview, indexed session pages and details, and on-demand review reconstruction and timing. |
| `src/features/parent/ParentDivisionReport.tsx`, `ParentDivisionHistory.tsx`, `src/features/division/divisionLabels.ts` | Whole-example outcomes, feature evidence, review proof and step history. |
| `src/locales/{es,ru}.json`, `src/styles/{parent,division}.css` | Spanish and Russian report labels, themed disclosures and compact operation navigation. |
| `tests/divisionParentRead.test.ts`, `tests/support/divisionReportFixtures.ts`, `tests/browser/divisionParentReport.spec.ts` | Read-model and browser acceptance using replay-validated version 4 backups. |
| `docs/architecture/LONG-DIVISION.md` | Read bounds, outcome interpretation, timing and proof reconstruction. |

## Reporting decisions

- The two start groups partition whole examples. All five feature groups have
  their own counts. Each example enters accuracy once its first result is
  known. A failed step establishes a miss immediately, even while the exercise
  remains open. Correct partial work remains pending while open. Skipped and
  ended-early examples retain any known miss. Help and correction can overlap.
- Feature observations show the first mismatched field in recent known
  outcomes on fresh pairs. Support days and current proof are separate from
  the proof that the engine recorded at an earlier review. A later miss
  resets current support and proof. Expanding an earlier review reconstructs
  its dated proof from the engine's recorded transitions and preceding reset.
- History pages eight sessions by start sequence and orders recorded entries
  by commit sequence within each session. Each example's final cumulative
  duration contributes once to the session total. Timing uses independent
  examples from the latest 24 sessions, grouped by starting block and the
  positions of quotient zeros, nonzero remainders and two-digit products.
  Parent-facing time uses the existing one-decimal formatter.

## Local verification on 29 November 2026

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm test` | 153 tests passed in 16 files, including six new read-model tests. |
| `npm run build` | Typecheck, production build and distribution verification passed. Worker revision `eeada8dbd0186a0b4f6b` precaches nine app assets at `/MathHero/`. The existing Vite chunk-size warning remains at 591.50 kB minified and 178.13 kB gzip. |
| Initial affected browser matrix | 72 passed across `divisionParentReport`, `columnParentReport` and `modes` in all eight Chromium and WebKit projects. |
| Browser matrix before the Russian proof punctuation correction, worker `1aece09477c91154b424` | 64 passed. The matrix included 24 division report, 24 addition and subtraction report, and 16 focused child division cases. |
| Proof rerun on worker `eeada8dbd0186a0b4f6b` | Eight passed, including current and historic dated proof in Russian with corrected punctuation. |

The read-model tests check the starting-block partition across all 2,545
supported exact pairs and reconcile the bounded overview against the stored
examples. They check ordered steps and hints, the exact 8,100 ms session
total and 845 ms open checkpoint, and typed zero in a saved next step.
They also compare reconstructed 24-hour and 72-hour reviews against recorded
dates and verify a second proof chain rebuilt after a miss, where same-day
and helped solutions add no support.

The local Playwright run used an ignored wrapper at
`test-results/division-04.config.ts` to start the same built app and browser
projects on port 44173 after the default preview port was unavailable. An
initial focused run exposed a settings navigation race in the proof test.
Waiting for the parent home route before opening its navigation fixed the
test. The fixture data enters through the normal Settings import.

The browser matrices and the proof rerun used these commands:

```powershell
npm run test:e2e -- --config=test-results/division-04.config.ts divisionParentReport.spec.ts columnParentReport.spec.ts modes.spec.ts --output=test-results/division-04
npm run test:e2e -- --config=test-results/division-04.config.ts divisionParentReport.spec.ts columnParentReport.spec.ts divisionExperience.spec.ts --grep 'divisionParentReport\.spec\.ts|columnParentReport\.spec\.ts|816 / 4|two-action entry' --output=test-results/division-04-final
npm run test:e2e -- --config=test-results/division-04.config.ts divisionParentReport.spec.ts --grep 'opens dated proof' --output=test-results/division-04-proof-final
```

The matrix covers 390 × 844 and 844 × 390 phone viewports, 820 × 1180
and 1180 × 820 tablet viewports, Playwright iPhone 13 browser viewports
at 390 × 664 and 750 × 342, and the report's 320 × 568 regression with
Russian and a wider font. The narrow operation links wrap to a second row
as needed while keeping each label whole. The child test also retained the
568 × 320 and wide-font header regressions.

## Inspected browser captures

Playwright screenshots are local to the checkout. The captures below show the
committed report, keyboard focus, partial history and the progression from an
incorrect check to a helped correction. Review captures were taken after
both the committed proof and the selected locale were visible.

| Capture | Path from the checkout root |
| --- | --- |
| Spanish light overview and keyboard focus, tablet portrait | `test-results/division-04-final/divisionParentReport-shows-4e6ce--in-both-locales-and-themes-chromium-tablet-portrait/division-report-light-es.png` |
| Russian dark overview with wide font and whole operation labels, 320 × 568 | `test-results/division-04-final/divisionParentReport-shows-4e6ce--in-both-locales-and-themes-webkit-phone-portrait/division-report-320-dark-ru.png` |
| Correct partial work still pending, Spanish light phone | `test-results/division-04-final/divisionParentReport-shows-4e6ce--in-both-locales-and-themes-chromium-phone-portrait/division-history-partial-light-es.png` |
| Product mismatch, later hint and corrected check, Russian dark phone | `test-results/division-04-final/divisionParentReport-shows-4e6ce--in-both-locales-and-themes-webkit-phone-portrait/division-history-corrected-help-dark-ru.png` |
| Current support dates and the 73-hour review, Russian dark tablet | `test-results/division-04-proof-final/divisionParentReport-opens-62fa9--earlier-proof-after-a-miss-chromium-tablet-portrait/division-current-proof-dark-ru.png` |
| Historical 25-hour review after a later miss, Russian dark tablet | `test-results/division-04-proof-final/divisionParentReport-opens-62fa9--earlier-proof-after-a-miss-chromium-tablet-portrait/division-historical-proof-after-miss-dark-ru.png` |

## Outstanding acceptance

- An explicitly opened historical review may walk backward to the first
  session if the feature had no earlier miss. Indexed batches bound those
  reads at a time. The overview and ordinary history pages are bounded
  independently of that reconstruction.
- Complete release regression, native update acceptance and publishing
  belong to stage 5. Physical acceptance remains pending on iPhone 13 as
  the minimum phone target and on iPad, both in portrait and landscape.
