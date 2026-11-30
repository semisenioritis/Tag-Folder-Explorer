# Svelte layer

## Mounting and unmounting

See [02_runtime_flows.md](../01_structure_and_data_flow/02_runtime_flows.md#view-mounting). Summary: one `ItemView` mounts `TagExplorer.svelte` with `mount()`; `setState` remounts; `unmount()` promises are not awaited.

## State flow between the TS model and Svelte

- **Svelte 5 runes are the main approach:** `$props()`, `$state`, `$derived`, `$derived.by`, `$effect` (examples: `TagTreeView.svelte` 27 to 60, `TagExplorer.svelte` 72 to 95 and 374 to 450). No legacy syntax found (`export let`, `$:`, `on:`, `createEventDispatcher`). Handlers use the attribute form (`onclick=`).
- **One store:** `src/store.ts` holds `inconsistencyFlag = writable(false)`. `orchestrator.ts` sets it (L39 to 50); `TagExplorer.svelte` (L4, L478) and `BottomStatusBar.svelte` read it with `$inconsistencyFlag`. It is a module-level singleton shared by every open view, and mixes the store pattern with runes.
- **Pull model:** components get `model` and `controller` objects as props and call them directly (`TagTreeView` calls `model.getleftSidebarTree(...)`, `MetadataView` calls `model.getrightSidebarData(...)`).
- **Push model:** the plugin calls `view.updateTree(treeData, version)`, which calls `component.updateTreeData?.()` and `component.refreshCurrentNode?.()`. These are `export function`s in `TagExplorer.svelte` (L105, 114, 122: `updateTreeData`, `refreshCurrentNode`, `getNavigationState`). `TagExplorer` holds its children through `bind:this={tagTreeViewRef}` and `bind:this={mainViewRef}` (L556, L751), typed `any`. `TagTreeView` also exports `updateTreeData` (L51). Refresh is also driven by a counter prop, `mainViewRefreshKey` / `refreshKey`, read in `$effect` with `void refreshKey` (`TagTreeView` L57 to 60).
- **Async derived:** `MetadataView.svelte` L30 `$derived(await model.getrightSidebarData(...))` needs the experimental async compiler option, enabled in both `svelte.config.js` and `esbuild.config.mjs` (L5 to 7, L49 to 52). `metadataViewData` is also assigned at L233 and `raindropUrlValue = ""` at about L195 (assigning to a derived value).
- **Dead imports:** `TagExplorer.svelte` L2 imports `writable` (used only in commented code at L77); `TagTreeView.svelte` imports `openFileInNewTab` and `openTagExplorerInNewTab` from `../windows` on two separate lines (4 and 7). `tsconfig.json` has the typo `mainold.ts.txtt`.
- `TagExplorer.svelte` throws `"model is not initialized"` when `model` is falsy (L43 to 45), and has `getNearestExistingPath` for restoring a path that no longer exists.

## Component size, duplication, responsibility

| Component | Lines | Notes |
|---|---|---|
| `MainView.svelte` | 1,889 (80 KB) | Script L2 to 883, style from L1497. Folder and file listing, pin and legend, drag and drop, context menus, three view modes |
| `TagExplorer.svelte` | 1,153 | Layout shell, two resizable sidebars (`leftWidth`, `rightWidth`), navigation history, toolbar, legend colors (L275 to 282) |
| `TagTreeView.svelte` | 789 | Left tree; the untagged block appears at L511 to 540 and L576 to 605; the all-files and all-folders blocks repeat the same tree-item pattern; the `role="button"` + `tabindex` + `onkeydown` wiring repeats many times |
| `MetadataView.svelte` | 787 | Right panel; three `console.log("derivation was triggered")` (L35, 55, 68) and other logs in legend and Raindrop handlers |
| `BottomStatusBar.svelte` | 38 | Reads the store; conveys state only through color and an unlabeled SVG |

Heavy duplication in `MainView`: card markup is repeated for blocks and list modes and for two sections (about L935 to 1160); each copy has inline Lucide SVGs (folder, file, pin) with hard-coded stroke colors; the same SVG path data is copied many times. A single icon component or Obsidian's `setIcon` would remove it. Lucide class names in the source (`lucide-folder-tree-icon`, etc.) are pasted markup, not imports of `@lucide/svelte`.

`TagTreeView` has debug code (`console.log(textUriList)` and `console.log("hi")` at L211 to 215, a log at L54).

## Styling versus Obsidian theme variables

- Most component CSS uses Obsidian variables correctly: `--background-primary`, `--background-secondary`, `--background-modifier-border`, `--text-normal`, `--text-muted`, `--interactive-accent`, `--tag-background`, `--font-monospace`. `TagTreeView` reuses Obsidian's native classes.
- `css: 'injected'` in `esbuild.config.mjs` (L49) puts the component styles into `main.js`. They are scoped, so they do not leak.
- Hard-coded colors and global CSS are listed in [05_unreported_findings.md](../04_obsidian_bot_report/05_unreported_findings.md).
- No Tailwind is used anywhere, so the Tailwind packages have no effect on styling.

## Accessibility

- Tree rows use `role="button"` and `tabindex="0"` with `onkeydown` handlers that react to `Enter` only (not Space). No `role="tree"`, `treeitem`, or `aria-expanded`, and no arrow-key controls.
- File rows open on `ondblclick` (L687); the keyboard path covers only some rows.
- Many rows add `<!-- svelte-ignore a11y_no_static_element_interactions -->` (L353, 409, 512, 577, 678) to silence compiler warnings.
- Pin buttons and tag pills are real `<button>`s and some have `aria-label` ("Pin"). The inline SVGs have no `aria-hidden` or title. The spinner overlay in `TagExplorer` (L478 to 481) has no `role="status"` or `aria-live` text. The status icon in `BottomStatusBar` conveys state only through color.
- Drag and drop is the only way to move items in the tree and has no keyboard alternative.
- The audit of `MainView` was incomplete (its match list was truncated).

## Drag and drop dispatch (TagExplorer `onItemDrop`)

Parameters: `sourceType`, `sourcePath`, `sourceParentPath`, `targetType`, `targetPath`, `targetParentPath`, `source` (`internal` or `external`), `ctrlPressed`. Behavior:

- `external` and `file`: `sourcePath + ".md"` then `controller.addFileToTagpath(targetPath, sourcePath)`.
- `internal` file: target `""` removes the file from the folder; otherwise with Ctrl and `sourceParentPath == ""` it calls `moveFileToFolder`, with Ctrl and a non-empty parent it calls `copyFileToFolder`, without Ctrl it calls `moveFileToFolder`.
- `internal` folder: with Ctrl `recreateFolder(sourcePath, targetPath)`, without Ctrl `moveFolderToFolder(sourceParentPath, targetPath, sourcePath)`.
- The Ctrl plus empty-parent branch moves instead of copying, which looks inverted. Flag for review (test it in the manual checklist before changing).
