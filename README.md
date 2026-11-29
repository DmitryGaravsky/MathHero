# MathHero

MathHero 1.3.0 offers offline practice for multiplication tables, three-digit
column addition and subtraction, and exact long division. Short adaptive
sessions, optional working notes and separate parent reports help families
follow practice over time.

**[Open MathHero](https://dmitrygaravsky.github.io/MathHero/)** ·
[What's new in 1.3](CHANGELOG.md#130) ·
[Install or update on iPhone](docs/user/SETTINGS.md#install-and-practice-offline)

## Start practicing

1. Open the app online. No account or setup questionnaire is required.
2. Choose the **Multiplication tables** card and select Start or Resume, or
   choose the **Column arithmetic** notebook card and select Addition,
   Subtraction or Division. Each operation has its own saved practice.
3. Use the on-screen keypad. Pause or Save and exit to continue later.

The interface is available in Spanish and Russian, with system, light and
dark themes. Install from Safari with **Share → Add to Home Screen** and
check offline readiness in the installation you will use. See the
[installation and update guide](docs/user/SETTINGS.md), including
[updating the Home Screen app](docs/user/SETTINGS.md#apply-an-update).

Parent mode uses the default local PIN **1234**. History stays on the device;
there are no accounts, child identifiers, telemetry or cloud synchronization.
Use [JSON backups](docs/user/DATA_AND_BACKUP.md) to keep or transfer history.

## Practice at a glance

| Practice | Regular session | How the child works |
| --- | --- | --- |
| Multiplication tables | 24 questions with factors 1–12 | One product per question |
| Column addition or subtraction | 6 examples per operation with two three-digit operands | Answer digits from units leftward, with optional carry ones or borrow dots |
| Long division | 4 exact examples with a three-digit dividend and a divisor from 1 to 9 | Selects the starting block, enters each quotient digit, product and remainder, and taps the next digit to bring it down |

All operations give feedback, revisit difficulties, save unfinished practice
and work offline after setup. Parents can review multiplication mastery,
fluency and recall, or open an operation report for first-check accuracy,
independence, corrections, help and history. See the learning guides for
[multiplication](docs/pedagogy/LEARNING_MODEL.md),
[addition and subtraction](docs/pedagogy/COLUMN_ARITHMETIC.md) and
[long division](docs/pedagogy/LONG_DIVISION.md).

| Multiplication · dark, Spanish | Long division · light, Spanish |
| --- | --- |
| <img src="docs/assets/child-practice-dark.png" alt="Multiplication question with a numeric keypad" width="290"> | <img src="docs/assets/division-first-block-light.png" alt="156 divided by 3 with 15 bracketed and the first subtraction checked" width="290"> |

See more examples in the [child guide](docs/user/CHILD_GUIDE.md) and
[parent guide](docs/user/PARENT_GUIDE.md).

## Documentation and release status

Check [GitHub Releases](https://github.com/DmitryGaravsky/MathHero/releases)
and [deployment CI](https://github.com/DmitryGaravsky/MathHero/actions/workflows/deploy.yml)
for live distribution status. See the [1.3 delivery record](docs/DELIVERY-LONG-DIVISION.md)
for verification and the [1.3 physical-device record](docs/DEVICE-ACCEPTANCE-1.3.md)
for iPhone and iPad results.

- [Release notes](CHANGELOG.md) · [1.2 sign-off, 17 November 2026](docs/DEVICE-ACCEPTANCE-1.2.md) · [1.1 sign-off, 16 November 2026](docs/DEVICE-ACCEPTANCE.md)
- [Child guide](docs/user/CHILD_GUIDE.md) · [Parent guide](docs/user/PARENT_GUIDE.md) · [Settings and offline use](docs/user/SETTINGS.md)
- [Documentation index](docs/README.md) · [Architecture](docs/architecture/OVERVIEW.md) · [Testing](docs/development/TESTING.md)

## Run locally

The app uses React, TypeScript, Vite and IndexedDB. With Node.js 24.15 or later
in the 24 series, run these commands from the repository root:

```powershell
npm ci
npm run dev
```

Open [the local app](http://127.0.0.1:5173/MathHero/). See
[developer setup](docs/development/SETUP.md) and
[contributing](docs/development/CONTRIBUTING.md) for the complete workflow.

MathHero is available under the [MIT License](LICENSE).
