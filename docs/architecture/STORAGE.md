# Persistence, resume and backup

Storage reference for MathHero 1.3.0.

## Multiplication answer lifecycle

The practice controller starts timing when the question is available and stops
it on submission, pause, navigation, visibility changes or when the parent
dialog covers the screen. The saved active-time checkpoint belongs to that
question. Feedback and hidden intervals do not enter response time.

Repositories claim sessions and check ownership in the write transaction.
A deliberate resume can take ownership from a different view. A stale view
cannot update the session after that handoff. Correct feedback can trigger
advance after 800 ms only for the original active owner and exact saved
feedback snapshot. Paused, covered, hidden or restored feedback waits for a
deliberate continuation. Wrong feedback always waits.

The accepted answer, session phase, journal entry, learning progress and
rewards are saved together. Reward writes use bounded data and deterministic
event IDs. The journal records the cross-stream order for exact replay. Drafts
and active time use asynchronous checkpoints, so a process exit during a
checkpoint can lose the most recent edit.

## Column arithmetic answer lifecycle

There is one open session per operation. A unique sparse index enforces this
inside IndexedDB. A view reads the open snapshot, then takes ownership through
an explicit claim that compares session ID, generation, owner and revision.
Claims, edits, phase changes and releases increment the revision. Use the
returned token for the next serialized write. Release can commit the final
answering checkpoint alongside the owner change. After release, the next view
claims the saved snapshot and sees the same exercise, marks, hint state and
phase.

Checkpoints store the entire current input and cumulative active milliseconds.
Events commit the updated session, journal entry, any attempt or changed skill
progress, any newly issued pair and the new cursor in one cancellable transaction.
A check reads just the owned session, the singleton cursor and the operation's
skill rows. Issuing an exercise also reads one operation-specific pair bitmap
of 50,682 bytes. The global column cursor orders events across both operations
and tracks the highest committed wall time.

## Long division answer lifecycle

Division has one open session with its own generation, owner and revision.
The draft saves the first block, checked rows, current quotient digit, product
and remainder entries, marks, active field, help exposure and pending
bring-down. Active time accumulates per example. The controller serializes
checkpoints and commands. A command commits the session, journal event,
changed checks and feature evidence, and new selection together as applicable.
Pause can checkpoint and release ownership atomically. Stale writes fail
against the current token. See the [long division contract](LONG-DIVISION.md).

## Migration and backup

Dexie schema 6 adds six empty division stores at native IndexedDB version 60.
The fourteen schema 5 stores keep their native indexes and rows. Earlier
upgrades still create the column and PIN stores and rebuild derived data for
pre-journal multiplication databases. The installed worker continues to serve
old assets while the new worker waits for all controlled app windows to close.
The database upgrade runs when the updated app first opens. See the
[native upgrade checks](../development/TESTING.md).

The exporter writes v4 for schema 6. V4 replaces all four operations and
preferences. V3/schema 5 replaces multiplication, addition, subtraction and
preferences and preserves all division state, including ownership. V2/schema 4
and v1/schema 3 replace multiplication and preferences and preserve both
arithmetic domains. V1 accepts multiplication policy v1. Later envelopes
accept both registered multiplication policies. The destination's local PIN
verifier persists across all formats.

Validation checks record shapes, relationships, policy fields and replayed
evidence before confirmation. The column and division journals reconstruct
the portable sessions, checks and progress and verify any eligible editing
checkpoint. The file picker accepts files up to 20 MB and validation loads
the file in memory. Replacement is atomic in the confirmed scope. It clears
owners and rebuilds local indexes and cursors for restored arithmetic
domains, rotating both arithmetic generations for v4 and only the column
generation for v3. Cancellation, failed validation and transaction aborts
preserve previous data.

## Parent gate

A custom four-digit PIN is stored as a versioned salted PBKDF2-SHA-256 verifier
with 100,000 iterations, using Web Crypto. An absent verifier uses the default
`1234`. Deliberate reset deletes that local row and returns to the default.
The gate confirms a mode switch. Learning history uses ordinary browser
storage and has no account authentication or PIN encryption.

See the [data model](DATA_MODEL.md) and [user backup instructions](../user/DATA_AND_BACKUP.md).
