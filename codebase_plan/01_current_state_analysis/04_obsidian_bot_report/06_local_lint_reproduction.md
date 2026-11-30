# Local lint reproduction

Command: `npx eslint . -f json -o %TEMP%\tfe-lint.json` from the project root, using `eslint.config.mjs` (modeled on the scanner configuration).

## Totals

**784 findings** after the first harness run (785 before ignoring `svelte.config.js`, which produced a parse error). 537 errors and 248 warnings by local severity. The scanner downgrades most rules to `warn`, so severity does not map one-to-one to the bot's "697 warnings". One remaining finding comes from the harness itself: `import/no-extraneous-dependencies` reports `@eslint/json` in `eslint.config.mjs`. The scanner ignores config files, so it does not count.

## By rule

| Count | Rule |
|---|---|
| 212 | `@typescript-eslint/no-unsafe-member-access` |
| 200 | `@typescript-eslint/no-explicit-any` |
| 164 | `@typescript-eslint/no-unsafe-assignment` |
| 45 | `obsidianmd/rule-custom-message` (all `[no-console]`) |
| 32 | `@typescript-eslint/no-unsafe-call` |
| 32 | `@typescript-eslint/no-unused-vars` |
| 25 | `@typescript-eslint/no-unsafe-argument` |
| 12 | `obsidianmd/no-misused-promises` |
| 10 | `@typescript-eslint/no-floating-promises` |
| 10 | `no-useless-escape` |
| 9 | `@typescript-eslint/await-thenable` |
| 8 | `@typescript-eslint/no-unsafe-return` |
| 4 | `obsidianmd/prefer-create-el` |
| 4 | `no-useless-assignment` |
| 3 | `obsidianmd/prefer-active-doc` |
| 2 | `obsidianmd/prefer-instanceof` |
| 2 | `obsidianmd/validate-license` |
| 2 | `@typescript-eslint/no-redundant-type-constituents` |
| 1 each | `obsidianmd/settings-tab/prefer-setting-definitions`, `obsidianmd/prefer-window-timers`, `no-prototype-builtins`, `depend/ban-dependencies`, `import/no-extraneous-dependencies` (harness), `obsidianmd/prefer-file-manager-trash-file`, `no-empty`, `obsidianmd/hardcoded-config-path`, one parse error (`svelte.config.js`, now ignored) |

## By file

| Count | File |
|---|---|
| 413 | `src/orchestrator.ts` |
| 163 | `src/fileEditor.ts` |
| 57 | `src/controllerInterface.ts` |
| 55 | `src/TreeRoot.ts` |
| 36 | `src/main.ts` |
| 14 | `src/eventlistener.ts` |
| 12 | `src/FileLeaf.ts` |
| 12 | `src/TagNode.ts` |
| 5 | `src/modals.ts` |
| 4 | `src/settings.ts` |
| 3 | `src/modelInterface.ts` |
| 3 | `src/windows.ts` |
| 3 | `src/interfaces.ts` |
| 2 | `LICENSE` |
| 1 | `package.json`, `eslint.config.mjs` (harness), `svelte.config.js` (now ignored) |

## Findings the bot report did not list

| Rule | Count | Detail | Task |
|---|---|---|---|
| `no-console` (via `rule-custom-message`) | 45 | Every `console.log` is flagged | A2-05 |
| `obsidianmd/prefer-create-el` | 4 | `modals.ts:57, 115, 187, 208` (`createEl("div")` should be `createDiv`; 187 also has an inline `style`) | A2-03 |
| `obsidianmd/prefer-instanceof` | 2 | `settings.ts:36, 86` use `instanceof HTMLElement`; use `.instanceOf(HTMLElement)` for cross-window safety | A2-03 |
| `no-useless-assignment` | 4 | `TreeRoot.ts:591, 735, 933, 1122` | A2-02 |
| `settings-tab/prefer-setting-definitions` | 1 | `settings.ts:17`: the tab does not implement `getSettingDefinitions()`, so its settings do not appear in Obsidian settings search for users on 1.13.0 or later | A6-05 |
| `validate-license` | 2 | `LICENSE:1`: year 2025 should be the current year (2026); holder "Dynalist Inc." should be the author | A6-02 |
| `depend/ban-dependencies` | 1 | `builtin-modules` (`package.json:22`, error-level) | A0-02 |
| `no-empty`, `no-prototype-builtins`, `no-redundant-type-constituents` | 1, 1, 2 | These match items the bot already listed | A2-02 |

The scanner's stricter layer for newer submissions also names `no-view-references-in-plugin`, `detach-leaves`, `no-plugin-as-component`, and `no-static-styles-assignment`. None fired locally. It is not verified whether the plugin's `activeViews` set of view objects would trip `no-view-references-in-plugin` in a stricter configuration; recheck in B1.

## Reproduction notes

- ESLint 10 prints "ESLintIgnoreWarning: The .eslintignore file is no longer supported" because the old `.eslintignore` is still present; removed in A0-01.
- Run from the project root. A lint script scoped to `src` skips `manifest.json` and `LICENSE`, so their checks silently do nothing.
- `svelte.config.js` is in the ignore list because the TS project service does not include it.
