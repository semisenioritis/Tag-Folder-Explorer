# B8-04 Final checks

## Goal

Prove the success criteria with commands and records, then release.

## Checks

| Criterion | Command or action | Expected |
|---|---|---|
| Lint clean | `npx eslint .` | zero findings except documented exceptions (list them in the final report) |
| Types | `npm run check` | `tsc` and `svelte-check` pass with `strict` and `noUnusedLocals` |
| No cycles | `npm run cycles` | none |
| File size | script listing files above 300 lines | none, or documented exceptions |
| No Node filesystem | `grep -R "from 'fs'\|from 'path'\|from 'crypto'\|from 'node:" src` | none (except tests) |
| No `any` leakage | `grep -R ": any\|as any" src` | none outside narrow documented shims |
| No console noise | `grep -R "console\." src` | only the logger |
| Tests | `npm test` | all pass |
| Manual checklist | run `docs/manual-test-checklist.md` in a clean vault | all pass, record in the file |
| Build | `npm run build` | `main.js` produced; size not larger than before Phase A (record numbers) |
| Release | tag a pre-release in a fork; verify assets and attestation | `gh attestation verify` works; manifest identical |
| Bot | submit or re-scan | findings gone |

## Final report

Write `codebase_plan/05_results.md` (or `docs/refactor-report.md`) with: starting and ending lint counts per rule, line counts per file before and after, tests count, bundle size, startup timing on a large vault, list of behavior changes (from the decisions log) and open items.

## Release

1. Choose the version (A6-01).
2. `npm version <x.y.z>`; push the tag; the release workflow builds and attests.
3. Submit to the community plugin directory if not yet listed, or update the entry.

## Acceptance

- Every row above is green and recorded.

## Depends on

B8-01 to B8-03.
