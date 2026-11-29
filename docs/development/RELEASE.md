# Build and release

Release instructions for MathHero 1.3.0.

1. Prepare the version in `package.json` and the root metadata in
   `package-lock.json`. Run the [verification suites](TESTING.md). Inspect
   the generated distribution and record the HTML application version,
   bundled assets, compressed size and service-worker revision.
2. Review the stage results and release criteria in the
   [long division delivery record](../DELIVERY-LONG-DIVISION.md). Keep
   stage PRs on `codex/release-1.3` until the coordinator accepts the
   complete release. Prepare the README, current guides and
   [release notes](../../CHANGELOG.md) in the release PR against the exact
   version, package contents and verified behavior. Date candidate evidence
   and identify what was tested. Use
   [GitHub Releases](https://github.com/DmitryGaravsky/MathHero/releases) and
   [deployment CI](https://github.com/DmitryGaravsky/MathHero/actions/workflows/deploy.yml)
   for live distribution status. Mechanical publication requires no change to
   that wording.
3. Merge the accepted release to `main`. GitHub Actions verifies on Ubuntu 24.04
   with Node 24.22.1. The deployment job depends on verification. The workflow
   uploads an artifact only for an eligible `main` run. GitHub Pages uses the
   Actions artifact and HTTPS.
4. If a protected environment or any manual release or package publication
   gate pauses the workflow, give the user the linked run's review URL and
   wait. Only the human user may approve it. An agent must never submit that
   review by any means or bypass the gate. Resume monitoring and artifact
   verification after the human approval.
5. Confirm the live HTTPS app and worker under the case-sensitive
   `/MathHero/` base. Compare the worker and each precached response against
   the verified build. Exercise offline resume in fresh test profiles,
   including division and the existing operations. Publish the GitHub Release
   tagged at the verified application commit using the prepared notes. Attach
   independently verified hosted and offline results to the GitHub Release
   or its linked CI run. Record the user's
   [iPhone and iPad results](../DEVICE-ACCEPTANCE-1.3.md) separately.

The build allowlist permits only the app shell, bundled JS/CSS, web manifest,
icons and worker. The documentation, original source attachment, screenshots,
test data and source maps stay out of `dist/`. Action SHAs and the npm lockfile
pin release inputs. Verify compatibility before changing them.

The generated worker revisions the precache from the built assets and worker
template. A complete update waits for all scoped clients to close before it
activates. Installation failure preserves the previous release. Activation
cleans only old caches for the MathHero scope. IndexedDB persists across the
worker update. See [user update instructions](../user/SETTINGS.md#apply-an-update).

After updating the icon artwork, run `npm run icons:generate` with Chromium
installed. Rebuild to check the manifest and icon dimensions.

The [MVP](../DELIVERY.md), [1.1](../DELIVERY-1.1.md) and
[1.2](../DELIVERY-COLUMN-ARITHMETIC.md) records preserve earlier publication
and acceptance evidence.
