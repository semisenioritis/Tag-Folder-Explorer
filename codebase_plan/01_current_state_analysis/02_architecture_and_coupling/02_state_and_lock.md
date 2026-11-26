# State and lock

## The lock exists twice

- `TagFolderPlugin.tagExplorerInconsistentState` (a boolean in `main.ts`, with its doc comment describing the protocol: read the flag, set it, do the work, reset it before returning, to prevent race conditions).
- `inconsistencyFlag` in `store.ts` (a Svelte `writable(false)`), set by `Orchestrator.setInconsistencyFlag` through `queueMicrotask`, read by `TagExplorer.svelte` (lines 4 and 478) and `BottomStatusBar.svelte`.

The owner's explanation: the goal was to keep the flag synced in both places. The coupling (backend importing the plugin and the store) is an implementation error, not a requirement.

## The protocol and its failure modes

- Every orchestrator method repeats a guard and releases the flag manually before each `return`. About 60 copies.
- A missed release leaves the whole UI locked. Early `return`s and `throw`s are the risk.
- Operations that find the flag set return `{ success: false, error: "Inconsistency flag is true" }` instead of waiting.
- Reads take the lock too (`owner = true` default), so a read during a write returns empty data.
- The sync handlers (`syncExternalFile*`) return early if the flag is set: a real external edit that happens during a plugin operation is silently dropped.
- The flag also serves a second purpose: ignoring the plugin's own `vault` events (create, rename, modify, delete) that its edits trigger. The `metadataCache` can re-parse after the flag is already released, so this protection is timing-dependent.

## The `owner` parameter

- Meaning (owner's explanation): the first call from a user action is the owner. A call made by another controller function is not the owner. Purpose: keep track of which action chunks belong to one batch for the planned rollback register (undo and redo).
- Implementation: a boolean parameter on about 60 methods. `true` by default for writes and for most reads; `false` by default for a few reads (for example `readBookmarkStatusOfFolder`), and `owner: boolean = false` at `controllerInterface.ts:779`.
- Replacement: `OperationContext { batchId, parent }` ([B1-03](../../03_phase_b_refactor/B1_composition_root_queue_context/03_operation_context_and_journal.md)).

## Tree version in three places

- `TreeRoot.treeVersion` (incremented in `recomputeTree` and on invalidation).
- `plugin.getTreeVersion()` passes it through.
- Each `TagExplorerView.currentTreeVersion` stores its own copy to decide whether to refresh on `active-leaf-change`.

## Public nullable fields and construction order

- `plugin.treeRoot`, `plugin.controller`, `plugin.model` are `null` until `initializeTree()` runs after layout ready.
- `renderView()` passes `this.plugin.controller` and `this.plugin.model` to the component without a null check. `TagExplorer.svelte` throws `"model is not initialized"` if `model` is falsy (lines 43 to 45).
- `TreeRoot` constructor sets `rootTagNode = null as unknown as ITagNode` (about L118) because construction is two-phase (`static create`).
- `plugin.settings` is initialized to `DEFAULT_SETTINGS` itself; mutating it before `loadSettings` runs would mutate the shared default object.

## View tracking

- `TagFolderPlugin.activeViews: Set<TagExplorerView>` is the plugin's registry of views. `broadcastTreeUpdate` iterates it and calls `view.updateTree(...)` for visible views (`containerEl.isShown()`).
- This keeps view object references in the plugin. The scanner's stricter layer contains `no-view-references-in-plugin`. It did not fire in the local run; recheck in B1 when the registry moves.

## `onunload`

- Removes the body CSS class, nulls `treeRoot`, `controller`, `model`, logs "unloaded". Already-mounted Svelte components still hold the nulled references through props.
- Does not detach leaves of the view type. The Obsidian guideline is to not detach views in `onunload`, so this is acceptable.
