# Math Hero

Status: active engineering and coordination instructions.

## Protected main and branch cleanup

`main` requires a pull request, an up-to-date successful `verify` check from
GitHub Actions, and resolved review conversations. Protection applies to
administrators; force pushes and branch deletion are disabled. The required
GitHub reviewer count is zero for this single-owner project; coordinator
review remains part of the delivery process. Never bypass branch protection.
Merged head branches are automatically deleted on GitHub. Before deleting
other temporary refs, verify that their commits are retained in the intended
integration or main history. Keep the active release branch through delivery.

## MathHero 1.3.0 release scope

The user authorized implementation on 29 November 2026 after the design chat.
Read `docs/product/REQUIREMENTS-LONG-DIVISION.md` and
`docs/DELIVERY-LONG-DIVISION.md`. Use five sequential Sol stage chats in this
shared checkout. The coordinator owns branches, commits, PRs and acceptance;
workers must not create chats or agents or perform Git mutations.
Keep the complete release on `codex/release-1.3` until coordinator acceptance.
Preserve all existing behavior and stored data. The two child home cards
lead to multiplication and a notebook chooser for addition, subtraction
and division. Division has a separate engine and evidence domain. It uses
four exact examples per session, with a three-digit dividend and divisor
from 1 to 9. The child selects the first block, writes each step and brings
down each digit. The place band, bracket and manual marks preserve independent
credit. Schema 6 adds division stores and v4 backs up all operations and
preferences. Legacy restores preserve the domains outside their scope.

