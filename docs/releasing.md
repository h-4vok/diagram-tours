# Releasing

Releases run through the [`Release`](../.github/workflows/release.yml) GitHub Actions workflow on top of Changesets. It is manual only: merging to `main` never publishes anything.

## One-Time Setup (Repository Owner)

1. On npm, make sure you own the `diagram-tour` organization (the `@diagram-tour/*` scope) and the `diagram-tours` package name.
2. Create an npm token that can publish those packages from CI without a one-time-password prompt.
3. Add repository secrets under `Settings > Secrets and variables > Actions`:

   | Secret | Required | Use |
   | --- | --- | --- |
   | `NPM_TOKEN` | yes | npm publish. Without it the workflow fails at its first step. |
   | `DEMO_DEPLOY_HOOK_URL` | no | Production demo build hook (for example a Netlify Build Hook). Without it the release succeeds with a warning and no deploy. |

4. Under `Settings > Actions > General`, enable `Allow GitHub Actions to create and approve pull requests`.

`GITHUB_TOKEN` is provided by GitHub; nothing to add.

## Releasing

1. Every change that should ship carries a changeset (`bun run changeset`), merged to `main`.
2. Run `Actions > Release > Run workflow` on `main`. With pending changesets it opens or updates the `Version Packages` pull request (versions, internal dependency pins, changelogs). Nothing is published.
3. Review and merge that pull request. GitHub does not start CI for pull requests opened by `GITHUB_TOKEN`: close and reopen it to run CI.
4. Run `Release` again. With no pending changesets it publishes every package version that npm does not have yet, pushes `<package>@<version>` tags, and creates a GitHub release for each published package that has a `CHANGELOG.md` (a package that was never version-bumped, such as `core` on the first release, only gets the tag).
5. If something was published, the `deploy-demo` job calls the production demo hook.

Each run does lint, typecheck, tests with coverage, smoke, and build before it versions or publishes.

## Release Channels

The repository is in Changesets prerelease mode on `alpha` (`.changeset/pre.json`), so versions look like `0.1.0-alpha.4`. To change channel, run `bun run version:beta` or `bun run version:release` locally and merge the result, then run the workflow to publish.

Do not rely on the `alpha` npm tag. A package's first publish is tagged `alpha` (npm also sets `latest` on a new package), and while every published version of a package is an alpha prerelease, Changesets publishes the next ones to `latest`. Install from `latest` (`npm install -g diagram-tours`) until the first stable release.

## Failures

| Failure | State | What to do |
| --- | --- | --- |
| Missing `NPM_TOKEN`, or not on `main` | Nothing happened | Fix and run again. |
| Checks, smoke, or build fail | Nothing versioned or published | Fix on `main` and run again. |
| Versioning fails | Nothing published; the pull request is missing or stale | Fix the changeset named in the log and run again. |
| Publish fails | Packages that did publish are already tagged and released; the demo hook does not run | Fix the cause and run again: published versions are skipped, and publishing the rest triggers the hook. |
| Everything is on npm, but a tag or GitHub release is missing | A later run publishes nothing, so it adds no tag and calls no hook | Add what is missing and call the hook by hand (below). |
| Demo hook fails | Release is complete | Use `Re-run failed jobs`. It calls the hook again without publishing. |

```bash
# only the parts that are missing
git tag diagram-tours@<version> <released-commit>
git push origin diagram-tours@<version>
gh release create diagram-tours@<version> --generate-notes
curl --fail --request POST --data '{}' "$DEMO_DEPLOY_HOOK_URL"
```

Never re-publish a version to fix a bad release. Ship a new patch version.

The build hook deploys the branch configured on the hosting side. To deploy exactly the released code, the demo build should check out the release tag; see the [Static Demo Build Contract](./static-demo-contract.md).

## Packaging Rules

- Internal dependencies are pinned to exact versions, not `workspace:*`. Publishing uses npm, which cannot install the `workspace:` protocol. Changesets keeps the pins current, and `scripts/release-manifests.test.ts` guards it.
- All four packages are published: `diagram-tours` depends on the other three.
- Check a tarball with `npm pack --dry-run` inside a package after `bun run build`.
