# B1-04 `TreeSynchronizer`

## Goal

External file changes are applied by a dedicated service that never drops events, applies each diff idempotently, and is the only code that reacts to vault and metadata events.

## Current state

`EventListener` registers `vault.on` create, rename, modify, delete and routes to `Orchestrator.syncExternalFileCreation/Rename/Modify/Delete` (orchestrator L94 to 400). Each returns early if the inconsistency flag is set. Rename updates only the leaf's name, path, and path index. After A3/A4 the handlers await their delegations and the modify path is debounced and driven by `metadataCache.changed`.

## Design

`app/treeSynchronizer.ts`:

- Inputs: events from `eventListener.ts` (thin; only registers listeners with `registerEvent` and forwards): `onCreate(file)`, `onRename(file, oldPath)`, `onChanged(file, cache)`, `onDelete(file)`.
- Pending changes are kept per path in a `Map<string, PendingChange>` (a rename carries the old path; later events on the same path merge).
- Processing is a loop: wait for the lock to be idle (`lock.whenIdle()`), take the pending set, apply each change, emit one `ChangeBus` event, repeat until no pending changes remain. Events that arrive while an operation is running are therefore **applied after it**, not dropped.
- Applying a change is **idempotent**: compute the desired state of the file from fresh data (`noteEditor` read of tags), compare with the tree, and add or remove only the differences (the diff algorithm already in `syncExternalFileModify`: `extraInNew`, `extraInOld`, including the `""` marker for untagged). Replaying an event that the plugin's own operation already applied becomes a no-op.
- Excluded folders: a change in an excluded folder is a delete; a move out of an excluded folder is a create.
- Tree mutation uses `TreeRoot.ensureNode(path)` (B6-05) instead of the four duplicated insertion loops.

## Own-edit handling

The old flag also hid the plugin's own edits. With idempotent diffs, own edits that are replayed after the operation produce no change, so no special suppression is needed. If measurement shows redundant work, add a short-lived "expected change" set keyed by path and operation id inside the orchestrator and consult it in the synchronizer.

## Steps

1. Move the four handlers and the diff logic out of `orchestrator.ts` into `treeSynchronizer.ts` (pure functions for the diff: `diffTagPaths(oldPaths, newPaths)`; unit-tested in A7-02 terms).
2. Add the pending-set and the drain loop; unit tests with a fake lock: events during a busy lock apply after idle; two events for one path merge; a rename and a modify arriving together apply in a sensible order (rename first).
3. `eventListener.ts` forwards to the synchronizer; drops the dead handlers (A2-04) and the repeated `TFolder` and `extension !== 'md'` checks (one `isMarkdownFile(file)` helper).
4. Debounce stays in front of `onChanged` (A4-04).
5. `dispose()` clears timers and pending sets.

## Acceptance

- A7-02 tests pass against the synchronizer.
- New tests: replay after busy; idempotence (applying the same event twice yields the same tree); no events lost.
- Manual: edit a note's tags in another window while a plugin operation runs: the tree ends consistent.

## Depends on

B1-01, B1-02, A4-04, A7-02.
