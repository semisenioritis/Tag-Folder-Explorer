# Hotspots 1 and 2: the orchestrator and the attribute duplication

## 1. Orchestrator does five jobs

The table of jobs and line ranges is in [01_layering_and_cycles.md](../02_architecture_and_coupling/01_layering_and_cycles.md). Seams to cut:

- **Sync** becomes its own service, `TreeSynchronizer` (see [B1-04](../../03_phase_b_refactor/B1_composition_root_queue_context/04_tree_synchronizer.md)).
- **Structural operations** get one module per verb group ([B4](../../03_phase_b_refactor/B4_structural_operations/00_overview.md)).
- **Attributes** become one generic engine ([B3](../../03_phase_b_refactor/B3_attribute_engine/00_overview.md)).
- **Reads** all go through one query layer ([B2](../../03_phase_b_refactor/B2_queries_and_change_events/00_overview.md)).
- **Modals** move to a UI layer that calls operations. Operations never call modals ([B4-05](../../03_phase_b_refactor/B4_structural_operations/05_modal_prompts_to_ui.md)).
- **Utilities** (`toHashtagSafe`, `toSafeFileName`) move to `utils/` as single copies.

Observed facts about its structure:

- Public method inventory (approximate start lines): `createFileInTagFolder` (403), `createFolderInFolder` (530), `renameFile` (629), `renameFolder` (712), `removeFileFromFolder` (944), `removeFolderFromFolder` (1080), `hardDeleteFile` (1282), `moveFolderToFolder` (1384), `moveFileToFolder` (1724), `copyFileToFolder` (1893), `updateFolderDescription` (2005), `updateFolderRaindropioLink` (2064), `updateFolderLegend` (2127), `updateFileDescription` (2189), `duplicateFolder` (2263), `recreateFolder` (2600), `copyFilesAndFolders` (2961), `cutFilesAndFolders` (3018), `pasteFilesAndFolders` (3075), then the attribute families starting at `addLegendToFile` (3254).
- `triggerRenameModal`, `triggerNewFileOrFolderModal`, `triggerDeleteModal`, `triggerCopyModal`, `triggerMoveModal`, and similar open modals directly. One of them invalidates the cache and broadcasts immediately after opening the modal, before the user confirms (about L6785).
- `hardDeleteFile` calls `vault.trash(tFile, true)` at L1314.
- Commented-out pseudocode blocks sit inside the sync handlers (about L110 to 130, 180 to 200, 245 to 262).

## 2. The attribute duplication families

Template per method (from reading `addLegendToFile`, `cyclePinnedOfFile`, `removeLegendLockFromFolder`):

1. Lock guard with `owner`.
2. `fileLeafRetriever(filePath)` or `treeRoot.getNode(tagPath)`.
3. `TFile` instance check.
4. Build the key: files use `🏷-Legend-<color>` for legend (verified in `addLegendToFile`); pinned and bookmark use other `🏷-` prefixed frontmatter keys (the exact key names must be read from the code in [B3-01](../../03_phase_b_refactor/B3_attribute_engine/01_inventory_and_descriptors.md); `styles.css` hides every property whose key starts with `🏷-`). Folders use `SelfLegend`, `Pinned`, `Bookmarked` inside the folder JSON.
5. Read the current value (`fileLeaf.fileMetadata()` or `metadataReadAllFrontmatter`).
6. Build `prefixedTagPath` (`🏠/<tagPath>`) and `lockedTagPath` (`🔒/ <tagPath>`) strings.
7. Edit a list or object.
8. Write with `replaceMetadataSection` (files) or `metadataAddNewProperty` / `metadataReplaceExistingProperty` (folders).
9. Same `catch` and flag release.

Facts for the generic engine ([B3](../../03_phase_b_refactor/B3_attribute_engine/00_overview.md)):

- File-side values are string arrays holding `🏠/<tagPath>` (owned in a folder) and `🔒/ <tagPath>` (locked) entries.
- Folder-side values are objects: `SelfLegend: { legend, locked }`, `Pinned: { pinned, locked }`, and `Bookmarked: true | false`. Plus a `modified` ISO timestamp on every write.
- Cycle order for legend colors: `["Red", "Orange", "Yellow", "Green", "Blue", "Purple", ""]` (kept as a constant; today it is declared again as the unused `colorList` in `updateLegendForFolder`).
- `cyclePinnedOfFile` refuses with `File is locked, cannot toggle: <lockedTagPath>` when the locked entry exists. This is the existing lock behavior the owner wants kept for now.
- `updateLegendForFolder` writes `SelfLegend` unconditionally when not locked; the lock variants (`addLegendLockToFolder`, `removeLegendLockFromFolder`) write `SelfLegend` without reading the existing value first (about L6141: an unused `metadata`), which can drop the stored legend when locking. Flagged for the lock refinement.

What would vanish when collapsed: nearly all cluster warnings in 3254 to 6600, about 35 of the `error?: any` signatures, about 38 `Record<string, any>` locals, and the repeated 🏠/🔒 string construction. Roughly 380 of the 480 orchestrator warnings go away, but typing `fileMetadata()` and `metadataReadAllFrontmatter()` clears the same warnings with less risk, which is why the type work (A1) comes first.
