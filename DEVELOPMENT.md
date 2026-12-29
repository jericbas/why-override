# Development

This document describes how to work on the `why-override` repository. Consumer installation and configuration instructions are in [README.md](README.md).

## Prerequisites

- Bun 1.5.0, as pinned by the root `package.json` `packageManager` field.
- Node.js and npm for executing the built CLI and testing npm lifecycle behavior.
- Git for version control.

## Repository layout

- `packages/why-override/src/cli.js`: CLI source.
- `packages/why-override/dist/cli.js`: Node-executable bundle used by the npm package and root lifecycle hook. This generated bundle is committed because it must be present when npm runs `preinstall` from a checkout or installed package.
- `packages/why-override/package.json`: npm package metadata, executable mapping, and package contents.
- `apps/demo/`: workspace consumer demonstrating the root override and locally installed CLI.
- `tests/`: integration and unit tests. Helpers create temporary workspaces and exercise real `npm install`/`npm ci` runs and pseudo-terminal prompts, while focused test files cover doctor checks, selector matching, refresh, prune, check, multi-package-manager overrides, timeouts, drift, review advisories, and store integrity.
- `.override-reasons.json`: repository demo's tracked reason store (legacy `override-reasons.json` is also supported as fallback).
- `bun.lock`: Bun workspace lockfile.

## Setup

From the repository root:

```sh
bun install
git config core.hooksPath .githooks
```

The root `preinstall` script runs the enforcer. It reads the root `package.json` and `.override-reasons.json`. Configuring `core.hooksPath` enables the commit message hook (`.githooks/commit-msg`), ensuring commits adhere to Conventional Commits (`feat:`, `fix:`, `chore:`, etc.) for Release Please.

## Common commands

Run these from the repository root:

```sh
bun run build
bun run test
bun run lint
bun run format
bun run demo
```

- `build` bundles the CLI for Node into `packages/why-override/dist/cli.js`, builds the dual ESM/CJS library entry points (`dist/index.js`, `dist/index.cjs`), and copies TypeScript declarations (`dist/index.d.ts`, `dist/index.d.cts`).
- `test` runs the complete test suite. The test timeout is set to 20 seconds because some tests intentionally exercise the prompt timeout fallback.
- `lint` checks authored source, tests, manifests, and configuration with Biome.
- `format` formats those authored files.
- `demo` runs the demo app and invokes its locally installed `why-override` command.

When changing CLI source, rebuild the bundle before running tests. The install tests copy the generated bundle into temporary workspace fixtures and invoke real `npm install` and `npm ci` commands.

## Testing and package checks

Run the full suite with:

```sh
bun run test
```

To run a focused test file or name pattern:

```sh
bun test --timeout=20000 tests/install.test.ts
bun test --timeout=20000 --test-name-pattern='timeout' tests/timeout.test.ts
```

The test suite uses temporary workspaces so tests do not mutate the repository's reason store. It covers the actual npm lifecycle hook, a pseudo-terminal for interactive prompts, non-TTY behavior, selector matching, timestamps, timeout configuration, refresh, prune/check flows, doctor checks across lockfiles and package managers, and non-blocking diagnostics.

Inspect what npm would publish without publishing:

```sh
npm pack --dry-run --workspace=packages/why-override
```

This checks that the tarball includes the package README, license, manifest, and built CLI. Do not run `npm publish` as part of routine development.

## Making changes

1. Update CLI source and the relevant integration test.
2. Run `bun run format` if formatting is needed.
3. Run `bun run build` so the committed package bundle matches source.
4. Run the focused test, then `bun run lint`.
5. Before finishing a ticket, run `bun run test` and `npm pack --dry-run --workspace=packages/why-override`.
6. Review `git status` and the diff. Keep unrelated user changes, including untracked files, out of the commit.

## Design constraints

