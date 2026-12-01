# B7-04 Split `TagExplorer`, `TagTreeView`, `MetadataView`

## Goal

Each of the other large components is reduced to one responsibility.

## `TagExplorer.svelte` (1,057 lines after Phase C)

Today: layout shell with two resizable sidebars (`leftWidth`, `rightWidth`, min 250 px, max 450 px), collapse toggles, header toolbar with a tree-view switcher, navigation history, drag and drop dispatch (`onItemDrop`), legend color dictionary (`red`, `green`, `blue`, `yellow`, `orange`, `purple` to hex), loading overlay with `fade`, BottomStatusBar.

Target:
- `TagExplorer.svelte`: layout only (three columns, collapse, resize).
- `SidebarResizer.svelte` or `resize.ts`: pointer-event resizing (A4-06).
- `Toolbar.svelte`: tree-view switcher and back and forward buttons (uses `TreeState`).
- `dropHandler.ts` (from B7-03) for `onItemDrop`.
- `legendColors.ts`: the color dictionary as theme-aware tokens (B7-05).
- Navigation moves to `TreeState` (B7-01).

## `TagTreeView.svelte` (848 lines after Phase C)

Today: the left tree with views `tree`, `untagged`, `emptyfolders`, `allfiles`, `allfolders`; Obsidian native classes; drag sources and drop targets; repeated blocks (untagged at L511 to 540 and L576 to 605; all-files and all-folders similar); `role="button"` plus `tabindex` plus Enter-only `onkeydown` repeated.

Target:
- `TagTreeView.svelte`: chooses the list for the current view (`tree`, `untagged`, ...).
- `TreeNode.svelte` (recursive): one folder with its children; expansion state; `role="treeitem"`.
- `TreeFileItem.svelte`: one file row.
- `TreeList.svelte`: flat list for untagged, all files, all folders, empty folders (one implementation replacing the repeated blocks).
- Drag logic shared with `dragState.ts`.

## `MetadataView.svelte` (780 lines after Phase C)

Today: right panel for description, legend, Raindrop link; `$derived(await model.getrightSidebarData(...))` (L30); `console.log("derivation was triggered")` x3; assignment to a derived value (`raindropUrlValue = ""` about L195); hard-coded colors for the Raindrop button (`#1c82ae29`, `#3e95bb`) and the legend dot border (`#333`).

Target:
- `MetadataView.svelte`: loads `state.rightPanel` (no async derived; explicit loading flag, B7-07).
- `DescriptionEditor.svelte`: text area with save.
- `LegendEditor.svelte`: the six color labels.
- `RaindropLink.svelte`: link field and open button (uses `workspaceHelpers.openRaindropInSidebar`).
- Local editable values are `$state` initialized from the model with an `$effect` that resets them when the focused item changes (not assignment to `$derived`).

## Steps

1. One component at a time: extract, test by eye, commit.
2. Delete the debug logs and commented-out code as encountered.
3. Keep styles scoped; shared tokens go to `styles.css` (B7-05).

## Acceptance

- Each file under about 300 lines; no logic duplicated across `TagTreeView` list blocks.
- Manual checklist: all five tree views, expansion, drag and drop, editing description, legend, link.

## Depends on

B7-01, B7-02.

## Phase C acceptance
This split moves markup and script without restyling. It is accepted when the C9 captures in `docs/ui/after/` are pixel-identical to captures taken after the split, in T1 to T4, light and dark, and `npm run check:ui` still passes.
