# C7-02 Context menu and tooltips

## Goal

The context menu is grouped and tidy, and all tooltips come from Obsidian's tooltip system.

## Findings

UI-22, UI-42, UI-43. Menu items run in one list in Title Case ("Copy File To...", "Dulpicate Folder"). "Toggle Pin" does not say what happens. Destructive items look like the rest. Tooltips are a mix of `title=` (10) and `aria-label` (46).

## Design

**Menu** (items and callbacks unchanged; order and labels change):

| Group | Folder menu | Note menu |
|---|---|---|
| 1 | Pin or Unpin | Pin or Unpin |
| 2 | Copy to... / Move to... / Duplicate | Copy to... / Move to... / Reveal in file explorer |
| 3 | Rename | Rename |
| 4 | Delete (warning style) | Remove (warning style) |

Groups are separated with `addSeparator()` (or `setSection`). The destructive item uses `setWarning(true)`. "Pin" or "Unpin" comes from the item's pinned state, which the view already holds (`getFolderPinnedStatus`, `filePinnedStatuses`).

**Tooltips:** the `tooltip` action from C3-02 (`setTooltip`) is used wherever a `title=` exists, and for card and row path tooltips. `setTooltip` writes the element's `aria-label`, so cards keep exactly the accessible name they have today; B7-06 revisits names.

## Script touch

`handleContextMenu` in `MainView.svelte`: labels, order, separators, `setWarning`, and the label chosen from pinned state. The dead commented-out blocks are not touched (Phase B removes them).

## Steps

1. Edit the menu.
2. Replace `title=` uses.
3. Capture S12 in T1 to T4.

## Acceptance

- Menu matches the wording inventory.
- `check:ui` reports zero `no-title-tooltip`.
- Tooltips appear in a popout window.

## Depends on

C3-02.