- The consumer's root `package.json` is the authoritative override source. Do not treat workspace member overrides as independently effective.
- `.override-reasons.json` stores selector paths, explanations, timestamps, and optional target snapshots. The optional `workspaces` field is documentation only; the CLI does not verify it against the dependency tree.
- Selector identity is an array of literal path segments, independent of the override target. Scope selector matching to literal paths; only `doctor` inspects lockfiles, `node_modules`, and semver ranges, and its findings are advisory.
- Aging, malformed data, target drift, and stale records warn without blocking installation or automatically rewriting developer-authored data.
- The CLI does not modify a consumer's package manifest during normal installs or checks; only the explicit `why-override init` command updates `scripts.preinstall` and creates `.override-reasons.json` when missing.
- Optional reason metadata supports `expiresAt` (ISO-8601 date or UTC timestamp), `ticket`, and `cve`; review cadence defaults to 30 days and is configurable via `config["why-override"].reviewDays`.
- Default listing, `check`, and `doctor` support `--json` and `--markdown` output flags, and `doctor --check` exits non-zero on `Safe to Remove` or `UNDOCUMENTED` overrides.

## Repository guidance

- GitHub Issues are the source of tickets and specs.

## Release process

Automated releases and npm publishing are handled by [Google's Release Please](https://github.com/googleapis/release-please-action) via GitHub Actions.

### Branching workflow (Trunk-based)

1. **Feature branches:** Branch off `main` using standard naming (`feat/*`, `fix/*`, `docs/*`, `chore/*`).
2. **Conventional Commits:** All PRs and commits must follow [Conventional Commits](https://www.conventionalcommits.org/) (e.g., `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`). Release Please uses these prefixes to determine semver bumps (`feat` for minor, `fix` for patch, `!` or `BREAKING CHANGE` for major) and generate changelog entries.
3. **Merge to `main`:** Pull requests are reviewed and merged directly into `main`.
4. **Automated Release PR:**
   - Pushing/merging to `main` triggers `.github/workflows/release-please.yml`, which automatically creates or updates a candidate Release PR (e.g. `chore(main): release X.Y.Z`).
5. **Publish to npm:**
   - When ready to release, merge the Release PR into `main`. Release Please creates the GitHub Release, tags the commit, and automatically publishes to npm (with automatic retries).

### Manual / emergency publish

If an emergency manual publish is required, use GitHub Actions' `workflow_dispatch` on the `Release Please` workflow with `force_publish: true`.

### Pre-releases

Pre-releases (`alpha`, `beta`, `rc`, `next`, `canary`) let testers try upcoming changes without affecting production `latest` users.

#### 1. Dist-tag requirement

npm assigns the `latest` dist-tag by default. **Pre-releases must always be published with a custom tag** (such as `--tag beta` or `--tag next`):
```sh
npm publish --workspace=packages/why-override --access public --tag beta
```
This ensures standard installations (`npm install why-override` or `npx why-override`) continue to pull stable versions, while testers opt-in with:
```sh
npm install why-override@beta
# or
npx why-override@next
```

#### 2. On-demand pre-releases via GitHub Actions

Trigger the **Publish Prerelease** workflow (`.github/workflows/prerelease.yml`) with `workflow_dispatch`:
1. Select the branch to publish from.
2. Choose the dist-tag (`beta`, `alpha`, `next`, `canary`, or `rc`).
3. Choose the bump strategy:
   - `prerelease`: increments the existing pre-release number (e.g. `1.3.1-beta.0` -> `1.3.1-beta.1`).
   - `prepatch` / `preminor` / `premajor`: bumps the corresponding base SemVer component and starts at pre-release `0` (e.g. `preminor` on `1.3.1` -> `1.4.0-beta.0`).
   - `canary-sha`: bumps the patch version and builds an ephemeral version with a `sha-<short-sha>` identifier (e.g. `1.3.1` -> `1.3.2-beta.sha-a1b2c3d`). The `sha-` prefix stops all-numeric short SHAs from being treated as numbers and losing leading zeroes.
4. Optionally enable `dry_run` to verify the package tarball without publishing.

Stable releases continue to use the trunk-based Release Please flow on `main` described above.

