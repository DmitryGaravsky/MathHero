# Long division engine and storage contract

The MathHero 1.3 candidate has a pure TypeScript division engine under
`src/engine/division/`. The [product requirements](../product/REQUIREMENTS-LONG-DIVISION.md)
define the scope. Session schema 1 and selection policy 1 are versioned separately
from column addition and subtraction and from multiplication.

## Arithmetic and notebook

`DivisionExercise` accepts exact pairs with dividends 100–999 and divisors 1–9.
`divisionPairId` returns the ordered pair in `dividend/divisor` form. Dividend
places are zero-based from left to right. Place `0` is hundreds, `1` is tens,
and `2` is units. `divisionWork` computes the shortest valid block and each
row's partial dividend, quotient digit, product and remainder. The corner
view can place the quotient in a separate row below the divisor, omit the
unused leading position and align subtraction entries to their dividend place.

The first row opens with a single selected dividend digit and a blank quotient.
The child may select the one- or two-digit prefix before checking. A check
evaluates the chosen prefix before the numeric fields. An overly short or long
prefix remains selected until the child changes it. The engine never fills in
the shortest prefix on a miss. After a passed row, the exact next source digit
must be brought down by a journaled action. `divisionRow` derives the visible
partial dividend from the checked previous remainder and the source digit. Use
`activeDivisionPlace` for the default soft highlight. It keeps the previous
place through the bring-down phase and clears on the final correct check.

The current row has `quotient: number | null`, decimal digit strings for
`product` and `remainder`, three optional marks and an active field. `null` and
`""` are blanks. A zero step requires three explicit entries, including the
quotient and the product zero. Product and remainder accept up to two digits
and compare numerically, so leading zeros remain visible if entered. The
remainder's capacity lets the child submit an incorrect two-digit value for
feedback. The marks belong to their current row and dividend positions, and
passed rows preserve them with the rest of the submitted work.

`editDivisionInput` handles field selection, digit entry, erase and marks. A
fresh selection or retry replaces an existing value on the first keystroke.
`appendDigit` preserves whether a second decimal digit can be appended after
a first digit or after erasing back to one digit. Entering the quotient moves
to the product. Entering the second product digit moves to the remainder.
Neither focus change uses the expected answer. Allow checking once any numeric
entry is present. The first mismatched entry, including a missing entry, is
reported in the order quotient, product, remainder after the prefix check.

## Session and journal

There is one open division session. The session has an ID, uint32 seed,
recorded time zone, raw start timestamp, start sequence, up to four issued
examples, and an open draft or an end record. `examples.at(-1)` is the current
example while `draft` is present. Examples keep their raw issue time, selection,
outcome, first miss, final check ID, hint exposure and cumulative active time.
Drafts keep the current input, passed rows, the current brought-down source
place, checks in the current row and feedback. The passed rows keep the actual
input as well as the place and check ID.

| Action | Effect |
| --- | --- |
| `start` | Issues an ordinary exact problem with a blank independent draft. |
| `check` | Captures the entry and time. A miss freezes the row. A correct nonfinal check freezes that row and waits for bring-down. A correct final check commits the solve and freezes final feedback. |
| `retry` | Explicitly exits incorrect feedback and focuses the reported field or first-block selection. It keeps all submitted values and marks. |
| `bring-down` | Consumes the next dividend place only during the bring-down phase. It keeps the previous work and opens a blank row. |
| `hint` | Captures the current unsolved row and sets sticky help for that example. Repeat opens can be recorded without counting an extra helped exercise. |
| `advance` | Consumes final correct feedback. It issues a new example or closes the session after the fourth. |
| `skip` | Records an unsolved example as skipped and consumes its slot. It issues the next example or closes after the fourth. |
| `finish` | Ends deliberately. The current unsolved example is marked ended early. A solved example keeps its outcome, and a finish after the fourth solve closes normally. |

A hint must be committed before rendering the explanation. `divisionWork`
provides the explanation data at index `draft.passed.length` during answering
or incorrect feedback. Keep the expanded hint panel in view state. The cue,
manual marks and bring-down produce no hint entry. Hint exposure remains sticky
through retry and subsequent rows of the same example.

Check numbers begin at 1 per row. Example ordinals and step indices begin at
0. Check IDs are `${sessionId}:${ordinal}:${stepIndex}:${checkNumber}`. Checks
store commit sequence, raw and effective time, local day, cumulative active
milliseconds, the submitted input, place, hint exposure and mismatch. Step
numbers and the prior attempt IDs remain stable on retry, checkpoint and replay.

`checkpointDivisionDraft` accepts only editable input and nondecreasing time.
In bring-down it accepts a time-only checkpoint. Feedback permits only the
same input and time. A controller resumes from the saved snapshot and leaves
restored final feedback waiting for deliberate continuation. It can schedule
brief feedback and dispatch `advance` for a live final check while visible and
owned. A delayed callback should target the exact revision that produced it.

## Time and evidence

