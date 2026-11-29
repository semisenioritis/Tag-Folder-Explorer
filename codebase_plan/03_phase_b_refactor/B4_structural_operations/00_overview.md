# B4 Structural operations: overview

## Goal

Move the remaining orchestrator logic (file and folder operations, clipboard, modal prompts, reveal) into focused modules, make the `Orchestrator` a small coordinator, and delete `orchestrator.ts` in its old form.

## What is left in `orchestrator.ts` after B1 to B3

- Structural file operations: `createFileInTagFolder` (403), `renameFile` (629), `removeFileFromFolder` (944), `hardDeleteFile` (1282), `moveFileToFolder` (1724), `copyFileToFolder` (1893), `updateFileDescription` (2189).
- Structural folder operations: `createFolderInFolder` (530), `renameFolder` (712), `removeFolderFromFolder` (1080), `moveFolderToFolder` (1384), `duplicateFolder` (2263), `recreateFolder` (2600), `updateFolderDescription` (2005), `updateFolderRaindropioLink` (2064), `updateFolderLegend` (2127).
- Clipboard: `copyFilesAndFolders` (2961), `cutFilesAndFolders` (3018), `pasteFilesAndFolders` (3075).
- Modal prompts (about 6740 to 7250): `triggerRenameModal`, `triggerNewFileOrFolderModal`, `triggerDeleteModal`, `triggerCopyModal`, `triggerMoveModal`, and similar.
- Utilities: `revealFileInNavigation` (7254). (`toHashtagSafe` and `toSafeFileName` no longer exist: names are checked, not cleaned. D-38, D-39.)
- `addFileToTagpath` (called from external drops).

## Target modules

```
operations/
  fileOps.ts        create, rename, removeFromFolder, hardDelete, move, copy, updateDescription
  folderOps.ts      create, rename, remove, move, duplicate, recreate, updateDescription, updateRaindropLink
  clipboardOps.ts   copy, cut, paste (uses io/clipboard.ts)
  tagTreeOps.ts     shared helpers: addFileToTagPath, ensure and remove nodes, rename paths in the tree
app/orchestrator.ts   run(label, fn) wrapper: lock, context, journal, error to Result, bus emit; exposes the operations
ui/modals/            input, confirm, select modals + prompts that call UiApi
ui/workspaceHelpers.ts  openFileInNewTab, openTagExplorerInNewTab, openRaindropInSidebar, revealFileInNavigation
utils/nameValidation.ts    checkFileName, checkFolderName, InvalidNameError (already in place, D-38 and D-39)
```

## Tasks

| # | Task |
|---|---|
| 01 | [Operation module layout](01_operation_module_layout.md) |
| 02 | [File operations](02_file_operations.md) |
| 03 | [Folder operations](03_folder_operations.md) |
| 04 | [Clipboard operations](04_clipboard_operations.md) |
| 05 | [Modal prompts to the UI layer](05_modal_prompts_to_ui.md) |
| 06 | [Reveal and workspace helpers](06_reveal_and_workspace_helpers.md) |
| 07 | [Dismantle the orchestrator](07_dismantle_the_orchestrator.md) |

## Owner context

- Single authority (point 6): `Orchestrator.run` is the only way to mutate. Operation modules receive a context and never take the lock themselves.
- Locking intent (point "locking"): preserved behavior. The lock-related variables in move, duplicate, and recreate are kept by owner decision D-17 (backend feature, UI to come) and are carried into the new modules unchanged.

## Exit criteria

- `src/orchestrator.ts` no longer exists; `app/orchestrator.ts` is under about 200 lines.
- Every operation module file is under about 300 lines. `folderOps.ts` (duplicate and recreate are long) may split into `folderOps.ts` and `folderCopyOps.ts`.
- Operations never import `obsidian`'s `Modal` or open any UI.
- A7 tests plus new operation tests (fake store, fake notes) pass.

## Depends on

B2, B3.
