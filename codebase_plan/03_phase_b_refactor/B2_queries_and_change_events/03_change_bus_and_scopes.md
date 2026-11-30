# B2-03 `ChangeBus` and scopes

## Goal

Replace the full-tree `broadcastTreeUpdate` with scoped change events so one section of the UI can refresh on its own.

## Current behavior

`plugin.broadcastTreeUpdate()` serializes the whole tree (`getSortedTree()`) and pushes it to every visible `TagExplorerView` (`view.updateTree(treeData, version)`), which calls `component.updateTreeData` and `component.refreshCurrentNode` (and a `refreshKey` counter). Hidden views refresh lazily on `active-leaf-change` by comparing versions.

## Design

```ts
export type ChangeScope =
	| { kind: 'tree' }                                 // structure changed broadly (recompute, settings)
	| { kind: 'node'; path: string }                    // a tag folder: children, files, or metadata changed
	| { kind: 'file'; path: string }                    // a note: attributes, name, or tags changed
	| { kind: 'lock'; state: LockState };               // optional: published by the lock instead

export interface ChangeBus {
	emit(scope: ChangeScope): void;
	subscribe(listener: (scope: ChangeScope, version: number) => void): () => void;
	readonly version: number;                           // increments on every emit
}
```

Rules:
- Operations call `bus.emit(...)` once at the end of a successful mutation, with the narrowest scope that covers the change. A move emits `node` for the source and for the destination, and one `tree` if the structure changed (new nodes).
- The synchronizer emits one coalesced event per batch.
- Emission is synchronous but listeners do light work: they mark sections dirty; the UI re-queries.
- The bus replaces: `plugin.broadcastTreeUpdate`, `plugin.getTreeVersion`, the `activeViews` set, `TreeRoot.treeVersion` pass-through to views, `view.updateTree`, and the `component.updateTreeData` and `refreshCurrentNode` exports.
- The tree's serialization cache is invalidated by the bus subscriber in `TreeRoot` for `tree` and `node` scopes (instead of every call site calling `invalidateCache()`).
- Hidden views: subscribe only while mounted; on becoming visible compare `bus.version` with the version they last rendered (the same lazy refresh as today, with a single source of the version).

## UI integration (see B7-01)

`TreeState` (runes) subscribes to the bus. For `tree` scope it re-queries `leftTree` and the current `mainView`. For `node` scope it re-queries `mainView` if the node is the current path or a child, and the part of the tree for that node; for `file` scope it patches the row. The Svelte components read `TreeState` fields; no `bind:this`, no exported functions, no `refreshKey`.

## Steps

1. Implement `ChangeBus` with unit tests (ordering, unsubscribe during emit, version increments).
2. Replace each `invalidateCache(); broadcastTreeUpdate();` pair in the old orchestrator code with `bus.emit(scope)` as methods move (B3, B4), starting with `{ kind: 'tree' }` to preserve behavior and narrowing the scope afterwards.
3. Provide helper `scopesForMove(src, dst)`, `scopesForRename(...)` in `app/changeScopes.ts` so each operation does not hand-build them.
4. Measure: a counter of UI re-queries in a test; changing a file's pin must not re-query the left tree.

## Acceptance

- Each operation emits at most a few scoped events; no operation calls a broadcast function.
- The plugin class has no view registry.

## Depends on

B1-01.
