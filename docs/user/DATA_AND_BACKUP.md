# Data and backup

MathHero saves answers, progress, preferences, achievements and unfinished
sessions in IndexedDB. Each browser profile and site origin has its own data.
Safari and its Home Screen app can also use different storage containers.
Clearing website data, private browsing, storage eviction or device loss
can remove local history. Save copies outside the browser.

## Export or restore

1. Open **Parent mode → Settings and Data** and export a JSON backup. On
   iPhone or iPad, save the file somewhere you can find again in Files.
2. In the destination app, choose the backup file. MathHero validates it
   before showing the replacement confirmation.
3. Check which data the confirmation says will be replaced. Export the
   destination first if you want to keep a copy of its current history. Cancel
   to keep the current data. A file that fails validation or a failed restore
   leaves it intact.
4. Open the relevant practice and explicitly resume any unfinished session.

| Format | Data replaced on the destination | Data preserved on the destination |
| --- | --- | --- |
| v4, exported by 1.3.0 | Multiplication, addition, subtraction and division history and unfinished practice, plus preferences | Local parent PIN |
| v3, exported by 1.2 | Multiplication, addition and subtraction history and unfinished practice, plus preferences | All division data and the local parent PIN |
| v1 or v2 | Multiplication history and unfinished practice, plus preferences | All addition, subtraction and division data and the local parent PIN |

Opening 1.3.0 in the same browser and storage container automatically updates
the local database to schema 6 (IndexedDB version 60). Existing multiplication
history and awards, addition and subtraction drafts and evidence,
preferences and the custom PIN carry forward. Use a v4 export to transfer
division sessions. The app validates the entire file before replacing its
specified scope in a single transaction.

Your custom parent PIN stays on the destination device. Backups contain
learning history and preferences, so store them as private files. MathHero
collects no child name or account identifier.

Wait for Pause or Save and exit to finish before closing. Addition and
subtraction keep the digits, marks, selected place, help exposure and feedback.
Division also keeps the starting block, rows, brought-down digits, the active
field and pending bring-down. An abrupt exit can interrupt a pending save. If
two windows open the same practice, the most recent explicit Resume takes control.
