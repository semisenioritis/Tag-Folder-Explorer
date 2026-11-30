# B2-01 `TreeQueries` design

## Goal

A read-only service that returns typed view-models per UI section, with no side effects, no lock, and no `any`.

## Current read functions (`ModelInterface`)

| Method | Used by |
|---|---|
| `getleftSidebarTree(sortFlag)` (returns `{ tree }`) | `TagTreeView` (initial data, `updateTreeData`, `$effect` on `refreshKey`) |
| `getmainViewData(currentPath, sortFlag)` | `MainView` (`$derived` with `void refreshKey`) |
| `getrightSidebarData(parentPath, type, path)` | `MetadataView` (`$derived(await ...)`, and re-fetch after edits) |
| `getDetailedViewData(currentPath, type, path)` | `MainView` details table per row |
| `getVaultName()`, `doesTagPathExist(path)`, `getTreeVersion()` | `TagExplorer` |

## New API (`app/treeQueries.ts`)

```ts
export interface TreeQueries {
	vaultName(): string;
	pathExists(tagPath: string): boolean;
	nearestExistingPath(path: string): string;          // from TagExplorer.getNearestExistingPath
	leftTree(sortAscending: boolean): SerializedTreeData;
	mainView(currentPath: string, sortAscending: boolean): MainViewModel;   // includes statuses (B2-02)
	detailsRow(currentPath: string, type: 'folder' | 'file', path: string): Promise<DetailsRow>;
	rightPanel(parentPath: string, type: 'folder' | 'file', path: string): Promise<RightPanelModel>;
	version(): number;
}
```

- Names are camelCase (`leftTree`, not `getleftSidebarTree`).
- Return types are the view-models in `types/` (B6-04): `MainViewModel`, `DetailsRow`, `RightPanelModel`, `SerializedTreeData`. No `unknown`, no `any`, and no whole-`TreeRoot` fall-through: an unknown target returns an explicit "not found" model.
- `detailsRow` and `rightPanel` stay async only if they must read note content (preview and timestamps come from `FileLeaf.readInitial` and `fileObsCreateModDate`). If the data can be gathered synchronously from the cache, make them sync.
- Merge `getrightSidebarData` and `getDetailedViewData` into shared helpers; the two currently duplicate the folder and file branches.
- `TreeQueries` depends on `TreeRoot`, `FolderMetaStore` (cache reads are sync), and note reading (for the row details). It never calls the orchestrator and never takes the lock.
- Memoization: the serialized tree is cached in `TreeRoot` and invalidated on change (exists today: `cachedSerializedTree.asc/desc`). Keep this.

## Steps

1. Create the interface and an implementation that delegates to the existing `ModelInterface` functions (strangler), then inline and delete `ModelInterface` in B2-04.
2. Define the view-model types in `types/viewModels.ts` from the shapes the Svelte components use today (`FileData`, `TagNodeData`, `SerializedTreeData`, `frontendFolder`, `frontendFile`). Read the components to capture exactly the fields they access.
3. Unit tests with the fake vault: each query returns what the old `ModelInterface` returned for the same fixture (golden JSON from A7-01).

## Acceptance

- Golden tests show identical data for every old read function.
- No `any` in the module.

## Depends on

B1-01, A7-01.
