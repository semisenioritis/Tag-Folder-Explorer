# B1-02 `OperationLock` queue

## Goal

Replace the boolean "inconsistency flag" and its manual protocol with a serial queue that runs mutations one after another, guarantees release, and publishes its state.

## Current protocol (to remove)

```
if ((!this.getInconsistencyFlag() && owner) || !owner) {
    if (owner) { this.setInconsistencyFlag(true) }
    ... before every return: if (owner) { this.setInconsistencyFlag(false) } ...
} else { return { success: false, error: "Inconsistency flag is true" } }
```

About 60 copies. Problems: missed release locks the UI; second action is rejected; reads take the lock; external sync is dropped while locked; the flag is mirrored by hand into a Svelte store through `queueMicrotask`.

## Design

```ts
export interface OperationLock {
	run<T>(label: string, ctx: OperationContext | null, fn: (ctx: OperationContext) => Promise<T>): Promise<T>;
	readonly busy: boolean;
	subscribe(listener: (state: LockState) => void): () => void;   // for the UI adapter and the synchronizer
	whenIdle(): Promise<void>;                                     // synchronizer waits on this
}
interface LockState { busy: boolean; label: string | null; queued: number }
```

Behavior:
- **Serial:** a promise chain; each `run` starts when the previous finishes (success or failure).
- **Re-entrancy:** if `ctx` is supplied (a nested call from inside an operation), `run` does not queue; it executes immediately inside the owner's turn (this is the owner/non-owner distinction made explicit; B1-03).
- **Always released:** `try { return await fn(ctx) } finally { ... }`; a thrown error rejects that call's promise and the queue continues.
- **State publication:** `subscribe` is how the UI shows the busy state. Backend never imports `svelte/store`. The UI adapter `ui/lockStatus.ts` creates a Svelte `readable` from `subscribe` and replaces `store.ts` and the `queueMicrotask` workaround (the Svelte `state_unsafe_mutation` problem arises only if state is mutated during render; subscription updates from a promise continuation are outside render).
- **Reads do not take the lock.** They read the in-memory tree and the metadata cache (B2). A read during a write sees the state before or after the write, never an error and never empty data caused by the lock.
- **Timeouts:** an operation that exceeds a limit (for example 30 s) logs a warning (do not abandon it automatically; abandoning can corrupt).

## Steps

1. Implement `OperationLock` with unit tests: ordering, error does not break the queue, nested run does not deadlock, `whenIdle`, `subscribe` notifications, a thrown error in a listener does not break the lock.
2. Provide it through `createServices`.
3. Convert the orchestrator methods group by group (the orchestrator is dismantled in B3 and B4; do not hand-convert 60 methods if B3/B4 follow immediately: convert the methods that survive into the new modules as they move, and apply a thin adapter in the old orchestrator until then: `protected async guarded<T>(label, fn) { return this.lock.run(label, null, fn) }`). Keep the old flag in `setInconsistencyFlag` as a pass-through to `lock.busy` for the not-yet-moved methods, and delete it when the last method moves.
4. Replace `store.ts` and the `inconsistencyFlag` subscribers in `TagExplorer.svelte` (L4, L478) and `BottomStatusBar.svelte` with `lockStatus` from the UI adapter.
5. Remove "Inconsistency flag is true" rejection branches; the queue replaces them.

## Acceptance

- Two quick actions in the UI both complete, in order; neither is rejected.
- The status bar shows busy while an operation runs and idle afterwards, also after a failed operation.
- Unit tests for the lock pass.
- No `setInconsistencyFlag` / `getInconsistencyFlag` / `owner` remain after B4.

## Risks

- Deadlock when an operation awaits another top-level operation through the UI API. Rule: operations call each other only with the passed `ctx` (nested), never through `UiApi`. Enforce by code review and a lint rule restricting imports (`operations/*` must not import `app/uiApi`).
- User perceives a slow queue. Mitigation: the busy indicator and short operations.

## Depends on

B1-01.
