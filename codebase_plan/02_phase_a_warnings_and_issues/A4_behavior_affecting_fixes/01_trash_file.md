# A4-01 `trashFile`

## Goal

Hard-deleting a note respects the user's "Deleted files" setting.

## Finding

`orchestrator.ts:1314` (`hardDeleteFile`): `await this.app.vault.trash(tFile, true)`. The rule `obsidianmd/prefer-file-manager-trash-file` wants `FileManager.trashFile()`.

## Facts

- `fileManager.trashFile(file: TAbstractFile): Promise<void>` exists (`obsidian.d.ts:2465`) and follows the user's configured deletion behavior (system trash, Obsidian's `.trash` folder, or permanent delete).
- `vault.trash(file, true)` always uses the system trash.
- The metadata-folder "undo" design (moving `.TagNodeMeta/<hash>.json` to `<vault>/.trash/TagNodeMetadata/`) is separate and unaffected.

## Behavior change

A user who has configured "Move to Obsidian trash" or "Permanently delete" will now see that behavior instead of the system trash. This is the Obsidian recommendation. Decision D-19 is "Default": proceed unless the owner objects.

## Steps

1. Replace the call: `await this.app.fileManager.trashFile(tFile)`.
2. Update the confirmation modal text (in `triggerDeleteModal`) if it says "move to trash" (check the wording; keep it accurate for all three settings, for example "Delete this file?").
3. Add the item to the manual checklist: delete a note with each of the three settings.

## Acceptance

- `prefer-file-manager-trash-file` reports zero.
- Manual check with each deletion setting.

## Depends on

A7.
