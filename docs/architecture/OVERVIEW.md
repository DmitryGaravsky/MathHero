# Architecture overview

Architecture reference for MathHero 1.3.0.

MathHero is a React and TypeScript application built by Vite. It runs at a
static GitHub Pages URL, with hash navigation and an IndexedDB database
accessed through Dexie. A service worker caches the built app under
`/MathHero/`.

```text
Child and parent screens -> Practice controller -> Session repositories
Settings and parent views -> Preferences, backup and read repositories
                                      |
                                      +-> Pure math and learning engine
                                      +-> Dexie / IndexedDB
Build scripts -> Vite output, manifest, scoped service worker and validation
```

The app shell owns mode and route selection. The controller coordinates active
answer timing, visibility, feedback and persistence for each practice flow.
Repositories provide atomic writes and focused reads. Pure engines evaluate
answers and compute selection and progress. Multiplication keeps its own
rewards. Addition and subtraction share an engine and keep separate drafts
and skill evidence. Long division has its own engine, journal, controller,
repository and parent report. The notebook chooser routes to all three
operations.
Components format the resulting values in the selected locale. See
[application structure](APPLICATION_STRUCTURE.md), [data model](DATA_MODEL.md),
[engine](ENGINE.md), [column addition and subtraction](COLUMN-ARITHMETIC.md),
[long division](LONG-DIVISION.md),
[storage](STORAGE.md) and [decisions](DECISIONS/README.md).
