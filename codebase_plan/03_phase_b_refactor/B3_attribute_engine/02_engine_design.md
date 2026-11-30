# B3-02 Engine design

## Goal

One service performs every attribute operation for every kind and target, with the lock, context, journal, and bus handled once.

## API

```ts
export interface AttributeService {
	add(ctx, d: AttributeDescriptor, target: Target, arg?: string): Promise<Result>;
	remove(ctx, d, target, arg?): Promise<Result>;
	cycle(ctx, d, target): Promise<Result<{ value?: string }>>;
	lock(ctx, d, target, arg?): Promise<Result>;
	unlock(ctx, d, target, arg?): Promise<Result>;
	read(d, target): AttributeStatus;                 // sync, from snapshot or folder cache (feeds TreeQueries)
}
type Target = { type: 'file'; filePath: string; tagPath: string } | { type: 'folder'; tagPath: string };
```

The `UiApi` (B5) exposes thin calls such as `attributes.pinned.cycle(target)`, which wrap `orchestrator.run(...)` so the lock and context are applied once.

## Structure

```
operations/
  attributeService.ts      dispatch, shared guards, error mapping, journal and bus calls   (~150 lines)
  attributeFile.ts         file side: list-of-strings logic, 🏠 and 🔒 entries              (~150 lines)
  attributeFolder.ts       folder side: JSON object logic                                   (~150 lines)
  attributeDescriptors.ts  the descriptors (data)                                           (~100 lines)
```

## Shared flow (replaces the template copied 35 times)

1. `ctx` supplied by the orchestrator (the lock turn is already taken).
2. Resolve the target: `FileLeaf` and `TFile` (file) or `TagNode` (folder); return the descriptor's `notFound` error otherwise.
3. Read current state: file side inside the same `processFrontMatter` callback that writes (atomic read-modify-write; the cycle methods already do this in `cyclePinnedOfFile`); folder side from the store cache.
4. Apply the operation to a local copy: the descriptor-driven function (add, remove, cycle with the descriptor's list, lock, unlock), including refusal checks (already present, locked).
5. Write: file side `processFrontMatter` (single call); folder side `store.update(...)` with `modified` refreshed.
6. `journal.record(ctx, ...)` with `before` and `after`.
7. Update the `FileLeaf` attribute snapshot (B2-02) or the folder cache.
8. `bus.emit({ kind: 'file', path })` or `{ kind: 'node', path }`.
9. Return `ok()` or `fail(message)`; no `try/catch` in each method: the orchestrator's `run` wrapper turns exceptions into `fail(...)` plus a logged error.

## File side logic

- Value: `string[]`. Owned entry `🏠/<tagPath>`; locked entry `🔒/ <tagPath>`.
- `add`: refuse if the owned or locked entry exists; push the owned entry.
- `remove`: remove the owned entry (and handle the locked entry according to the preserved behavior).
- `cycle` (pinned, bookmark): toggle the owned entry unless the locked entry exists (refuse with the locked message).
- `cycle` (legend): move to the next color in the descriptor's list; wrap; `""` means no color; write the key for the new color and remove the old one (preserve the exact semantics from `cycleLegendOfFile`).
- `lock`: replace owned with locked; `unlock`: replace locked with owned.
- Use `toStringList` for reading the stored value.

## Folder side logic

- Legend: `SelfLegend: { legend, locked }`; refuse changes when `locked`; lock and unlock set `locked` (and preserve the quirk until decided).
- Pinned: `Pinned: { pinned, locked }`.
- Bookmark: `Bookmarked: boolean`.
- Always set `modified` to `new Date().toISOString()` on write.
- Use `store.update(tagPath, patch, 'replace' | 'add')` with the same semantics as the old `metadataAddNewProperty` and `metadataReplaceExistingProperty` (A5-01).

## Tests

- The A7-03 table runs against `AttributeService` through a thin adapter that maps the old method names to `{ kind, target, op }`. The table must pass unchanged.
- New tests: ctx with a spy journal; the bus receives the right scope; a thrown exception from the store becomes `fail(...)` and releases the lock (via `OperationLock` tests).

## Acceptance

- Engine and descriptors compile; the table passes; no `any`.

## Depends on

B3-01, B1-02, B1-03, B2-03, A5.
