# B7-06 Accessibility

> **Phase C note:** Phase C does not change roles, the keyboard model, or screen-reader behavior. It adds visible focus rings (C8-01), a visible selected state, text labels for status, and tooltips (`setTooltip` writes `aria-label`, D-71). Re-check the "Findings" below against the Phase C result before starting.

## Goal

The tree and the main view are usable with a keyboard and announce their state to assistive technology.

## Findings

- Tree rows are `role="button"` with `tabindex="0"` and `onkeydown` handling `Enter` only (not Space); no `role="tree"`, `treeitem`, `aria-expanded`; no arrow-key navigation.
- File rows open on `ondblclick` (`TagTreeView` L687); the keyboard path covers only some rows.
- Many rows silence compiler warnings with `<!-- svelte-ignore a11y_no_static_element_interactions -->` (L353, 409, 512, 577, 678).
- Inline SVGs have no `aria-hidden` or title; some buttons have `aria-label` ("Pin"), most do not.
- The spinner overlay in `TagExplorer` (about L478 to 481) has no `role="status"` or live text.
- `BottomStatusBar` conveys state by color and an unlabeled icon.
- Drag and drop is the only way to move items in the tree; no keyboard alternative.

## Design

- **Tree:** container `role="tree"` with `aria-label`; each folder `role="treeitem"` with `aria-expanded` and `aria-level`; children in `role="group"`. Roving `tabindex` (one tab stop). Keys: Up and Down move, Right expands or moves into the group, Left collapses or moves to the parent, Home and End, Enter opens or selects, Space toggles selection, `F2` rename, `Delete` delete (through the same prompts), context menu key or Shift+F10 opens the menu.
- **Main view:** items are focusable with `role="listitem"` (or grid cells in details), Enter to open, the context menu key.
- **Keyboard alternative to drag and drop:** the existing Copy and Move prompts (`triggerCopyModal`, `triggerMoveModal` become `promptCopy` and `promptMove`, B4-05) are the accessible path; expose them in the context menu and by keyboard shortcut in the items.
- **Icons:** `aria-hidden` unless meaningful (`Icon` handles it).
- **Status bar:** text label plus icon ("Working" and "Ready"), `role="status"`, `aria-live="polite"`.
- **Loading overlay:** `role="status"` with text.
- **Remove `svelte-ignore a11y_*` comments** by using the right elements and roles (`button` elements for buttons, `div` with role only where needed).
- Enable the accessibility rules of `svelte-check` and `eslint-plugin-svelte` at `error` for the components.

## Steps

1. Implement the tree keyboard model in a plain-TS helper (`treeKeyboard.ts`), unit-tested on a small tree model (focus movement and expansion).
2. Apply roles and attributes component by component.
3. Manual keyboard pass and a screen-reader spot check.

## Acceptance

- `svelte-check` reports no a11y warnings and the codebase has no `svelte-ignore a11y_*` comments (or each remaining one is justified in a comment).
- A user can navigate the tree and perform rename, delete, copy, and move without a mouse.

## Depends on

B7-04, B4-05.
