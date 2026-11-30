# C4-02 Current, selected, and drop states

## Goal

The tree shows which folder is open, which item is selected, and where a drag will land, without moving anything.

## Findings

UI-04, UI-27. Clicking a tree row calls `onFocusChange` and opens the folder, but no row is marked. The class `.active` is used for drag-over only: it adds a 1 px accent border (so the row grows by 2 px) and is also set on the `tree-item-children` container, so the whole expanded group gets framed.

## Design

- **Current folder:** the row whose path equals `currentPath` gets Obsidian's `is-active` class (the file explorer's "open file" look).
- **Selected item:** the row whose path equals the focused object path (folder or note) gets `--tf-bg-selected`. If it is also the current folder, `is-active` wins.
- **Drop target:** a prefixed class `tag-folder-drop-target` on the row only. Look: `--tf-bg-selected` fill and `outline: 1px solid var(--tf-accent)` with `outline-offset: -1px`. The children container is not framed.
- No `border` is added or changed on hover, selection, or drag.

## Script touch

`TagExplorer.svelte` passes two values it already holds, `focusedObjectType` and `focusedObjectPath`, to `TagTreeView` as props. `TagTreeView.svelte` adds `class:is-active` and `class:tag-folder-drop-target` expressions from existing state (`activeIndex`, `isRootActive`, `isUntaggedActive`). No handler changes. (B7-01 `TreeState` replaces the props later.)

## Steps

1. Add the props and the class expressions.
2. Replace the `.active` rules.
3. Test: click rows, double-click a note, drag a note onto a folder, drag onto the root row.

## Acceptance

- Exactly one current folder is marked.
- The row height does not change while dragging.
- Drop highlight covers the row only.

## Depends on

C4-01.
