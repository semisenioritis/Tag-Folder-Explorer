# A5-03 Trash move via adapter

## Goal

Deleting a tag folder's metadata keeps working as "move to trash, restorable", without `fs.renameSync`.

## Current behavior (`TagNode.deleteMeta`, about L596 to 630)

1. If the metadata file does not exist: return `false`.
2. Compute the vault base path with `getBasePath()`.
3. Create `<vault>/.trash` if missing; create `<vault>/.trash/TagNodeMetadata` if missing.
4. `fs.renameSync(metadataPath, <trash>/TagNodeMetadata/<same filename>)`.

## Replacement

```ts
const trashFolder = normalizePath(".trash/TagNodeMetadata");
await ensureFolder(adapter, ".trash");
await ensureFolder(adapter, trashFolder);
await adapter.rename(from, normalizePath(`${trashFolder}/${fileName}`));
```

`adapter.rename`, `mkdir`, `exists` accept normalized vault-relative paths and work on hidden folders (`obsidian.d.ts:1194, 1256`).

## Open details to settle in this task

- **Name collisions:** deleting, recreating, and deleting the same tag folder produces the same file name in the trash twice. `fs.renameSync` overwrites on most platforms; `adapter.rename` may fail if the target exists. Decision: if the target exists, remove it first, or add a timestamp suffix (`<hash>.<timestamp>.json`) so earlier versions are kept (better for undo). The restore step by hand then renames the file back to `<hash>.json`. Record the chosen behavior in the README.
- **Where is "trash"?** `.trash` at the vault root is Obsidian's own "Move to Obsidian trash" location. The owner's design places metadata in a `TagNodeMetadata` sub-folder there. Keep that. Note that if the user's deletion setting is "system trash" or "permanent", the `.trash` folder may not otherwise exist; the plugin creates it. This is the existing behavior.
- **Sync:** `.trash` and hidden folders may be excluded from sync; the same as today.
- **Restoring:** the owner's design relies on the user (or a future "undo" feature through the rollback register) moving the file back. Document the manual path.

## Acceptance

- Delete a tag folder: the JSON is in `.trash/TagNodeMetadata/`; the cache entry is removed.
- Recreate the tag folder with the same path: new metadata is created; the trashed copy is not overwritten (if the timestamp option is chosen).
- Restore by moving the file back and reloading: metadata returns.

## Behavior change

Possible: preserving earlier trashed versions with a timestamp instead of overwriting. Confirm with the owner when implementing; the default is "same as today" (overwrite).

## Depends on

A5-01, A5-02.
## Result (done)
- The move itself was built in A5-01 and wired in A5-02 (`FolderMetaStore.remove` and `removeStaged`, called by `TagNode.deleteMeta`). This task settled D-31 and added tests.
- **D-31 decided by the owner: option 1.** A second deletion with the same name replaces the older file in `.trash/TagNodeMetadata`. The trash keeps the newest version of each folder's metadata. Restoring is: move `<hash>.json` from `.trash/TagNodeMetadata` back to `.TagNodeMeta` and reload the plugin.
- Replacing does not delete the older copy first. The store writes the new content over it and then deletes the source, so if the write fails the older copy is still there and the new file stays in `.TagNodeMeta`. When there is no name clash it uses `adapter.rename`.
- `.trash` and `.trash/TagNodeMetadata` are created when missing and left alone when present.
- Tests (`folderMetaStore.test.ts`): folders created or left alone, replace on collision, older copy kept when the replace fails, file kept when the move fails, restore by moving back and loading, and a run on a real directory through `TagNode.deleteMeta`.
- The restore steps go into the README in A6-03.
