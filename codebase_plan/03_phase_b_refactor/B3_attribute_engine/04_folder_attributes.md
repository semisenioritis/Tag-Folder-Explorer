# B3-04 Folder attributes

## Goal

Implement the folder side of the engine for legend, pinned, and bookmark, and prove equivalence with the old folder methods.

## Methods replaced

`addPinnedToFolder`, `removePinnedFromFolder`, `cyclePinnedOfFolder`, `addPinnedLockToFolder`, `removePinnedLockFromFolder`, `addBookmarkToFolder`, `removeBookmarkFromFolder`, `cycleBookmarkOfFolder`, `addLegendToFolder`, `removeLegendFromFolder`, `cycleLegendForFolder`, `updateLegendForFolder`, `addLegendLockToFolder`, `removeLegendLockFromFolder`, and the readers `readLegendStatusOfFolder`, `readPinnedStatusOfFolder`, `readBookmarkStatusOfFolder`.

## Details

- **Storage:** folder JSON through `FolderMetaStore` (cache read, write-through). `modified` ISO timestamp refreshed on every write (the old code adds `updateContent["modified"] = new Date().toISOString()`).
- **`add` versus `replace`:** the old code uses `metadataAddNewProperty` when the property did not exist and `metadataReplaceExistingProperty` when it did (for example in `updateLegendForFolder`). `store.update(tagPath, patch)` with merge-by-key semantics covers both; check that `add` (skips existing keys) and `replace` (overwrites) produce the same result for the cases the code uses.
- **Return values:** `cycleLegendForFolder` and `cyclePinnedOfFolder` are used by the Svelte code as if returning a new color or value (`MainView.svelte` about L416 and L480: `const newColor = await controller?.cycleLegendForFolder(tagPath)`), while the controller types them as `{ success, error }`. Read the old code's actual return and keep it (probably `{ success: true, ... }`) and fix the UI side to read the right field (B5-02).
- **Lock methods (D-17, D-42):** the old `addLegendLockToFolder` and `removeLegendLockFromFolder` never wrote once `SelfLegend` existed. A4-12 fixes this before B3: lock works when the key is missing or `locked` is false, unlock only when it is true, both keep the color. The engine implements the fixed rules. The unused `metadata` variables stay until the lock refinement (D-17).
- **Locked refusal:** `updateLegendForFolder` returns "SelfLegend is locked" when `locked === true`; the pinned and bookmark methods have their own refusals; preserve strings.
- **Inputs from the old orchestrator that touch folder attributes indirectly:** `removeFolderFromFolder`, `moveFolderToFolder`, `duplicateFolder`, `recreateFolder` read the legend, pinned, and bookmark status of folders and files to clear or carry them (for example `duplicateFolder` calls `readLegendStatusOfFolder(newFolderTagPath, false)`, then `removeLegendLockFromFolder` and `removeLegendFromFolder`). In B4 these calls go through `AttributeService` with the same `ctx` (nested; no lock re-entry problem).

## Tests

- Table from A7-03, folder rows.
- Equivalence: run old and new on a fake store for random sequences; compare the JSON.

## Acceptance

- Folder rows pass; JSON output byte-identical to the Orchestrator as fixed by A4-12 to A4-16 for the equivalence sequences (including key order and `modified` handling with a fixed clock).

## Depends on

B3-02, A5-01.
