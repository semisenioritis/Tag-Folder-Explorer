# Hotspots 3, 4, 5: facades, reads, lock

## 3. `ControllerInterface` is a 966-line pass-through

- Every method: `return await this.orchestrator.x(...)`.
- Header comment promises validation and error handling; none is present.
- `console.log("attempting to call orchestrator")` at L700; `owner` default is `true` almost everywhere and `false` at L779.
- Two options were considered: delete it (UI calls operation objects directly), or keep it as a thin validated façade. The owner's intent (one object, only what the UI needs) is kept as `UiApi` in [B5](../../03_phase_b_refactor/B5_ui_api/00_overview.md). Validation and `Result<T>` live in the operations layer.

## 4. Reads are split three ways

- `ModelInterface`: `getleftSidebarTree(sortFlag)`, `getmainViewData(currentPath, sortFlag)`, `getrightSidebarData(parentPath, type, path)`, `getDetailedViewData(currentPath, type, path)`, `getVaultName()`, `doesTagPathExist(path)`, `getTreeVersion()`.
- Status reads through `ControllerInterface`: `readLegendStatusOfFile`, `readPinnedStatusOfFile`, `readBookmarkStatusOfFile`, and folder variants. `MainView.svelte` calls these per item at about L446, 468, 509, 524.
- Row details through `model.getDetailedViewData` inside `{#await}` blocks (about 1256, 1311, 1374).
- Owner's reason for the split: to refresh only one UI section by calling one function. Kept as per-section methods in `TreeQueries`; the status reads are batched into the main-view data so there is no per-row async call; change events carry a scope.

## 5. Lock flag and view tracking

- See [02_state_and_lock.md](../02_architecture_and_coupling/02_state_and_lock.md) for the facts.
- Target: `OperationLock.run(fn)` (serial queue, try/finally), `ChangeBus` with scopes, `TreeState` owned by the UI layer, a UI adapter that mirrors lock state into a Svelte readable.
- A view registry (the `activeViews` set and `broadcastTreeUpdate`) moves out of the plugin class. If it must hold views, hold them behind an interface so `no-view-references-in-plugin` stays quiet.
