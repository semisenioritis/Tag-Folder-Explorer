# C7-01 Dialogs

## Goal

Input, confirmation, and single-select dialogs use Obsidian's dialog pattern.

## Findings

UI-24. `modals.ts` builds the buttons with `createEl("button")`, styles the input at 80% width, and positions the buttons at 15% insets using `.modal-left-button` and `.modal-right-button`. After C1-04 those rules are gone, so the dialogs currently look plain.

## Design

- Title through `setTitle` (as now), sentence case, no emoji. The delete dialogs today start with a warning emoji ("⚠️ Delete Folder?"); the warning-styled button replaces it.
- Input: full width, native input styling, focused when the dialog opens, existing text selected for rename dialogs.
- Body text (`tag-folder-modal-body`): `--tf-text-muted`, `--tf-gap-3` below.
- Select: native `select`, full width.
- Buttons: a right-aligned row in Obsidian's order (take the order from the native dialog in the C0-02 capture). The confirm button is `mod-cta`. A destructive confirmation (delete) uses `mod-warning`. Cancel is a plain button.
- Build the row with `new Setting(contentEl).addButton(...)` or the native `modal-button-container` class, whichever matches the capture in Minimal and Default.
- Enter confirms, Escape cancels (Obsidian provides Escape).
- `confirmThenClose` (disable on run, stay open on failure) is untouched.

## Script touch

`src/modals.ts` element construction and class names for the three classes. Dialog title strings live in `orchestrator.ts` (about lines 6275 to 6700); only those strings change (C7-04), not the surrounding logic. `ModalConfig` and its callbacks do not change. A new optional field `destructive?: boolean` on `ModalConfig` selects `mod-warning`; callers for delete pass it (the call sites are in the orchestrator's prompt methods, which Phase B moves: add the field now, set it in the three delete prompts, and keep it as a plain boolean).

## Steps

1. Rebuild the three dialogs.
2. Set `destructive` for delete confirmations.
3. Capture S11 in T1 to T4 beside a native dialog.

## Acceptance

- A keyboard user can type, press Enter to confirm, and Escape to cancel.
- Delete dialogs show a warning-colored confirm button.
- Core dialogs are unchanged with the plugin enabled.

## Depends on

C1-04.
