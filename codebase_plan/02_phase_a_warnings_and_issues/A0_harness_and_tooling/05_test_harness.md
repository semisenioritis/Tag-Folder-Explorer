# A0-05 Test harness

## Goal

Unit tests can run for the pure logic, without Obsidian, with one command.

## Findings addressed

- No tests exist. Owner decision: unit tests plus a manual test checklist (D-15).
- The review scanner ignores test files, so tests add nothing to the warning count.

## Steps

1. Add `vitest` as a dev dependency. `package.json`: `"test": "vitest run"`, `"test:watch": "vitest"`.
2. `vitest.config.ts` (the scanner ignores `**/vite*`, so this file is not linted): `test: { environment: "node", include: ["src/**/*.test.ts"], alias: { obsidian: "<path>/src/__mocks__/obsidian.ts" } }`.
3. `src/__mocks__/obsidian.ts`: a minimal mock of the Obsidian symbols that the modules under test import. At least: `TFile`, `TFolder`, `TAbstractFile`, `App`, `normalizePath`, `Notice`, `Modal`, `FileSystemAdapter`, `parseYaml`, `getFrontMatterInfo`. `TFile` and `TFolder` need real classes because the code uses `instanceof`.
4. Test helper `src/__tests__/helpers/fakeVault.ts` (or `src/testUtils/`): builds `TFolder`/`TFile` trees from a plain object and a fake `metadataCache` and `fileManager` whose `processFrontMatter` works on an in-memory frontmatter map. The scanner ignores `**/__tests__/**`, `**/mocks/**`, `**/__mocks__/**`, `**/testUtils**`.
5. First passing test: a smoke test that imports `TreeRoot` and builds an empty tree; this proves the mock and the aliasing work. It will be extended in [A7](../A7_characterization_tests/00_overview.md).
6. Exclude test files from the `tsc` production build if needed (`exclude` in `tsconfig`), but keep them typechecked by `npm run check`.
7. Add `docs/manual-test-checklist.md` as an empty skeleton with headings (the content is created in [A7-05](../A7_characterization_tests/05_manual_test_checklist.md)).

## Acceptance

- `npm test` passes with the smoke test.
- The mock is imported only by tests.
- `npx eslint .` count does not change (tests are ignored by the scanner configuration).

## Risks

- `TreeRoot` imports `fs`, `path`, and `crypto` today. Tests of the tree before A5 need those modules or must mock them. Node provides them, so no mock is needed. After A5 the tree no longer imports them.
- `instanceof TFile` checks against a mock: make the mock classes the only classes the code sees (alias).

## Depends on

A0-02, A0-03.
