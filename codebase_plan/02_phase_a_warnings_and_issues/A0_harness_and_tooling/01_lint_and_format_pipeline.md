# A0-01 Lint and format pipeline

## Goal

Lint runs the same way the scanner runs it, covers `.svelte` files, and formatting is consistent with the owner's tabs preference.

## Findings addressed

- Legacy `.eslintrc` and `.eslintignore` (dead under ESLint 10; `ESLintIgnoreWarning`).
- `.svelte` files were never linted.
- No `lint` script. Owner preference: tabs everywhere (point 11).
- `import/no-extraneous-dependencies` harness noise for `@eslint/json`.

## Current state

`eslint.config.mjs` exists (created during analysis), importing `eslint/config`, `@eslint/json`, `eslint-plugin-obsidianmd`. It ignores `node_modules`, `dist`, `main.js`, `esbuild.config.mjs`, `version-bump.mjs`, `svelte.config.js`, `**/*.test.*`, `**/__tests__/**`, `mainold.ts.txt`.

## Steps

1. Delete `.eslintrc` and `.eslintignore`.
2. Decide on `.svelte` linting. The scanner lints only TS and JS source; the `.svelte` files are therefore outside the bot's reach, but they are the largest part of the code. Add `eslint-plugin-svelte` (already installed earlier as a dev dependency) with `svelte-eslint-parser` and `typescript-eslint`'s parser for `<script lang="ts">`, in a separate config block for `**/*.svelte`. Keep those rules separate from the scanner-mirroring block so the scanner mirror stays faithful. Use the plugin's recommended rules and keep the accessibility rules at `warn` until B7.
3. Add scripts to `package.json`:
   - `"lint": "eslint ."`
   - `"lint:json": "eslint . -f json -o %TEMP%/tfe-lint.json"` (or a cross-platform alternative, for example output to `./.lint/report.json` and git-ignore that path)
   - `"format": "prettier --write ."` limited by a `.prettierignore` (see step 5)
   - `"format:check": "prettier --check ."`
4. Add `prettier` and `prettier-plugin-svelte` as dev dependencies. `.prettierrc`: `{ "useTabs": true, "tabWidth": 4, "printWidth": 100, "singleQuote": false, "semi": true, "plugins": ["prettier-plugin-svelte"] }` (values match `.editorconfig`: tabs, size 4, LF). Confirm `semi` and quote style by checking which style the majority of surviving files already use before the first format run.
5. `.prettierignore`: `node_modules`, `dist`, `main.js`, `package-lock.json`, `codebase_plan`, and **`src/orchestrator.ts`** (to be dismantled in Phase B; reformatting would create a huge diff for no benefit; see D-29).
6. Move `@eslint/json` handling: keep it as a dev dependency. The `import/no-extraneous-dependencies` finding in `eslint.config.mjs` is a harness artifact (the scanner ignores config files). Add `eslint.config.mjs` to the ignore list or silence the rule for that file only.
7. Run `npm run lint` and record the total in `A0` overview (expected about 784 minus the harness items).

## Acceptance

- `npm run lint` runs from the project root and covers `manifest.json` and `LICENSE`.
- `.svelte` files are linted (report their count separately; they do not count toward the scanner total).
- `npm run format:check` passes on files that are not in `.prettierignore` (first run formats them; commit that as a separate change).
- ESLint no longer prints the `.eslintignore` warning.

## Risks

- `eslint-plugin-svelte` 3.x with ESLint 10 may print peer warnings. If it cannot run, lint only `.ts` for now and rely on `svelte-check` (A0-03) for the components.
- Formatting churn. Run Prettier once, as its own change, so diffs of later tasks stay readable.

## Verification

`npx eslint . ; echo $LASTEXITCODE` and compare per-rule counts with [06_local_lint_reproduction.md](../../01_current_state_analysis/04_obsidian_bot_report/06_local_lint_reproduction.md).

## Depends on

None.
