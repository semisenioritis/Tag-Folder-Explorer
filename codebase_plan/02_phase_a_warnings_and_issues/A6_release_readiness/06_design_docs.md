# A6-06 Design docs

## Goal

The owner's unfinished designs (rollback and undo, locking) are written down in the repository, so deleting the half-built code loses nothing.

## `docs/rollback-design.md`

Content, from the owner (points 3 and 13):

- Purpose: keep a complete track of all actions performed via the tags UI, to provide undo and redo.
- Batching: the `owner` concept. When a function is called for the first time (by a user action) it is the owner. When another function calls it, the callee is not the owner. This tracks which action chunks were processed together as a batch and to what extent a rollback must occur. Target model: `OperationContext { batchId, parent }` (B1-03).
- Storage idea: an append-only register, newline-delimited JSON, one entry per physical edit, in the plugin folder (`<configDir>/plugins/<manifest.id>/rollback-register.ndjson`; never hard-code `.obsidian`; the original path used the wrong case). The sample files (moved to `docs/rollback-design/` in A0-04) show the intended entry format. Note: the `.ndjson` sample is multi-line pretty-printed JSON, which is not valid NDJSON; real entries must be single-line.
- Open questions to decide when implementing: what each entry stores (before and after values for YAML properties and folder JSON, renamed paths, created and deleted files), how deleted notes are restored (trash), how redo works, retention and size limits, concurrency (append from a single writer; the queue in B1), behavior with external edits between do and undo.
- Hook: `Journal` interface in the orchestrator (B1-03), no-op for now.

## `docs/lock-design.md`
Already created during A2-01 (decision D-17). A6-06 only reviews and extends it.

Content, from the owner:

- Intent: "if certain files are pinned or have a legend in a folder, then they should not be unpinned or have their legend data changed."
- Current behavior (to keep, tested in A7-03): entries `🏠/<tagPath>` (owned) and `🔒/ <tagPath>` (locked) in file properties; folder `SelfLegend.locked` and `Pinned.locked`; cycling and changes refuse when locked; error text "File is locked, cannot toggle: ...", "SelfLegend is locked".
- Known gaps for the refinement: the folder legend lock and unlock methods did not work when `SelfLegend` already existed (fixed in A4-12, D-42); move, duplicate, recreate, and remove-folder compute prefixed and locked strings and never use them (L1143 to 1144, 1549 to 1550, 1780 to 1781, 2342 to 2343, 2694 to 2695), which suggests the intent that locked items should block or carry over when moved or removed; the semantics when a file with a lock is removed from the folder; hard delete of a locked file.
- Status: owner said "keep it for now, we will refine it later".

## `docs/manual-test-checklist.md`

Created in A7-05.

## `docs/architecture.md`

A short pointer to `codebase_plan/architecture_and_roadmap.md`, or a copy of the final architecture diagrams once Phase B completes (B8-03).

## Steps

1. Write the three documents from the facts above.
2. Link them from the README's development section.
3. Confirm the `docs/` folder is ignored by the scanner (`**/docs/**`); no lint impact.

## Acceptance

- The three design documents exist and match the owner's statements.
- No unfinished feature remains in code without a document.

## Depends on

A0-04 (sample files moved), A2-04 (rollback code deleted).
