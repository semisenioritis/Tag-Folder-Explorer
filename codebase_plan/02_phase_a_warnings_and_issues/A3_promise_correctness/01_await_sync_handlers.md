# A3-01 Await the sync handlers

## Goal

The Rename and Modify handlers finish their delegated work before they invalidate the cache and broadcast.

## Sites

| Location | Call |
|---|---|
| `orchestrator.ts:203` | `this.syncExternalFileCreation(file)` in `syncExternalFileRename` (old leaf not found) |
| `orchestrator.ts:207` | `this.syncExternalFileDelete(file)` in `syncExternalFileRename` (new location excluded) |
| `orchestrator.ts:265` | `this.syncExternalFileDelete(file)` in `syncExternalFileModify` (excluded folder) |
| `orchestrator.ts:269` | `this.syncExternalFileCreation(file)` in `syncExternalFileModify` (no leaf) |

## Bug

After each un-awaited call the code falls through to `this.treeRoot.invalidateCache()` and `this.plugin.broadcastTreeUpdate()`. `syncExternalFileCreation` awaits `fileLeaf.retrieveAllTagPaths()` and `syncExternalFileDelete` mutates after reading, so the broadcast can serialize the tree before the mutation. The UI shows stale data until the next event. Each callee also does its own invalidate and broadcast at its end, at an unpredictable time.

## Steps

1. Add `await` at the four sites.
2. Because each callee already invalidates and broadcasts, return right after the awaited delegation in those branches so the handler does not invalidate and broadcast a second time (a redundant broadcast is harmless but wasteful). Keep the final invalidate and broadcast for the branches that do the work inline.
3. Check the flag behavior: each callee returns early when the inconsistency flag is set. The caller already checked the flag at its start, so this is consistent.
4. Add characterization tests (A7-02): rename of a file that is not known creates it; rename into an excluded folder deletes it; modify of an unknown file creates it; modify in an excluded folder deletes it. The tests assert the tree after `await`.

## Acceptance

- `no-floating-promises` reports zero for these four lines.
- The tests pass; in a test vault, moving a note out of an excluded folder shows it in the tree without another event.

## Behavior change

Corrects a race. No intended visible change other than the tree being right immediately.

## Depends on

A2.

## Result (executed)
- The four calls are awaited and each branch returns right after, so the cache is invalidated and the tree broadcast once, by the callee, after the tree changed. Tests: `src/__tests__/syncHandlers.test.ts` (4 of 7 fail on the old code, all pass now).
- **Finding, not fixed (decision D-37):** renaming a note into an excluded folder calls the delete handler with the new path while the path map still has the note under the old path. The lookup misses, so the note stays in the tree. The test records the current behavior.