Inject wall time into journal entries and a monotonic clock into
`DivisionActiveTimer`. Record accumulated milliseconds per example. Count only
visible answering and deliberate bring-down. Pause the timer for hidden or
covered practice, explicit pause, hint display and either feedback phase.
Persist the elapsed duration and create a new clock origin on restore. The
timer keeps its value on a repeated or backwards sample. A backwards wall
timestamp stays in history, while the journal cursor's effective time remains
at the highest committed timestamp. An example that observes a backwards wall
timestamp from issuance through completion cannot add dated support.

`firstCheck` is pending after any number of passed rows until the example is
solved. The first failed row check permanently establishes a whole-example
miss. The final success without earlier misses establishes a first-pass
success, even if helped. `status` records whether the example is open, solved,
skipped or ended early. A closed unsolved example can retain a known miss.
`summarizeDivisionExamples` counts pending only for open examples whose
first-check outcomes are still unknown. Use `firstPass + firstMiss` as the
accuracy denominator when greater than zero. Independent means solved on the
first check of each row with no hint. Corrected means solved after a miss and
can overlap with helped. Parent timing can compare independent examples with
similar work from `divisionWork`. Times provide no speed credit or reward.

The pool and selection order are deterministic from the seed, ordinal,
prior exposures and seen pairs. In a full session, slot 1 opens with a
one-digit start and no quotient zeros. Slot 3 guarantees a two-digit start if
the preceding slots lacked one. Slot 4 guarantees a quotient-zero problem if
one has yet to appear. The second slot can include division by 1 on one of eight
seeds when no due review or missed feature needs attention. Remaining choices
prioritize due reviews, recent misses, unseen features and least recent
practice. After a miss, the selector prefers a fresh separator outside the
example's most specific feature when the next slot allows one. It can then
revisit that feature with different operands. Zero features take precedence
over intermediate remainders and starting block length for this purpose.
The catalogue has 2,545 pairs. Search is bounded to the eligible pools. An
exhausted slot can use a previously seen pair once per session.

Every issued pair enters the seen set, including on skip or early finish.
The two starting-block tags partition the issued examples. The other feature
tags can overlap with either starting-block tag and with each other.
Feature rows keep counts, latest exposure, up to four fresh known outcomes,
two supporting solutions and current retained proof. A miss clears support
and retained proof for its features on the first failed check. Partial passes,
helped solutions, corrections and repeated pairs add no support. Retained
proof needs a further independent fresh solution after two supporting
solutions on different local days and in different sessions. An issued review
requires a different session and local day and at least 24 elapsed hours since
the previous practice. The gap is 72 hours when retained proof is current.
Local-day checks use both the recorded day and reinterpretation in the current
time zone. Gaps apply before issuance, so waiting on an issued example cannot
turn it into a qualifying review. These pilot rules describe observed delayed
performance and carry no multiplication mastery or achievement effects.

## IndexedDB and ownership

Dexie schema 6 (native IndexedDB version 60) adds six division stores without
rewriting the fourteen pre-existing stores. New stores start empty.

| Store | Key and use |
| --- | --- |
| `divisionSessions` | Session ID, a unique marker for the sole open session, and an index on start sequence. The row wraps the full session with local owner and revision. |
| `divisionChecks` | Stable check ID, indexed by check sequence and session ID. |
| `divisionProgress` | Feature key. Each of the five features has at most one aggregate row. |
| `divisionJournal` | Contiguous division sequence, indexed by session ID. |
| `divisionSeen` | A single bitset row for previously issued operands. Membership is bounded by the three-digit by one-digit operand domain. |
| `divisionState` | A single row for the generation and the journal cursor. |

`DivisionRepository.readOpen` observes the generation and open snapshot in a
single read. `claim` compares that observation in its write transaction and
starts a session when the observation is still empty. An explicit resume may
take ownership from the observed owner. Subsequent edits and commands require
the latest token from a successful write. A token binds session ID,
generation, owner and revision. Every accepted write increments the revision.
Pause can save an input/time checkpoint and release ownership in one write.
Checkpoint, claim and release of an existing session consume no journal
sequence. A closed session drops its owner and open marker.

`applyDivisionEvent` takes a previously validated snapshot, open session ID,
cursor, feature progress and seen-pair membership. It returns a new snapshot,
cursor, optional check, optional issued selection and changed feature rows.
The repository commits these and the event together. For selection, it reads
the bounded feature table and bitset. Checkpoints and ordinary commands make
no history scans. All repository writes accept an `AbortSignal` and can be
cancelled up to the native transaction commit. Once a claim commits,
the controller must use its returned token to release ownership on departure.

## Child practice

The child notebook card opens the shared operation chooser. Choosing Division
passes a one-use entry intent to the child route. A direct link, reload or
return from parent mode reads the saved state and presents Start or Resume.
`App` owns the division repository and controller across route unmounts. The
hook tracks route, visibility, page transitions and the parent PIN cover.