Prepare release documentation in the release PR against the exact version,
contents and verified behavior. Mechanical publication must require no later
wording/status edit. Link releases and CI for live distribution status. Date
historical evidence and distinguish tested candidates from published artifacts.
Claim hosted checks only after independent verification. Use
[GitHub Releases](https://github.com/DmitryGaravsky/MathHero/releases) and
[deployment CI](https://github.com/DmitryGaravsky/MathHero/actions/workflows/deploy.yml)
for distribution status and `docs/DEVICE-ACCEPTANCE-1.3.md` for the results
on physical iPhone and iPad.

Only the human may approve a protected environment or manual publication gate.
Send its review URL and wait; never approve on their behalf or bypass the gate.
After their approval, resume monitoring and artifact verification.

## Historical acceptance: MathHero 1.2

The user approved column arithmetic in the design chat on 16 November 2026.
Read `docs/product/REQUIREMENTS-COLUMN-ARITHMETIC.md` and
`docs/DELIVERY-COLUMN-ARITHMETIC.md` for the implemented scope and evidence.
Five sequential Sol stage chats, coordinator review and PRs delivered 1.2.0
through `release/column-arithmetic`. The complete release was merged into
main and published on Pages on 17 November 2026. Automated acceptance and
public HTTPS/offline checks passed. The user confirmed successful operation
after updating on iPhone and iPad on 17 November 2026. MathHero 1.2 acceptance
is complete; see `docs/DEVICE-ACCEPTANCE-1.2.md` for the user-reported sign-off
and its scope. Completed 1.1 acceptance remains historical.
The coordinator owns Git, stage PRs, acceptance and publication. Workers must
not create chats or agents. Preserve multiplication behavior and all old data.

Start addition and subtraction with two three-digit operands and independent
practice. Manual carry ones and borrow dots are optional working notes, not
app-provided help. Persist digits, marks, active place, hint exposure and phase
together. The child home uses the approved counters and notebook illustrations.
Keep new documentation/comments English and every product label in ES/RU.

## Established behavior and release process

Read `docs/DELIVERY-1.1.md` alongside the historical MVP delivery record.
MathHero 1.1 was delivered through six sequential Sol stage chats, coordinator
review and stage PRs. It was published before the 1.2 release. For future staged
releases, keep implementation on an integration branch until acceptance; only
a reviewed complete release may reach main and Pages. Follow the current user
request when deciding the scope and coordination of subsequent work.
The user's latest decisions supersede the feedback document: use a simple
default parent PIN of 1234 as a mode-switch confirmation, allow changing/resetting
it without deleting learning data, and do not build a recovery-code system.
Keep stored PIN verification data hashed; this local gate is not an account or
security boundary. Correct answers advance automatically after brief feedback;
incorrect-answer explanations wait for the child's action. Never advance a
hidden/paused practice or count feedback time as response time.
Preserve existing data and backup compatibility. Do not create further agents
or chats from stage chats. The coordinator owns Git/PR operations and delivery
records. All new documentation and comments must be English.

## Product and scope

Read `docs/specification.txt` and `docs/DELIVERY.md` before implementing a stage.
This is a React + TypeScript + Vite PWA for multiplication fluency and
three-digit column arithmetic and exact long division, with RU/ES, local
IndexedDB storage and GitHub Pages deployment. No backend or accounts. The
1.1 multiplication baseline is in `docs/product/REQUIREMENTS-1.1.md`.
The addition, subtraction and division requirements extend that baseline.
The original specification preserves the MVP history. Explicit subsequent
user decisions take precedence. Record resolved ambiguities.
Keep all repository documentation and source-code comments in English,
including the specification, stage reports, README and delivery records.
Keep the product UI localized in RU and ES.

## Stage coordination

The user requested one separate Codex chat per development stage and a
coordinating chat that reviews results and requests corrections. Run stages
sequentially in this shared checkout. Do not start a dependent stage before
the coordinator accepts its prerequisite. Do not spawn additional agents
unless explicitly asked. Do not create extra stage chats from a worker chat.
Each stage must leave a handoff with changed files, executed checks, results,
known limitations, and outstanding acceptance criteria in `docs/stages/`.
The coordinator records actual chat IDs and acceptance evidence in the
release's delivery record. `docs/DELIVERY-LONG-DIVISION.md` records 1.3.
`docs/DELIVERY-COLUMN-ARITHMETIC.md`, `docs/DELIVERY-1.1.md` and
`docs/DELIVERY.md` preserve earlier history.
Never represent planned, unexecuted, simulated, or device-only checks as passed.

## Engineering and verification

Keep the mathematical and adaptive engines independent of React. Inject clocks
and random sources where required for reproducible algorithm tests.
Cover all 144 directed facts and 78 canonical pairs. Keep speed and accuracy
separate. Mastery needs evidence across days, not a single session.
Background time must not count as response time. Persist resumable sessions.
Use transactional, versioned backups with validation before data replacement.
Keep every UI string localized. Default ES, sound off, animations on.
Offline caching is required for the completed MVP.
Use meaningful engine, persistence, and browser acceptance tests. Real iPhone
and iPad acceptance is distinct from automated WebKit/device emulation.
Verify dependency and GitHub Action compatibility when selecting versions;
commit a lockfile. Deploy only built dist assets to Pages, with the actual
case-sensitive repository base path. Do not publish the source attachment as
part of dist. Do not add child identifiers, telemetry, or cloud synchronization.

## Environment

Windows PowerShell; workspace `D:\GitHub\MathHero`. Node 24.22.1, npm 11.19.1,
Git 2.51.1 and authenticated GitHub CLI were verified during preparation.
The global npm registry points to an unavailable npmproxy. Use this project's
.npmrc; do not change global settings for other projects.
Sandbox networking fails DNS here. Approved escalated read-only probes to
registry.npmjs.org and api.github.com succeeded. A sandbox-only gh auth failure
does not establish expired credentials. Request normal tool escalation when
necessary; do not bypass policy or ask the user to disable safeguards.
The user authorized the public https://github.com/DmitryGaravsky/MathHero
repository, MIT licensing, and the complete development/deployment workflow.
Use GitHub Pages (base /MathHero/), not Sites hosting. The user has iPhone and
iPad and will perform real-device acceptance after implementation is complete.
Use the repository-local GitHub noreply identity for this personal project.
The user explicitly chose unsigned commits for MathHero; local commit.gpgsign
is false. Preserve other repositories' global signing settings.
