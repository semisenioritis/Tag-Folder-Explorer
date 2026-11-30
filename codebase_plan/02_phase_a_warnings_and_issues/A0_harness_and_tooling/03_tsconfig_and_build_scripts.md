# A0-03 tsconfig and build scripts

## Goal

The compiler and the build enforce the rules that the bot enforces, and the Svelte components are typechecked as part of `npm run build`.

## Findings addressed

- `tsconfig.json` is not `strict`; no `noUnusedLocals`; `include` typo `mainold.ts.txtt`; `$lib` and `baseUrl` point at a nonexistent `src/lib`; `lib` (ES2017) older than `target` (ESNext); `moduleResolution: node` is old; `inlineSources` without `sourceMap`; `allowJs` on; `**/*.svelte` in `include`.
- `svelte-check` is not part of `build`.
- `esbuild.config.mjs`: `dist/` copy goes stale in watch mode; the dev copy of `main.js` is guarded by `existsSync`; no `context.dispose()`; duplicated Svelte preprocess configuration; `builtin-modules` import (handled in A0-02).
- Svelte compile warnings (including a11y) do not fail the build.

## Steps

1. `tsconfig.json`:
   - Set `"strict": true` and `"noUnusedLocals": true`, `"noUnusedParameters": false` (the old ESLint config used `args: none`; keep parameters out for now).
   - Fix `include`: `["src/**/*.ts", "src/**/*.svelte"]` is not valid for `tsc`; use `["src/**/*.ts", "src/**/*.d.ts"]` for `tsc`, and let `svelte-check` read the `.svelte` files through `--tsconfig`.
   - Remove `baseUrl` and `paths` for `$lib` if nothing uses them (verify with a search for `$lib`).
   - Align `lib` with `target`: `["DOM", "ES2020"]` (or `ESNext` to match `target`).
   - `moduleResolution`: keep compatible with the `obsidian` typings; try `"bundler"` and check that `tsc` still passes.
   - Remove `allowJs` unless a JS file is imported (verify).
2. Expect new compile errors from `strict` and `noUnusedLocals`. Do not fix them here; A1 and A2 fix them. To keep each task green, introduce the flags **with the A1 and A2 tasks that resolve them**: enable `strict` after A1, `noUnusedLocals` after A2-01. This task prepares the config and enables the flags that already pass. Record which flags are on after A0.
3. `package.json` scripts:
   - `"check": "tsc --noEmit -skipLibCheck && svelte-check --tsconfig tsconfig.json"`
   - `"build": "npm run check && node esbuild.config.mjs production"`
   - `"test": "vitest run"` (A0-05)
   - Keep `dev` and `version`.
4. `esbuild.config.mjs`:
   - Use `esbuild.context` watch with an `onEnd` plugin that copies `main.js`, `manifest.json`, `styles.css` into `dist/` on every rebuild; guard nothing with `existsSync` (the copy follows the build).
   - Call `await context.dispose()` after the production rebuild.
   - Remove the duplicated preprocess configuration: either keep it in `svelte.config.js` and import it, or keep it in the esbuild config and delete the duplicate (check what `esbuild-svelte` actually reads).
   - Decide the fate of `experimental: { async: true }` together with B7 (remove the experimental async use in `MetadataView`). Keep it for now.
   - Fail the production build on Svelte compile warnings that matter (a11y), or at least print them; decide with B7. Keep a record.
5. Make `dist/` ignored in git (`.gitignore`) if it stays the copy target. The release asset location is the repository root `main.js` plus `manifest.json` plus `styles.css`; `dist/` is a local convenience.
6. Run `npm run check` and record the output. Fix nothing yet that belongs to A1 or A2.

## Acceptance

- `npm run check` runs `tsc` and `svelte-check` and reports its errors (initially zero for `tsc`; `svelte-check` may report existing issues, which are recorded as a baseline and fixed in B7 unless trivial).
- `npm run build` fails when `check` fails.
- `npm run dev` rebuilds and copies on every change.

## Risks

- `strict` surfaces many errors at once. Mitigation: enable it in A1 after the types exist.
- `svelte-check` baseline may be large. Record the count; do not block A1 on it.

## Depends on

A0-01, A0-02.
