# B2-04 Migrate read call sites

## Goal

Every UI read goes through `TreeQueries`, then the old read paths are deleted.

## Call sites

| Component | Old call | New call |
|---|---|---|
| `TagTreeView.svelte` (L36 to 59) | `model!.getleftSidebarTree(flag).tree`, `updateTreeData`, `$effect` on `refreshKey` | `state.tree` from `TreeState` (B7-01), which uses `queries.leftTree(flag)` |
| `MainView.svelte` (L40) | `model.getmainViewData(currentPath, flag)` with `void refreshKey` | `state.mainView` (derived from `queries.mainView`) |
| `MainView.svelte` (about L446 to 527) | `controller.readLegendStatusOfFile/Folder`, `readPinnedStatusOfFile/Folder` | fields on `MainViewModel` rows |
| `MainView.svelte` (about L1256, 1311, 1374) | `model.getDetailedViewData(...)` in `{#await}` | `detailsRow` data included in the row model, or a lazy per-row call limited to preview |
| `MetadataView.svelte` (L30, L233) | `model.getrightSidebarData(...)`, `$derived(await ...)` | `queries.rightPanel(...)` result held in state with an explicit loading flag (no experimental async) |
| `TagExplorer.svelte` (L47, L53, `getNearestExistingPath`) | `model.getVaultName()`, `model.doesTagPathExist(path)` | `queries.vaultName()`, `queries.pathExists`, `queries.nearestExistingPath` |

## Steps

1. Do the migration one component per commit, starting with `TagExplorer`, then `TagTreeView`, `MainView`, `MetadataView`.
2. Remove `ModelInterface` and its imports (`fileEditor`, etc.) when the last caller is gone.
3. Remove the controller's `read*` methods (they disappear with the controller in B5).
4. Remove `modelInterface.ts` from the lint ignore list and from `tsconfig`.
5. Update the manual checklist: the right panel shows a loading state, then data.

## Acceptance

- `grep -R "model\." src/svelte-components` returns nothing; no `getleftSidebarTree`, `getrightSidebarData`, `getmainViewData` names remain.
- The UI looks and behaves as before.

## Depends on

B2-01, B2-02, B2-03, B7-01 (if `TreeState` is not ready, use a temporary adapter inside the old components and finish in B7).
