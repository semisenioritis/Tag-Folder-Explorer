# A3-04 Modals accept async callbacks

## Goal

Modal confirm handlers can be async. Failures are reported, and the modal behaves predictably. (Moving modal prompting out of the orchestrator is B4-05.)

## Sites

`orchestrator.ts:6752, 6773, 6823, 6851, 6936, 6957, 7025, 7048, 7115, 7138, 7203, 7227`: `onConfirm: async (...) => ...` passed to `InputModal`, `ConfirmationModal`, `SingleSelectModal`. `modals.ts` types `onConfirm: (inputValue?: string) => void` and calls `this.config.onConfirm(value); this.close();` in `confirmBtn.onclick`.

## Problems

1. The returned promise is dropped: rejections are unhandled.
2. The orchestrator methods catch internally and return `{ success: false }`; the `onConfirm` wrappers discard the result, so the user sees nothing.
3. The modal closes immediately, before the operation finishes.
4. `triggerRenameModal` (about L6785) invalidates the cache and broadcasts right after `modal.open()`, before the user confirms.

## Steps

1. `modals.ts`: `onConfirm: (inputValue?: string) => void | Promise<void>`; the config type is shared by all three modals.
2. In the click handler:
   ```ts
   confirmBtn.onclick = () => {
   	void (async () => {
   		try {
   			await this.config.onConfirm(this.inputEl.value);
   			this.close();
   		} catch (error) {
   			logger.error("Modal action failed", error);
   			new Notice(`Action failed: ${errorMessage(error)}`);
   		}
   	})();
   };
   ```
   Decide the policy (see A3-05): close after success; keep the modal open on failure so the user can fix the name.
3. `onConfirm` callbacks return the operation `Result`. Add a wrapper `confirmWith(result: Result)` that throws or shows the `Notice` when `success` is false, so a failed rename shows "Could not rename: <reason>".
4. Remove the premature `invalidateCache()` and `broadcastTreeUpdate()` from the trigger functions (the operation itself invalidates and broadcasts when it changes something).
5. Disable the confirm button while the operation runs, to prevent a double submit.
6. Replace the `createEl("div")` and `h2` usages in the same file only if A2-03 has not already (avoid duplicate edits).

## Acceptance

- Zero `no-misused-promises`.
- ~~Renaming to an invalid or existing name shows an error `Notice` and keeps the dialog open.~~ Corrected after reading the code: a name that already exists is renamed with a number (`name 1`, `name_1`) and is not an error. Unsafe names are refused up front, see the follow-up below (D-38).
- The tree does not refresh before the user confirms.

## Behavior change

Failed operations are now visible; the dialog stays open on failure; a button disables during execution.

## Depends on

A3-05 (policy), A1-04 (Result type).

## Result (executed)
- `modals.ts`: `onConfirm` may return a Promise. A shared `confirmThenClose` disables the confirm button while the handler runs, closes the modal after success, and on failure keeps it open, re-enables the button and shows `Notice("Action failed: <reason>")`. All three modals use it. Enter in the input field still confirms (the disabled button blocks a double submit).
- `orchestrator.ts`: the 12 `onConfirm` callbacks go through `requireSuccess(await operation(...))`, which throws the operation's error text when `success` is false. The six `trigger*Modal` functions no longer call `invalidateCache()` and `broadcastTreeUpdate()` when the dialog opens (nothing has changed yet). Their log messages named the wrong function (`addFileToTagpath`); fixed.
- Behavior change: the modal now stays open until the operation finishes, and a failed operation is shown instead of silently closing the dialog. Until B1 replaces the flag with a queue, an action blocked by the flag shows "Action failed: Inconsistency flag is true". A3-05 reword this.
- Tests: `modalConfirm.test.ts` (25), `modalPrompts.test.ts` (48, all 12 call sites), 52 of the 73 fail on the old code.

