# A7-02 Sync diff tests

## Goal

Pin the behavior of the four external-sync handlers, including the corrected ordering from A3-01.

## Handlers under test

`syncExternalFileCreation(file)`, `syncExternalFileRename(file, oldPath)`, `syncExternalFileModify(file)`, `syncExternalFileDelete(file)` on a fake `Orchestrator` environment (`treeRoot`, a stub plugin with `broadcastTreeUpdate` spy and lock flag accessors).

## Cases

Creation:
- New tagged note: leaf added to the file map and to every tag node, nodes created as needed, cache invalidated, broadcast called once.
- New untagged note: added to `untaggedFiles`.
- New note in an excluded folder: ignored.
- Lock flag set: handler returns without any change (current behavior; the replay queue comes in B1).

Rename:
- Unknown old path: behaves like creation.
- Known path, same folder: leaf name and path updated, path index updated (`fileLeafIndexUpdater`); tag membership unchanged (current behavior; the rename handler does not re-diff tags).
- Moved into an excluded folder: behaves like deletion.

Modify:
- Tags added: leaf added under the new tag path; removed tags: leaf removed from the old node; both: correct diff of `oldTagPaths` and `newTagPaths`.
- All tags removed: leaf moves to untagged (`newTagPaths = [""]`).
- Unknown file: creation. Excluded folder: deletion.
- Ordering: after `await handler(...)` the tree already reflects the change when the broadcast spy is called (assert the spy's call order against a tree snapshot taken inside the spy).

Delete:
- Tagged note: removed from every node and from the file map.
- Untagged note: removed from `untaggedFiles`.
- Unknown note: no-op, broadcast behavior as today (record whether it broadcasts).

## Steps

1. A fake `FileLeaf` or the real `FileLeaf` with a fake `App` (`processFrontMatter` over an in-memory frontmatter map).
2. A spy for `plugin.broadcastTreeUpdate()` that snapshots `treeRoot.getSortedTree()` at call time.
3. Table-driven tests.

## Acceptance

- The ordering assertions fail on the pre-A3-01 code and pass after it (write them first, see them fail on the old code if the branch is available, then pass).
- All cases pass before A4 starts.

## Depends on

A3-01, A7-01.
