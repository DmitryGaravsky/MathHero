# MathHero 1.3 stage 3 — child division notebook

Implemented locally on 29 November 2026 in `codex/division-03-child`.
The stage candidate reports application version `1.2.0`, Dexie schema 6
and backup format 4. Coordinator acceptance is complete. [PR #16](https://github.com/DmitryGaravsky/MathHero/pull/16)
was merged into the release integration branch after corrected [CI](https://github.com/DmitryGaravsky/MathHero/actions/runs/46263733867)
passed 147 unit tests, 362 browser scenarios, 12 PWA checks and 16 native upgrade
checks, with six intentional diagnostic duplicates skipped.

## Changed files

| Files | Change |
| --- | --- |
| `src/app/App.tsx`, `ModeShells.tsx`, `router.ts` | App-owned controller and repository, child route, one-use chooser entry and PIN cover. |
| `src/features/column/ColumnChooser.tsx`, `src/locales/{es,ru}.json` | Division beside addition and subtraction, resume state, notebook subtitle and localized controls. |
| `src/features/division/DivisionController.ts`, `useDivisionPractice.ts` | Serialized commands and checkpoints, release on departure, ownership observation, active time and live feedback. |
| `src/features/division/DivisionPractice.tsx`, `DivisionExercise.tsx`, `DivisionNotebook.tsx`, `divisionLabels.ts` | Start and resume, school corner, physical and touch input, step checks, correction, manual marks, local help and session completion. |
| `src/styles/division.css`, `src/main.tsx` | Themed notebook, bracket, working-place band, compact and landscape layouts. |
| `tests/divisionController.test.ts`, `tests/browser/divisionExperience.spec.ts`, `tests/support/divisionControls.ts`, `tests/support/divisionFixtures.ts`, `tests/pwa/offline.spec.ts` | Lifecycle races and timing, notebook flows with valid v4 backups, and built-worker offline resume. |
| `docs/architecture/LONG-DIVISION.md` | Child integration and lifecycle contract. |

## Interaction decisions

- A live nonfinal pass displays feedback for 450 ms before enabling the next
  source digit. The child brings that digit down explicitly. A live final pass
  advances after 800 ms if the exact check snapshot is still owned and visible.
  Restored final feedback waits for the child's Next or Summary action.
- Product and remainder fields reserve two digit positions. The empty outline
  starts at the right edge and expands for a typed second digit. The overflow
  position keeps an incorrect two-digit entry at hundreds on the paper. A
  brought-down source digit stays beside the written remainder, including
  a leading written zero.
- The keyboard retains its three-column order on compact and landscape
  screens. On short portrait screens, navigation scrolls with the page so the
  current row and the keypad can share the viewport. Landscape places the
  keypad beside the paper. The earlier rows remain on the same paper.
- Choosing a first block or bringing down a digit changes the neutral place
  cue and preserves independent credit. After a first-block miss, Correct
  focuses the current selection and shows a neutral prompt to choose the first
  digit or the first two digits. A Help action commits exposure and explains
  only the current step.

## Local verification on 29 November 2026

| Check | Result |
| --- | --- |
| `npm run lint`, `npm run typecheck` | Passed. |
| `npm test` | 147 passed across 15 files, including nine new division controller cases. |
| `npm run build` | Passed. Worker revision `5b2a2195e347e85293f2` precaches nine app assets under `/MathHero/`. The existing Vite raw chunk warning is present at 561.88 kB minified and 170.59 kB gzip. |
| Existing browser regression suites | 168 existing cases passed across `childExperience`, `columnExperience`, `modes`, `themeVisuals` and `progressBackup`. The combined run also exposed a new division test race. The PIN test now awaits confirmed parent mode before changing the hash. |
| `npm run test:e2e -- divisionExperience.spec.ts` | 56 passed across Chromium and WebKit in phone and tablet portrait and landscape. |
| Bracket and zero screenshot rerun | 16 passed after adding explicit waits for the committed row and locale. The rerun produced 70 screenshots and checked whole-board and keypad fit at 320 × 568 and 568 × 320 in both engines. |
| `npm run test:pwa` | 12 passed across Chromium and WebKit. Both engines reopened the built app in a new offline window, resumed the saved quotient zero, committed its subtraction row and reopened the next blank quotient cell offline. |

The controller tests use the real repository with fake IndexedDB, an injected
clock and transaction barriers. They cover rapid edits queued behind saving,
release before reentry, claims before and after commit, pagehide during a
check, time excluded during saving, help and feedback, counted time while
waiting to bring down, and stale feedback after another owner or a restore.

The browser cases drive the actual child controls for `648 ÷ 3`, `156 ÷ 3`,
`816 ÷ 4`, `840 ÷ 4` and `100 ÷ 4`. They check incorrect product, remainder,
first block and quotient, partial replacement, keyboard focus, touch, manual
marks, first-pass independent and helped outcomes, corrected outcomes, blank
and explicit zero through pause and operation switching, PIN cover, full
backup round-trip and a second tab restoring over live feedback.

## Notebook screenshots

Playwright captures are local to this checkout under
`D:\GitHub\MathHero\test-results\division-03`. Each scenario has a device
and browser suffix. The captures below show the committed bracket, explicit
zero, final entry and cleared band after the solve. Visual review checked
the bracket in both themes, the aligned `01` and `16` rows, the cleared band
on `204` and the full working board with the keypad in compact and landscape
viewports.

| Capture | Path from the checkout root |
| --- | --- |
| 156 ÷ 3, first row accepted, light ES phone | `test-results/division-03/divisionExperience-156-3-b-3d19f-nd-earns-independent-credit-chromium-phone-portrait/156-bracket-light-es.png` |
| 156 ÷ 3, first row accepted, dark RU tablet | `test-results/division-03/divisionExperience-156-3-b-3d19f-nd-earns-independent-credit-webkit-tablet-portrait/156-bracket-dark-ru.png` |
| 816 ÷ 4, typed zero, light ES phone | `test-results/division-03/divisionExperience-816-4-k-6faf2-and-full-backup-replacement-chromium-phone-portrait/816-zero-light-es.png` |
| 816 ÷ 4, checked zero with the band still on tens, dark RU tablet | `test-results/division-03/divisionExperience-816-4-k-6faf2-and-full-backup-replacement-webkit-tablet-landscape/816-zero-checked-dark-ru.png` |
| 816 ÷ 4, full working board and keypad at 320 × 568 | `test-results/division-03/divisionExperience-816-4-k-6faf2-and-full-backup-replacement-chromium-phone-portrait/816-final-entry-320-dark-ru.png` |
| 816 ÷ 4, full working board and keypad at 568 × 320 | `test-results/division-03/divisionExperience-816-4-k-6faf2-and-full-backup-replacement-chromium-phone-portrait/816-final-entry-568x320-dark-ru.png` |
| 816 ÷ 4, full working board and keypad, dark RU phone landscape | `test-results/division-03/divisionExperience-816-4-k-6faf2-and-full-backup-replacement-chromium-phone-landscape/816-final-entry-dark-ru.png` |
| 816 ÷ 4, completed board, light ES tablet | `test-results/division-03/divisionExperience-816-4-k-6faf2-and-full-backup-replacement-chromium-tablet-portrait/816-complete-light-es.png` |
| 816 ÷ 4, completed board, dark RU phone | `test-results/division-03/divisionExperience-816-4-k-6faf2-and-full-backup-replacement-webkit-phone-portrait/816-complete-dark-ru.png` |

## Compact header correction — 29 November 2026

[PR #16 verification](https://github.com/DmitryGaravsky/MathHero/actions/runs/46262210125)
for `9e07376` passed 360 browser cases with six intentional skips and two
failures. Linux Chromium and WebKit both measured a 334px document scroll
width at the 320 × 568 Russian resize in the 816 ÷ 4 scenario.

Windows Chromium and WebKit reproduced the same failure mode at 330px with
Verdana substituted for the default system font. The measured right edge of
the parent-mode button was 330px while the header ended at 310px. The board,
keypad, navigation, tools and footer stayed within the viewport. The compact
division header now reserves the language switch's width and puts the brand
and mode control in bounded, wrappable columns. The narrow layout uses a
smaller brand icon and tighter spacing. Both labels remain readable and the
test still checks the document's full scroll width. A failure now reports
the elements that extend beyond the viewport.

The correction build passed lint, typecheck and distribution verification.
Worker revision `6d54201a698edda8864a` precaches nine app assets. The 816 ÷ 4
scenario retains the 320 × 568 and 568 × 320 regressions. Its 320px Russian
check also uses a wider font, verifies the mode button stays inside the header,
opens the marks controls and checks the whole board and keypad fit together.

The existing 390 × 844 and 844 × 390 phone projects exercise iPhone 13
full-screen CSS dimensions. The 816 ÷ 4 scenario also checks the installed
Playwright iPhone 13 browser viewport dimensions, 390 × 664 and 750 × 342,
in both engines. These checks use the project's emulated mobile browser.
All eight `816 / 4` reruns passed across the phone and tablet matrix.

Inspected correction captures are under
`test-results/division-overflow-after/divisionExperience-816-4-k-6faf2-and-full-backup-replacement-webkit-phone-portrait/`
relative to the checkout. See `816-header-320-wide-font-ru.png`,
`816-final-entry-iphone-13-portrait-ru.png` and
`816-final-entry-iphone-13-landscape-ru.png`. The corrected candidate passed
Linux CI against `ca0d85dbde17f5041a3c1b5a3626ac0a59275307` before integration.

## Outstanding acceptance

- Physical acceptance covers iPhone 13 as the minimum phone target and iPad,
  both in portrait and landscape. The user performs those checks. Hosted
  checks and release publication belong to the complete release.
- The full subtract-zero row follows the pilot interaction defaults. Its
  fit with the child's school convention remains a device-acceptance question.
- Page departure drains accepted edits while the browser lets IndexedDB run.
  Abrupt process termination before a native commit remains outside that
  guarantee.
- Stage 4 can read the existing division journal and feature stores.
  Report each example once for outcomes and use stable check sequence for
  row history. Preserve the child route and the engine's recorded distinction
  between independent, helped and corrected work.
