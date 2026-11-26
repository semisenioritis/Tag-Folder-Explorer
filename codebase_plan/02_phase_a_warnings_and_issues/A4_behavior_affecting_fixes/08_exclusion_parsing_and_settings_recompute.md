# A4-08 Exclusion parsing and settings recompute

## Goal

The "folders to skip" setting is parsed robustly and a change to it takes effect without a reload.

## Findings

- `TreeRoot.ts` (about L670): `this.excludedFolders = new Set(currentSettings.folderPathsToSkip.split("\n").filter(line => line.length > 0))`. No trimming: `\r\n` line endings or trailing spaces break the match.
- Changing settings does not trigger `recomputeTree` (no call found from `saveSettings`; unconfirmed; verify first).
- `isExcludedFolder` was not read in detail; verify how it matches (exact path versus prefix) and document the current behavior in a test before changing.

## Steps

1. Read `isExcludedFolder`. Write a characterization test of its matching rules.
2. Parse with `split(/\r?\n/)`, `trim()`, drop empty lines, and `normalizePath` each entry (strip leading and trailing slashes).
3. In `saveSettings`, if `folderPathsToSkip` changed, call `treeRoot.recomputeTree(settings)` and broadcast. Debounce the setting input (the text area saves on each change? check `settings.ts` L30 to 70).
4. Validate the entries: warn (a `Notice`) if an entry does not exist as a folder.

## Acceptance

- Entries with spaces, `\r\n`, or leading slashes work.
- Changing the setting updates the tree in the open view without a reload.

## Behavior change

Settings changes apply immediately.

## Depends on

A7-01 (test of the matching rule).
