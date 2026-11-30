# A4-01 `trashFile`

## Goal

Hard-deleting a note respects the user's "Deleted files" setting.

## Finding

`orchestrator.ts` about L1235 (`hardDeleteFile`; the line number in the bot report was 1314 before earlier tasks removed code): `await this.app.vault.trash(tFile, true)`. The rule `obsidianmd/prefer-file-manager-trash-file` wants `FileManager.trashFile()`.

## Facts

- `fileManager.trashFile(file: TAbstractFile): Promise<void>` exists (`obsidian.d.ts:2465`) and follows the user's configured deletion behavior (system trash, Obsidian's `.trash` folder, or permanent delete).
- `vault.trash(file, true)` always uses the system trash.
- The metadata-folder "undo" design (moving `.TagNodeMeta/<hash>.json` to `<vault>/.trash/TagNodeMetadata/`) is separate and unaffected.

## Behavior change

A user who has configured "Move to Obsidian trash" or "Permanently delete" will now see that behavior instead of the system trash. This is the Obsidian recommendation. Decision D-19 is "Default": proceed unless the owner objects.

## What the code showed when the task started

- `hardDeleteFile` has **no caller in the UI**. Only the `ControllerInterface` wrapper calls it. The delete dialog for a note says "Remove File From Current Folder?" and runs `removeFileFromFolder`, which removes the tag and does not delete the note. So no user action reaches this line today, and the wording needs no change.
- The change is still right: the line is dead code from the user's point of view, but it is the one place that trashes a note, so it must follow the user's setting when a delete control is added, and the lint rule must pass.

- **Found, not changed:** `hardDeleteFile` on an untagged note trashes the file and then returns "Failed to update folder metadata", because the tag path of an untagged note is `""` and `updateMeta` on the root proxy fails. The cache is not invalidated and nothing is broadcast. Pinned in `hardDeleteFile.test.ts`. Nothing in the UI calls the method. Fix it in B4-02 (file operations) when a delete control is designed.

## Steps

1. Replace the call: `await this.app.fileManager.trashFile(tFile)`.
2. The confirmation text was checked: no change needed (see above).
3. Tests: `hardDeleteFile.test.ts` (calls `fileManager.trashFile`, tree and map cleaned, flag released, a failing trash leaves the tree untouched). The fake vault has no `vault.trash`, so the old call fails the tests.
4. Manual checklist: noted that the control does not exist; test with each deletion setting once one is added.

## Acceptance

- `prefer-file-manager-trash-file` reports zero.
- Unit tests pass. A manual check with each deletion setting becomes possible when a hard-delete control exists.

## Depends on

A7.
