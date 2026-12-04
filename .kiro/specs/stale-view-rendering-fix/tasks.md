# Implementation Plan

- [x] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - Stale, unrefreshed and unreported view state
  - **CRITICAL**: This test MUST FAIL on unfixed code - failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior - it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate the bugs exist and confirm or refute the hypotheses for 1.3 and 1.9
  - **Scoped PBT Approach**: Scope each property to the concrete failing case, using fakes whose async reads can be resolved manually
  - Mount MainView and MetadataView with a fake model and controller; use the existing vitest and Svelte test setup
  - Overlapping loads (1.2): navigate A then B, resolve B's reads, then A's; assert B's colors and pins are shown
  - Pending load (1.1): navigate A to B; assert no A status is shown before B's reads resolve and every B file is in the pinned or unpinned group
  - Equal counters (1.3): cycle a pin (local `refreshKey++`), then set the explorer key to the same number; assert `getmainViewData` is called again
  - Metadata rename (1.4): rename the selected item in the model and bump the tree; assert the panel shows the new name
  - Hidden tab (1.5): change a description while the tab is hidden, then show it; assert the tab re-reads
  - Read failure (1.6): make the color and pin reads reject; assert a log entry or notice exists and the neutral value is shown
  - Rebuild (1.7): make `recomputeTree` throw and run it; assert views are told, the previous tree is kept and an error notice is shown
  - Dropped event (1.8): set the inconsistency flag, send a rename event, clear the flag; assert the tree reflects the rename
  - Removed folder (1.9): delete the shown folder from the model; assert no effect throws and the view moves to the nearest existing parent
  - Bug condition: isBugCondition(X) from design (clauses 1.1 to 1.9)
  - Expected behavior: expectedBehavior from design (clauses 2.1 to 2.9)
  - Run tests on UNFIXED code
  - **EXPECTED OUTCOME**: Tests FAIL (this is correct - it proves the bugs exist)
  - Document counterexamples found (for example "older load for A overwrites the maps of B", "no re-read when both counters equal 1")
  - Mark task complete when tests are written, run, and failures are documented
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Unaffected behavior is unchanged
  - **IMPORTANT**: Follow observation-first methodology
  - Observe on UNFIXED code: open, back, forward and parent sequences show the expected sub-folders, files and names
  - Observe on UNFIXED code: legend and pin cycles write the same note or folder metadata and show it
  - Observe on UNFIXED code: serializing an unchanged tree returns the cached object
  - Observe on UNFIXED code: a burst of modifies refreshes once; create, rename and delete apply at once when no action runs
  - Observe on UNFIXED code: sort order and tree view mode changes re-sort and re-display; a second action during a running one gets the busy refusal
  - Observe on UNFIXED code: restoring the layout restores the current path and the back and forward history
  - Write property-based tests (fast-check, if already available, otherwise the existing vitest generators) over random non-buggy navigation, write and event sequences asserting the observed results (inputs where isBugCondition is false)
  - Run tests on UNFIXED code
  - **EXPECTED OUTCOME**: Tests PASS (this confirms the baseline behavior to preserve)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