The controller keeps the rendered input and last committed token separately.
An edit updates the local view and queues a checkpoint. Edits during a
checkpoint queue a subsequent write with the latest input. Commands consume the
last accepted revision. Departure aborts a pending claim or command, drains
accepted edits, and releases the token with the remaining input and elapsed
time. A command that has already committed supplies the token for release.
The Dexie observer compares ownership after queued work. The repository's
generation, owner and revision check also protects a command that reaches
storage before an ownership notification.

The timer starts once the matching exercise is visible. Pending checkpoints
pause timing while leaving the keypad available for rapid entry. Claiming,
journal writes, hidden or PIN-covered views, hints and feedback pause timing.
A live nonfinal pass shows brief feedback, then time resumes while waiting
for the child to tap the next source digit. A live final pass schedules one
advance tied to the exact owned snapshot. Restored final feedback shows a
Continue or Summary control. A hint writes its journal event before the
current step's explanation opens and locks entry until the panel closes.

The corner board projects the current draft and the checked inputs. Each
brought-down digit is placed beside the preceding written remainder as a
separate glyph, preserving its alignment and any typed zero. The board
reserves space left of hundreds for a two-digit incorrect entry. The soft
working-place band and first-block bracket derive from draft selection and
phase and preserve independent credit. The form shares the app's numeric keypad
and supports physical keyboard entry, erase and checking from the field.

## Parent report

Division uses `#parent/column-division-report` in the existing notebook
operation navigation. The existing PIN guard protects both named and bare
report links. Exiting parent mode returns to the remembered child route,
where the division controller presents the persisted exercise for resume.

The overview reads five rows by feature key from `divisionProgress`. It
combines only the one-digit-start and two-digit-start rows for whole-example
totals. Known results are first-pass completions plus examples with a first
miss, and accuracy is first-pass completions divided by known results.
Open examples include first misses as well as pending results. The pending
open count excludes skipped and ended-early examples, whose final statuses
are shown separately. Help counts any example with an opened hint, and can
overlap with either a first-pass completion or a corrected completion.
Each feature has its own counts and current support days. Observed mismatches
are the first mismatched fields of fresh known outcomes in the policy window.

Opening current proof reads the feature and its supporting final-check keys.
It shows the supporting days for that review separately from the latest
current support days. History pages by decreasing session start sequence
with a cursor, eight sessions and one lookahead. An opened session reads
checks and journal events by session ID, orders them by commit sequence, and
shows entered values, hint opens, bring-downs, retries and recorded phases.
The session sums the cumulative duration of each example once, including a
saved time checkpoint when present.

Historical proof opens separately for an eligible independent fresh review.
The read model walks older session snapshots in indexed batches, stopping
at the preceding first miss for each requested feature or the beginning
of history. It loads the final check for each relevant independent fresh
completion. The finite pair catalogue bounds those candidates. The engine's
support transition rebuilds the proof using the recorded time zone, day,
session and review at issuance. A later first miss clears current support and
proof while the prior review remains an observation at its recorded date.
This reconstruction runs only for an explicitly opened historical review.

The active-time disclosure samples the latest 24 sessions and includes only
whole independent completions. Groups use starting-block length and the
positions of quotient zeros, nonzero intermediate remainders and two-digit
products. Displayed medians describe comparable work with one decimal place
of seconds. Stored durations retain their original precision.

## Backup format and replacement scope

| Backup version | Database schema | Replacement scope |
| --- | --- | --- |
| 4 | 6 | Multiplication, column addition and subtraction, long division, and preferences. |
| 3 | 5 | Multiplication, column addition and subtraction, and preferences. |
| 2 | 4 | Multiplication and preferences. |
| 1 | 3 | Multiplication and preferences. |

Version 4 carries the four portable division tables for sessions, checks,
progress and journal. Export uses a consistent read and validates the payload
it produces. `replayDivisionJournal` sorts by sequence, checks legal phases
and regenerates snapshots, checks, feature progress, open session ID, cursor
and seen set. `validateDivisionSessionSnapshot` allows the current open
editable/time tail and verifies all other fields against replay. Import
requires exact check and feature records, unique keys and complete coverage.
It validates every module in the file before replacing any table.

Each restore replaces its scope in one transaction and keeps the device-local
PIN verifier. Division owner, revision, open marker, generation, cursor and
seen bitset stay out of the file. Restore rebuilds the derived data and wraps
restored sessions with an unclaimed revision zero. A v4 restore rotates both
arithmetic generations, including when clearing them with an empty backup.
A v3 restore rotates only the column generation and preserves the full
division state, including active ownership. Versions 1 and 2 preserve both
arithmetic domains. The Settings preview counts issued examples, step checks
and division sessions separately.

The v1 event shape, first-block rules, field ordering, catalogue and selection
priorities are replay contracts. A later policy needs an explicit version
that keeps policy 1 replayable. Use sequence for history pagination. The
journal records hint exposure even if no check followed, as well as the last
captured input on a skipped or ended-early exercise.
