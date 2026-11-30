# B1 Composition root, queue, context: overview

## Goal

Replace the hand-synchronized lock flag, the plugin-class imports, and the nullable public service fields with:

- a single composition root (`createServices`) that builds every service once and hands each class only what it needs;
- an `OperationLock` that serializes mutations (a queue, not a rejected flag) and exposes its state as a subscription;
- an `OperationContext` with a `batchId`, replacing the `owner` boolean, with a `Journal` hook for the future rollback feature;
- a `TreeSynchronizer` that owns the external-change handlers (moved out of the orchestrator) and replays events that arrived during a plugin operation.

## Owner context

- Point 6: the orchestrator is the single individual in charge; windows wait synchronously for responses. The queue makes that literal.
- Point 8: the flag must be synced in both places; implemented as one lock plus a UI adapter.
- Point 13: `owner` is for rollback batching; implemented as `batchId` and `parent`.

## Findings addressed

- About 60 copies of the manual lock protocol; a missed release locks the UI (state and lock file).
- Operations rejected with "Inconsistency flag is true" instead of waiting.
- External edits dropped while the flag is held.
- Reads take the lock and return empty data while a write runs.
- Import cycles (`main`/`orchestrator`, `main`/`settings`, `main`/`eventlistener`/`orchestrator`).
- Public nullable `treeRoot`, `controller`, `model`.
- View registry and tree-version bookkeeping in the plugin class.

## Tasks

| # | Task |
|---|---|
| 01 | [Composition root and `PluginContext`](01_composition_root_and_plugin_context.md) |
| 02 | [`OperationLock` queue](02_operation_lock_queue.md) |
| 03 | [`OperationContext` and `Journal`](03_operation_context_and_journal.md) |
| 04 | [`TreeSynchronizer`](04_tree_synchronizer.md) |
| 05 | [Cycle check and CI guard](05_cycle_check_and_ci_guard.md) |

## Exit criteria

- `main.ts` is under about 120 lines and holds only lifecycle and command registration.
- No manual `setInconsistencyFlag` call remains; no `owner` parameter remains.
- A queued action runs after the previous one; an external edit during an action is applied afterwards.
- No import cycle (CI check).

## Depends on

Phase A complete, in particular A3 (promises) and A7 (tests).