- [x] 3. Fix for stale view rendering

  - [x] 3.1 Fix MainView status loading, refresh counter, error reporting and missing folder guard
    - In `src/svelte-components/MainView.svelte`, add a non-reactive `loadGeneration`; `loadFileData` captures `gen = ++loadGeneration`, loads colors and pins with `Promise.all`, and assigns both maps only if `gen === loadGeneration`
    - Clear both maps synchronously when `mainViewData` changes; treat a missing pinned value as `false`
    - Add `localRefresh = $state(0)`; `recomputeMainView()` increments it instead of mutating the `refreshKey` prop; `mainViewData` reads both
    - Log failures (with file path) in `getFileButtonColor` and `getFilePinnedStatus`, with at most one notice per load, and return the neutral value
    - Compute the nearest existing ancestor of `currentPath` (helper, handles the root) and navigate to it through the existing `onUpdate` path; use `mainViewData?.files ?? []` and wrap the effect body in try/catch with logging
    - _Bug_Condition: isBugCondition(X) where X.kind IN {navigation, refresh, readFailure, folderRemoved} (1.1, 1.2, 1.3, 1.6, 1.9)_
    - _Expected_Behavior: expectedBehavior(result) from design (2.1, 2.2, 2.3, 2.6, 2.9)_
    - _Preservation: navigation, legend and pin writes, sort and layout restore from Preservation Requirements (3.1, 3.2, 3.6, 3.7)_
    - _Requirements: 1.1, 1.2, 1.3, 1.6, 1.9, 2.1, 2.2, 2.3, 2.6, 2.9, 3.1, 3.2, 3.6, 3.7_

  - [x] 3.2 Add the metadata panel refresh trigger
    - In `src/svelte-components/MetadataView.svelte`, add a `refreshKey` prop and read it (`void refreshKey`) in the derived `getrightSidebarData` call
    - In `src/svelte-components/TagExplorer.svelte`, pass a counter that increments in `updateTree` and `refreshCurrentNode()`
    - If the focused item no longer exists, show the Home view for folders and an empty state for files instead of throwing
    - _Bug_Condition: isBugCondition(X) where X.kind IN {treeChange, itemChanged} and metadataPanelNotRefreshed(X) (1.4)_
    - _Expected_Behavior: expectedBehavior(result) from design (2.4)_
    - _Preservation: Preservation Requirements from design (3.1, 3.6)_
    - _Requirements: 1.4, 2.4, 3.1, 3.6_

  - [x] 3.3 Refresh re-shown tabs and report rebuild state
    - In `src/main.ts`, add a per-view `dirtyWhileHidden` marker set by `broadcastTreeUpdate` for non-visible views, and a plugin-wide `changeStamp` incremented on every metadata change
    - `onViewBecameActive` refreshes when the tree version differs, the marker is set, or the view's stamp differs; clear the marker after refreshing
    - Add `rebuildState` (`idle`, `running`, `failed`) and pass it to the explorer component; show a busy indicator while running; on failure call `notifyError`, keep the previous tree and broadcast the state
    - Build the new tree into a new object and swap it only after success, so a half-built tree is never shown
    - Keep the serialized-tree cache reuse for unchanged trees
    - _Bug_Condition: isBugCondition(X) where X.kind IN {tabShow, rebuild} (1.5, 1.7)_
    - _Expected_Behavior: expectedBehavior(result) from design (2.5, 2.7)_
    - _Preservation: serialized-tree cache reuse and debounce grouping from Preservation Requirements (3.3, 3.4)_
    - _Requirements: 1.5, 1.7, 2.5, 2.7, 3.3, 3.4_

  - [x] 3.4 Replay external file events dropped during a plugin action
    - In `src/orchestrator.ts`, make `syncExternalFileCreation` and the rename, modify and delete handlers store the event in a pending list (deduplicated by path and kind) when the inconsistency flag is set, instead of returning early
    - When the action ends and the flag is cleared, replay the list in order through the same handlers and broadcast once
    - Do not replay events caused by the plugin's own writes (reuse the existing path-based ignore, or replay only events whose vault state differs from the tree)
    - Do not add a queue for user actions; the busy refusal stays
    - _Bug_Condition: isBugCondition(X) where X.kind = externalFileEvent and inconsistencyFlag and eventDropped(X) (1.8)_
    - _Expected_Behavior: expectedBehavior(result) from design (2.8)_
    - _Preservation: immediate handling when idle, debounce grouping and busy refusal from Preservation Requirements (3.4, 3.5, 3.8)_
    - _Requirements: 1.8, 2.8, 3.4, 3.5, 3.8_

  - [x] 3.5 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Views show current, refreshed and reported state
    - **IMPORTANT**: Re-run the SAME tests from task 1 - do NOT write new tests
    - The tests from task 1 encode the expected behavior
    - When these tests pass, they confirm the expected behavior is satisfied
    - Run the bug condition exploration tests from step 1
    - **EXPECTED OUTCOME**: Tests PASS (confirms the bugs are fixed)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9_

  - [x] 3.6 Verify preservation tests still pass
    - **Property 2: Preservation** - Unaffected behavior is unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 2 - do NOT write new tests
    - Run the preservation property tests from step 2
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions)
    - Confirm all tests still pass after the fix (no regressions)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

- [x] 4. Checkpoint - Ensure all tests pass
  - Run the full test suite and the production build
  - Ensure all tests pass, ask the user if questions arise.
