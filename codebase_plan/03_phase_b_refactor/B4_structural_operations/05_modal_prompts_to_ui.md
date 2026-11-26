# B4-05 Modal prompts to the UI layer

## Goal

Operations never open UI. Modals live in `ui/modals/` and call `UiApi`.

## Current state

`orchestrator.ts` (about L6740 to 7250) holds `triggerRenameModal(type, path, parentpath)`, `triggerNewFileOrFolderModal(type, parentpath)`, `triggerDeleteModal(type, path, parentpath)`, `triggerCopyModal`, `triggerMoveModal`, and similar, plus the `SingleSelectModal`-based select flows. Each constructs `InputModal`, `ConfirmationModal`, or `SingleSelectModal` from `modals.ts`, passes `onConfirm: async (...) => await this.renameFile(...)`, and in some cases calls `invalidateCache()` and `broadcastTreeUpdate()` right after opening (before confirmation). The Svelte components call these through the controller (`controller!.triggerRenameModal(type, path, parentpath)` and similar in `TagExplorer.svelte` about L400 to 432 and `MainView.svelte` context menu callbacks).

## Target

```
ui/modals/
  inputModal.ts       InputModal
  confirmModal.ts     ConfirmationModal
  selectModal.ts      SingleSelectModal
  prompts.ts          promptRename(app, api, type, path, parent), promptNew(...), promptDelete(...), promptCopy(...), promptMove(...)
```

- `prompts.ts` functions take `UiApi` (and `app` for the modal) and implement the flow: open modal, on confirm call the API, show `Notice` on failure (A3-05). They return a `Promise<void>` resolved when the modal closes.
- The Svelte components call `prompts.*` directly (they receive `app` and `api` through the view's context object), or call a thin `ui.promptRename(...)` function bound by the view. The controller methods `trigger*Modal` disappear.
- Modal classes keep the A3-04 behavior: async-aware confirm, failure keeps the dialog open, button disabled while running.
- Modal titles use `setTitle()`; static styles in CSS classes with the `tag-folder-` prefix (A2-03).
- Strings stay sentence case: for example "Rename file", "Create file", "New file name...". Check each against the style guide (`AGENTS.md`).

## Steps

1. Move `modals.ts` to `ui/modals/` split by class (about 80 lines each).
2. Port each `trigger*Modal` into `prompts.ts`, replacing `this.renameFile(...)` with `api.files.rename(...)`.
3. Update the Svelte call sites (B5-02 does the final wiring; here provide the functions).
4. Delete `trigger*Modal` from the controller and the orchestrator.
5. Check the dead imports in `orchestrator.ts` (`InputModal`, `ConfirmationModal`, `SingleSelectModal`).

## Acceptance

- No import of `Modal` or `modals` in `app/` or `operations/`.
- Manual checklist: each modal flow works; a failure shows a Notice and keeps the dialog open; the tree does not refresh before confirmation.

## Depends on

B4-02, B4-03, A3-04.
