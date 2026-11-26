# A6 Release readiness: overview

## Goal

A tagged build produces `main.js`, `manifest.json`, and `styles.css` from CI, with attestations, with a manifest that matches the repository, an MIT license in the owner's name, and documentation that discloses what the plugin does.

## Findings addressed

- Bot: "Release manifest differs from repository manifest: minAppVersion, description".
- Bot: "Missing GitHub artifact attestations for release assets: main.js, styles.css".
- Bot: "Clipboard Access" and "Direct Filesystem Access" (disclosure side; code side is A4-05 and A5).
- Lint: `validate-license` (year, holder), `settings-tab/prefer-setting-definitions`, empty `fundingUrl`.
- Version mismatch across `manifest.json` (1.0.1), `package.json` (1.0.0), `versions.json` (1.0.0 only), `dist/manifest.json` (1.0.0).
- README lacks install, usage, settings, desktop-only status, disclosures.

## Owner decisions applied here

- License: MIT, simple default text, holder `semisenioritis` (D-07).
- Author name must be `semisenioritis` everywhere (D-08). The manifest currently has `semisemioritis`.

## Tasks

| # | Task |
|---|---|
| 01 | [Manifest, versions, package sync](01_manifest_versions_package_sync.md) |
| 02 | [License](02_license.md) |
| 03 | [README](03_readme.md) |
| 04 | [CI release workflow with attestation](04_ci_release_workflow.md) |
| 05 | [Settings tab](05_settings_tab.md) |
| 06 | [Design docs](06_design_docs.md) |

## Exit criteria

- `npx eslint .` shows zero `validate-manifest` and `validate-license` findings.
- `npm run build` output `main.js` plus `manifest.json` plus `styles.css` equal what the CI release attaches.
- The release page shows attestations; `gh attestation verify` works for the assets.
- README covers: install, usage, settings, YAML-only tags, desktop only, `.TagNodeMeta` folder and restore, clipboard use, Raindrop link, network note, known limits.

## Depends on

A0 to A5 for the final content (the README documents behavior after A4 and A5). Tasks 01 and 02 can run earlier.
