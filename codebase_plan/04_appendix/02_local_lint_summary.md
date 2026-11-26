# Local lint summary (baseline before any fix)

Tool: ESLint 10.15.0 with `typescript-eslint` 8.x and `eslint-plugin-obsidianmd` 0.6.0, using the repository's `eslint.config.mjs`, run from the project root.

## Totals

- 785 findings in the first run; 784 after ignoring `svelte.config.js` (which produced a parser error because the TS project service does not include it).
- By local severity: 537 errors, 248 warnings.
- One remaining finding is a harness artifact: `import/no-extraneous-dependencies` for `@eslint/json` in `eslint.config.mjs`.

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
| 1 | `obsidianmd/settings-tab/prefer-setting-definitions` |
| 1 | `obsidianmd/prefer-window-timers` |
| 1 | `no-prototype-builtins` |
| 1 | `depend/ban-dependencies` |
| 1 | `import/no-extraneous-dependencies` (harness) |
| 1 | `obsidianmd/prefer-file-manager-trash-file` |
| 1 | `no-empty` |
| 1 | `obsidianmd/hardcoded-config-path` |
| 1 | parse error for `svelte.config.js` (now ignored) |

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
| 1 | `package.json`, `eslint.config.mjs`, `svelte.config.js` |

## Notes on the sub-agent estimates

- Estimates of warnings cleared per root cause were made by sampling; the totals per rule were confirmed by this run.
- The sub-agents did not run ESLint themselves. The local run is the first full measurement.
- After each Phase A sub-phase, re-run the command and record the new totals here (add a dated section below).

## Record of later runs

(Empty. Append `date, sub-phase, total, per-rule changes` after each run.)
