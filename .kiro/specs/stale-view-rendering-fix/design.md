# Stale View Rendering Fix Bugfix Design

## Overview

After the Tag Explorer renders, the view is sometimes stale: legend colors are missing, file and folder icons are missing, and names from the previously opened folder stay on screen. The requirements investigation showed that the tree object (TreeRoot, TagNode, FileLeaf) is consistent. The defects are in the view layer, which reads, caches and refreshes data without protection against out-of-date results, with missing refresh triggers, and with errors that stop other rendering. One model-side gap exists: external file events that arrive during a plugin action are dropped.

The fix is small and targeted, and it does not change the tree model:

1. Make the per-folder file status load (legend color and pinned state) latest-wins, and reset it when the folder changes.
2. Make the explorer's refresh request independent of the main view's local counter.
3. Give the metadata panel a refresh trigger.
4. Refresh a re-shown tab on any change, not only on a tree version change.
5. Report read failures and rebuild state instead of swallowing them.
6. Replay external file events that were dropped during a plugin action.
7. Fall back to the nearest existing folder when the current one is gone, so no reactive effect throws.

Clauses 1.3 and 1.9 were found by reading code and must first be confirmed with a failing test (see Testing Strategy).

## Glossary

- **Bug_Condition (C)**: The input state in which the view layer shows data that does not belong to the current folder or item, or does not refresh, or stops rendering.
- **Property (P)**: The view shows only data for the current folder and item, refreshes when asked, and reports failures.
- **Preservation**: Behavior that must not change: navigation, legend and pin writes, serialized-tree cache reuse, debounce grouping, immediate external event handling when idle, sorting, layout restore, and the busy refusal.
- **MainView.svelte** (`src/svelte-components/MainView.svelte`): Shows the sub-folders and files of `currentPath`. Holds `fileButtonColors`, `filePinnedStatuses`, `loadFileData()`, `recomputeMainView()` and the `refreshKey` prop.
- **MetadataView.svelte** (`src/svelte-components/MetadataView.svelte`): Shows metadata of the focused item. Reads it with `model.getrightSidebarData(...)` in a derived value.
- **TagExplorer.svelte** (`src/svelte-components/TagExplorer.svelte`): Parent of the three panels. Holds `mainViewRefreshKey` and `refreshCurrentNode()`.
- **TagExplorerView** (`src/main.ts`): The Obsidian view. `onViewBecameActive()` refreshes only when `currentTreeVersion` differs from the backend tree version.
- **broadcastTreeUpdate**: Plugin method that sends the serialized tree and version to visible views.
- **Inconsistency flag**: Shared flag (`getInconsistencyFlag`) set while a plugin action runs. Orchestrator external-sync handlers (`syncExternalFileCreation` and related) return early while it is set.
- **Load generation**: A counter incremented for each file status load. A load result is applied only if its generation is still the latest.

## Bug Details

### Bug Condition

The bug manifests when the view layer processes a navigation, refresh, tree change, tab show, read failure, rebuild, or external file event under one of the following conditions: a status load is still running or was superseded, the explorer's counter equals the main view's local counter, the metadata panel's input did not change identity, a hidden tab missed a metadata-only change, a note read fails, a rebuild fails or is running, an external event arrives during an action, or the current folder was removed.

**Formal Specification:**
```
FUNCTION isBugCondition(X)
  INPUT: X of type ViewEvent  // navigation | refresh | treeChange | tabShow | readFailure
                              // | rebuild | externalFileEvent | folderRemoved
  OUTPUT: boolean

  RETURN
     (X.kind IN {navigation, refresh} AND statusLoadPending(X.view))                       // 1.1
  OR (X.kind IN {navigation, refresh} AND olderLoadFinishesAfterNewer(X.view))             // 1.2
  OR (X.kind = refresh AND X.explorerKey = mainView.localKey AND NOT mainViewReread(X))    // 1.3
  OR (X.kind IN {treeChange, itemChanged} AND metadataPanelNotRefreshed(X))                // 1.4
  OR (X.kind = tabShow AND metadataOnlyChangeWhileHidden(X) AND X.treeVersion = tab.seenVersion) // 1.5
  OR (X.kind = readFailure AND NOT failureReported(X))                                     // 1.6
  OR (X.kind = rebuild AND (X.failed OR X.running) AND NOT viewsNotified(X))               // 1.7
  OR (X.kind = externalFileEvent AND inconsistencyFlag AND eventDropped(X))                // 1.8
  OR (X.kind = folderRemoved AND currentPathMissingInTree(X) AND reactiveEffectThrows(X))  // 1.9
END FUNCTION
```

### Examples

