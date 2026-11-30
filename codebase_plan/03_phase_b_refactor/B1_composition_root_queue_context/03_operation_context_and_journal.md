# B1-03 `OperationContext` and `Journal`

## Goal

Express the owner's `owner` concept explicitly, and provide the hook the future undo and redo feature needs, without building the feature.

## Owner context (point 13)

"The owner is the idea that a function from the controller can be called directly by some action of the user or can be called by another function from the controller. When a function is called for the first time it is an owner. When another controller function calls it, the function being called is not the owner. The reason this was tracked was for use in the rollback register: by keeping track of which action chunks were processed together as a batch and to which extent the rollback needs to occur, we can perform undo and redo actions smoothly."

## Design

```ts
export interface OperationContext {
	readonly batchId: string;         // unique per top-level user action
	readonly parent: OperationContext | null;
	readonly label: string;           // e.g. "moveFileToFolder"
	readonly startedAt: number;
}

export interface JournalEntry {
	batchId: string;
	seq: number;                      // order inside the batch
	label: string;
	kind: 'noteProperty' | 'folderMeta' | 'fileRename' | 'fileCreate' | 'fileTrash' | 'tree';
	target: string;                   // path or tag path
	before?: unknown;
	after?: unknown;
}

export interface Journal {
	record(ctx: OperationContext, entry: Omit<JournalEntry, 'batchId' | 'seq'>): void;
	endBatch(ctx: OperationContext, outcome: 'ok' | 'error'): void;
}
export const noopJournal: Journal;
```

Rules:
- `OperationLock.run(label, null, fn)` creates a root context with a new `batchId` (`crypto.randomUUID()` is available in Electron/Chromium; or a counter plus timestamp).
- A nested operation receives `ctx` and calls `lock.run(label, ctx, fn)` which creates a child context with the same `batchId` and `parent = ctx`.
- The `owner` boolean parameters disappear everywhere. A nested call is simply a call with a context. A top-level UI call has no context argument.
- Operations call `journal.record(ctx, entry)` for each physical edit (the `io` layer methods take `ctx` and record `before` and `after`). With `noopJournal` nothing happens.
- `endBatch` is called by the root context when its turn ends.

The rollback register file, undo and redo, retention, and UI are **not** implemented here. See `docs/rollback-design.md` (A6-06).

## Steps

1. Implement context creation inside `OperationLock` (B1-02) and the `Journal` interface with the no-op implementation.
2. Add `ctx` as the first parameter of every operation module function (B3, B4) and every `io` mutation method (B6).
3. Where the old code passed `owner = false` (nested calls and a few reads), pass `ctx`.
4. Unit tests: root and child contexts share `batchId`; sequence numbers increase inside a batch; `endBatch` called once with the right outcome; `noopJournal` has no effect.

## Acceptance

- No `owner` parameter in the code base.
- A test shows a composite operation (for example duplicate folder, which calls create, move, legend removal) records all entries under one `batchId` with a spy journal.

## Depends on

B1-02.
