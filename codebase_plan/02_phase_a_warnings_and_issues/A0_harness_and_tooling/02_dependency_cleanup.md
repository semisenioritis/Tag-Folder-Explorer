# A0-02 Dependency cleanup

## Goal

`package.json` lists only what the build and the bundle need, with reproducible versions, and no banned dependency.

## Findings addressed

- About ten unused packages (see below).
- `obsidian: "latest"` unpinned.
- `builtin-modules` flagged by `depend/ban-dependencies` (`package.json:22`, error-level; the bot shows `package.json:24`).
- Bundled packages under `dependencies`.
- Old `typescript` (5.0.4 installed; `~5.0.0` range), `esbuild` `^0.17.3`.

## Packages to remove (no import found anywhere in `src/`, build scripts, or CSS)

`@internationalized/date`, `@lucide/svelte`, `@tailwindcss/vite`, `bits-ui`, `tailwind-variants`, `tailwindcss`, `tw-animate-css`, `clsx`, `svelte-sidebar-panels`, `tailwind-merge`.

Before removing, re-verify with a search for each package name across `src/`, `*.mjs`, `*.js`, `*.css`, and `*.svelte` (including `@import` lines in `<style>` blocks). The earlier sub-agent search found none; the "lucide" matches in the source are only class names copied inline with SVG markup.

## Steps

1. Run the verification search; record the result in the commit message.
2. `npm uninstall` the ten packages.
3. Move any remaining bundled dependency to `devDependencies` (none should remain after step 2). The plugin then has an empty `dependencies` block; remove the block.
4. Replace `builtin-modules` with `import { builtinModules } from 'node:module'` in `esbuild.config.mjs` and `...builtinModules` in `external`; `npm uninstall builtin-modules`.
5. Pin `obsidian` to the installed version (1.10.3 at the time of analysis) with `npm install --save-dev --save-exact obsidian@<version>`. Decide whether to move to a newer typings version later; the plugin's `minAppVersion` (1.7.2) must stay compatible with every API used (`no-unsupported-api` rule).
6. Keep `typescript` within `eslint-plugin-obsidianmd`'s supported range (5.x or 6.x; not 7). Upgrade from 5.0.4 only if `svelte-check` or `typescript-eslint` demand it; otherwise leave for a separate change.
7. Review `esbuild` (`^0.17.3`) and `esbuild-svelte` (`^0.9.3`). Upgrading is optional in Phase A; test the build and the Svelte output if upgraded. Record the decision.
8. Keep `@types/node` only if needed after A5 removes `fs`/`path`/`crypto`; until then it is required.
9. Run `npm install` and `npm run build`; compare bundle size before and after (expected equal or smaller).

## Acceptance

- `depend/ban-dependencies` finding is gone.
- `package.json` has no unused dependency (check with `npx knip` or `depcheck`, run once; do not add as a dependency).
- `npm ls` reports no missing or extraneous packages other than the known ESLint 10 peer warnings.
- Plugin loads in a test vault and behaves as before.

## Risks

- A package could be used from a `.svelte` file through a path the search missed. Mitigation: `npm run build` plus `svelte-check`, then manual load.

## Depends on

A0-01.
