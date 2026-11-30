# A5-05 Async ripple and verification

## Goal

Account for every caller affected by the sync-to-async changes, and verify that data on disk is untouched.

## Callers that become async

| Function | Was | Callers to update |
|---|---|---|
| `TagNode.createNewMeta`, `updateMeta`, `deleteMeta` | sync, return `boolean` | Orchestrator methods that create, rename, move, duplicate, recreate, and delete tag folders, and update description, Raindrop link, legend, pinned, bookmark: add `await`; they are already `async` |
| `fileEditor.metadataAddNewProperty`, `metadataReplaceExistingProperty`, `metadataAppendToProperty`, `metadataRemoveSpecificProperty`, `metadataRemoveAllMetadata` | sync, `boolean` | about 40 call sites in `orchestrator.ts` (attribute methods): add `await` |
| `fileEditor.metadataReadAllFrontmatter`, `metadataReadSpecificProperty`, `checkIfMetadataFileExists` | sync | Stay sync (cache reads) |
| `TreeRoot.populateEmptyTagFoldersFromMetadata` | sync | Stays sync over the preloaded store |
| `TagNode.readMeta` | sync | Stays sync (cache) |

Because the `await` additions touch many lines in the orchestrator, do them mechanically, and run the A7 attribute tests to confirm. B3 then removes most of these call sites by moving them into one engine.

## Verification procedure

1. Before changing storage code, copy the test vault's `.TagNodeMeta` folder and compute a hash of every file (`Get-FileHash`).
2. After A5, load the plugin on the same vault, open the explorer, and do **read-only** actions. Recompute the hashes: files must be byte-identical (loading must not rewrite).
3. Do a set of write actions: create a folder, rename, set a description, legend, pin. Compare the diff of the affected JSON with the output of the pre-A5 version (formatting: two-space `JSON.stringify(obj, null, 2)`, key order as before).
4. Delete and restore a folder (trash design).
5. Run the A7 test suite and the manual checklist (storage section).

## Acceptance

- Byte-identical files after read-only use.
- JSON formatting of new writes is identical to the old implementation (same indentation and key order).
- No `fs` imports (lint rule from A5-02).

## Risks

- Race: two writes to the same file from different code paths. Mitigation: per-path write queue in the store.
- JSON formatting drift causing noisy diffs in users' synced vaults. Mitigation: the formatting test above.

## Depends on

A5-02, A5-03, A5-04.
## Result (done)
- **The ripple was done in A5-02.** Every caller that became asynchronous awaits: the 19 `updateMeta` calls, the 29 property writes and 2 renames in the orchestrator, and `writeFolderLegend` and `writeFolderPinned`. ESLint's `no-floating-promises` and `no-misused-promises` report nothing, so no promise is dropped or used as a condition. The reads (`readMeta`, `store.get`, `has`, `allPaths`) stay synchronous. The two callers that cannot wait (the `TagNode` constructor and `removeChildNode`) use the staged calls (D-55).
- **Same files as before A5, proven by a golden file.** `src/__tests__/golden/folderMetadataScenario.txt` was produced by the code from before A5 (commit 2204dc0, Node `fs`) by running 18 folder operations (create, description, Raindrop link, legend, pin, lock, bookmark, rename, duplicate, move, recreate, delete, and a second delete of a same-named folder). It holds every file of `.TagNodeMeta` and of `.trash/TagNodeMetadata` as text with only the timestamps replaced, so file names, content, key order, 2-space indentation, no trailing newline and the trash content are compared. `storageVerification.test.ts` runs the same operations on the current code and compares. They are identical.
- **Read-only use writes nothing.** A test seeds a vault with metadata files in the old format, builds the tree, reads through the tree, `ModelInterface` and the orchestrator readers, rebuilds the tree, and checks that no `write`, `rename`, `remove` or `mkdir` reached the adapter and every file is byte for byte the same. The spy is shown to work by a real change afterwards.
- Also tested: empty tag folders (a file and no notes) come back with their metadata; a vault with no `.TagNodeMeta` gets one; delete, move the file back, reload, and the metadata and the file are identical to the original.
- **Found, not fixed:** `duplicateFolder("b")` on a top-level folder fails with "Failed to retrieve created duplicate node", both before and after A5 (the golden file records it). It has nothing to do with storage. Look at it in B4-03 (folder operations).
- Manual checklist: the storage section has the items that need a real Obsidian (no rewrite at startup by size and time, persistence after reload, restore from the trash, unreadable file, start time on a large vault).
- Not measured here: the start time with the real Obsidian adapter (A5-04 measured the fake vault only).
