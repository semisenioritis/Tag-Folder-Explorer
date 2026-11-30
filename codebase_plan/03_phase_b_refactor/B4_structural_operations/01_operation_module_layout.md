# B4-01 Operation module layout

## Goal

Agree the shape of an operation function and of the coordinator before moving any code.

## Operation function shape

```ts
export interface OpDeps {
	tree: TreeRoot;
	notes: NoteEditor;
	store: FolderMetaStore;
	attributes: AttributeService;
	journal: Journal;
	app: App;                     // only for vault file operations that must go through Obsidian (create, rename, trash)
}

export async function moveFileToFolder(
	deps: OpDeps,
	ctx: OperationContext,
	args: { sourceFolderTagPath: string; destinationFolderTagPath: string; filePath: string },
): Promise<Result<{ newPath?: string }>>;
```

- Functions are pure functions of `deps`, `ctx`, `args`; no classes with hidden state.
- They return a `Result`; they do not catch their own exceptions (the coordinator does) except for expected failures they convert to `fail(...)`.
- Each performs **three phases**, as described in the old orchestrator header (L11 to 20): (1) physical edits (note properties, file operations through Obsidian APIs, folder metadata through the store), (2) virtual edits (tree), (3) emit scoped events (through the coordinator's `emit` helper, not a global broadcast call). Keep that order: physical first, virtual after success. If a physical step fails, do not touch the tree.
- Nested operations (duplicate calls create, move, attribute removal) call other operation functions **with the same `ctx`**.

## Coordinator (`app/orchestrator.ts`)

```ts
class Orchestrator {
	run<T>(label: string, fn: (ctx: OperationContext) => Promise<Result<T>>): Promise<Result<T>>;   // lock.run + try/catch + bus
	// thin methods bound to the operation modules, used by UiApi
	files: { create(...), rename(...), removeFromFolder(...), hardDelete(...), move(...), copy(...) };
	folders: { create(...), rename(...), remove(...), move(...), duplicate(...), recreate(...) };
	clipboard: { copy(...), cut(...), paste(...) };
	attributes: AttributeService wrappers;
}
```

`run`:
1. `lock.run(label, null, async ctx => { try { const r = await fn(ctx); journal.endBatch(ctx, r.success ? 'ok' : 'error'); return r } catch (e) { logger.error(...); journal.endBatch(ctx, 'error'); return fail(errorMessage(e)) } })`.
2. Scoped events: operations return the scopes they changed in the result (`result.changed: ChangeScope[]`) or call `ctx.emit(scope)`; the coordinator publishes them after the operation succeeds. Pick one and apply it everywhere. Recommended: `ctx.emit` buffering inside the context; the coordinator flushes at the end of the root operation, so a composite operation emits a coalesced set once.

## Naming and file layout

- Files camelCase: `fileOps.ts`, `folderOps.ts`, `clipboardOps.ts`, `tagTreeOps.ts`.
- Function names keep the existing names (`moveFileToFolder`, `renameFolder`, ...) so searches and the A7 tests map one to one. The UI-facing names are fixed in B5.

## Steps

1. Create the empty modules with the `OpDeps` type and the coordinator `run`.
2. Add one operation (the simplest: `updateFolderDescription`) end to end, including a unit test and the UI path through the old controller (via the temporary adapter), to prove the shape.
3. Review the shape with the owner before moving the rest.

## Acceptance

- The pilot operation works from the UI and from a test; lock, context, journal, and bus are exercised.

## Depends on

B1, B2, B3.
