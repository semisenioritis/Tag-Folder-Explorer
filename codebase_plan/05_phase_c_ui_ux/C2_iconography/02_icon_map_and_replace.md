# C2-02 Icon map and replacing the pasted SVGs

## Goal

Replace all 71 pasted `<svg>` elements, and the commented-out copies, with the icon component.

## Findings

UI-17, UI-47. Today's glyphs are Lucide icons pasted with their class names (`lucide lucide-folder-tree-icon`). Obsidian ships Lucide, so every one has a built-in name.

## Design

A small map keeps names in one place (`src/svelte-components/iconNames.ts`; B7-02 later moves it):

| Use | Today | Obsidian icon name |
|---|---|---|
| Tree view: tags | folder-tree | `folder-tree` |
| Tree view: untagged | file | `file` |
| Tree view: empty folders | folder-open | `folder-open` |
| Tree view: all files | gallery-horizontal-end | `gallery-horizontal-end` |
| Tree view: all folders | folders | `folders` |
| Sort ascending / descending | arrow-down-wide-narrow / arrow-down-narrow-wide | same names |
| Back / forward | arrow-big-left / arrow-big-right | `arrow-left` / `arrow-right` (thinner, quieter) |
| Home | house | `home` |
| Refresh | refresh-cw | `refresh-cw` |
| Parent folder | folder-output | `arrow-up` (or keep `folder-output`; decide on capture) |
| Rename | text-cursor-input | `text-cursor-input` (same as the menu) |
| New file / new folder | file-plus / folder-plus | same |
| View mode: blocks / list / details | layout-grid / stretch-horizontal / logs | `layout-grid` / `rows-3` (or `stretch-horizontal`) / `table` or `logs`; decide on capture |
| Delete | trash-2 | `trash-2` |
| Sidebar collapse | chevron polylines | `chevron-left` / `chevron-right` |
| Folder card | folder | `folder` |
| Note card | file-text | `file-text` |
| Pin | pin | `pin` |
| Metadata hero | folder, file | `folder`, `file-text` |
| Raindrop | cloud | `cloud` |
| Status | book-check / book-x | see C2-03 |

Names are checked against `getIconIds()` in C0-02. The context menu already uses `pin`, `clipboard-plus`, `file-symlink`, `folder-symlink`, `folder-plus`, `text-cursor-input`, `trash-2`, `file-search-corner`, so those exist.

The large "arrow-big" arrows become plain arrows: this is a deliberate reduction in visual weight.

## Script touch

Markup only. The 12 item blocks in `MainView.svelte` are changed by one scripted edit: replace each `<svg ...>...</svg>` that belongs to a folder or note glyph with `<Icon name="folder" size="xl" />` or `<Icon name="file-text" size="xl" />`, and the pin glyph with `<Icon name="pin" size="s" />`. Before and after, the script reports 6 folder glyphs, 6 note glyphs, and 12 pin glyphs.

## Steps

1. Add `iconNames.ts` and the `Icon` import.
2. Replace the shell icons (`TagExplorer.svelte`) by hand.
3. Run the scripted edit on `MainView.svelte`; review the diff.
4. Replace `MetadataView.svelte` and `BottomStatusBar.svelte` glyphs.
5. Delete every commented-out SVG.
6. Capture S1 to S9 in T1 light and dark.

## Acceptance

- `grep "<svg" src/svelte-components` returns nothing.
- Every icon name resolves (no empty span).
- Template line counts drop (record the numbers in this file when executed).

## Depends on

C2-01.