- **Stale statuses (1.1)**: The user opens folder B after folder A. For a short time `fileButtonColors` and `filePinnedStatuses` still hold folder A's values. Folder B's files have no entry and appear in neither the pinned nor the unpinned group. Expected: only B's statuses, and every file shown as unpinned until its status is known.
- **Overlapping loads (1.2)**: The user opens A, then B quickly. The load for A finishes after the load for B and overwrites the maps. Expected: A's result is ignored.
- **Swallowed refresh (1.3)**: The user cycles a pin, so MainView's `recomputeMainView()` does `refreshKey++` on its local copy of the prop (for example 0 to 1). The explorer's `refreshCurrentNode()` then sets `mainViewRefreshKey` to 1. The prop becomes 1, equal to the local value, so `mainViewData` is not re-derived. Expected: the folder is re-read.
- **Stale metadata (1.4)**: The user renames the selected folder. The metadata panel keeps the old name until another item is selected. Expected: the new name appears.
- **Hidden tab (1.5)**: A description changes while a second Tag Explorer tab is hidden. `getTreeVersion()` is unchanged, so `onViewBecameActive()` skips the refresh. Expected: the tab refreshes when shown.
- **Silent read failure (1.6)**: A note has invalid YAML. `getFileButtonColor` and `getFilePinnedStatus` return the neutral value with no log or notice. Expected: neutral state plus a log entry or notice.
- **Rebuild (1.7)**: `recomputeTree` throws. The views keep the old tree and are not told. During the rebuild they may show an empty or partial tree. Expected: busy indicator while running, previous tree plus error notice on failure.
- **Dropped event (1.8)**: A note is renamed on disk by sync while a plugin action runs. `syncExternalFile*` returns early and the event is lost. Expected: the event is applied after the action ends.
- **Removed folder (1.9)**: The folder shown in MainView is deleted. `mainViewData!.files` throws in the effect. Expected: MainView moves to the nearest existing parent and nothing throws.
- **Edge case**: A folder with no files. `loadFileData` must set empty maps and must not fail.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Open folder, back, forward and parent show correct sub-folders, files and names (3.1).
- Cycling a legend color or pin writes the change to the note or folder metadata and shows it (3.2).
- An unchanged tree reuses the serialized tree cache (3.3).
- A burst of note modifications is grouped by debounce and refreshes the views once (3.4).
- With no plugin action running, create, rename and delete are applied at once, and modify after the debounce (3.5).
- Sort order and tree view mode changes re-sort and re-display (3.6).
- Reload and layout restore restore the current path and the back and forward history (3.7).
- A second plugin action during a running one is refused with the busy message (3.8).

**Scope:**
All inputs for which `isBugCondition` is false are unaffected. This includes:
- Navigation and refresh when no status load is pending or superseded.
- Tree changes when the metadata panel already follows them.
- External file events when no plugin action is running.
- Folders that still exist.

## Hypothesized Root Cause

1. **Unguarded async load in MainView**: `loadFileData()` runs from an `$effect` for every change of `mainViewData.files`. It awaits `loadFileColors()` and then `loadFilePinnedStatuses()` and assigns whole maps. There is no generation check, so an older load can finish last (1.2). The maps are not cleared on folder change, so old values stay visible and new files have no entry (1.1). The two sequential awaits widen the stale window. Confirmed by reading code.
2. **Refresh counter mutated in a prop**: `recomputeMainView()` does `refreshKey++` on a prop with a default of 0. The local value and the explorer's `mainViewRefreshKey` can then reach the same number, so the derivation does not rerun (1.3). Hypothesis from reading code, to be confirmed by a test.
3. **No refresh trigger in MetadataView**: `getrightSidebarData` is called from a derived value whose inputs are the path, type and parent only. A rename or metadata edit does not change them (1.4).
4. **Version-only tab refresh**: `onViewBecameActive()` compares `currentTreeVersion` to `getTreeVersion()`. Metadata-only changes do not bump the tree version, so a hidden tab is not refreshed (1.5).
5. **Swallowed errors, no boundary**: `getFileButtonColor` and `getFilePinnedStatus` have `catch` blocks returning neutral values with no log. `recomputeTree` failure is not broadcast. The effect reads `mainViewData!.files`, which throws when `getmainViewData` returns null or throws for a missing folder, and a throwing effect can stop other rendering such as icons (1.6, 1.7, 1.9). The throw mechanism is to be confirmed by a test.
6. **Events dropped by design during actions**: the orchestrator sync handlers return early when the inconsistency flag is set, and nothing records the event for replay (1.8).

## Correctness Properties

Property 1: Bug Condition - Views show current, refreshed and reported state

