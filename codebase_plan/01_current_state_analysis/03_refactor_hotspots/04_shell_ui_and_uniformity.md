# Hotspots 11, 12, 13: shell, Svelte, uniformity

## 11. `main.ts` is not lifecycle-only

Per `AGENTS.md`, `main.ts` should hold only `onload`, `onunload`, and command registration. Today it holds `TagExplorerView`, the active-view set, tree version passthrough, `broadcastTreeUpdate`, the metadata-visibility CSS toggle, and `console.log(this.treeRoot)`. `windows.ts` redefines `VIEW_TYPE_TAG_EXPLORER` and uses a global `window.app` captured at import time.

Other facts:

- `activateTagExplorerView` always calls `getLeaf(true)`, so every command or ribbon click opens a new tab; it never reuses an existing view. This is intended and stays (owner decision D-52).
- `onOpen` is declared `async` without awaiting.
- The `pull-tags-into-frontmatter` command is not awaited and is not a `checkCallback`.
- Command names: `Launch Tag File Explorer` (Title Case) versus the ribbon text `Open Tag Explorer`.

## 12. The Svelte layer

- **`MainView.svelte` (1,889 lines):** folder and file card markup repeated for blocks and list modes and for two sections (about L935 to 1160). Inline Lucide SVGs with hard-coded colors (`#c1acec`, `#ffffffB0`). Context-menu building (about L60 to 280) is itself duplicated between the file and folder branches.
- **`TagTreeView.svelte`:** the untagged-files block appears at L511 to 540 and again at 576 to 605; repeated `role="button"` plus `tabindex` plus `onkeydown` wiring; debug code (L54, 211 to 215).
- **`TagExplorer.svelte`:** mixes layout, navigation history, drag-and-drop dispatch (`onItemDrop`, about L315 to 370, with a branch that looks wrong: inside `ctrlPressed`, `sourceParentPath == ""` moves instead of copies), and a legend color table.
- **Push versus pull state:** `bind:this` refs typed `any`, exported `updateTreeData` and `refreshCurrentNode`, and a `refreshKey` counter exist to force updates. Replace with one reactive `TreeState`.
- **`MetadataView.svelte`:** uses `$derived(await ...)` (L30) which needs the experimental async option; assigns to a derived value (about L195).
- Dozens of debug `console.log` calls and commented-out blocks.

Task home: [B7](../../03_phase_b_refactor/B7_svelte_layer/00_overview.md). More facts in [05_svelte_build_and_release](../05_svelte_build_and_release/00_overview.md).

## 13. Cross-cutting uniformity

- **Results and errors:** `{ success, error?: any }` in the orchestrator, `boolean` or `{ success, file }` in `fileEditor`, `null` or `false` in `TreeRoot`. About 65 `try` blocks in the orchestrator alone that log and return `false`, hiding root causes. Introduce one `Result<T>` and one error-reporting policy.
- **Logging:** about 90 live `console.*` calls (plus about 160 `console.error`/`console.warn`). Replace with a debug-gated logger.
- **Naming:** file casing mixed; `getleftSidebarTree`, `getrightSidebarData`, `getmainViewData`; `updateFolderRaindropioLink`; typos (`Retriveing`, `ensureing`, `delted`).
- **Formatting:** tabs, 2 spaces, and 4 spaces mixed; quote and semicolon style vary.
- **Typing:** 58 `any` hits in the orchestrator by one count (115 by line count including `Record<string, any>`), 52 to 57 in the controller; `Record<string, any>` for metadata. Replace `error?: any` with `unknown` and define `FolderMetadata`.
- **Dead code:** four `handle*Test` methods and about 25 blank lines in `eventlistener.ts`, `mainold.ts.txt`, the two sample rollback files, `writeToRollbackRegister`, about ten unused npm packages.
- **No tests.** The tree-diff logic in `syncExternalFileModify`, the cycle logic, and the path parsing are all pure and easy to test once extracted.
