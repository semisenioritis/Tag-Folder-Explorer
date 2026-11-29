# Lock design

Status: backend implemented, UI not built yet. Owner decision (D-17): the lock code stays in the code base as it is until the lock feature is refined and linked to the UI. Do not delete, rename, or "clean up" it, including variables that look unused.

## Intent

If certain files are pinned or have a legend in a folder, they should not be unpinned and their legend data should not be changed.

## Current behavior (kept, pinned by tests in A7-03)

- File properties hold string lists. An owned entry is `🏠/<tagPath>`. A locked entry is `🔒/ <tagPath>` (note the space after the slash).
- Folder metadata holds `SelfLegend: { legend, locked }` and `Pinned: { pinned, locked }`.
- Cycling and changes refuse when the item is locked. Refusal messages include "File is locked, cannot toggle: ...", "SelfLegend is locked", "Pinned is locked", "Folder pin is locked", "Cannot toggle, folder is locked".
- Backend methods to add and remove locks exist for legend and pinned, on files and folders (for example `addLegendLockToFolder`, `removePinnedLockFromFile`). No UI calls them yet.

## Lock-related code that is intentionally unused for now

These variables are computed and never read. They are the start of lock checks for move, duplicate, recreate, and remove. They are kept so the later refinement can use them. They produce `no-unused-vars` findings; those are documented exceptions.

| Variables | Method |
|---|---|
| `prefixedTagPath`, `lockedTagPath` | `removeFolderFromFolder` area (remove-folder clean-up) |
| `prefixedOldTagPath`, `lockedOldTagPath` | `moveFolderToFolder`, `duplicateFolder`, `recreateFolder` |
| `prefixedSourcePath`, `lockedSourcePath` | `moveFileToFolder` |
| `sourceTagNode`, `fileName` (x2) | `pasteFilesAndFolders` (possibly unfinished paste logic) |
| `currLegendColor` | `updateLegendForFolder` (probably meant for a "no change" check) |
| `metadata` | folder legend lock methods |

Consequence: `noUnusedLocals` stays off in `tsconfig.json` until this is resolved.

## Known gaps for the refinement

- The folder legend lock and unlock methods overwrite `SelfLegend` without reading the stored value, so locking can drop the stored legend color.
- Move, duplicate, recreate, and remove-folder do not check locks.
- It is undefined what should happen when a locked file is removed from a folder, or hard deleted.

## Where this is tracked

Decision log D-17 and D-35 in `codebase_plan/00_context_and_decisions/02_decisions_log.md`. Phase B carries this code unchanged into the new modules (B3-04, B4-02, B4-03).
