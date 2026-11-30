# B2-02 Batched status data

## Goal

The main view receives each item's legend, pinned, bookmark, and lock status inside the view-model, so the UI makes no per-row async call.

## Current behavior

- `MainView.svelte` fetches statuses item by item through the controller: `readLegendStatusOfFile(file.path, currentPath)` (about L446), `readLegendStatusOfFolder(folder.path)` (about L468), `readPinnedStatusOfFolder` (about L509), `readPinnedStatusOfFile` (about L524), and caches them in local maps (`fileButtonColors`, `filePinnedStatuses`).
- The details table calls `model.getDetailedViewData(...)` once per row inside `{#await}` (about L1256, 1311, 1374).
- Each status read goes through the orchestrator and takes the lock (`owner = true`), so a read during a write returns empty defaults.

## Design

`mainView(currentPath, sortAscending)` returns:

```ts
interface MainViewModel {
	path: string; parent: string | null; name: string;
	children: FolderRowModel[];     // each: name, path, legend {color, locked}, pinned {pinned, locked}, bookmarked, fileCount, ...
	files: FileRowModel[];          // each: name, path, legend, pinned, bookmarked, ...
}
```

How the data is gathered synchronously:
- Folder status comes from the folder metadata cache (`FolderMetaStore.get(path)`), a sync map lookup.
- File status (legend, pinned, bookmark) comes from the note's frontmatter. The initial build already reads each note's cached frontmatter; to avoid per-render reads, `FileLeaf` holds a **parsed attribute snapshot** (`legend`, `pinnedFor: Set<tagPath>`, `lockedFor: Set<tagPath>`, `bookmarkedFor`) populated at tree build and refreshed by the synchronizer when the note changes. Statuses depend on `currentPath` (the `🏠/<tagPath>` and `🔒/ <tagPath>` entries are per tag path), so the query derives them from the snapshot.
- Details-table columns that need file content (preview, created and modified dates) come from `FileLeaf` cached values: timestamps from `file.stat` (sync); the 200-character preview may stay async or be loaded lazily for visible rows only (virtualized or on demand). Decide while building; the plan keeps preview as a lazy per-row call if it cannot be cached cheaply, but not for statuses.

## Steps

1. Add the attribute snapshot to `FileLeaf` (domain object, pure data).
2. Fill it when the tree is built and when the synchronizer processes a change (B1-04).
3. Implement `mainView` using the snapshot and the folder cache; delete the per-item status reads from the Svelte file in B2-04.
4. Tests: golden `MainViewModel` for the fixture; a test where a note's `🏠/` and `🔒/` entries show up as pinned and locked for the right tag path only.

## Acceptance

- No `controller.read*Status*` call in the Svelte files.
- Changing a pin through the attribute engine (B3) updates the snapshot and the view after the bus event.

## Risks

- The snapshot can diverge from the file. Mitigation: it is refreshed by the same code path that updates the tree (synchronizer and attribute engine), and a debug assertion (in tests) compares the snapshot with a fresh read.

## Depends on

B2-01, A4-02.
