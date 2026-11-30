# B8-01 File naming

## Goal

Every TypeScript file name is camelCase, except `FileLeaf.ts`, `TagNode.ts`, `TreeRoot.ts`, which keep their capital first letter. Svelte components stay PascalCase (Svelte convention; decision D-20).

## Today

Mixed: PascalCase (`FileLeaf.ts`, `TagNode.ts`, `TreeRoot.ts`), camelCase (`controllerInterface.ts`, `modelInterface.ts`, `fileEditor.ts`), lowercase (`eventlistener.ts`, `windows.ts`, `modals.ts`). The class in `eventlistener.ts` is `EventListener`.

## After the refactor (most of these files no longer exist)

| Old | Fate |
|---|---|
| `orchestrator.ts` | replaced by `app/orchestrator.ts` plus operations |
| `controllerInterface.ts`, `modelInterface.ts` | deleted (B5) |
| `fileEditor.ts` | split into `io/noteEditor.ts` and `io/folderMetaStore.ts` (B6) |
| `interfaces.ts` | deleted (B6-04) |
| `windows.ts` | `ui/workspaceHelpers.ts` (B4-06) |
| `store.ts` | deleted (B1-02) |
| `modals.ts` | `ui/modals/*.ts` (B4-05) |
| `eventlistener.ts` | rename to `eventListener.ts` |
| `FileLeaf.ts`, `TagNode.ts`, `TreeRoot.ts` | move to `domain/`, names unchanged |

## The one rename that needs care

`eventlistener.ts` to `eventListener.ts` is a case-only rename. On Windows and macOS (case-insensitive file systems) Git does not detect it with a plain rename. Use a two-step move: `git mv src/eventlistener.ts src/eventlistener.tmp.ts` then `git mv src/eventlistener.tmp.ts src/eventListener.ts`, then fix imports. Check a Linux CI run to confirm no import uses the old case (case-sensitive file system exposes mismatches).

## Method names

Fix remaining mis-cased names if any survive: `getleftSidebarTree`, `getrightSidebarData`, `getmainViewData` are gone with `ModelInterface` (B2); `updateFolderRaindropioLink` becomes `updateRaindropLink` (B5-01). Fix typos in comments and strings (`Retriveing`, `ensureing`, `delted`).

## Steps

1. Rename files as above; fix imports; run the build on Linux CI.
2. Add a lint rule or a check script that file names in `src/` match `^[a-z][A-Za-z0-9]*\.ts$` or the three allowed capitalized names.

## Acceptance

- The check script passes in CI.

## Depends on

B6, B4.
