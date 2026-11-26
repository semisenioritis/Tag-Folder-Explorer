# Release readiness

## Versions and manifest

| File | Value |
|---|---|
| `manifest.json` | `id: tag-folder-explorer`, `name: Tag Folder Explorer`, `version: 1.0.1`, `minAppVersion: 1.7.2`, description "A tag folder based explorer. Uses the nested tags feature to create virtual folders, allowing individual files to exist in multiple locations, inside a single vault.", `author: semisemioritis`, `authorUrl: https://atharvadhamankar.github.io/`, `fundingUrl: ""`, `isDesktopOnly: true` |
| `package.json` | `version: 1.0.0`, `description` differs from the manifest (mentions "for obsidian"), `author: ""` |
| `versions.json` | `{"1.0.0": "0.15.0"}` (no 1.0.1; 0.15.0 disagrees with `minAppVersion` 1.7.2) |
| `dist/manifest.json` | version 1.0.0, minAppVersion 1.7.2 (stale) |

Issues:

- Version mismatch across four places.
- `fundingUrl` is an empty string; the review bot expects a valid URL or the field removed.
- The description does not end with a period (review guidelines prefer it) and is about 150 characters (under the 250 limit).
- `minAppVersion` 1.7.2 must be checked against the APIs in use (for example the `webviewer` core view type in `openRaindropInSidebar`, `ensureSideLeaf`, `getLeaf`/`setViewState`).
- Author spelling: the owner wants `semisenioritis`; the manifest has `semisemioritis` (D-08).

## License

`LICENSE` is the 0BSD-style Obsidian sample text ("Copyright (C) 2020-2025 by Dynalist Inc.", permission to use, copy, modify, and/or distribute...). `package.json` says MIT. The lint rule wants the year changed to 2026 and the holder changed. Owner decision: MIT, default text, holder `semisenioritis`.

## README

Reasonably complete features and how-it-works sections with screenshots hosted on user-attachments links. Missing: installation instructions, usage, settings, desktop-only note, disclosure of the `.TagNodeMeta` folder, the clipboard use, and the Raindrop integration. It appears to end at "Optimization" (truncates after about line 60; not fully read).

## Tracked artifacts

`git ls-files` shows `dist/manifest.json`, `dist/styles.css`, and `mainold.ts.txt` tracked. `.gitignore` excludes `main.js`, `*.map`, `data.json`, `node_modules`, editor folders, but not `dist/`. `dist/main.js` is not tracked. Whether the two sample rollback files are tracked was not checked.

## Release assets and CI

- Required release assets: `main.js`, `manifest.json`, `styles.css`, attached individually; tag equals the manifest version with no leading `v`.
- No `.github` directory exists, so releases were uploaded by hand, which makes the manifest drift likely.
- Required for attestation: a workflow that builds in CI and runs `actions/attest-build-provenance`.

## Other review blockers

Debug `console.log` calls, `window.app`, `fs` and `crypto`, hard-coded view type and display name, commented-out code, `AGENTS.md` and `mainold.ts.txt` in the repository root.
