# Hotspots 6 to 10: sync, model, io, interfaces, cycles

## 6. Sync handlers duplicate tree-insertion logic

The "split path on `/`, walk, create missing nodes" loop appears four times:

- `syncExternalFileCreation` (about L125 to 145).
- `syncExternalFileModify` (about L290 to 310).
- `TreeRoot.addFileToTagPath`.
- `TreeRoot.createTagNodeHierarchy` (about L1090 to 1150; the `rootTag` assignment at 1122 is flagged as a useless assignment).

Target: one `TreeRoot.ensureNode(path)`.

Further sync facts:

- Unawaited calls at `orchestrator.ts` 203, 207, 265, 269 (see [02_promise_findings.md](../04_obsidian_bot_report/02_promise_findings.md)).
- The Rename handler updates the leaf's name, path, and index only; it does not re-diff tag membership.
- The Delete handler has an empty `if` branch at L358 to 360 (`if (!currFileLeaf){ } else { ... }`) and deletes from `untaggedFiles` twice.
- `syncExternalFileModify` reads tags from `FileLeaf.retrieveAllTagPaths`, which may read before the metadata cache has re-parsed the edit, so the new tag list can be stale. `metadataCache.on('changed')` is the usual event for tag changes.

## 7. `fileEditor.ts` mixes two systems

See [03_storage_and_model.md](../02_architecture_and_coupling/03_storage_and_model.md). Split: `io/noteEditor.ts` (note YAML) and `io/folderMetaStore.ts` (hidden folder JSON). Remove unsafe body functions.

## 8. Model classes reach into storage and the vault

- `TagNode`: `fs` for `createNewMeta`, `readMeta`, `updateMeta`, `deleteMeta`; `app` field and `FileSystemAdapter` casts.
- `TreeRoot`: `fs` in `populateEmptyTagFoldersFromMetadata`, `createHash` and a `require('crypto')`.
- `FileLeaf` takes `App` and calls `processFrontMatter`.
- Target: `TreeRoot`, `TagNode`, `FileLeaf` receive plain data and small injected interfaces and know nothing about `App`, `fs`, or storage.

## 9. `interfaces.ts` mirrors the classes

805 lines. Keep an interface only where two implementations or a test double exist. Name view-models consistently (`FolderViewModel`, `FileViewModel`).

## 10. Import cycles and wiring

- `initializeTree()` in `main.ts` is the composition root, but it assigns nullable public fields after the views are registered.
- Replace with one `createServices(app, plugin)` returning a typed `Services` object; inject only what each class needs.
- Startup readiness bug: `if (metadataCache.resolvedLinks)` is always true.
