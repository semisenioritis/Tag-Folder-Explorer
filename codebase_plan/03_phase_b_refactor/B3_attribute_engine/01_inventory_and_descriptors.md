# B3-01 Inventory and descriptors

## Goal

Capture exactly what each of the existing methods does, as data, before writing the engine.

## Step 1: read and tabulate

For each of the following methods, read the body and fill a table row: key (or key template), value shape, how the owned and locked entries are built, refusal conditions and error strings, side effects (`modified` timestamp, cache invalidation), return value, and reads.

| Family | Methods (orchestrator start lines) |
|---|---|
| Legend, file | `addLegendToFile` (3254), `removeLegendFromFile` (3361), `cycleLegendOfFile` (3486), `updateLegendOfFile` (3681), `addLegendLockToFile` (3875), `removeLegendLockFromFile` (3982) |
| Pinned, file | `addPinnedToFile` (4089), `removePinnedFromFile` (4187), `cyclePinnedOfFile` (4290), `addPinnedLockToFile` (4378), `removePinnedLockFromFile` (4478) |
| Pinned, folder | `addPinnedToFolder` (4581), `removePinnedFromFolder` (4696), `cyclePinnedOfFolder` (4817), `addPinnedLockToFolder` (4938), `removePinnedLockFromFolder` (5058) |
| Bookmark, file | `addBookmarkToFile` (5154), `removeBookmarkFromFile` (5244), `cycleBookmarkOfFile` (5341) |
| Bookmark, folder | `addBookmarkToFolder` (5419), `removeBookmarkFromFolder` (5501), `cycleBookmarkOfFolder` (5585) |
| Legend, folder | `addLegendToFolder` (5675), `removeLegendFromFolder` (5745), `cycleLegendForFolder`, `updateLegendForFolder` (about 5950), `addLegendLockToFolder`, `removeLegendLockFromFolder` (about 6100) |
| Readers | `readLegendStatusOfFile`, `readPinnedStatusOfFile`, `readBookmarkStatusOfFile`, and folder variants (about 6185 to 6626) |
| Also related | `updateFolderDescription` (2005), `updateFolderRaindropioLink` (2064), `updateFolderLegend` (2127), `updateFileDescription` (2189): metadata writes that are **not** attributes; they go to folder or file operations (B4) |

(Line numbers are approximate; they come from method-inventory greps and shift as earlier code is edited in Phase A. Re-grep before reading.)

## Step 2: confirm the key names

- File legend: `🏷-Legend-<color>` (verified in `addLegendToFile`).
- File pinned and bookmark keys: read from the code (not verified in the analysis). `styles.css` hides every property whose key starts with `🏷-`.
- Folder keys: `SelfLegend: { legend, locked }`, `Pinned: { pinned, locked }`, `Bookmarked: boolean` (verified in the readers).
- Entry strings: owned `🏠/<tagPath>`, locked `🔒/ <tagPath>` (note the space after the slash; keep it).

## Step 3: derive the descriptor type

```ts
interface AttributeDescriptor {
	kind: 'legend' | 'pinned' | 'bookmark';
	target: 'file' | 'folder';
	// file side
	fileKey?: (value?: string) => string;        // legend: 🏷-Legend-<color>; pinned and bookmark: fixed keys
	// folder side
	folderKey?: 'SelfLegend' | 'Pinned' | 'Bookmarked';
	// values
	cycle?: readonly string[];                    // legend: ['Red','Orange','Yellow','Green','Blue','Purple','']
	supportsLock: boolean;                        // legend and pinned: yes; bookmark: no (verify)
	errors: { alreadyHas: string; locked: string; notFound: string };   // preserve current messages
}
```

The exact fields come from the table in step 1.

## Step 4: note the quirks and decide

For each, record: preserve with a test, or change with a decision-log entry.

1. Folder legend lock and unlock: the old code skipped the write when `SelfLegend` existed. Fixed in A4-12 (D-42), so the engine implements the fixed rules: lock and unlock flip `locked` only and keep the color. The same applies to the other behavior fixes of A4-12 to A4-16 (D-42 to D-46): the engine reproduces the fixed behavior, not the old one.
2. `cycleLegendOfFile` has its own color search loop (3543 to 3568) instead of an index into one list; confirm they are equivalent.
3. `updateLegendForFolder` declares an unused `colorList` and uses `newColor` as given.
4. The error strings differ slightly between methods (for example "File already has prefixed tag path" versus "File is locked, cannot toggle"); the UI may display them. Keep them as they are.
5. Return shapes: some return `{ success, error }`, `cycle*` for folders returns the new color (the Svelte code uses `const newColor = await controller?.cycleLegendForFolder(tagPath)`; the controller types it as `{ success, error }` but the UI reads a color: check). Capture the real return values.

## Output

`docs`-quality table committed to the sub-phase overview, plus the descriptor type and the descriptors for each family (`operations/attributeDescriptors.ts`), reviewed by the owner for the lock quirks before the engine is written.

## Acceptance

- Every method in the families has a row; every quirk has a decision.

## Depends on

A7-03.
