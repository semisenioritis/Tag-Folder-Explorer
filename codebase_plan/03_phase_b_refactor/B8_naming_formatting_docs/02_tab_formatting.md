# B8-02 Tab formatting

## Goal

All source files use tabs, consistently, via Prettier and `.editorconfig`.

## Facts

- `.editorconfig`: `indent_style = tab`, `indent_size = 4`, `tab_width = 4`, `end_of_line = lf`, `insert_final_newline = true`, `charset = utf-8`.
- Today: tabs in `settings.ts`, `fileEditor.ts`; 2 spaces in `modals.ts`; 4 spaces in `orchestrator.ts`, `TreeRoot.ts`, `TagNode.ts`; mixed in `main.ts`; the Svelte files mix tabs and 2 spaces. Quote and semicolon style vary.
- D-29: `orchestrator.ts` was excluded from formatting in A0-01 because it is being dismantled.

## Steps

1. Confirm `.prettierrc` (`useTabs: true`, `tabWidth: 4`, `plugins: ["prettier-plugin-svelte"]`) and that `.prettierignore` no longer lists `orchestrator.ts` (it does not exist anymore).
2. Run `npm run format` once on all remaining files as a **single formatting-only commit**, so blame and diffs stay readable.
3. Add `format:check` to CI (A6-04).
4. Check that the Prettier output does not conflict with the scanner lint (for example, it does not change string quotes in a way that triggers a rule).
5. Spot check the Svelte files (`prettier-plugin-svelte` formats script, markup, and style).

## Acceptance

- `npm run format:check` passes; `npm run lint` finding count unchanged by the formatting commit.

## Depends on

B8-01 (final file names), B7.
