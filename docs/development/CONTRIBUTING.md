# Contributing

Contributor instructions for MathHero 1.3.0.

Read the [repository instructions](../../AGENTS.md), the
[long division requirements](../product/REQUIREMENTS-LONG-DIVISION.md) and the
[architecture overview](../architecture/OVERVIEW.md). Use
[local setup](SETUP.md), follow the [code style](CODE_STYLE.md), and run the
[appropriate checks](TESTING.md) before review.

Keep changes within the documented multiplication, addition, subtraction
and division scope. Include
a concise description of the changed behavior, the checks that ran and any
outstanding evidence. For migration work, include a native reproduction using
synthetic history. For visible changes, review real app captures in both themes
and both languages as applicable.

The coordinator owns stage branches, PR review, release integration and
publication. The [delivery record](../DELIVERY-LONG-DIVISION.md) tracks
acceptance. See [build and release](RELEASE.md) for deployment details.

## Branch protection

As configured on 29 November 2026, `main` requires a pull request, a successful
`verify` check from GitHub Actions on an up-to-date branch, and resolved review
conversations. These rules also apply to administrators. Force pushes and
deleting `main` are disabled. No second GitHub reviewer is required for this
single-owner repository; coordinator review still precedes release integration.

GitHub automatically deletes merged head branches. Remove other temporary
branches only after checking that their commits are retained in the intended
integration or main history. Keep the active release branch through delivery.
