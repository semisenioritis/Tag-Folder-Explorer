# B3-03 File attributes

## Goal

Implement the file side of the engine for legend, pinned, and bookmark, and prove equivalence with the 15 or so old file methods.

## Methods replaced

`addLegendToFile`, `removeLegendFromFile`, `cycleLegendOfFile`, `updateLegendOfFile`, `addLegendLockToFile`, `removeLegendLockFromFile`, `addPinnedToFile`, `removePinnedFromFile`, `cyclePinnedOfFile`, `addPinnedLockToFile`, `removePinnedLockFromFile`, `addBookmarkToFile`, `removeBookmarkFromFile`, `cycleBookmarkOfFile`, and `readLegendStatusOfFile`, `readPinnedStatusOfFile`, `readBookmarkStatusOfFile`.

## Details

- **Reading and writing:** one `processFrontMatter` call per operation containing the whole read-modify-write (the pattern used by `cyclePinnedOfFile` at about L4317 to 4351). This also removes the separate `fileLeaf.fileMetadata()` read that the add and remove methods do before writing (a stale-read hazard; owner's point 1).
- **Typed callback:** `(fm: Frontmatter) => ...` (A1-02) with `toStringList` for the existing value.
- **Refusal results:** keep text, for example:
  - `File already has prefixed tag path: <prefixedTagPath>`
  - `File already has locked tag path: <lockedTagPath>`
  - `File is locked, cannot toggle: <lockedTagPath>`
  - `FileLeaf not found for path: <filePath>`
  - `TFile not found at path: <filePath>`
- **Callbacks capture results:** inside `processFrontMatter` the callback sets local variables (`successStatus`, `successStatusReason`) as `cyclePinnedOfFile` does; the engine returns them after the call.
- **Legend cycling:** the old `cycleLegendOfFile` has its own color search (3543 to 3568, with `lockStatus` strings at 3527 and 3723 read at 3605 and 3798). Reproduce its observable behavior (next color, wrap-around, empty meaning none, locked refusal).
- **Snapshot:** after the write, update the `FileLeaf` attribute snapshot immediately (do not wait for the cache or the synchronizer), then emit `{ kind: 'file', path }`.

## Tests

- Table from A7-03 for the file rows.
- Property-style test: apply a random sequence of operations to the old implementation (while it still exists) and the engine on identical fake files, compare the resulting frontmatter. Run once, before deleting the old code (B3-05).

## Acceptance

- All file rows pass; the property test shows identical frontmatter for 500 random sequences.

## Depends on

B3-02.