_For any_ view event where the bug condition holds (isBugCondition returns true), the fixed view layer SHALL show only statuses and metadata that belong to the current folder and item, SHALL place every file in the pinned or unpinned group, SHALL ignore results of superseded loads, SHALL re-read the current folder when the explorer asks, SHALL refresh the metadata panel and re-shown tabs after a change, SHALL report read and rebuild failures while showing a neutral or previous consistent state, SHALL apply external events dropped during an action after the action ends, and SHALL move to the nearest existing folder when the current one is gone without any reactive effect throwing.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9**

Property 2: Preservation - Unaffected behavior is unchanged

_For any_ input where the bug condition does NOT hold (isBugCondition returns false), the fixed code SHALL produce the same result as the original code, preserving navigation, legend and pin writes, serialized-tree cache reuse, debounce grouping, immediate external event handling when idle, sorting and tree view mode, layout restore, and the busy refusal of a second action.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8**

## Fix Implementation

### Changes Required

Assuming the root cause analysis is correct:

**File**: `src/svelte-components/MainView.svelte`

**Functions**: `loadFileColors`, `loadFilePinnedStatuses`, `loadFileData`, the `$effect` that calls it, `recomputeMainView`, `getFileButtonColor`, `getFilePinnedStatus`, `mainViewData`

**Specific Changes**:
1. **Latest-wins load (1.2, 2.2)**: Add a non-reactive `loadGeneration` counter. `loadFileData` captures `const gen = ++loadGeneration`, loads colors and pinned statuses together (`Promise.all`), and assigns both maps only if `gen === loadGeneration`.
2. **Reset on change (1.1, 2.1)**: When `mainViewData` changes, clear both maps synchronously before starting the load. Where the template reads `filePinnedStatuses[path]`, treat a missing value as `false` so each file lands in the unpinned group until known. Key the maps by `currentPath` as well, or clear them, so values of another folder are never read.
3. **Own refresh counter (1.3, 2.3)**: Stop mutating the `refreshKey` prop. Keep a local `localRefresh = $state(0)`; `recomputeMainView()` increments it, and `mainViewData` reads both `refreshKey` and `localRefresh`. A change in either re-derives, so equal numbers cannot swallow a refresh.
4. **Report failures (1.6, 2.6)**: In the two `catch` blocks, call `logger` (and a rate-limited `notifyError` or one notice per load) with the file path, then return the neutral value.
5. **Guard missing folder (1.9, 2.9)**: Make `mainViewData` safe when the folder is missing. Compute the nearest existing ancestor of `currentPath` in the model, and navigate to it (through the existing `onUpdate` path with history handling). Replace `mainViewData!.files` in the effect with a null-safe read (`mainViewData?.files ?? []`). Wrap the effect body in a try/catch that logs, so one failure cannot stop other effects.

**File**: `src/svelte-components/MetadataView.svelte`, `src/svelte-components/TagExplorer.svelte`

**Specific Changes**:
1. **Refresh trigger (1.4, 2.4)**: Add a `refreshKey` prop to MetadataView. TagExplorer passes a counter that increments on every tree update (`updateTree`) and every `refreshCurrentNode()`. The derived read of `getrightSidebarData` includes `void refreshKey`.
2. **Missing item**: If the focused item no longer exists, fall back to the Home view for folders and an empty state for files instead of throwing.

**File**: `src/main.ts`

**Functions**: `onViewBecameActive`, `broadcastTreeUpdate`, `recomputeTreeFromSettings` call site

**Specific Changes**:
1. **Tab refresh (1.5, 2.5)**: Add a `dirtyWhileHidden` marker per view, set by `broadcastTreeUpdate` for views that are not visible, and a plugin-wide `changeStamp` incremented on every metadata change. `onViewBecameActive` refreshes when the version differs, or the marker is set, or the view's stamp differs. The marker is cleared after the refresh.
2. **Rebuild state (1.7, 2.7)**: Add a `rebuildState` (`idle`, `running`, `failed`) that views can read. `TagExplorerView` passes it to the component so it shows a busy indicator during the rebuild and keeps the previous tree during failure. On failure, call `notifyError` and broadcast the state. The tree is replaced only after the rebuild succeeded (build into a new object, then swap), so a half-built tree is never shown.

**File**: `src/orchestrator.ts` (and the plugin event listener)

**Functions**: `syncExternalFileCreation` and the sibling rename, modify and delete handlers; the point where the inconsistency flag is cleared

**Specific Changes**:
1. **Replay queue (1.8, 2.8)**: When a handler sees the inconsistency flag set, store the event in a small pending list (deduplicated by path and kind) instead of dropping it. When the action ends and the flag is cleared, replay the list in order through the same handlers, then broadcast once. Events caused by the plugin's own writes must not be replayed twice. Mark them with the same path-based ignore used today, or replay only events whose resulting vault state differs from the tree.
2. **Scope**: This is a replay of dropped events only. A queue for user actions stays a separate decision (3.8).

## Testing Strategy

