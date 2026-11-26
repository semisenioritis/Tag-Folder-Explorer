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
- Renaming to an invalid or existing name shows an error `Notice` and keeps the dialog open.
- The tree does not refresh before the user confirms.

## Behavior change

Failed operations are now visible; the dialog stays open on failure; a button disables during execution.

## Depends on

A3-05 (policy), A1-04 (Result type).
