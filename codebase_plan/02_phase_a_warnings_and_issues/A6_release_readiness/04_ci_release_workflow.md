# A6-04 CI release workflow with attestation

## Goal

Releases are built in CI from a tag, with the release assets attested, and the manifest in the release is the manifest in the repository.

## Findings addressed

- Bot: "Release manifest differs from repository manifest (minAppVersion, description)". No `.github` folder exists; releases were uploaded by hand, which makes drift likely.
- Bot: "Missing GitHub artifact attestations for release assets: main.js, styles.css" (artifact attestations let users verify the assets were built from the source repository).

## Workflows

### `.github/workflows/ci.yml` (on push and pull request)

Steps: checkout, setup-node (LTS, npm cache), `npm ci`, `npm run lint`, `npm run check`, `npm test`, `npm run build`. Fails on any error. Optionally upload the built `main.js` as a workflow artifact for inspection.

### `.github/workflows/release.yml` (on tag push; tag matches `^[0-9]+\.[0-9]+\.[0-9]+$`, no leading `v`)

Permissions: `contents: write`, `id-token: write`, `attestations: write`.

Steps:
1. Checkout, setup-node, `npm ci`.
2. Verify the tag equals `manifest.json` `version` and that `package.json` and `versions.json` agree (`scripts/check-versions.mjs`, A6-01).
3. `npm run build` (runs check, then esbuild production). The assets are `main.js`, `manifest.json`, `styles.css` at the repository root.
4. `actions/attest-build-provenance@v2` (or the current major) with `subject-path` listing `main.js`, `manifest.json`, `styles.css`.
5. Create the GitHub release for the tag and attach the three files individually (for example `gh release create "$TAG" main.js manifest.json styles.css --title "$TAG" --notes-file <notes>`).

Pin third-party actions to a commit SHA, or at least a major version, per supply-chain practice.

## Verification

- A pre-release tag in a fork or a test repository, to validate the pipeline before the real release.
- `gh attestation verify main.js --repo <owner>/<repo>`.
- Compare the release's `manifest.json` with the one in the tagged commit (byte-identical).

## Notes

- The bot sees `main.js` and `styles.css` as missing attestations; `manifest.json` is included in the subject list as well.
- Do not commit `main.js` (rule in `AGENTS.md`).
- The owner must create the repository secrets or settings if the organization requires them for attestations; for public repositories, attestations work with the default `GITHUB_TOKEN` permissions above.
- If the repository is private, attestations need GitHub plan support; the community directory needs a public repository.

## Acceptance

- Pushing a tag produces a release with three assets and attestations; the bot's two findings clear on the next scan.

## Depends on

A6-01 (versions agree), A0-03 (`npm run build`), A7 (tests run in CI).

## Status
**Skipped (owner decision).** No workflow was written in Phase A. The findings it addresses (release manifest drift, missing attestations) stay open. The version guard from A6-01 (
pm run check:versions) exists and can be wired into CI whenever this task is picked up.