### Validation Approach

First surface counterexamples on the unfixed code to confirm or refute the root causes, then verify the fix and preservation. Svelte component tests use the existing test setup; model and orchestrator tests use the existing vitest setup.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples before the fix. If a hypothesis is refuted, re-hypothesize.

**Test Plan**: Mount MainView and MetadataView with a fake model and controller whose async reads can be resolved manually. Drive navigation and refresh events and assert on rendered state. Run on the unfixed code.

**Test Cases**:
1. **Overlapping loads**: Navigate A then B, resolve B's reads, then A's. Assert B's colors are shown (will fail on unfixed code).
2. **Pending load**: Navigate A to B and assert that no A status is shown before B's reads resolve, and that every B file is in a group (will fail on unfixed code).
3. **Equal counters**: Cycle a pin (local `refreshKey++`), then make the explorer set the same number. Assert `getmainViewData` is called again (will fail on unfixed code, confirms 1.3).
4. **Metadata rename**: Change the name in the model and bump the tree. Assert the panel shows the new name (will fail on unfixed code).
5. **Hidden tab**: Change a description while the tab is hidden, then show it. Assert the tab re-reads (will fail on unfixed code).
6. **Removed folder**: Delete the shown folder from the model. Assert no error is thrown by an effect and the view moves to the parent (will fail on unfixed code, confirms 1.9).
7. **Dropped event**: Set the inconsistency flag, send a rename event, clear the flag. Assert the tree reflects the rename (will fail on unfixed code).
8. **Read failure**: Make the read reject. Assert a log entry or notice exists (will fail on unfixed code).

**Expected Counterexamples**:
- Older load result overwrites the newer one; pinned and unpinned groups miss files.
- Re-derivation does not occur when the counters are equal.
- Metadata panel keeps the old name; hidden tab keeps the old data; the effect throws for a missing folder.
- Possible causes: missing generation check, mutated prop, missing refresh input, version-only comparison, early return in sync handlers.

### Fix Checking

**Goal**: For all inputs where the bug condition holds, the fixed code produces the expected behavior.

**Pseudocode:**
```
FOR ALL X WHERE isBugCondition(X) DO
  result := viewLayer_fixed(X)
  ASSERT expectedBehavior(result)
END FOR
```

where `expectedBehavior` asserts: displayed statuses and metadata belong to the current folder and item; every file is in exactly one group; the latest load wins; a refresh request re-reads; failures are reported; no effect throws; dropped events are applied after the action.

### Preservation Checking

**Goal**: For all inputs where the bug condition does not hold, the fixed code produces the same result as the original code.

**Pseudocode:**
```
FOR ALL X WHERE NOT isBugCondition(X) DO
  ASSERT viewLayer_original(X) = viewLayer_fixed(X)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking, because it generates many navigation and refresh sequences, catches edge cases that hand-written cases miss, and gives strong evidence that behavior is unchanged for non-buggy inputs.

**Test Plan**: Observe behavior on the unfixed code first for navigation, writes, caching and event handling, then write tests that capture it.

**Test Cases**:
1. **Navigation preservation**: Random sequences of open, back, forward and parent give the same shown folders and names (3.1, 3.7).
2. **Write preservation**: Legend and pin cycles write the same metadata and show it (3.2).
3. **Cache preservation**: Repeated serialization of an unchanged tree returns the cached object (3.3).
4. **Debounce and idle events**: A burst of modifies refreshes once; create, rename and delete apply at once when no action runs (3.4, 3.5).
5. **Sort and busy**: Sort changes re-display; a second action during a running one gets the busy refusal (3.6, 3.8).

### Unit Tests

- `loadFileData` generation guard: superseded result ignored, latest applied.
- Maps cleared on folder change; missing status treated as unpinned.
- `recomputeMainView` plus explorer key re-derives for equal numbers.
- Failure logging in `getFileButtonColor` and `getFilePinnedStatus`.
- Nearest-existing-folder helper for missing paths, including the root.
- Pending event list: deduplication, order, replay after the flag clears.

### Property-Based Tests

- Random interleavings of navigation and load completion order: the displayed statuses always equal the statuses of the last navigated folder.
- Random refresh counter sequences from both sources: every request causes a re-read.
- Random event sequences with the flag set and cleared: the final tree equals the tree built from the final vault state.
- Random non-buggy navigation and write sequences: results equal the original code.

### Integration Tests

- Full flow: open folders quickly, cycle pins and legends, and check icons, colors and names after each step.
- Two tabs: change a description in one while the other is hidden, then show the second.
- Rebuild failure: the previous tree stays, an error notice is shown, and the busy indicator ends.
- External sync during a plugin action: the tree matches the vault after the action.
- Delete the shown folder: the view moves to the nearest parent and icons keep rendering.
