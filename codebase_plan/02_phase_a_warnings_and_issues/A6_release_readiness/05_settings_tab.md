# A6-05 Settings tab

## Goal

The settings tab follows Obsidian's current conventions and works with settings search.

## Findings

- `obsidianmd/settings-tab/prefer-setting-definitions` (`settings.ts:17`): the `PluginSettingTab` does not implement `getSettingDefinitions()`, so its settings will not appear in Obsidian's settings search for users on 1.13.0 or later.
- `settings.ts:36, 86`: `instanceof HTMLElement` (handled in A2-03).
- `settings.ts:71`: the name "Show the Metadata Created by Obsidian " (Title Case, trailing space; A2-03).
- `settings.ts:70`: unused `showObsMetaData` binding (A2-01).
- `settings.ts:47, 97`: commented-out `innerHTML` (A2-04). The live code uses `descEl.empty()` and `createEl("br")`; no `innerHTML`.
- The `display()` method is allowed by the scanner while `minAppVersion` is below 1.13.0; from 1.13.0 the call is reported together with `prefer-update-over-display`.

## Existing settings (from `settings.ts`)

| Setting | Property | Notes |
|---|---|---|
| Folders to skip in tree | `folderPathsToSkip` (newline-separated string) | A4-08 parsing and live recompute; placeholder "Folder Paths" becomes "Folder paths" |
| Metadata fields (hide) | `fieldsToSkip` | placeholder "Metadata fields"; check what it does |
| Show metadata created by Obsidian | `showObsMetaData` (toggle) | Controls the body class `tag-folder-hide-metadata` |
| (new) Enable debug logging | `debugLogging` | A2-05 |

## Decision needed

Whether to raise `minAppVersion` to 1.13 and adopt `getSettingDefinitions()` / `update()` (better search support), or keep `display()` and a lower minimum. The scanner allows `display()` below 1.13. Recommended default: keep `display()` now, and revisit adoption of the new API when raising the minimum for other reasons. Record the owner's choice.

## Steps

1. Apply the A2 substitutions (sentence case, `instanceOf`, remove unused binding and commented code).
2. Add the debug setting.
3. Validate on load: `loadSettings` merges with `DEFAULT_SETTINGS` using `Object.assign({}, DEFAULT_SETTINGS, data)`; add validation for unknown or wrong-typed fields (defaults for provided values of the wrong type). Also avoid initializing `plugin.settings` to the `DEFAULT_SETTINGS` object itself (copy it).
4. If adopting `getSettingDefinitions`, implement it after raising the minimum version.

## Acceptance

- The settings tab renders, saves, and applies each setting; invalid stored data falls back to defaults.
- `prefer-setting-definitions` handled or explicitly accepted with a recorded reason.

## Depends on

A2-03, A2-05.

## Result (done)
- **D-33 default applied:** the tab keeps display() and minAppVersion stays 1.7.2, so settings-tab/prefer-setting-definitions stays as one accepted lint finding (the API needs 1.13). Revisit when the minimum is raised for another reason.
- The A2 substitutions and the debug setting were already in place (A2-01, A2-03, A2-04, A2-05).
- New 
ormalizeSettings(raw) in settings.ts: a missing or wrong-typed field gets its default, unknown fields are dropped, and the result is always a new object. loadSettings uses it. The plugin's initial settings is a copy of DEFAULT_SETTINGS, so the shared defaults can no longer be mutated.
- Tests: src/__tests__/settings.test.ts.

