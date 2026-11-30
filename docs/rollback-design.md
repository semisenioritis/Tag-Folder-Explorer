# Rollback and undo design

Status: **not implemented.** An earlier attempt was removed in A2-04 (`writeToRollbackRegister` had no callers, used a hard-coded `.obsidian` path with the wrong case, and never created its folder). This document keeps the idea so the code can stay clean.

## Purpose

Keep a complete track of every action done through the tag explorer, so the plugin can offer undo and redo.

## Batches: the `owner` concept

A single user action can call several operations. For example, duplicating a folder creates folders, copies metadata and clears attributes. All of those steps must be undone together.

The original code expressed this with an `owner` flag. The first function called by a user action is the owner. A function called by another function is not the owner. The owner marks the start and end of a batch.

The planned replacement is `OperationContext { batchId, parent }` (task B1-03). The first call opens a batch with a new `batchId`. Nested calls inherit it. The journal groups its entries by `batchId`.

## Register format

An append-only register: one entry per physical edit, newline-delimited JSON (one entry per line), in the plugin folder:

`<vault.configDir>/plugins/<manifest.id>/rollback-register.ndjson`

Never hard-code `.obsidian`. The old path also used the wrong case (`Tag-Folder-Explorer` instead of `tag-folder-explorer`).

`rollback-design/sampleRollbackRegister.json` and `.ndjson` show the first idea of an entry: an action name, the files and tag paths it touched, the metadata files it touched, and what was edited and what was done. The `.ndjson` sample is pretty-printed over several lines, so it is **not** valid NDJSON. Real entries must be a single line each.

The sample uses the old `actionowner` flag. It maps to the batch boundary described above.

## Hook in the code

Phase B adds a `Journal` interface with a no-op implementation:

- `record(ctx, entry)` is called for each physical edit with the values before and after.
- `endBatch(ctx, outcome)` is called when the first call of a batch ends.

Until the feature exists, nothing is written.

## Open questions for whoever builds it

- What each entry stores: before and after values for note properties and folder JSON, renamed paths, created and deleted files.
- How a deleted note is restored (Obsidian's trash setting decides where it goes) and how a deleted tag folder's metadata is restored (it moves to `.trash/TagNodeMetadata/`, and only the newest copy is kept).
- How redo works, and when the redo history is cleared.
- Retention and size limits for the register.
- Concurrency. Appends must come from one writer. The operation queue (B1-02) provides that.
- External edits between the action and the undo. Undo must detect that a note changed and refuse or ask.
- Operations that fail halfway. Today a folder rename that fails after some notes lost their old tag does not restore them. The journal is what would allow that.
