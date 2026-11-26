# A0 Harness and tooling: overview

## Goal

Make every later task measurable. After A0 the project has: a lint configuration that mirrors the Obsidian scanner, a type and Svelte check, a formatter set to tabs, a unit-test runner, a clean dependency list, and a repository free of tracked build artifacts and junk files.

## Why first

Without a lint harness no task can show its warning count. Without `svelte-check`, type errors in the largest part of the code (the Svelte components) never fail the build. Without tests, behavior changes in A4 and A5 are unverified.

## Starting state

- `eslint.config.mjs` exists and runs (784 findings). `.eslintrc` and `.eslintignore` are dead.
- `package.json` has about ten unused packages, `obsidian: latest`, `builtin-modules`.
- `tsconfig.json` is not `strict`, has typos and stale paths.
- `dist/manifest.json`, `dist/styles.css`, `mainold.ts.txt`, and the sample rollback files are tracked.
- No test runner, no formatter, no `lint` or `check` script.

## Tasks

| # | Task | Result |
|---|---|---|
| 01 | [Lint and format pipeline](01_lint_and_format_pipeline.md) | `npm run lint`, Prettier with tabs, dead ESLint files removed |
| 02 | [Dependency cleanup](02_dependency_cleanup.md) | Unused packages removed, `obsidian` pinned, `builtin-modules` replaced |
| 03 | [tsconfig and build scripts](03_tsconfig_and_build_scripts.md) | `strict`, `noUnusedLocals`, `svelte-check` in the build, esbuild fixes |
| 04 | [Repository hygiene](04_repo_hygiene.md) | Tracked artifacts and junk removed, rollback samples preserved under `docs/` |
| 05 | [Test harness](05_test_harness.md) | Vitest configured, an `obsidian` mock, a first passing test |

## Exit criteria

- `npm run lint`, `npm run check`, `npm run build`, `npm test` all run.
- `npx eslint .` reports the same findings as the bot report, minus `depend/ban-dependencies`.
- `git status` shows no tracked build artifacts.
- No change to plugin behavior.

## Depends on

Nothing. All other tasks depend on A0.
