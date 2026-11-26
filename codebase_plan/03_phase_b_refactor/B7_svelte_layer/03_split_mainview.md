# B7-03 Split `MainView`

## Goal

`MainView.svelte` (1,889 lines) becomes a small container plus focused components and plain-TS modules.

## Today (observed)

- Script lines 2 to 883: view-mode state, sorting, context menu construction (about L60 to 280, with separate file and folder branches), drag and drop handlers (`handleBgDrop`, `handleBackgroundDragOver`, `handleDragSessionEnd`, drag start and over for items), legend and pin button handlers (about L416 to 527), details table column resizing (about L837 to 864), `formatDate`.
- Markup: blocks view, list view, details table, each rendering folders and files (about L935 to 1160 and later, 1256, 1311, 1374 for details rows).
- Style: from L1497.
- Click versus double-click with `window.setTimeout` (L336, 364).

## Target components

```
ui/svelte/main/
  MainView.svelte           container: picks the view mode, owns background drop target
  FolderCard.svelte         one folder in blocks mode
  FileCard.svelte           one file in blocks mode
  ItemRow.svelte            one row in list mode (folder or file)
  DetailsTable.svelte       header with resizable columns, rows
  DetailsRow.svelte
  StatusButtons.svelte      legend, pin, bookmark buttons for an item (shared by cards and rows)
ui/
  contextMenu.ts            buildFileMenu(api, prompts, ctx), buildFolderMenu(...) (plain TS using Obsidian Menu)
  dropHandler.ts            decides which UiApi call a drop becomes (from TagExplorer.onItemDrop)
  dragState.ts              drag session bookkeeping (isBackgroundActive, drag over targets)
  clickHandler.ts           single versus double click with a cleared timer
```

## Rules

- A component receives a view-model row and callbacks through props; it does not call `UiApi` itself unless it is a container.
- Statuses come from the row model (B2-02); no per-row async.
- All icons through `Icon`; all colors through CSS variables (B7-05).
- Context menu code has one implementation for the shared items (copy, move, rename, delete) and small differences for file and folder (reveal for files, recreate for folders, pin cycle calling the right API).
- The details table's column resizing uses pointer events on the element's own window (A4-06).

## Steps

1. Extract plain-TS modules first (`contextMenu.ts`, `dropHandler.ts`, `clickHandler.ts`, `dragState.ts`) with unit tests where logic exists (drop decisions: table of inputs and expected API calls, including the Ctrl branches).
2. Extract components bottom-up (`StatusButtons`, `FolderCard`, `FileCard`, `ItemRow`, then `DetailsTable`).
3. Move styles into the component that uses them.
4. Delete debug logs and commented blocks.

## Acceptance

- `MainView.svelte` under about 250 lines; the largest component under about 300.
- Visual parity in all three modes (screenshot comparison by eye in light and dark).
- Drop decision tests pass; the odd Ctrl plus empty-parent branch is recorded as current behavior and flagged to the owner.

## Depends on

B7-01, B7-02, B5-02.
