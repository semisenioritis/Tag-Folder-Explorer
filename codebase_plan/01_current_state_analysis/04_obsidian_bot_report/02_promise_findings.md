# Promise and async findings

All validated as real. Several are bugs, not only lint.

## Floating promises (`no-floating-promises`, 10)

| Location | What | Real effect |
|---|---|---|
| `main.ts:158` (`setState`) | `unmount(this.component)` | Svelte 5 `unmount()` returns `Promise<void>` (resolves after outro transitions). The next `mount()` can run before the old component is gone, giving a brief double mount |
| `main.ts:231` (`renderView`) | `unmount(this.component)` | Same |
| `main.ts:266` (`onClose`) | `unmount(this.component)` | A rejection becomes an unhandled rejection |
| `main.ts:350` | `shiftTagsFromBodyToMetadata(this.app, activeFile)` inside an `async` command callback, not awaited | Any throw inside is swallowed as an unhandled rejection; the user gets no Notice |
| `main.ts:360` | `this.activateTagExplorerView()` in the command callback (the ribbon callback near L335 has the same pattern) | A failure in `setViewState` is unhandled |
| `main.ts:409` | `w.revealLeaf(leaf)` (returns `Promise<void>` in the current typings) | Floating |
| `orchestrator.ts:203`, `207` | `syncExternalFileCreation(file)` and `syncExternalFileDelete(file)` inside `syncExternalFileRename` | **Ordering bug.** After the un-awaited call the code falls through to `invalidateCache()` and `broadcastTreeUpdate()`. Create and Delete contain awaits (e.g. `retrieveAllTagPaths`), so the broadcast can serialize the tree before the create or delete has mutated it. The UI shows stale data until the next event |
| `orchestrator.ts:265`, `269` | Same two calls inside `syncExternalFileModify` | Same |

`initializeTree` is awaited correctly in `onLayoutReady` and the `resolved` callback. `renderView` is synchronous, so `this.renderView()` in `setState` and `onOpen` is not a floating promise unless `renderView` becomes async to await `unmount` (which is the fix). The `async` callback passed to `onLayoutReady` (`main.ts:317`) could also trip `no-misused-promises` in a stricter configuration.

Fix:
- `await` the four sync calls.
- Make `renderView` async and `await unmount(...)`; make `setState` and `onClose` await it; `onOpen` awaits `renderView()`.
- `await shiftTagsFromBodyToMetadata(...)` wrapped in `try`/`catch` with a `Notice`.
- `void this.activateTagExplorerView()` with a `.catch`, or make the callback async and await.
- `await w.revealLeaf(leaf)`.

Tasks: [A3-01](../../02_phase_a_warnings_and_issues/A3_promise_correctness/01_await_sync_handlers.md), [A3-02](../../02_phase_a_warnings_and_issues/A3_promise_correctness/02_svelte_unmount_mount.md), [A3-03](../../02_phase_a_warnings_and_issues/A3_promise_correctness/03_commands_and_activate_view.md).

## Misused promises (12)

Locations (`orchestrator.ts`): 6752, 6773, 6823, 6851, 6936, 6957, 7025, 7048, 7115, 7138, 7203, 7227. All are `onConfirm: async (...) => {...}` passed to the modal config.

- `modals.ts` types `onConfirm: (inputValue?: string) => void` and invokes it synchronously inside `confirmBtn.onclick`: `this.config.onConfirm(value); this.close();`. The returned promise is dropped.
- Rejections become unhandled promise rejections with no Notice. Most orchestrator methods catch internally and return `{ success: false }`, but the `onConfirm` wrapper discards those results. The user sees nothing on failure and the modal closes immediately, even if the operation fails.
- Related bug: `triggerRenameModal` opens the modal and then calls `treeRoot.invalidateCache()` and `broadcastTreeUpdate()` (about L6785) before the user confirms. The rename happens later in the callback.
- Root cause: the orchestrator opens UI, and the callback type does not allow async work.

Fix: `onConfirm: (v?: string) => void | Promise<void>`; in `modals.ts`, `void Promise.resolve(this.config.onConfirm(value)).catch(...)` and show a `Notice`, close only after success. Longer-term: modals live in the UI layer and call `UiApi` (B4-05).

Tasks: [A3-04](../../02_phase_a_warnings_and_issues/A3_promise_correctness/04_modals_async_aware.md), [B4-05](../../03_phase_b_refactor/B4_structural_operations/05_modal_prompts_to_ui.md).

## Await of non-Promise (`await-thenable`, 9)

- `orchestrator.ts:1460, 1474, 2532, 2545, 2558, 2898, 2911, 2924` do `await this.readLegendStatusOfFolder(..., false)` (and the pinned and bookmark equivalents). Those readers are synchronous (`readLegendStatusOfFolder` at about L6455 is declared `{ legend: string; locked: boolean }`; `readPinnedStatusOfFolder` about 6519, and `readBookmarkStatusOfFolder`).
- `windows.ts:64` awaits `rightSplit.expand()`, which returns `void`.
- Runtime risk: none, but one extra microtask turn can shift timing slightly. Signals that the sync and async signatures disagree (the code was probably async once). `controllerInterface.ts:790` to 819 wrap them as plain values.
- Fix: remove the `await` (safe). Note `orchestrator.ts:7271` calls `leftSplit.expand()` without await and uses a 200 ms sleep instead.

Task: [A2-02](../../02_phase_a_warnings_and_issues/A2_mechanical_fixes/02_lint_rule_fixes.md).

## A design smell the bot did not flag

The read methods default to `owner = true`. They take the global lock to read, and return empty data if the lock is held. Every method repeats the manual guard and reset, about 60 times. Any missed reset leaves the whole UI locked. A scoped `OperationLock.run(fn)` with try/finally fixes this (B1-02), and reads that do not take the lock fix the empty-data case (deferred to B1/B2).
