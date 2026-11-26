# B6-02 `folderMetaStore` into `io/`

## Goal

The store built in A5 moves to `io/folderMetaStore.ts`, the old `fileEditor.ts` wrappers disappear, and every caller uses the store (or the attribute engine) directly.

## Steps

1. Move `FolderMetaStore` (interface, implementation, hash helper) to `io/folderMetaStore.ts` and `utils/hash.ts`.
2. Remove the `metadata*` wrapper functions from `fileEditor.ts` (kept in A5-02 for caller stability) and update callers: operations use `store.update(...)`, `store.get(...)`, `store.remove(...)`.
3. `ITagNode.readMeta/updateMeta/createNewMeta/deleteMeta` are removed from the node interface (B6-03): the node does not manage its own storage. The orchestrator and operations call the store with the node's path.
4. Add `ctx` to the mutation methods (`create`, `update`, `remove`) and call `journal.record` with before and after.
5. Per-path write serialization stays (A5-01).
6. Add the `docs/` description of the folder layout (hash naming, trash location, restore procedure).

## Acceptance

- No import of `fileEditor` metadata functions anywhere.
- Store tests (A5-01) pass at the new location; read-only use leaves files byte-identical (A5-05).

## Depends on

A5, B6-01, B4.
