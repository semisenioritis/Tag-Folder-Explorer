# A6-01 Manifest, versions, and package sync

## Goal

One version, one description, one author, everywhere. `manifest.json` is the source of truth.

## Current state

| File | Values |
|---|---|
| `manifest.json` | version 1.0.1, minAppVersion 1.7.2, author `semisemioritis`, `authorUrl` `https://atharvadhamankar.github.io/`, `fundingUrl` `""`, description "A tag folder based explorer. Uses the nested tags feature to create virtual folders, allowing individual files to exist in multiple locations, inside a single vault." |
| `package.json` | version 1.0.0, author `""`, description differs ("A tag folder based explorer for obsidian. Uses the nested tags feature of obsidian to create virtual folders...") |
| `versions.json` | `{"1.0.0": "0.15.0"}` |
| `dist/manifest.json` | version 1.0.0 (removed in A0-04) |

## Decisions

- **Author:** `semisenioritis` (owner, D-08). Apply to `manifest.json` `author`, `package.json` `author`, and `LICENSE`. The `authorUrl` stays unless the owner changes it.
- **`fundingUrl`:** remove the empty field (a valid URL or no field).
- **`minAppVersion`:** the bot flagged a difference with the release; the correct value is what the code needs. Verify with the `obsidianmd/no-unsupported-api` rule (it reads the typings). The code uses `ensureSideLeaf`, `getLeaf(true)`, `setViewState`, `revealLeaf` as Promise, `processFrontMatter`, `fileManager.trashFile`, `activeDocument` (added in A2-03/A4), `Setting`, `Menu`. Check each against the Obsidian API changelog and set the lowest version that has them. If A4/A5 add `getSettingDefinitions`/`update()` (A6-05), those are 1.13+ APIs; decide whether to require 1.13 or keep `display()` (the plugin's lint allows `display()` below 1.13).
- **Description:** one sentence under 250 characters, ending with a period, no "Obsidian" prefix needed. Use the same text in `manifest.json` and `package.json`.
- **Version:** decide the next release number. The repository manifest says 1.0.1; the published release shows a different manifest. Release as 1.0.2 (or 1.1.0 if Phase A includes visible changes) so the repository and the release agree with a new tag. Record the owner's choice.
- **`versions.json`:** `{ "1.0.0": "<min for 1.0.0>", "1.0.1": "1.7.2", ... }`. Correct the 1.0.0 mapping to the minimum app version the 1.0.0 release actually supported (unknown; if uncertain keep as is and add only the new entries).
- **`version-bump.mjs`:** it writes a new `versions.json` entry only when `minAppVersion` is not already among the values. That matches the Obsidian sample; to make `versions.json` map every release, change the condition to check the key `targetVersion` instead (optional; document the choice). Add a trailing newline and keep tabs.

## Steps

1. Apply the author, description, and `fundingUrl` changes.
2. Determine the real `minAppVersion` (see above).
3. Choose and set the new version; run `npm version <x.y.z>` which runs `version-bump.mjs` and stages `manifest.json` and `versions.json`.
4. Add a check script (`scripts/check-versions.mjs`, run in CI) that fails if `manifest.json`, `package.json`, and `versions.json` disagree, or the git tag differs from the manifest version.
5. `npx eslint .` shows no `validate-manifest` findings.

## Acceptance

- The three version fields agree; the author is `semisenioritis` in all three places; no empty `fundingUrl`.
- The check script passes locally and in CI.

## Depends on

A0-04 (removal of `dist/manifest.json`).
