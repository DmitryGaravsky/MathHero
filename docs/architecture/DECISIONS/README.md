# Architecture decisions

This record preserves decisions introduced in 1.1 and extended by the
[addition and subtraction contract](../COLUMN-ARITHMETIC.md) in 1.2 and the
[long division contract](../LONG-DIVISION.md) in 1.3.0.

| Decision | Reason and consequence |
| --- | --- |
| Keep history on the device | The app can practice offline without accounts, telemetry or a backend. Browser storage can be lost, so versioned backups are portable. |
| Use hashes and separate the two mode shells | Static Pages hosting needs no route rewrites. The app can guard parent destinations and return to the previous child screen without deleting history. |
| Use a four-digit local PIN with a deliberate reset | The gate confirms intent with little friction. Its salted verifier stays local and reset can return to the default without erasing learning data. |
| Use a transactional journal and replay registered policies | A commit sequence protects the interpretation of old records across wall-clock changes. Keep published policy snapshots and validate portable history before replacement. |
| Choose one oldest due mastered pair first in ordinary v2 practice | A review has an opportunity in a normal-length session. Parent Retained evidence also checks the real elapsed gap. The original reward ledger keeps its published rules. |
| Let a complete service worker update wait for its clients | An update can replace a whole cached version after all app windows close, preserving active practice and the database. |
| Give division its own evidence and ownership | The child works through quotient steps with deliberate bring-down. Its independent journal, reports and drafts can evolve separately. Older backup restores leave its records and owners intact. |

See [data and storage](../STORAGE.md), [policy compatibility](../ENGINE.md) and
[release behavior](../../development/RELEASE.md) for the implementation contracts.
