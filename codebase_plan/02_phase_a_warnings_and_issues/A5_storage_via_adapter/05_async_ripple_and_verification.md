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
