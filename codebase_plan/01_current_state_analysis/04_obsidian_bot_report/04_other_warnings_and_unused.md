# The 35 "Other" warnings: delete, or decide first

All confirmed. The bot lists 35; the local run reports 32 `no-unused-vars` plus related items. The scanner's rule for these is `no-unused-vars` (`args: none` in the old config).

## Bot list (verbatim, with the count the bot gave)

| Unused identifier | Count | Locations |
|---|---|---|
| `prefixedOldTagPath` | 3 | `orchestrator.ts` 1549, 2342, 2694 |
| `lockedOldTagPath` | 3 | `orchestrator.ts` 1550, 2343, 2695 |
| `metadata` | 2 | `FileLeaf.ts:222`, `orchestrator.ts:6141` |
| `TFile` imported | 2 | `TagNode.ts:1`, `modelInterface.ts:2` |
| `fileName` | 2 | `orchestrator.ts` 3167, 3200 |
| `TFolder` imported | 1 | `TagNode.ts:1` |
| `FileLeaf` imported | 1 | `TagNode.ts:5` |
| `crypto` | 1 | `TreeRoot.ts:1074` |
| `properties` | 1 | `fileEditor.ts:984` |
| `Editor`, `MarkdownView` | 1 each | `main.ts:1` |
| `modalTitle` | 1 | `modals.ts:33` |
| `ITagNode` | 1 | `modelInterface.ts:3` |
| `metadataReadAllFrontmatter` | 1 | `modelInterface.ts:5` |
| `nodesToProcess` | 1 | `orchestrator.ts:757` |
| `prefixedTagPath`, `lockedTagPath` | 1 each | `orchestrator.ts` 1143, 1144 |
| `prefixedSourcePath`, `lockedSourcePath` | 1 each | `orchestrator.ts` 1780, 1781 |
| `sourceTagNode` | 1 | `orchestrator.ts:3156` |
| `fileMetadata2` | 1 | `orchestrator.ts:3450` |
| `lockStatus` | 1 | `orchestrator.ts:4323` |
| `colorList` | 1 | `orchestrator.ts:5957` |
| `currLegendColor` | 1 | `orchestrator.ts:5969` |
| `showObsMetaData` | 1 | `settings.ts:70` |

## Classification (from reading each site)

### Pure dead code (safe to delete)

- `orchestrator.ts:757` `nodesToProcess`: leftover; `currentLevelNodes` does the BFS (758 to 762).
- `orchestrator.ts:1143` to `1144` `prefixedTagPath`, `lockedTagPath` (in `removeFileFromFolder`'s folder removal): legend, pinned, and bookmark clean-up is delegated to `readLegendStatusOfFile`, `removeLegendFromFile`, and similar helpers (1147 to 1158); the strings are leftovers of an earlier inline version.
- `orchestrator.ts:3450` `fileMetadata2`: used only in commented-out `console.log` lines (3452 to 3453); it also costs an extra metadata read.
- `orchestrator.ts:4323` `lockStatus` in `cyclePinnedOfFile` (`let lockStatus = false`): assigned at about 4339, never read; `successStatus` and `successStatusReason` carry the result. Unlike `lockStatus` at 3527 and 3723 (strings, read at 3605 and 3798), this one is dead.
- `orchestrator.ts:5957` `colorList`: unused; `nextColor = newColor` (5974) replaced index-based cycling in `updateLegendForFolder`. Check whether `cycleLegendForFolder` still needs a list and whether a duplicate constant exists before deleting.
- Imports and locals: `main.ts:1` (`Editor`, `MarkdownView`), `TagNode.ts:1, 5`, `modelInterface.ts:2, 3, 5` (line 5's value import also creates a needless dependency on `fileEditor`), `FileLeaf.ts:222`, `modals.ts:33` (keep the bare `contentEl.createEl(...)` call), `settings.ts:70` (drop the `const` binding; the property uses at 6, 13, 74, 76 are the settings property), `fileEditor.ts:984`, `TreeRoot.ts:1074`.

### Dead, but a signal of an unfinished or unclear behavior (decide before deleting)

- `orchestrator.ts` 1549 to 1550 (moveFolderToFolder), 1780 to 1781 (moveFileToFolder), 2342 to 2343 (duplicateFolder), 2694 to 2695 (recreateFolder), and the `1143 to 1144` pair: `prefixed*` and `locked*` strings are never used in the following code. They hint that move, duplicate, and recreate were once intended to inspect or carry the lock state. No such check exists today. Owner's statement: lock behavior is to be kept and refined later (see D-17 in the decisions log; open question).
- `orchestrator.ts:3156` `sourceTagNode` (paste): computed from `getNode(parent)` and never read. Possibly unfinished paste logic (cut mode should update the source node). `moveFileToFolder` fetches its own `sourceTagNode` at 1742. Most likely dead.
- `orchestrator.ts` 3167, 3200 `fileName`: `fileLeaf.getName()` read, then the next call (about 3203) passes other arguments. Probably meant for new-name or collision handling. Check `copyFileToFolder`'s signature before deleting.
- `orchestrator.ts:5969` `currLegendColor` (assigned from `selfLegendValue.legend`, an unsafe `any` member access): likely meant for a "no change" comparison in `updateLegendForFolder`. Delete unless that check is wanted.
- `orchestrator.ts:6141` `metadata`: in the lock methods the code that follows (6144 to 6150) overwrites `SelfLegend` with `locked: false` without reading the existing value. This is probably a bug-in-waiting rather than only a deletion: a lock operation that sets `legend: legendColor` unconditionally drops whatever was there. Decide whether the existing metadata should be consulted (for example refuse when already locked).

### Per-task handling

[A2-01](../../02_phase_a_warnings_and_issues/A2_mechanical_fixes/01_unused_imports_and_variables.md) deleted the pure dead items. The gated items stay in the code by owner decision D-17 (backend lock feature, UI to come); they remain as documented lint exceptions.
