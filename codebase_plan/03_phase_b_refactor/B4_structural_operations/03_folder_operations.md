# B4-03 Folder operations

## Goal

Move the tag-folder operations into `operations/folderOps.ts` (and `folderCopyOps.ts` if needed), with tests, preserving the metadata-folder design.

## Operations and origin

| New function | Old method (start line) | Notes |
|---|---|---|
| `createFolderInFolder` | 530 | creates the tag node and its metadata JSON (`createNewMeta` equivalent: `store.create`) |
| `renameFolder` | 712 (about 230 lines) | renames the tag path in every note that has the tag (YAML writes), renames the node and descendants' paths, moves the metadata JSON (hash changes with the path: the file name must be recomputed and the old file moved or rewritten), updates attribute entries that embed the tag path (`🏠/<tagPath>`, `🔒/ <tagPath>`) in notes |
| `removeFolderFromFolder` | 1080 (about 200 lines) | removes tags from files, deletes the metadata (`store.remove` moves it to trash), removes nodes bottom-up (the `delChildNode` warning comment: only from the lowest leaf) |
| `moveFolderToFolder` | 1384 (about 340 lines) | replaces tag path prefix in notes, moves nodes and metadata JSON files, carries attributes |
| `duplicateFolder` | 2263 (about 340 lines) | copies the node tree and metadata (description, legend, SelfLegend, Pinned, Bookmarked via `propertiesToCopy`), then cleans legend, pinned lock for the new root (`readLegendStatusOfFolder(newPath)`, `removeLegendLockFromFolder`, `removeLegendFromFolder`, `readPinnedStatusOfFolder`, ...) |
| `recreateFolder` | 2600 (about 360 lines) | same pattern as duplicate with a destination folder |
| `updateFolderDescription` | 2005 | `store.update` |
| `updateFolderRaindropioLink` | 2064 | typo in the name (`Raindropio`); UI-facing name fixed in B5 (`updateRaindropLink`); stored key is `raindropLink` |
| `updateFolderLegend` | 2127 | folder legend colors map (`legend: { Red: "", ... }`) |

## Facts to carry

- `delChildNode` danger (TreeRoot comment): "if you delete a node in the middle of a tree, you lose all references to its children; only the orchestrator should use it, and only from the lowest leaf". Encode the rule in `tagTreeOps.removeSubtree(path)` which deletes bottom-up and is the only caller.
- Metadata file name is `sha256(tagPath)`, so **renaming or moving a folder changes the file name for the folder and every descendant**. The old code handles this by creating new metadata for the new path and removing (trashing) the old. Keep that behavior; test with nested folders.
- `modified` timestamp refresh on metadata writes.
- Duplicate and recreate are long mostly because of breadth-first traversal (`currentLevelNodes`, `nextLevelNodes`) with repeated reads; factor the traversal into one `walkSubtree(root, visit)` helper and the metadata copy into `copyFolderMetadata(from, to)`.
- Unused variables in these methods (`prefixedOldTagPath`, `lockedOldTagPath` at 1549 to 1550, 2342 to 2343, 2694 to 2695): kept by owner decision D-17 and carried into the new modules unchanged (backend lock feature, UI to come). Do not delete them.
- `await` on synchronous readers (A2-02) is already removed.
- Return shapes: `newPath`, `nodePath`.

## Steps

1. Port in this order: `createFolderInFolder`, `updateFolder*`, `removeFolderFromFolder`, `renameFolder`, `moveFolderToFolder`, `duplicateFolder`, `recreateFolder` (each larger than the previous; later ones reuse the helpers).
2. Tests with the fake notes and an in-memory metadata store: nested rename; move preserving attributes; duplicate with metadata; remove with children (bottom-up); recreate into a destination.
3. Assert the metadata store contents before and after (names and JSON).

## Acceptance

- Operation tests pass; manual checklist folder section passes in a vault with nested tag folders and existing metadata.
- No function above about 150 lines.

## Depends on

B4-01, B4-02, B3, A5.