## Follow-up (owner request): check names instead of cleaning them (D-38)
- New `src/utils/nameValidation.ts`: `checkFileName`, `checkFolderName`, `InvalidNameError`. The rename prompts (`triggerRenameModal`, the only place a rename name is typed; four UI entry points reach it) check the typed name. An unsafe name throws `InvalidNameError`; the modal stays open and shows the message as written, without the "Action failed" prefix.
- Messages: notes: `These characters are not allowed in names: \ / : * ? " < > | # ^ [ ]`; folders: `These characters are not allowed in names: ? #. Folder names can only use the letters A to Z, numbers, "_" and "-". Spaces are turned into "_".` (spaces were refused at first and became underscores in follow-up 3); empty: `The name cannot be empty.`
- `Orchestrator.renameFile` and `renameFolder` no longer change the name they receive. `fileEditor.renameFile` refuses an unsafe name itself, because a `/` would otherwise move the note into another folder. The check is not inside `renameFolder`: `moveFolderToFolder` calls it with a computed name (`name_1`), and failing there would leave a move half done.
- **Bug fixed:** `fileEditor.renameFile` built the new path as `parent.path + name`. Obsidian gives the vault root the path `/` and other folders no trailing slash, so a note in `test` became `testname.md`. A slash is now added for every folder except the root.
- The A2-02 test "renameFile sanitises the name" was removed on purpose: it asserted the old behavior, and its fixture used a parent path of `Dir/`, which Obsidian never returns and which hid the bug above.
- Found and **not fixed**: `renameFolder` returns without resetting the lock flag when removing the old tag from a note fails (the other error paths reset it). Renaming a folder to its own current name renames it to `name_1`.
- Tests: `nameValidation.test.ts`, `renameFile.test.ts`, `renameOperations.test.ts`, and additions to `modalPrompts.test.ts` and `modalConfirm.test.ts`.

## Follow-up 2 (owner request): the same check when creating (D-39)
- `createFileInTagFolder` and `createFolderInFolder` check the typed name at the top, before the lock flag is taken, and return `{ success: false, error: InvalidNameError }`. `requireSuccess` passes an `InvalidNameError` on unchanged, so the modal shows the message as written and stays open. `fileEditor.createNewFile` refuses an unsafe name as well (second layer).
- The checks live in the operations here, unlike renaming, because nothing else calls them with a computed name. `renameFolder` is also called by `moveFolderToFolder` with a generated name, so its check stays in the prompt.
- The new-name prompts treat a blank name (empty or only spaces) as "use the default name": `Untitled` for notes and folders. Before, only an empty string did; spaces-only created a note called `.md`.
- Removed `src/utils/fileNames.ts` (`sanitizeFileName`, `toHashtagSafe`), their tests, and the A2-02 tests for the sanitiser regex and for `createNewFile` sanitising. `TagNode.addChildNode` still cleans a name, but it is also used when building the tree from tags found in notes, so it is left alone; for a name that passed the check it changes nothing.
- Tests: `createNewFile.test.ts`, `createOperations.test.ts`, and additions to `modalPrompts.test.ts`.
- Future tasks found while checking the rename flow: [A4-10](../A4_behavior_affecting_fixes/10_release_lock_flag_on_every_failure.md) and [A4-11](../A4_behavior_affecting_fixes/11_rename_folder_to_its_own_name.md).

## Follow-up 3 (owner change): spaces in folder names become underscores (D-38)
- `checkFolderName` trims the name, then turns every run of whitespace (spaces, tabs, non-breaking spaces, in any mix) into one `_`, then checks the rest. The converted name is what `renameFolder` and `createFolderInFolder` receive. Note names keep their spaces.
- Edge cases, all tested: `"   "` and other whitespace-only names are empty (rename: "The name cannot be empty."; the create dialogs use the default name `Untitled`), never `___`. `" my folder "` gives `my_folder`. `"a   b"` gives `a_b` (a run of spaces is merged); an underscore that was typed is kept, so `"my_ folder"` gives `my__folder`. `"my folder?"` is still refused, and the message lists only `?`. The converted name is numbered if it is taken (`my_folder_1`).
- The message now ends with "Spaces are turned into "_"." so the rule is visible. Characters that cannot be seen (a zero-width space) are shown as `U+200B`, and an emoji is shown whole (it was split into two broken halves before).
- The conversion lives in `checkFolderName`. `renameFolder` itself still uses the name it is given, because `moveFolderToFolder` calls it with a generated name.
