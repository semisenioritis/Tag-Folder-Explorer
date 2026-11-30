# A7-03 Attribute logic tests

## Goal

Pin the legend, pinned, and bookmark behavior (files and folders), including the lock behavior the owner wants kept. These tests become the specification for the generic attribute engine in B3.

## Facts to pin (from the code)

- File values are string arrays: an owned entry is `🏠/<tagPath>`; a locked entry is `🔒/ <tagPath>` (note the space after the slash). Legend keys are `🏷-Legend-<color>`.
- Folder values (in the folder JSON): `SelfLegend: { legend, locked }`, `Pinned: { pinned, locked }`, `Bookmarked: boolean`, and `modified` (ISO string) updated on each write.
- `cyclePinnedOfFile`: if the locked entry exists, refuse with `File is locked, cannot toggle: <lockedTagPath>`; else toggle the owned entry.
- Legend color cycle order: `Red, Orange, Yellow, Green, Blue, Purple, ""` (empty string means no color).
- `addLegendToFile` refuses when the file already has the owned or locked entry for that tag path.
- Folder `SelfLegend` update refuses when `locked` is true ("SelfLegend is locked").
- Folder legend lock, unlock, add and clear write through the add-only call and are skipped when `SelfLegend` exists (corrected from "overwrite", see D-35 and D-42). Recorded as current behavior and fixed in A4-12. Other current-behavior findings of this task: A4-13 to A4-16.
- Read functions return `{ legend, locked }`, `{ pinned, locked }`, `{ bookmarked }` with false/empty defaults when the node or metadata is missing, and when the lock flag is held while `owner` is true.

## Cases (each for file and for folder where applicable)

1. Add, remove, and cycle legend: all colors, wrap-around, no-op when locked.
2. Add, remove, and cycle pinned; add lock, remove lock; cycling blocked by lock.
3. Add, remove, and cycle bookmark.
4. Readers: all default paths.
5. `owner` semantics: with `owner = false` the method runs even if the lock flag is set; with `owner = true` it sets the flag, and resets it on every return path including errors (a table test over each early-return branch, which documents the 60-copy protocol that B1 replaces).
6. `modified` timestamp is refreshed on folder writes.

## Steps

1. Fake `FileLeaf.fileMetadata` and `fileManager.processFrontMatter` over an in-memory map; fake folder metadata store (the real one over `fs` until A5; in-memory afterwards).
2. Table-driven tests parameterized by `{ kind, target, op }`; B3 reuses the same table to prove equivalence.
3. Record the inconsistent-lock-release cases that exist today as expected output.

## Acceptance

- Tests pass before A4 starts.
- The table is reusable by B3 (kept in `src/__tests__/attributes.table.ts` or similar).

## Depends on

A1-03, A1-04, A7-01.
