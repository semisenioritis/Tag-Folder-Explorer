# A4-15 Refresh a folder's `modified` timestamp on every write

## Status

**Decided (D-45, owner): `modified` must always be kept in sync with the folder's data.**

## Goal

`modified` in a tag folder's JSON means "last time this folder's data changed", and it is set in one place so no write path can forget it. The "Last Mod Time" column and the metadata panel then show the truth.

## Findings

A7-03 measured every folder attribute call on a fresh folder and on a folder that already has the value (`attributeProtocol.test.ts`, "folder `modified` timestamp").

Cause: `TagNode.createNewMeta` writes `modified` when the folder is created. The first write of an attribute goes through `metadataAddNewProperty`, which only adds keys that are missing. `modified` is already there, so it is skipped. The attribute itself is added, only the timestamp is left behind. Calls that go through `metadataReplaceExistingProperty` do write it.

| Situation | Refreshed |
|---|---|
| First value of any attribute on a folder (legend, pinned, bookmark, lock) | no |
| Replace: legend cycle and update, pinned remove, cycle and lock, bookmark remove and cycle | yes |
| Refused calls (already pinned, already bookmarked, locked) | no (correct, nothing changed) |
| Two replace branches: pinned add on a folder that is already pinned but has no `locked` field (it back-fills `locked: false`, then reports "already pinned"), and pinned remove on a folder that is not pinned and not locked | no, they build the payload without `modified` |

Where it shows: `MainView.svelte` (the "Last Mod Time" column and the details panel, lines about 766, 1887, 2294) and `MetadataView.svelte` (line 346). A folder whose first pin or bookmark was set today still shows the creation date.

Other write paths to check in this task, because "always in sync" covers all of them: `updateFolderDescription`, `updateFolderRaindropioLink`, `renameFolder` (rewrites `path` and `name`), `createFileInTagFolder` (does refresh it today), move and duplicate and recreate (they carry or copy metadata), and `metadataRemoveSpecificProperty` and `metadataAppendToProperty`. Record which ones refresh today.

## Change

One rule in the lowest layer: every successful write of a tag folder's JSON that changes a value also sets `modified` to the current time, inside the same write. The callers stop adding `updateContent["modified"]` themselves (about 20 places). Details:

- `created` is never touched.
- A call that is refused, or that would write the same values that are already stored, does not write and does not refresh.
- `createNewMeta` writes `created` and `modified` with the same instant.
- The rule lives in the `metadata*` write functions of `fileEditor.ts` (`metadataAddNewProperty`, `metadataReplaceExistingProperty`, `metadataAppendToProperty`, `metadataRemoveSpecificProperty`, `metadataRenameFile`). A5 moves them behind the store and B6 makes it the store's job, so the rule moves with them.

## Steps

1. Tests first: the 14 call types in the timestamp table assert "refreshed after a successful write, not after a refused one". Run them on the current code and watch the first-value rows fail.
2. Add the rule to the write functions, then delete the per-caller `modified` lines. Keep one caller-level test per write path from the list above.
3. Replace the table in `attributeProtocol.test.ts` with the new expectations.

## Acceptance

- Every successful change to a folder's JSON, from any caller, changes `modified`. No refused or unchanged write does.
- `created` is never touched.

## Behavior change

Visible: dates in the "Last Mod Time" column move forward when a folder's attributes change. Sorting by that column can change order.

## Depends on

A7-03. Do it before A4-12 and A4-17 or together with them, so those tests can assert `modified` as well.


## Result (done)
- The rule lives in one function, `writeFolderJson` in `fileEditor.ts`, used by `metadataAddNewProperty`, `metadataReplaceExistingProperty`, `metadataAppendToProperty` and `metadataRemoveSpecificProperty`. A write that changes a value sets `modified` to now inside the same write. A write that would store what is already stored (same values, key already there, key to remove not there, empty payload on a missing file) is not done at all. A `modified` value that a caller passes next to other keys is ignored. `created` is never touched. `metadataRenameFile` only moves the file; the name and path rewrite that follows it refreshes `modified`.
- A payload that holds only `modified` is kept as an explicit touch. The structural operations (move, copy, rename, create, remove) use it to mark the old and new parent folders as changed, as they did before. This is the one way a caller can still refresh `modified` without changing a value.
- `TagNode.createNewMeta` writes `created` and `modified` as the same instant.
- The 18 `updateContent["modified"]` lines in the attribute methods and the one in `writeFolderLegend` were removed. The `jsonObject["modified"]` lines of the structural operations stay: they are the touches above, or they sit next to real values and are ignored.
- Which write paths refreshed `modified` before, per the plan's request: the first value of any attribute (legend, pinned, bookmark, lock) did not; replace paths did; two pinned branches (add on a pinned folder without a `locked` field, remove on an unpinned folder) did not; description, Raindrop link, rename, create, move and duplicate/recreate did, because their callers added it. Now all of them refresh exactly when a value changes.
- Visible effects: the first pin, bookmark or color on a folder moves its Modified date. Saving an unchanged description no longer moves it. A refused call never moves it. One accepted quirk (D-47): bookmark remove on a folder that was never bookmarked is refused but stores `Bookmarked: false`, which is a new key, so that first call moves Modified; the second does not.
- Tests: `folderModified.test.ts` (49 tests; the rule for all 14 attribute calls from two starting states, each write function, and the orchestrator write paths: description, Raindrop link, rename, move, create). It replaces the old "current behavior" table in `attributeProtocol.test.ts`. `folderMetadataFile.test.ts` now ignores `modified` when it compares stored JSON.