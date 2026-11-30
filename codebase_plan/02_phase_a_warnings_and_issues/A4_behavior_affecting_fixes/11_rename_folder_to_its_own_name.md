# A4-11 Rename a folder to its own name
## Goal
Confirming the rename dialog for a folder without changing the name does nothing, instead of renaming the folder to `name_1`.
## Finding
Found while checking the rename flow (A3-04 follow-up). `Orchestrator.renameFolder` makes the new name unique with `while (parentChildren[finalFolderName])` (about L666). The folder being renamed is one of its parent's children, so its own name counts as taken. Renaming `work` to `work` therefore renames it to `work_1`. The rename dialog starts with the current name filled in, so pressing OK without typing anything does it.
Renaming a note does not have this problem: `fileEditor.renameFile` accepts the path when the existing file is the note itself.
## Effect
A folder is renamed for no reason. Every note in it and in its sub-folders gets its tag rewritten, the metadata files move to new hash names, and the user ends up with a folder called `work_1` that they did not ask for.
## Steps
1. Write the tests first, and run them on the current code to see them fail. Renaming `work` to `work` must return success with the path unchanged, edit no note (`removeTagFromFileYaml` and `addTagToFileYaml` are not called), rename no metadata file, and not broadcast. Renaming `work` to a name that another folder already has must still give `name_1`.
2. In `renameFolder`, return success right after the name is known, before any note is touched, when the new name equals the folder's current name. Return `{ success: true, newPath: <current path> }`.
3. Keep the numbering for real collisions. `moveFolderToFolder` calls `renameFolder` with a generated name that always differs from the current one, so it is not affected. Add a test that proves it.
4. Decide with the owner, when starting the task:
   - A case-only change (`Work` to `work`). Tag keys in the plugin are case-sensitive strings, so the current code treats it as a new name. The default is to leave that as it is.
   - Whether the dialog should stay quiet when it closes without a change (the default) or show a notice.
## Acceptance
- Confirming the dialog with the unchanged name leaves the folder, its notes and its metadata files untouched.
- A name taken by a sibling folder still gets a number.
- The manual checklist has an item for it.
## Behavior change
Intended and small. Confirm with the owner when implementing.
## Depends on
A7 (tests for the rename operation). Independent of A4-10.

## Result (done)
- Owner decisions: a case-only change stays a new name (`Work` to `work` renames); the dialog closes quietly when the name is unchanged (no notice).
- `renameFolder` returns `{ success: true, newPath: <current path> }` right after the parent check when the new name equals the current one. No note, metadata file, tree node or broadcast is touched, and the flag is released.
- `moveFolderToFolder` is not affected: it calls `renameFolder` only when the destination already has the name, with a numbered name that differs. Both cases are tested.
- Tests: 6 added to `renameOperations.test.ts` (the main one fails on the old code). Manual checklist item updated.
