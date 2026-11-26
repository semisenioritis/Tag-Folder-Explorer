# A4-07 Reuse the existing leaf

## Goal

The ribbon icon and the command focus an existing Tag Explorer instead of opening a new tab every time.

## Finding

`activateTagExplorerView` (`main.ts` about L400) always calls `workspace.getLeaf(true)`, so each ribbon click or command run opens a new tab; leaves accumulate. It never uses `getLeavesOfType`. The helper `openTagExplorerInNewTab` in `windows.ts` opens a new tab deliberately (an explicit user choice in the tree's context menu).

## Steps

1. `const existing = workspace.getLeavesOfType(VIEW_TYPE_TAG_EXPLORER)`. If one exists, `await workspace.revealLeaf(existing[0])`; else create via `getLeaf(true)` and `setViewState`.
2. Keep "open in new tab" as a separate explicit action.
3. Use the shared `VIEW_TYPE_TAG_EXPLORER` constant (A2-04) in `windows.ts`.
4. Do not detach leaves in `onunload` (Obsidian guideline).

## Acceptance

- Clicking the ribbon icon twice leaves one tab. The "open in new tab" action still opens a second one.

## Behavior change

Intended UX change; confirm with the owner when reviewing (low risk).

## Depends on

A3-03.
