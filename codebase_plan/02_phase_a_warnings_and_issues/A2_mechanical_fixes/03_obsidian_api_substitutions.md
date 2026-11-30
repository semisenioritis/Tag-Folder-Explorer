# A2-03 Obsidian API substitutions

## Goal

Use the Obsidian-recommended APIs where the replacement is one-to-one. Anything that changes behavior is in A4.

## Items

| Rule | Location | Change |
|---|---|---|
| `prefer-active-doc` (3) | `main.ts:494, 516, 520` | `document.body.classList` becomes `activeDocument.body.classList`. Popout windows are not reached by this alone; the lint message suggests applying the class in each window's document, for example from `workspace.on("window-open", ...)` and removing it in `onunload`. Implement: apply to `activeDocument` now; add the popout handling in [A4-06](../A4_behavior_affecting_fixes/06_popout_window_listeners.md) |
| `prefer-window-timers` (1) | `orchestrator.ts:7272` | `setTimeout` becomes `window.setTimeout` (or drop the sleep and use `ensureSideLeaf`; deciding belongs to the reveal function's refactor in B4). Use `window.setTimeout` here |
| `prefer-instanceof` (2) | `settings.ts:36, 86` | `x instanceof HTMLElement` becomes `x.instanceOf(HTMLElement)` (the form named in the lint message), which also works for elements from popout windows |
| `prefer-create-el` (4) | `modals.ts:57, 115, 187, 208` | `createEl("div")` becomes `createDiv()`. At 187 the `attr: { style: "margin-bottom: 15px;" }` also moves to a CSS class (`no-static-styles-assignment` risk) |
| `hardcoded-config-path` (1) | `orchestrator.ts:65` | Resolved by deleting `writeToRollbackRegister` in A2-04; if kept for any reason, use `app.vault.configDir` and `plugin.manifest.id` |
| Modal titles | `modals.ts:33, 108, 182` | `contentEl.createEl("h2", ...)` becomes `this.setTitle(...)` |
| Sentence case | `main.ts:358` "Launch Tag File Explorer" becomes "Launch tag file explorer"; `settings.ts:71` "Show the Metadata Created by Obsidian " becomes "Show metadata created by Obsidian" (trailing space removed); `settings.ts:33` placeholder "Folder Paths" becomes "Folder paths" | Command ids do not change (stable ids; renaming ids is forbidden after release) |
| Ribbon and command text consistency | `main.ts` ribbon "Open Tag Explorer" vs command "Launch Tag File Explorer" | Choose one wording. Suggested: command "Open tag explorer" and ribbon "Open tag explorer" |

## Steps

1. Apply each substitution.
2. For the CSS class at `modals.ts:187`, add the class to `styles.css` with the `tag-folder-` prefix (new classes use the prefix from now on; existing classes are renamed in B7).
3. Run the plugin in a test vault: open the three modals, open settings, run the commands.

## Acceptance

- The listed rules report zero.
- No visual regression in the modals (spacing preserved).

## Risks

- `setTitle` changes the heading element structure; check the modal CSS (`.modal-input`, `.modal-button-container`).
- Renaming the command text can break a user's hotkey mapping only if the id changes; ids are unchanged.

## Depends on

A2-01 (so deleted items are not edited).
