# Build and tooling

## Dependencies (`package.json`)

Searches of `src/`, the build scripts, and the CSS found no usage of these packages:

- `@internationalized/date`, `@lucide/svelte`, `@tailwindcss/vite` (a Vite plugin; the project uses esbuild, so it can never apply), `bits-ui`, `tailwind-variants`, `tailwindcss`, `tw-animate-css`, `clsx`, `svelte-sidebar-panels`, `tailwind-merge`. They look like leftovers of a shadcn-svelte or Vite template. There is no Tailwind or Vite config anywhere. Because nothing imports them, esbuild does not bundle them.
- `clsx`, `svelte-sidebar-panels`, `tailwind-merge` are under `dependencies`; an esbuild-bundled plugin should keep everything in `devDependencies`.
- `eslint-plugin-svelte` was installed but not used in `.eslintrc`.
- `obsidian: "latest"` is unpinned, so builds are not reproducible. `@types/node` is `^22`, `typescript` is `~5.0.0` (old for Svelte 5 and `svelte-check` 4), `@typescript-eslint` was pinned at 5.29.0, `esbuild` is `^0.17.3` with `esbuild-svelte` `^0.9.3` and `svelte-preprocess` `^6`.
- `builtin-modules` 3.3.0 (flagged by `depend/ban-dependencies`).
- `package.json`: `"version": "1.0.0"`, `"author": ""`, `"license": "MIT"`, `"main": "main.js"`. Scripts: `dev` (`node esbuild.config.mjs`), `build` (`tsc -noEmit -skipLibCheck && node esbuild.config.mjs production`), `version` (`node version-bump.mjs && git add manifest.json versions.json`), `svelte-check`.

## `tsconfig.json`

- Extends `@tsconfig/svelte`. Sets `noImplicitAny` and `strictNullChecks` but not `strict: true`; `strictFunctionTypes`, `strictBindCallApply`, `useUnknownInCatchVariables`, and others depend on what the base config provides.
- `target` is `ESNext` while esbuild uses `es2020` (harmless; esbuild does the downleveling).
- `lib` is `["DOM","ES5","ES6","ES7","ES2017"]`, older than the target.
- `moduleResolution: "node"` (old); `verbatimModuleSyntax` and `isolatedModules` are on; `importHelpers` with pinned `tslib`; `inlineSources` without `sourceMap`; `baseUrl` and `$lib` paths point at a nonexistent `src/lib`; `allowJs` is on.
- `include` has the typo `"mainold.ts.txtt"` and awkward formatting. It also includes `**/*.svelte`, which `tsc` cannot parse.
- No `noUnusedLocals` or `noUnusedParameters`, so unused imports are not flagged.

## `esbuild.config.mjs`

- Entry `src/main.ts`; format `cjs`; target `es2020`; output `main.js` at the repository root; `treeShaking`; `external` lists `obsidian`, `electron`, the `@codemirror/*` and `@lezer/*` packages, and the Node builtins (from `builtin-modules`).
- Sourcemaps: inline in dev, off in production (the standard sample setup). The banner is the standard generated-file banner.
- `esbuild-svelte` with `preprocess: sveltePreprocess()`; `svelte.config.js` is not read by `esbuild-svelte` directly, so the preprocess setting is duplicated. Compile options: `css: 'injected'` and `experimental: { async: true }`.
- In production: `await context.rebuild()`, creates `dist/`, copies `main.js`, `manifest.json`, `styles.css`, calls `process.exit(0)` without `context.dispose()`.
- In dev: `watch()`; copies once at start-up only, so `dist/` goes stale on later rebuilds; the `main.js` copy is guarded by `existsSync`, which is false on a fresh checkout.
- Svelte compile warnings, including a11y, do not fail the build.
- `esbuild.config.mjs` is `.mjs` with top-level `await` (fine on Node 14.8+).

## `svelte.config.js`

Holds the preprocess setting and the experimental async option. It is excluded from the lint harness because the TS project service does not include it.

## ESLint configuration (before this work)

- `.eslintrc` (legacy format): parser `@typescript-eslint/parser`, `env: node`, presets `eslint:recommended` plus `@typescript-eslint/eslint-recommended` and `recommended`; `no-unused-vars` off with `@typescript-eslint/no-unused-vars` as error (`args: none`); `ban-ts-comment`, `no-prototype-builtins`, `no-empty-function` off.
- No Svelte parser or override, so the `.svelte` files (the largest part of the code) were never linted. No `lint` script. `.eslintignore` listed only `node_modules/` and `main.js`.
- `eslint` itself was not a dependency, and `@typescript-eslint` 5.29 cannot work with ESLint 9 or 10.
- `eslint-plugin-obsidianmd`, the plugin the review process uses, was not used. Now installed (see [03_environment_and_tooling.md](../../00_context_and_decisions/03_environment_and_tooling.md)).

## Scripts and `version-bump.mjs`

- `version-bump.mjs` writes a new `versions.json` entry only when `minAppVersion` is not already among the values (`!Object.values(versions).includes(minAppVersion)`); this is how the sample script works. It writes `manifest.json` with tabs and no trailing newline. The `version` npm hook runs `git add` on those files.
- `.npmrc` has `tag-version-prefix=""`, so `npm version` makes tags like `1.0.0` (correct for Obsidian releases).
