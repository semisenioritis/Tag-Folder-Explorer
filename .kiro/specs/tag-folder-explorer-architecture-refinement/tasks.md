# Implementation Plan: Tag Folder Explorer architecture refinement

## Overview

Implementation language: TypeScript (Svelte 5 for components), bundled with esbuild, tested with Vitest and `fast-check`. The plan in `codebase_plan/` gives the step-level detail for every task. Each sub-task names its plan file, for example `A0-01` is `codebase_plan/02_phase_a_warnings_and_issues/A0_harness_and_tooling/01_lint_and_format_pipeline.md`.

Phase order: A0 to A7 (run as A0, A1, A2, A3, A7, A4, A5, A6), then C0 to C9 (Phase C), then B1 to B8 (D-56, owner). Characterization tests (A7) run before the behavior-changing groups A4 and A5.

Execution order by task number: 1 to 10, then 20 and 21 (Phase C and its sign-off checkpoint), then 11 to 19. Task 20 keeps its number so the references in requirements.md, design.md and the dependency graph stay valid, and it sits right after task 10 so the file reads in execution order. Task 11 (B1) starts only after task 21 (owner sign-off of C9).

Rules for every task (Requirement 19.10 to 19.12):
- After each task, `npm run lint`, `npm run check`, `npm test` and `npm run build` pass, except where a task states a known warning.
- A task that changes behavior states the change and names the covering test or Manual_Checklist item.
- Each sub-phase overview in `codebase_plan/` records the lint finding count before and after.
- D-30 is decided (owner): the pull-tags command stays and is reimplemented so that it never writes the note body (task 7.9).
- D-31 is decided (owner, A5-03): a second trashed file with the same name replaces the older one. Open decisions keep their default behavior: D-32 (keep manifest version), D-33 (keep `display()`), D-34 (keep current Ctrl drag-and-drop quirk), D-37 (renaming a note into an excluded folder leaves it in the tree; record as a test, do not fix without the owner's go-ahead), D-40 (folder names stay ASCII-only, aligned with `checkIfTagIsValid`; widen `checkIfTagIsValid` and `checkFolderName` together only if the owner decides), D-41 (keep the current behavior for tag segments with a space, which `addChildNode` rewrites but callers look up by the typed name; record it as a test in A7-01 and A7-02; do not fix without the owner's go-ahead), D-49 (build the tree once at layout ready, see task 7.3), D-51 (paste skips items that no longer exist, pastes the rest and lists the skipped items; see task 7.5).
- A6-04 is skipped (owner): no release workflow in Phase A. A6-05 is done with the D-33 default. the ribbon icon and the command open a new tab every time. A4-07 was removed from the plan, so task 7.7 is a closed marker with no code change. D-54 is the default for applying a changed "Folders to skip in tree" (task 7.8). D-53 is decided (owner, A4-08 review): an entry matches the folder itself and paths that start with the entry followed by `/`, not mere prefixes (task 7.8).
- D-38 and D-39 are decided: names are checked, never cleaned. An unsafe name is refused before anything is touched, the dialog stays open and a notice lists the disallowed characters.
- D-17 is decided: the lock-related code (including variables that look unused) is a backend feature for a future UI. Do not delete, rename, annotate or refactor the unused variables and the unenforced lock checks. The lock code is fixed, not deleted: A4-12 and A4-17 change what it does (tasks 7.17 and 7.22). The lock user interface is still not built. About 15 resulting `no-unused-vars` findings in `orchestrator.ts` are documented exceptions, and `noUnusedLocals` stays off until the lock refinement. See `docs/lock-design.md`.
- D-42 to D-48 are decided (D-35 is superseded by D-42): the folder legend set, clear, lock and unlock really write (A4-12); a note holds one legend color per tag path (A4-13); the locked-legend message names the tag path (A4-14); `modified` is set in one place, the write layer (A4-15); the status readers do not take the flag (A4-16); lock and unlock are checked state transitions (A4-17, D-48). The D-47 quirks stay as current behavior and have no task: a bookmark remove on an unbookmarked folder returns "already false", and empty lists stay in a note's YAML. The A7-03 table changes only through A4-12 to A4-17 (Req 5.12).
- D-56 and D-57 are decided (owner): Phase C (task 20) runs after Phase A and before Phase B, and it is visual only: colors, surfaces, icons, layout, states, motion and wording, with no change to behavior, stored data, `UiApi` or controller surface, the plugin `id`, command IDs or stored legend color names. A script edit is limited to presentation wiring and is listed under "Script touch". D-58 (three tiers, `--tf-*` tokens on `.tag-folder-explorer`), D-59 (icons through `setIcon`), D-60 (legend colors from `--color-*`), D-62 (tag folders carry the accent, notes are neutral), D-64 (native dialogs, `mod-cta`, `mod-warning`, optional `destructive` flag), D-71 (tooltips through `setTooltip`) and D-72 (`npm run check:ui`) are defaults. D-61 (two-row toolbar), D-70 (keep the existing Raindrop button as it is; C6-04 skipped; `check:ui` allows it through `ALLOWED`), D-63 (compact flat metadata header), D-65 (the word "file" stays, never "note"), D-66 (no screenshots committed; captures stay local and git-ignored under `docs/ui/`), D-67 (theme matrix: Default light and dark, Minimal, Things and Catppuccin), D-68 (status line shows Ready or Working only) and D-69 (path segments are clickable as a trial, in its own commit so it can be reverted alone) are decided (owner). No Phase C item is open.
- D-55 is the default for folder metadata that the caller cannot wait for (task 8.2): `new TagNode(...)` and `removeChildNode` are synchronous, so the `FolderMetaStore` registers or removes the entry in memory at once and writes the file in the background (`createStaged`, `removeStaged`, `whenIdle`). A failed background write is logged, and a failed create is taken out of memory again. Every awaited write changes memory only after the file write succeeded.

## Tasks

- [ ] 1. A0: Harness and tooling
  - [x] 1.1 Set up the lint and format pipeline (A0-01)
    - Add ESLint 10 flat config with `eslint-plugin-obsidianmd` and type-aware rules to reproduce the review findings
    - Add Prettier with tab indentation; add `lint` and `format` scripts
    - Do not run Prettier on `orchestrator.ts` (D-29)
    - _Requirements: 1.1, 1.2, 1.4, 3.13_

  - [x] 1.2 Clean up dependencies (A0-02)
    - Remove unused packages from `package.json`; replace `builtin-modules`; pin `obsidian` to an explicit version
    - _Requirements: 1.7, 1.8_

  - [x] 1.3 Update tsconfig and build scripts (A0-03)
    - Enable `strict`; add `check` (tsc plus `svelte-check`), `test` and `build` scripts
    - `noUnusedLocals` stays off per D-17; `tsconfig.json` must not enable it until the lock refinement
    - Remove `.eslintrc` and `.eslintignore`
    - _Requirements: 1.1, 1.3, 1.5, 1.6_

  - [x] 1.4 Clean up the repository (A0-04)
    - Stop tracking `dist/manifest.json`, `dist/styles.css`, `mainold.ts.txt` and other build artifacts
    - Keep the rollback register samples under `docs/`; update `.gitignore`
    - _Requirements: 1.9, 1.10, 19.4_

  - [ ] 1.5 Add the Vitest test harness (A0-05)
    - Add `vitest.config.ts` with an alias to a hand-written `obsidian` mock in `src/__mocks__/obsidian.ts`
    - Add one passing smoke test; add `fast-check`
    - _Requirements: 1.11, 1.12_

- [ ] 2. A1: Shared types
  - [ ] 2.1 Create the `src/types/` module layout (A1-01)
    - Add `frontmatter.ts`, `folderMetadata.ts`, `result.ts`, `clipboard.ts`, `nav.ts`, `obsidianShims.ts` and an index
    - _Requirements: 2.1_

  - [ ] 2.2 Type the `processFrontMatter` callbacks (A1-02)
    - Type every callback parameter as `Frontmatter`; add `toStringList(unknown)`
    - _Requirements: 2.2, 2.9_

  - [ ] 2.3 Type folder metadata and JSON parsing (A1-03)
    - Implement `parseFolderMetadata(unknown)` and `serializeFolderMetadata`; use the exact key names found in `fileEditor.ts`
    - Preserve unknown keys on rewrite
    - _Requirements: 2.1, 2.3, 2.9_

  - [ ] 2.4 Introduce the `Result<T>` envelope (A1-04)
    - Add `ok` and `fail` helpers; replace `{ success, error?: any }` returns in mutations
    - _Requirements: 2.4, 2.9_

  - [ ] 2.5 Type `serializeTree` (A1-05)
    - Add a `SerializedTree` type and apply it to the output
    - _Requirements: 2.5_

  - [ ] 2.6 Add typed private-API shims (A1-06)
    - Implement typed accessors in `obsidianShims.ts`; route all private-API access through them
    - _Requirements: 2.6, 2.10_

  - [ ] 2.7 Type the Svelte declaration and `setState` (A1-07)
    - Replace the untyped module declaration; type `setState` parameters
    - _Requirements: 2.7_

  - [ ] 2.8 Type clipboard payloads (A1-08)
    - Add `ClipboardPayload` and the guard `isClipboardPayload`; use them at the read and write sites
    - Record any suppression comments in the A1 overview
    - _Requirements: 2.8, 2.10, 2.11, 2.12_

  - [ ]* 2.9 Write unit tests for the type guards and parsers
    - Cover `parseFolderMetadata`, `toStringList` and `isClipboardPayload` with valid, malformed and unknown-key inputs
    - _Requirements: 2.3, 2.8_

- [ ] 3. A2: Mechanical fixes
  - [ ] 3.1 Remove unused imports and variables (A2-01)
    - Keep the lock variables, `sourceTagNode`, `fileName`, `currLegendColor` and the `metadata` of the lock methods exactly as they are: no delete, rename or comment (D-17)
    - List the roughly 15 resulting findings as documented exceptions
    - `docs/lock-design.md` already exists (created in A2-01); leave `noUnusedLocals` off
    - _Requirements: 3.1, 3.2, 3.3, 1.5_

  - [ ] 3.2 Fix lint rule findings (A2-02)
    - Fix `no-useless-escape`, `no-useless-assignment`, `no-empty`, `no-prototype-builtins`, `await-thenable` and `require` findings
    - _Requirements: 3.4_

  - [ ] 3.3 Substitute Obsidian APIs (A2-03)
    - Use `activeDocument`, `activeWindow` timers, `instanceof`, `createEl` and `app.vault.configDir`
    - Change the command name to "Launch tag file explorer" and the view name to "Tag explorer"; keep the IDs unchanged
    - _Requirements: 3.5, 3.6, 3.7, 19.2, 19.8_

  - [ ] 3.4 Remove dead code and duplicates (A2-04)
    - Delete `writeToRollbackRegister`, the four `*Test` event handlers and commented-out code
    - Add a no-op `Journal` hook (the write-up `docs/rollback-design.md` is task 9.6, A6-06)
    - Keep one hash helper and one vault-path helper; use `import type` where needed
    - The file-name sanitisers collapsed here were removed later in A3-04, because names are checked and not cleaned (D-38, D-39)
    - _Requirements: 3.8, 3.9, 3.10, 3.12_

  - [ ] 3.5 Add the `logger` utility and remove `console` calls (A2-05)
    - Create `src/utils/logger.ts`; replace all direct `console` calls and debug logging
    - _Requirements: 3.11_

- [ ] 4. A3: Promise correctness and user feedback
  - [x] 4.1 Await the sync handlers (A3-01)
    - Make the synchronizer complete the tree update before the broadcast on rename and modify
    - Executed: the four calls are awaited and each branch returns right after; tests in `src/__tests__/syncHandlers.test.ts`
    - Finding D-37 (open): rename into an excluded folder leaves the note in the tree because the delete handler gets the new path; keep it unchanged and record it as a test
    - _Requirements: 4.1, 4.2_

  - [x] 4.2 Order Svelte unmount and mount (A3-02)
    - Await the previous unmount before mounting
    - Executed: `renderView` queues renders on a promise chain and a failed render does not block the next; `doRender` awaits `unmount()`, empties the container, then mounts; `onClose` sets a `closed` flag, waits for a running render, then awaits the unmount, and a render queued before close does not mount after it
    - Executed: `getState` falls back to the restored navigation state while no component exists, so a layout save between unmount and mount cannot write a blank state
    - Executed: `TagExplorerView` is exported from `main.ts` so it can be tested (4 of 8 tests fail on the old code, in `src/__tests__/viewMounting.test.ts`); task 17.8 moves it to its own file
    - `{ outro: false }` is not needed because Svelte 5 plays no outro unless `outro: true` is passed
    - _Requirements: 4.3_

  - [x] 4.3 Handle errors in commands and `activateTagExplorerView` (A3-03)
    - Executed: pull-tags command shows "Open a note first." with no active file, and "Could not move tags into properties." on a `false` result or a thrown error; success shows nothing; after A4-09 (task 7.9) this notice appears only when the note cannot be read or written, and an unusable tag no longer causes it
    - Executed: command and ribbon call `openTagExplorer()` (`void`, `try/catch`), which shows "Could not open the tag explorer." on failure; `activateTagExplorerView` awaits `revealLeaf`
    - Executed: `initializeTreeSafely()` wraps tree building on both startup paths (layout ready and the `resolved` listener, which A4-03 later removed): one Notice "Tag folder explorer could not build the tag tree.", services reset to null, no rejection
    - Messages were plain `new Notice(...)` here; task 4.5 (A3-05) moved them: the wording now lives in `utils/messages.ts` and the notices go through `utils/notify.ts`
    - Not done by design: `checkCallback` for the pull-tags command; it stays not done (D-30 was open then and is now decided: keep the command)
    - Tests: `src/__tests__/pluginCommands.test.ts` (9 of 12 fail on the old code); the `obsidian` test mock gained a recording `Plugin` and a `Notice` that remembers messages
    - Lint: `no-floating-promises` is now 0 (all 10 fixed across A3-01 to A3-03); total 63 to 33 findings
    - _Requirements: 4.1, 4.4_

  - [x] 4.4 Make modals accept async callbacks (A3-04)
    - Await callbacks in all modals; fix `no-misused-promises` findings
    - Executed: shared `confirmThenClose` disables the confirm button while the handler runs, closes the modal on success, and on failure keeps it open, re-enables the button and shows `Notice("Action failed: <reason>")`
    - Executed: the 12 `onConfirm` callbacks go through `requireSuccess`, which throws the operation's error text when the `Result` failed
    - Executed: the `trigger*Modal` functions no longer invalidate the cache or broadcast when the dialog opens
    - Executed: the old claim "renaming to an existing name is an error" was corrected; an existing name gets a number (`name 1` for notes, `name_1` for folders)
    - Follow-up (D-38): `src/utils/nameValidation.ts` with `checkFileName`, `checkFolderName` and `InvalidNameError`; names are checked, never cleaned; folder names trim and turn each whitespace run into one `_`
    - Follow-up (D-39): the create flows check the name before the lock flag is taken; a blank name means `Untitled`; `utils/fileNames.ts` was removed
    - Executed: fixed the path building in `fileEditor.renameFile` (slash for non-root parents)
    - Tests: `modalConfirm.test.ts`, `modalPrompts.test.ts`, `nameValidation.test.ts`, `renameFile.test.ts`, `renameOperations.test.ts`, `createNewFile.test.ts`, `createOperations.test.ts`
    - Lint: total 63 to 51 findings; `no-misused-promises` 12 to 0 (the appendix row says 51 total and 21 non-svelte, kept as the plan states)
    - Found but not fixed, now tracked as tasks 7.15 (A4-10, lock flag not released on failure) and 7.16 (A4-11, rename to own name)
    - _Requirements: 4.1, 4.5, 4.9 to 4.21_

  - [x] 4.5 Add the user feedback policy (A3-05)
    - Executed: `utils/notify.ts` with `notifyInfo(message)`, `notifyError(message, error?)` (logs the error, then shows the notice), `reportFailure(error)` and `reportResult(result)` (no notice for a success or a missing result); it is the only module that creates a `Notice`
    - Executed: `utils/messages.ts` holds the wording of every notice in one `MESSAGES` object; unsafe-name messages stay in `utils/nameValidation.ts`
    - Executed: `UserMessageError` in `types/result.ts` (`InvalidNameError` is one); `reportFailure` shows it as written without logging a fault, maps `BUSY_ERROR` to "Another action is still running. Try again in a moment.", and logs anything else and shows "Action failed: <reason>"
    - Executed: the 47 operations that returned the text "Inconsistency flag is true" return the `BUSY_ERROR` constant (same text); operations show no notices themselves, because a read such as `readLegendStatusOfFile` is called once per row and would flash a notice per row
    - Applied in: `main.ts` (pull-tags command, opening the explorer, building the tree), all modal confirm handlers, the pin, legend and folder duplication actions of `MainView`, the seven drag-and-drop calls of `TagExplorer`, the four saves of `MetadataView`, and an invalid Raindrop link
    - Deliberately not applied: copy, cut and paste (no UI calls them yet; A4-05 added `reportPasteResult` for the paste control), `revealFileInNavigation` (no `Result` yet; B4-06), failures of external sync (logged only) and reads
    - Tests: `notify.test.ts`, `busyRejection.test.ts` (18 operations refuse with `BUSY_ERROR` and touch neither the flag nor the tree) and additions to `modalConfirm.test.ts`; there are no Svelte component tests, the wiring is checked by `svelte-check`, the build and the "Notices (A3-05)" section of `docs/manual-test-checklist.md`
    - Lint: unchanged at 51 total and 21 non-svelte findings (A3-05 is about behavior, not a lint rule)
    - _Requirements: 4.6, 4.7, 4.22 to 4.36_

- [ ] 5. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 6. A7: Characterization tests
  - [ ] 6.1 Write tree build tests (A7-01)
    - Fake vault; cover `TreeRoot.create`, `recomputeTree` and `getSortedTree`
    - Record the D-41 behavior as current behavior in `treeBuild.test.ts`: a note tagged `my tag/sub tag` disappears from the tree (not even untagged), because `addChildNode` rewrites the segment but `addFileToTagPath` looks it up by the typed name
    - _Requirements: 5.1, 5.8, 5.11_

  - [ ] 6.2 Write sync diff tests (A7-02)
    - Cover create, rename, modify and delete
    - Record the D-37 rename-into-excluded-folder behavior as current behavior
    - Record the D-41 behavior as current behavior in `syncDiff.test.ts`: a created note tagged `my tag` is filed as untagged and an empty `my_tag` folder appears (`syncExternalFileCreation`)
    - _Requirements: 5.2, 5.8, 5.11_

  - [ ] 6.3 Write table-driven attribute logic tests (A7-03)
    - Cover legend cycle order, pinned and bookmark toggles, and the 🔒 block on cycling, for files and folders
    - Files: `attributeScenarios.ts` (the table), `attributeProtocol.test.ts` and the helpers in `attributeHarness.ts`
    - Record the findings as current behavior: the add-only write is skipped once `SelfLegend` exists (folder legend set, clear, lock and unlock do nothing), two colors can sit on one note and tag path, the locked-legend message shows the literal `${lockedTagPath}`, the first value on a folder leaves `modified` untouched, the status readers take the flag, and the folder pinned lock writes on its refused path
    - The table changes only through A4-12 to A4-17, each flip made deliberately (Req 5.12, 13.2)
    - _Requirements: 5.3, 5.12_

  - [ ] 6.4 Write path, hash and parsing tests with golden files (A7-04)
    - Cover `hashTagPath`, `checkIfTagIsValid`, `checkFileName`, `checkFolderName`, tag normalization and `getTags`; the name tests already exist in `nameValidation.test.ts`
    - Add golden files in `src/__tests__/golden/` for `serializeTree` and a sample vault
    - Record current quirks, including the inverted Ctrl plus empty-parent drag-and-drop branch (D-34)
    - _Requirements: 5.4, 5.5, 5.8_

  - [x] 6.5 Write the manual test checklist (A7-05)
    - Executed: `docs/manual-test-checklist.md` exists with the sections Test vault, UI test data, Theme matrix, Startup and view, Tags and tree, File and folder operations, Naming and dialogs, Attributes, Folder metadata storage, UI and accessibility, Notices (A3-05), Release and Run record
    - Items for later behavior are marked "(after ...)" or "current behavior"; the "Notices (A3-05)" section is kept
    - C0-01 step 1 added the sections "UI test data" (seven layout cases: long names, deep path, big folder, pinned set, legend set, tag counts, empty folder) and "Theme matrix" (T1 Default, T2 Minimal, T3 Things, T4 Catppuccin, plus accent, font size, narrow sidebars and popout in T1) with the capture file name pattern ui-<surface>-<theme>-<light|dark>-<state>.png; captures stay local (D-66)
    - Clipboard (copy, cut, paste), hard delete and the lock UI cannot be tested by hand (no UI yet); unit tests cover them; A4-05 added the paste checks to run once the controls exist
    - _Requirements: 5.7, 5.8, 5.9, 5.13, 5.14, 4.36_

  - [ ]* 6.6 Write property test for the `FolderMetadata` round trip
    - **Property 3: FolderMetadata round-trip**
    - **Validates: Requirements 5.6, 1.11**

  - [ ]* 6.7 Write property test for the hash helper against SHA-256
    - **Property 9: Hash helper matches the legacy digest**
    - **Validates: Requirements 7.2, 7.13**

  - [ ]* 6.8 Write property test for the folder-name check
    - **Property 21: Folder-name check is a refusal or a tag-safe name**
    - **Validates: Requirements 4.14, 4.15, 4.16, 4.21, 5.4**

- [ ] 7. A4: Behavior-affecting fixes
  - Owner decision D-41, before 7.2 starts: ask the owner whether to fix the tag segment lookup (look up by the rewritten name, or sanitize the segment before lookup, in one shared helper used by `addFileToTagPath` and `syncExternalFileCreation`). If unanswered, keep the current behavior and the pinned tests in `treeBuild.test.ts` and `syncDiff.test.ts`. If the owner decides on a fix, update those tests deliberately. A4 touches the same read and sync paths.
  - Before 7.1 starts, the person-performed first run of `docs/manual-test-checklist.md` must be recorded in its Run record (Req 5.9, 5.13). It is not a coding task.
  - Each A4, A5, A6 and B7 task that changes behavior also updates the matching "(after ...)" or "current behavior" item in `docs/manual-test-checklist.md` (Req 5.15).
  - _Requirements: 6.24, 5.9, 5.13, 5.15_

  - [ ] 7.1 Use `fileManager.trashFile` for note deletion (A4-01)
    - Behavior change D-19: follows the user's deletion setting
    - Code state: `hardDeleteFile` now calls `fileManager.trashFile`; it has no caller in the UI, so no user action reaches it and the delete dialog wording needs no change
    - Tests: `src/__tests__/hardDeleteFile.test.ts`; the fake vault has `fileManager.trashFile` and no `vault.trash`, so the old call fails. No manual check is possible until a hard-delete control exists, and `docs/manual-test-checklist.md` says so
    - Found, not changed: `hardDeleteFile` on an untagged note trashes the file and then fails with "Failed to update folder metadata" (tag path `""`), without invalidating the cache or broadcasting; pinned in `hardDeleteFile.test.ts` and fixed in 14.2 (B4-02)
    - _Requirements: 6.1, 20.3_

  - [ ] 7.2 Apply the fresh read strategy (A4-02)
    - `noteEditor` reads through `vault.read` plus `parseYaml`; writes only through `processFrontMatter`
    - Initial build uses the cache when an entry exists, otherwise a direct read
    - Treat notes with only inline `#tags` as untagged
    - Code state (uncommitted): `src/utils/frontmatter.ts` has `readFrontmatterCached`, `readFrontmatterFresh` and `readFrontmatter(app, file, mode)` with `ReadMode` (`"cached" | "fresh"`); the cached reader answers `null` for a note without a cache entry, and `readFrontmatter("cached")` then reads fresh
    - Code state: `FileLeaf.retrieveAllTagPaths(mode)` and `fileMetadata(mode)` default to fresh; the mode is a parameter passed down to `processFile`, never a field, so it cannot leak into a later call
    - Code state: only `TreeRoot.create` builds from the cache (`recomputeTree(settings, "cached")`); `recomputeTree` defaults to fresh, so the sync handlers, attribute methods, remove methods and right panel read from disk
    - Code state: `fileEditor.ts` read helpers (`readAllFileYaml`, `readSpecificYamlSection`, `extractAllTagsFromYaml`) read fresh and never call `processFrontMatter`; `hasFrontMatter` now looks for a properties block in the text (the old one returned true for every readable note; it has no caller, so users see no change)
    - Code state: the four `processFrontMatter` calls in `orchestrator.ts` (cycle legend, update legend, cycle pinned, cycle bookmark) are real read-modify-write calls and stay
    - Tests: `src/__tests__/freshRead.test.ts`; the fake vault gained `staleCache()` and `uncached` and records `vault.read` and `processFrontMatter` calls; `yaml` is a dev dependency used by the mock `parseYaml`
    - Manual checks added to `docs/manual-test-checklist.md` (tagged "after A4-02"): reading never edits notes, unusual property forms read the same, a pin shows at once, and startup is the only build that trusts the cache
    - One-time manual step: Obsidian's own parser differs from the `yaml` package used in the test mock, so compare the fresh reader against `processFrontMatter` on a sample set of notes in a test vault
    - Not done here: the debounce, which was done in A4-04 (task 7.4); the `cache` argument of the `changed` event is deliberately never used (D-50); making the read and write of lock changes one atomic call (done later in A4-17, task 7.22) and of the other attribute changes (B3)
    - Left unchecked until the manual parser comparison is recorded
    - _Requirements: 6.2, 6.3, 6.4, 6.16, 6.48, 6.49, 6.51_

  - [ ] 7.3 Build the tree once at layout ready and show a building state (A4-03)
    - Decision D-49 (plan option (a)): build once, do not wait for the metadata cache, and never rebuild on `resolved`
    - Code state: `onload` calls `workspace.onLayoutReady` and builds the tree once with `TreeRoot.create` (cache, with a fresh read for notes without a cache entry, A4-02); no `resolvedLinks` check and no `resolved` listener, because `resolved` fires again after every edit and would rebuild the tree each time
    - Code state: `TagFolderPlugin.getTreeStatus()` returns `building`, then `ready`, or `failed` when the build threw; the failure notice of A3-03 stays
    - Code state: `TagExplorerView.doRender` mounts only when the tree, controller and model exist; otherwise it shows "Building tag tree..." or "The tag tree could not be built. Reload the plugin to try again." (`MESSAGES.treeBuilding`, `MESSAGES.treeUnavailable`) with the Obsidian class `pane-empty`, so no CSS was added; a saved layout keeps its navigation state through the placeholder
    - Code state: when the build ends the plugin calls `renderIfNotMounted()` on every open view, inside the render queue, so two calls mount one component and a closed view mounts nothing
    - Not changed on purpose: plan step 4 (build from `getMarkdownFiles()` and skip leaves for other file types; A7-01 pins that every file enters the file map; revisit in B6); a note whose persisted cache entry is older than the file is not missed: the event listener is subscribed before the build, so the `changed` event is held, and A4-04 syncs the note after the build; the "model is not initialized" throw in `TagExplorer.svelte` stays and is unreachable
    - Tests: `src/__tests__/viewMounting.test.ts` (placeholder, failed state, `renderIfNotMounted`, closed view) and `src/__tests__/pluginCommands.test.ts` (one build at layout ready, no `resolved` listener, status values)
    - Manual checks added to `docs/manual-test-checklist.md` (tagged "after A4-03"): open the explorer right after launch, restore a saved layout, tree complete after startup in a large vault
    - Left unchecked until the manual checks are recorded in the Run record (owner runs them)
    - _Requirements: 6.5, 6.50, 6.52, 17.14_

  - [ ] 7.4 Debounce modify events and handle `metadataCache` `changed` (A4-04)
    - Decision D-50 (owner, A4-02 review): the metadata cache is read only for the first build after launch; sync reads the note fresh through `vault.read` and `parseYaml`; the `cache` argument of `changed` is never used, because a debounced event can carry a cache older than a plugin write made in between
    - Code state: `src/utils/debounce.ts` has `createBatchDebouncer({ delayMs, maxWaitMs, run })` with `schedule`, `cancel`, `flush` and `dispose`; one quiet-period timer for all notes, so a burst of notes becomes one batch; `maxWaitMs` stops a steady stream from delaying a batch forever; batches never overlap; an error in a batch is logged and the next batch runs; timers are `window.setTimeout`; unit-tested with fake timers
    - Code state: `eventlistener.ts` has `SYNC_DEBOUNCE_MS = 400` and `SYNC_MAX_WAIT_MS = 2000`; create, rename and delete are handled at once; `vault.modify` and `metadataCache.changed` feed the debouncer under the path of the note, so the two events of one save count once; a delete cancels a waiting change of that note; a rename hands it to the new path; the batch skips a note that no longer exists, so a deleted note is not added back as untagged
    - Code state: `orchestrator.ts` has `batchTreeUpdates(work)`; the four sync handlers call `treeChanged()`, which inside a batch only records the change; the outermost batch invalidates the cache and notifies the views once, and only if something changed
    - Code state: `main.ts` creates the listener and subscribes it before the tree build; the listener holds create, rename, delete and change events until `attach(orchestrator)`; it is disposed when the build fails and in `onunload`, which clears every pending timer; this closes the gap A4-03 left for notes edited while Obsidian was closed (D-49, Req 6.52)
    - Deviations from the plan, on purpose: step 3 (use `cache.frontmatter`) not done (D-50); `modify` kept next to `changed` because the shared key makes the double event harmless; own-write detection stays in B1, so the echo of a plugin write re-reads the note, finds nothing to change and refreshes the views once (pinned in `syncDiff.test.ts`), because an external edit of a non-tag property must still refresh an open details panel; one timer for all notes, not one per path
    - Known and unchanged: an event that arrives while a plugin operation holds the flag is dropped; the replay queue is B1 (task 11.4)
    - Tests: `src/__tests__/debounce.test.ts` (debouncer, fake timers); `src/__tests__/eventListener.test.ts` (listener: create, rename, delete, shared key, hold until attach, dispose); `src/__tests__/syncBatch.test.ts` (`batchTreeUpdates`); the echo case in `src/__tests__/syncDiff.test.ts`
    - Manual checks updated in `docs/manual-test-checklist.md` (tagged "after A4-04"): the old "edited while closed" item with its new expectation, plus five new checks: a second tag added within a second, about 20 notes changed at once, an edit then a delete within a second, a pin settles with one quiet refresh, and disabling the plugin right after an edit
    - Left unchecked until the manual checks are recorded in the Run record (owner runs them)
    - _Requirements: 6.6, 6.7, 6.52 to 6.62_

  - [ ] 7.5 Validate clipboard payloads on paste (A4-05)
    - Show a `Notice` and leave the tree unchanged when the clipboard cannot be read, holds no payload, holds an invalid payload or holds too many items
    - Decision D-51 (Default, plan): paste with items that no longer exist skips them, pastes the rest and lists the skipped items in the result with a one-line notice; if nothing is left, paste fails with "None of the copied items can be pasted here." and changes nothing; the `blind` parameter is removed from `pasteFilesAndFolders` (orchestrator and controller); sub-operations that fail halfway are not reported yet (B4-04)
    - Code state: `types/clipboard.ts` has `CLIPBOARD_TYPE`, `MAX_CLIPBOARD_ITEMS` (10,000) and `readClipboardPayload(items)`, which answers `ok`, `none`, `invalid` or `too-large` and never throws; copy, cut and paste use the one constant
    - Code state: `pasteFilesAndFolders` returns "Could not read the clipboard." (unreadable, cause logged), "Nothing to paste.", "The clipboard does not contain tag folder items." and "Too many items to paste. The limit is 10,000." (size check before any item is looked at); items that no longer exist or would be pasted into themselves or their own subfolders are skipped and listed in `invalidFiles` and `invalidFolders`, and the paste succeeds carrying the lists; every return releases the lock flag; errors are `UserMessageError`s
    - Code state: `utils/notify.ts` has `reportPasteResult(result)`: a failure shows its message, a success shows nothing unless items were skipped, then "Skipped N items that no longer exist or cannot be pasted here."; the paste control, when built, calls it instead of `reportResult`
    - Tests: `src/__tests__/pasteClipboard.test.ts`
    - Left alone: results of the sub-operations are ignored by paste (B4-04, task 14.4); no UI calls paste yet
    - Manual checks: `docs/manual-test-checklist.md` lists the paste checks to run once copy, cut and paste controls exist (empty clipboard, text from another application, a copied note deleted before paste, a note pasted in another vault)
    - _Requirements: 6.8, 6.63 to 6.72, 4.34, 5.13_

  - [ ] 7.6 Register listeners on the hosting window (A4-06)
    - Cover popout windows; remove on unload
    - Code state: `utils/pointerDrag.ts` has `startPointerDrag(handle, event, { onMove, onEnd })`; it captures the pointer on the handle (`setPointerCapture`), listens on the handle only (`pointermove`, `pointerup`, `pointercancel`, `lostpointercapture`) and returns a function that ends the drag; `TagExplorer.svelte` (two sidebar handles) and `MainView.svelte` (details table column handles) start it on `onpointerdown` instead of `onmousedown` and end a running drag in `onDestroy`; no component has a `window` listener left, so nothing leaks when a component is removed in the middle of a drag; the sidebar handle now calls `preventDefault()` on press, as the column handle already did
    - Code state: `utils/windowTimer.ts` has `setWindowTimeout(win, callback, ms)`; the handle remembers its window, so `cancel()` clears the id on the window that issued it (timer ids are per window); `MainView.svelte` starts the single-click delay on `activeWindow` and cancels it in `onDestroy` (before, the timer was not cleared when the view was destroyed)
    - Code state: `utils/windowDocuments.ts` has `openDocuments(workspace)` (the main document plus the document of every leaf, popouts included); `main.ts` applies the hide-metadata body class to all of them on load and when the setting changes, applies it to a popout that opens later with `workspace.on("window-open")` through `registerEvent`, and removes it from all of them on unload; `activeDocument` is no longer used there because it is only the focused window
    - Code state: the two `svelte-ignore a11y_no_static_element_interactions` comments above the handles were removed because pointer events are not counted by Svelte and `svelte/no-unused-svelte-ignore` flagged them; lint count unchanged at the repository level, `svelte-check` shows no new finding
    - Left alone: `orchestrator.ts` waits 200 ms with `window.setTimeout` in `revealFileInNavigation`; it is a plain delay in the main window, not tied to an element
    - Tests: `src/__tests__/popoutSafety.test.ts` fails if a Svelte component uses `window` or `document` listeners, `window` timers, `document.body` or `onmousedown`, or if `main.ts` goes back to `activeDocument`; the components cannot be rendered in unit tests, so this guard keeps the fix in place
    - Manual checks updated in `docs/manual-test-checklist.md` (tagged "after A4-06"): sidebar and column drags in a popout (also when the pointer leaves the window), single versus double click in a popout, closing the tab in the middle of a drag, the hide-metadata class in both windows when the setting changes, in a popout opened later and after disabling the plugin, and the same drags and clicks back in the main window
    - Left unchecked until the manual checks are recorded in the Run record (owner runs them)
    - _Requirements: 6.9, 9.5_

  - [x] 7.7 Keep opening a new tab each time (A4-07 removed, D-52)
    - Removed from the plan by the owner. `activateTagExplorerView` keeps calling `getLeaf(true)`; the number is kept so the other task numbers do not move
    - No code change. The checklist item under "Startup and view" now expects another tab on every run (D-52)
    - _Requirements: 6.10_

  - [ ] 7.8 Parse exclusion lines and recompute on settings change (A4-08)
    - Code state (uncommitted): `utils/excludedFolders.ts` has `parseExcludedFolders(text)`; it handles `\n`, `\r\n` and `\r`, spaces and tabs, slashes at either end, backslashes (`normalizePath`), repeated slashes, blank lines and repeated entries; an entry that is only slashes is dropped (before, `/` skipped every note); case still matters; `TreeRoot.recomputeTree` uses it; the two A7-01 tests that pinned the old behavior (a `\r` left on the path, a trailing space that broke the match) assert the new behavior
    - Code state: `saveSettings` compares the parsed list with the list the tree was built with (`getSkipFolderPath`) and schedules a rebuild only on a real difference; the wait is `EXCLUSION_UPDATE_DELAY_MS` (800 ms) with `EXCLUSION_UPDATE_MAX_WAIT_MS` (30 s) in `constants.ts`, using the batch debouncer from A4-04; the pending rebuild is disposed in `onunload`
    - Code state: the rebuild is `Orchestrator.recomputeTreeFromSettings(settings)`, not a bare `treeRoot.recomputeTree` call, because a half-built tree must not be visible to actions; it takes the shared flag (an action started meanwhile gets the usual busy notice), reads every note fresh and tells the views once; if the flag is held when the pause ends it retries after the same delay with no notice; a setting saved during the first build is applied right after it (D-54)
    - Code state: after a successful rebuild one notice lists entries that are not folders in the vault ("These folders to skip do not exist in the vault: A, B.", at most five names); the entries are still saved and applied; no notice at startup or per keystroke
    - Decision D-53 (Decided, owner): `TreeRoot.isExcludedFolder` matches the folder itself and every path that starts with the entry followed by `/`; `Subject/Maths` excludes `Subject/Maths` and `Subject/Maths/Algebra` but no longer `Subject/Maths2` or `Subject/Mathematics`, and `Excluded` no longer excludes `ExcludedToo`; this is a second behavior change in this task (a vault that relied on the prefix match will see more notes); tests in `excludedFolders.test.ts` and `treeBuild.test.ts` assert it
    - Known and unchanged: file events during the rebuild are dropped as during any action (replay queue is B1, task 11.4); a tag folder that existed only through notes in a newly skipped folder stays as an empty folder because its `.TagNodeMeta` file is kept; if the open folder leaves the tree, the main view shows nothing for it until the user navigates
    - Tests: `src/__tests__/excludedFolders.test.ts`, `src/__tests__/settingsRecompute.test.ts`, plus the updated cases in `treeBuild.test.ts`
    - Manual checks updated in `docs/manual-test-checklist.md` (tagged "after A4-08"): the old "tree updates at once or after a reload" item with its new expectation, plus seven new checks (typing slowly, a missing folder notice, file-manager style paths, unchanged list does not rebuild, change during a long action, empty tag folders kept, the open folder losing its notes)
    - Left unchecked until the manual checks are recorded in the Run record (owner runs them)
    - _Requirements: 6.11, 6.12, 6.73 to 6.76, 8.12_

  - [ ] 7.9 Remove body-tag functions (A4-09)
    - Run a usage check, then delete the six body-tag functions
    - Keep `pull-tags-into-frontmatter` (D-30, decided) and reimplement `shiftTagsFromBodyToMetadata`: read the content once, collect valid `#tags` outside frontmatter, fenced code, inline code and `#` headings, write only the missing ones to `tags` with `processFrontMatter`; never write the body
    - Write the tests first; they must fail on the old function if it edits the body. Cover fenced code, inline code, headings, frontmatter tags, a note with no body tags, a second run and a byte-for-byte body check
    - Check what the old code does to the body when the task starts; if it removed the tags, that is a recorded behavior change
    - Keep the D-34 drag-and-drop behavior
    - Executed: deleted the six body-tag functions plus `readAllTagsFromFile`, `hasTag` and `hasTagAnywhere` from `fileEditor.ts` (no caller; `readAllTagsFromFile` mixed in body tags, which D-02 rules out)
    - Executed: `shiftTagsFromBodyToMetadata` reads the note once with `vault.read`, finds tags with the pure parser `utils/bodyTags.ts` (skips the properties block, fenced code, inline code, headings and numbers), and writes only through `processFrontMatter`; it does not write when there is nothing to add; the note body is never written
    - Behavior change: a body tag the plugin cannot use, such as `#café`, is skipped and the other tags are added; before, the whole command failed with the failure notice
    - Tests: `src/__tests__/pullTags.test.ts` (18 tests, 9 fail on the old code)
    - Manual checks updated in `docs/manual-test-checklist.md` (tagged "after A4-09")
    - README text (YAML-only scope) is still due in A6-03
    - Left unchecked until the manual checks are recorded in the Run record (owner runs them)
    - _Requirements: 6.13, 6.14, 6.15, 6.17_

  - [ ]* 7.10 Write property test for tag reading independent of cache state
    - **Property 4: Initial tree build reads tags correctly regardless of cache state**
    - **Validates: Requirements 6.3**

  - [ ]* 7.11 Write property test for one sync per burst
    - **Property 5: One sync per burst**
    - **Validates: Requirements 6.7**

  - [ ]* 7.12 Write property test for unusable clipboards and skipped items
    - **Property 6: Paste with an unusable clipboard leaves the tree unchanged, and paste skips missing items**
    - Cover unreadable, none, invalid and too-large clipboards, a payload whose items are all missing, and a payload with some missing items (only the existing ones are pasted and the others are listed)
    - **Validates: Requirements 6.8, 6.63, 6.64, 6.65, 6.66, 6.67, 6.68, 6.70, 6.71**

  - [ ]* 7.13 Write property test for exclusion parsing
    - **Property 7: Exclusion parsing and matching ignore incidental whitespace, slashes and line breaks**
    - **Validates: Requirements 6.11**

  - [ ]* 7.14 Write property test for frontmatter-only tags
    - **Property 8: Only frontmatter tags are counted**
    - **Validates: Requirements 6.16**

  - [x] 7.15 Release the lock flag on every failure (A4-10)
    - Tests first: a table test over the `renameFolder` error branches and `removeFileFromFolder` with a missing `TFile`; run it on the current code and confirm it fails
    - Add the two missing flag resets; re-run the lint scan and record the count
    - B1-02 reuses these tests when the `OperationLock` replaces the flag
    - Executed: two real leaks fixed in `orchestrator.ts`: `renameFolder` (failed removal of the old tag) and `removeFileFromFolder` (missing `TFile`); each now resets the flag before returning
    - Executed: the scan was re-run over the 53 methods that take the flag (54 catch blocks, all reset); the other hits were not leaks: the name checks in `createFileInTagFolder` and `createFolderInFolder` return before the flag is taken, and `recomputeTreeFromSettings` resets in a `finally`; the scan is a heuristic, so `flagRelease.test.ts` checks the behavior
    - Tests: `src/__tests__/flagRelease.test.ts` (11 tests: each error branch of `renameFolder`, the missing-`TFile` branch of `removeFileFromFolder`, a retry after a failure; 3 fail on the old code); the old characterization test in `attributeProtocol.test.ts` that pinned the leak now expects the flag released
    - Behavior change: a failed operation no longer leaves the plugin locked
    - _Requirements: 6.18, 6.19_

  - [x] 7.16 Rename a folder to its own name (A4-11)
    - The owner confirms the behavior change when the task starts; defaults: a case-only change stays a new name, an unchanged name closes the dialog without a notice
    - Tests first; then return success with the unchanged path before any note is touched, with no metadata rename and no broadcast
    - Keep the number appended for sibling collisions (`name_1`); prove `moveFolderToFolder` is unaffected
    - Add a Manual_Checklist item
    - Executed: owner decisions: a case-only change stays a new name (`Work` to `work` renames); the dialog closes quietly when the name is unchanged, with no notice
    - Executed: `renameFolder` in `orchestrator.ts` returns `{ success: true, newPath: <current path> }` right after the parent check when the new name equals the current one; no note, metadata file, tree node or broadcast is touched, and the flag is released
    - Executed: `moveFolderToFolder` is unaffected: it calls `renameFolder` only with a numbered name that differs from the current one; both cases are tested
    - Tests: 6 added to `src/__tests__/renameOperations.test.ts` (the main one fails on the old code); the Manual_Checklist item is updated
    - Behavior change: confirming the rename dialog with an unchanged name no longer renames the folder to `name_1`
    - _Requirements: 6.20, 6.21, 6.22, 6.23_

  - Ordering and rules for 7.17 to 7.22 (A4-12 to A4-17, D-42 to D-48): all depend on 6.3 (A7-03). Do 7.20 before or together with 7.17 and 7.22, so those tests can assert `modified`. Do 7.17, 7.18 and 7.22 in one sitting, because they change the same methods. D-17 still applies: change what the lock code does, and do not delete or rename the unused variables. The D-47 quirks stay as current behavior and have no task. The lock UI is not built.
  - _Requirements: 6.45, 6.46, 6.47_

  - [x] 7.17 Folder legend: set, clear, lock and unlock really write (A4-12, D-42)
    - Tests first, run on the current code and watch them fail: in `attributeScenarios.ts` replace the "current behavior" folder legend scenarios with the new rules (set replaces, same color refused, clear works, lock then unlock keeps the color, lock refused while locked, unlock refused while unlocked)
    - Read `SelfLegend` first and write with `metadataReplaceExistingProperty` (or `metadataAddNewProperty` only when the key is missing); keep the lock protocol as it is
    - Exact messages: "This folder's legend is already <color>", "This folder has no legend color to remove", "SelfLegend is locked", "SelfLegend is already locked", "SelfLegend is already unlocked"; a refused call writes nothing
    - Callers: `moveFolderToFolder`, `duplicateFolder` and `recreateFolder` continue when a legend call is refused; one test per caller; do not change what they decide (D-17)
    - Add a Manual_Checklist item: set a color on a folder that has one, set the same color, clear, lock, unlock
    - Executed: `addLegendToFolder`, `removeLegendFromFolder`, `addLegendLockToFolder` and `removeLegendLockFromFolder` read `SelfLegend` first and write through one helper, `writeFolderLegend` (replace when the folder has a metadata file, add otherwise). Set replaces and refuses the same color, clear refuses when there is no color, lock keeps the stored color, unlock works only while locked. Refused calls write nothing. `cycle` and `update` are unchanged
    - Executed: the folder legend rows of the scenario table were rewritten to these rules (3 fail on the old code); the `modified` table in `attributeProtocol.test.ts` now expects legend add, remove and lock to refresh it (7.20 rewrites the rest)
    - Executed: only `moveFolderToFolder`, `duplicateFolder` and `recreateFolder` call these methods (`removeFolderFromFolder` does not). They ignore the result and call only when the folder has a color, so a refusal never happens. Effect: recreate and duplicate clear color and lock on the new copy (the original keeps them); move clears them on the moved folder, as it already did for the pin. Tests: `src/__tests__/folderLegendCallers.test.ts`
    - Executed: lock, unlock and direct color have no UI, so the Manual_Checklist item covers what a person can reach: cycle a folder to a color, then copy it (the copy has no color, the original keeps it) and move it (it arrives without a color)
    - Behavior change: legend writes on folders that already have a color now work; stored data is not rewritten
    - _Requirements: 6.25, 6.26, 6.27, 6.28, 6.29, 6.30, 6.31, 6.45_

  - [x] 7.18 One legend color per note and tag path (A4-13, D-43)
    - Tests first: "two colors" becomes "adding a second color replaces the first"; add "same color is refused" and a note that already holds two colors (the next add or cycle leaves exactly one; no rewrite at load time)
    - In `addLegendToFile` read every `🏷-Legend-<color>` list once, drop the tag path from the other lists and write all changed lists in one `processFrontMatter` call
    - The same color returns "This note's legend is already <color>" before any write; a locked entry still refuses the set
    - Add one test each for the callers that add a legend for a new tag path. Corrected by the A4-13 result: these are `moveFolderToFolder`, `duplicateFolder` and `recreateFolder`. `moveFileToFolder` and `copyFileToFolder` do not carry a legend (move only removes it from the source tag, copy does not touch it)
    - Add a Manual_Checklist item: set a color directly, set another color, set the same color, then check the note's properties for one `Legend-<color>` list
    - Executed: `addLegendToFile` pre-checks with a fresh read (a refused call writes nothing), then checks and writes inside one `processFrontMatter` callback. It drops the tag path from every other color list, adds it to the new color, refuses the same color ("This note's legend is already <color>") and refuses a locked entry under any color ("File already has locked tag path: ...", reworded by 7.19)
    - Executed: `cycleLegendOfFile` and `updateLegendOfFile` also remove the entry from every other color list when they change a color, so a note with two colors from an older version is repaired by the next set, cycle or update. Nothing rewrites notes at load time
    - Executed: tests are the file legend rows of the scenario table, the new `legendOneColor.test.ts` (12 tests, 9 fail on the old code) and one reader test in `attributeProtocol.test.ts` that was adjusted (it set two colors next to a locked entry)
    - Known leftover: with two colors on one tag path (old data), the reader shows the first color in the order Red to Purple, while cycle and update start from the last. The next change repairs it
    - _Requirements: 6.32, 6.33, 6.34, 6.43, 6.45_

  - [x] 7.19 Locked legend messages name the tag path (A4-14, D-44)
    - Tests first: the two scenario expectations become `File has locked tag path: 🔒/ work`
    - Change the two strings in `cycleLegendOfFile` and `updateLegendOfFile` to template literals; grep `orchestrator.ts` for other placeholders inside plain strings, fix real ones and report the count
    - Executed: `cycleLegendOfFile` and `updateLegendOfFile` now build the refusal with a template literal, so the text is `File has locked tag path: <lockedTagPath>` with the real value (for example `File has locked tag path: 🔒/ work`)
    - Executed: the grep over `src/*.ts` for `"...${..."` inside plain quotes found exactly two placeholders, these two, and no others (the other hits are template literals that contain an apostrophe)
    - Executed: the two scenarios in `attributeScenarios.ts` now expect the filled-in text and fail on the old code
    - _Requirements: 6.35, 6.45_

  - [x] 7.20 Refresh a folder's `modified` timestamp on every write (A4-15, D-45)
    - Tests first: the 14 call types in the timestamp table assert "refreshed after a successful write, not after a refused or unchanged one"; the first-value rows fail on the current code
    - Add the rule to the `metadata*` write functions of `fileEditor.ts` (`metadataAddNewProperty`, `metadataReplaceExistingProperty`, `metadataAppendToProperty`, `metadataRemoveSpecificProperty`, `metadataRenameFile`), then delete the per-caller `modified` lines (about 20); `created` is never touched; `createNewMeta` writes both with one instant
    - Keep one caller-level test per write path (description, Raindrop link, rename, create file, move, duplicate, recreate)
    - Replace the timestamp table in `attributeProtocol.test.ts` with the new expectations
    - Behavior change: the "Last Mod Time" column moves forward when attributes change; add a Manual_Checklist item
    - Executed: the rule lives in one function, `writeFolderJson` in `fileEditor.ts`, used by the four `metadata*` write functions that change values. A write that changes a value sets `modified` in the same write. A write that would store what is already stored (same values, key already there, key to remove not there, empty payload on a missing file) is not done. A `modified` value passed next to other keys is ignored. `created` is never touched. `metadataRenameFile` only moves the file; the name and path rewrite after it refreshes `modified`
    - Executed: a payload that holds only `modified` is kept as an explicit touch. The structural operations (move, copy, rename, create, remove) use it to mark the old and new parent folders. `TagNode.createNewMeta` writes `created` and `modified` as one instant
    - Executed: the 18 `updateContent["modified"]` lines in the attribute methods and the one in `writeFolderLegend` were removed. The `jsonObject["modified"]` lines of the structural operations stay (touches, or ignored next to real values)
    - Executed: tests are `folderModified.test.ts` (49 tests: all 14 attribute calls from two starting states, each write function, and the orchestrator paths for description, Raindrop link, rename, move and create). It replaces the "current behavior" table in `attributeProtocol.test.ts`. `folderMetadataFile.test.ts` now ignores `modified` when it compares stored JSON
    - Executed: the Manual_Checklist item is rewritten (pin, bookmark, color, description, Raindrop link, rename and move move the Modified date; an unchanged save does not; Created never changes; sorting by Modified follows)
    - Behavior change: the first pin, bookmark or color on a folder moves its Modified date; saving an unchanged description no longer does; a refused call never does. Accepted quirk (D-47): a bookmark remove on a never-bookmarked folder is refused but stores `Bookmarked: false`, a new key, so that first call moves Modified and the second does not
    - _Requirements: 6.36, 6.37, 6.45, 6.46_

  - [x] 7.21 Status readers do not take the flag (A4-16, D-46)
    - Tests first: flip the parallel-read test in `attributeProtocol.test.ts` (50 notes return 50 real answers) and add a read-while-busy test for notes and folders
    - Default `owner` to `false` for the four legend and pinned readers and remove the flag handling (`setInconsistencyFlag`, busy status) from all six readers; keep the `owner` parameter until B1-02; confirm no controller or `modelInterface` wrapper passes `true`
    - Replace the three busy-flag assertions for readers with "reads ignore the flag"
    - Executed: the six readers (`readLegendStatusOfFile`, `readPinnedStatusOfFile`, `readBookmarkStatusOfFile` and the three folder readers) no longer check, set or reset the flag and no longer return the busy text; the guard and its busy branch are gone. The `owner` parameter stays as `_owner` (default false, unused) so the internal callers that pass `false` and the controller's bookmark wrappers compile; B1-02 removes it. Checked: nothing passes `true` (controller, `modelInterface`, Svelte files, orchestrator callers)
    - Executed: tests in `attributeProtocol.test.ts`: the three busy-flag assertions for readers are replaced by "reads ignore the flag"; new tests cover readers started together with `Promise.all` (pinned, legend colors, a locked entry), 50 notes at once giving 50 real answers, a read during a running write giving the old or the new value and never the busy text, and no reader writing the flag with any `owner` value (8 fail on the old code)
    - Side effect: a reader called inside an operation no longer needs `owner = false` to work and cannot leave the flag set
    - _Requirements: 6.38, 6.45_

  - [x] 7.22 Lock and unlock as safe state transitions (A4-17, D-48)
    - Tests first: add `lockStateMachine.test.ts` with every state and operation of the four tables in the design (note legend, note pinned, folder legend, folder pinned): new state, outcome, error text, and byte-identical data with `modified` untouched after a refused call
    - Add the concurrency test for notes (a `lock` and a second change started without an await between them; neither overwrites the other's list) and one randomized sequence test with a fixed seed that checks the invariants
    - Implement inside the current methods, with no new files: one `processFrontMatter` callback for notes, one read-check-write for folders; fix the refused-path write of `addPinnedLockToFolder`, the pin created by `removePinnedLockFromFolder`, and the two entries left by `addLegendLockToFile`
    - Lock then unlock returns the note or folder to its previous state, color included; flip the "current behavior" lock scenarios in A7-03; keep the unused `metadata` variables of the lock methods (D-17)
    - Executed: the four note lock methods (`addLegendLockToFile`, `removeLegendLockFromFile`, `addPinnedLockToFile`, `removePinnedLockFromFile`) use one private method, `transitionNoteLock` in `orchestrator.ts`. It decides the transition from the state table and checks the current properties first, so a refused call writes nothing. It then repeats the decision inside the single `processFrontMatter` call that makes the change. Lock keeps the color the entry already has (the color argument is only used when the tag path has no entry), and unlock gives the entry back to the color that held the lock. A tag path never ends up both owned and locked, an entry an older version left under two colors ends up in one, and entries of other tag paths in the same lists are kept
    - Executed: `addPinnedLockToFolder` and `removePinnedLockFromFolder` follow the table and write through `writeFolderPinned`. Lock on a locked folder is refused and writes nothing (it used to write the same value and then report "already locked"). Unlock works only while locked and keeps the folder pinned. Unlock on a folder that was never pinned is refused with "Folder is already unlocked" (it used to pin it)
    - Executed: the folder legend rows of the table were already met by A4-12 (task 7.17) and are tested again here
    - Executed: existing messages are kept. The one new refusal text is "Legend is already unlocked" instead of "Legend doesn't exist", when unlock gets a different color for an entry that is not locked
    - Executed: tests are `src/__tests__/lockStateMachine.test.ts` (56 tests: every lock and unlock row of the four tables with a refused call checked to write nothing, lock then unlock round trips for every color, entries of other tag paths, two changes to one list started together, and four 300-step random sequences with fixed seeds that check the invariants; 11 fail on the old code). One scenario in `attributeScenarios.ts` that pinned the folder pin quirk now expects the refusal
    - Not done here: `cycle` and `update` were not rewritten; they keep refusing on a locked entry as before
    - _Requirements: 6.39, 6.40, 6.41, 6.42, 6.43, 6.45, 6.46, 6.47_

  - [ ]* 7.23 Write property tests for rename and lock release
    - **Property 22: Renaming a folder to its own name changes nothing**
    - **Validates: Requirements 6.20**
    - **Property 23: A failed operation does not block the next one**
    - **Validates: Requirements 6.18, 6.19, 10.2**

  - [ ]* 7.24 Write property test for the lock state machine
    - **Property 24: Lock state machine invariants**
    - **Validates: Requirements 6.39, 6.40, 6.41, 6.42, 6.43, 13.4**

  - [ ]* 7.25 Write property test for one legend color per note and tag path
    - **Property 25: One legend color per note and tag path**
    - **Validates: Requirements 6.32, 6.33, 6.34**

- [ ] 8. A5: Storage via the vault adapter
  - [x] 8.1 Implement `FolderMetaStore` (A5-01)
    - Use `vault.adapter` with `normalizePath`, Web Crypto SHA-256 file names and an in-memory map with synchronous reads and write-through
    - Executed: `src/io/folderMetaStore.ts` (the class and the adapter interface `MetaAdapter`) and `src/io/folderJson.ts` (the pure merge rules: add, replace, append, and `modified` per D-45) were created directly in `io/`, so B6-02 does not have to move them
    - Executed: the hash is Web Crypto, `hashTagPathAsync`, plus the cache; the cache changes only after the adapter write succeeded; all writes run on one write chain for the whole store (stricter than one chain per path)
    - Executed: the store has `rename`, `removeProperty`, `add`, `replace`, `append` and `whenIdle` next to `load`, `has`, `get`, `allPaths`, `update`, `create` and `remove`; `checkIfTagIsValid` moved to `utils/tags.ts` and `fileEditor.ts` re-exports it
    - Executed: `load()` keeps only files whose name is the hash of their own `path`; a file that is not a JSON object, has no string `path` or was renamed by hand is skipped
    - Tests: `src/__tests__/folderMetaStore.test.ts`, including a parity run against the old `fs` functions (those functions were removed in 8.2)
    - _Requirements: 7.1, 7.2, 7.3, 7.5, 7.6, 7.19, 7.20, 7.21, 7.22_

  - [x] 8.2 Replace `fs` usage per file (A5-02)
    - Remove all imports of `fs`, `path` and `crypto`
    - Executed: no `fs`, `path` or `crypto` import is left in `src/`; the lint config has a `no-restricted-imports` rule for `fs`, `path`, `crypto` and `electron` (and the `node:` forms)
    - Executed: in `fileEditor.ts` the `metadata*` functions, `hashTagPath` and `getVaultBasePath` are deleted, not wrapped; the orchestrator calls the store (`treeRoot.getStore()`)
    - Executed: `TreeRoot.create(app, settings, store?)`; `TagNode` takes the store instead of `App`; `populateEmptyTagFoldersFromMetadata` reads `store.allPaths()`; `recomputeTree` waits for background writes (`whenIdle`) before it reads the store
    - Decision D-55 (Default): `createStaged`, `removeStaged` and `whenIdle`, because `new TagNode(...)` and `removeChildNode` are synchronous and cannot wait; the entry is registered or removed in memory at once and the file is written or moved in the background; a failed create is logged and taken out of memory, a failed move is logged
    - Executed: `TagNode.updateMeta` is async and its 19 callers await it; the 29 direct property writes and 2 renames in the orchestrator await the store; one leading `#` of a tag path is dropped in one place (`normalizeTag`)
    - Executed: the tests of the old functions were ported to the store (`folderMetadataFile.test.ts` was removed); the fake vault adapter uses a temp directory, and tests that edit a folder file by hand call `store.load()`
    - _Requirements: 7.1, 7.10, 7.14, 7.15, 7.16, 7.17, 7.18, 7.19, 7.20, 7.22, 7.23_

  - [x] 8.3 Move deleted metadata to the trash through the adapter (A5-03)
    - Move to `.trash/TagNodeMetadata/`, replacing an existing file with the same name (D-31, decided by the owner: option 1, the trash keeps the newest version)
    - Executed: the move was built in A5-01 and wired in A5-02 (`FolderMetaStore.remove` and `removeStaged`, called by `TagNode.deleteMeta`); this task settled D-31 and added tests
    - Executed: a replace writes the new content over the older file and then deletes the source, so a failed write keeps the older trashed copy and leaves the file in `.TagNodeMeta`; without a name clash it uses `adapter.rename`; `.trash` and `.trash/TagNodeMetadata` are created when missing and left alone when present
    - Executed: tests in `folderMetaStore.test.ts` (folders created or left alone, replace on collision, older copy kept when the replace fails, file kept when the move fails, restore by moving back and loading, a run on a real directory through `TagNode.deleteMeta`)
    - Restore steps (move `<hash>.json` from `.trash/TagNodeMetadata` back to `.TagNodeMeta` and reload the plugin) go into the README in A6-03
    - _Requirements: 7.7, 7.8, 7.9, 7.15, 7.17_

  - [x] 8.4 Load metadata at startup through the adapter (A5-04)
    - Load all files into the map before the tree build; no data migration
    - Note: `load()` and `TreeRoot.create` already load before the tree build; this task verifies and tests the startup load (existing files load unchanged, no migration) instead of building
    - Executed: the scan was built in A5-01 and runs before the first tree build since A5-02; populateEmptyTagFoldersFromMetadata is synchronous over store.allPaths()`n    - Executed: load() never throws; it returns false when the folder cannot be listed or a file cannot be read and keeps what was read; TreeRoot.create shows one notice (MESSAGES.metadataLoadFailed) and builds the tree without that metadata; a file skipped on purpose is not a failure
    - Executed: update (add, append) refuses to write when a file with that name is on disk but was not loaded, so a failed or partial load cannot replace a real file
    - Executed: timing on 1,000 notes and 100 tag folders (median of 7, fake vault over Node `fs`): first build with 100 files created 121 ms before A5 and 63 ms after; second build with 100 files read 76 ms and 72 ms; check the start time on a large vault once in A5-05
    - Executed: tests in `folderMetaStore.test.ts` (load results, never overwrite a file that was not loaded, `TreeRoot.create` with a failing adapter and the notice)
    - _Requirements: 7.4, 7.11, 7.12, 7.24, 7.25_

  - [x] 8.5 Handle the async ripple and verify (A5-05)
    - Fix callers made async; confirm the hash names match the old `createHash` output against golden files
    - Note: the async callers were fixed in 8.2; this task adds the golden hash files and verifies the names instead of building
    - Executed: the async ripple was already done in 8.2: the 19 `updateMeta` calls, the 29 property writes and 2 renames in the orchestrator, `writeFolderLegend` and `writeFolderPinned` all await. `no-floating-promises` and `no-misused-promises` report nothing. The reads (`readMeta`, `store.get`, `has`, `allPaths`) stay synchronous. The `TagNode` constructor and `removeChildNode` use the staged calls (D-55)
    - Executed: golden file `src/__tests__/golden/folderMetadataScenario.txt` was produced by the code from before A5 (commit 2204dc0, Node `fs`) from 18 folder operations (create, description, Raindrop link, legend, pin, lock, bookmark, rename, duplicate, move, recreate, delete, and a second delete of a same-named folder). It holds every file of `.TagNodeMeta` and `.trash/TagNodeMetadata` as text with only the timestamps replaced, so file names, content, key order, 2-space indentation, no trailing newline and the trash content are compared. `storageVerification.test.ts` runs the same operations on the current code and the result is identical
    - Executed: read-only use writes nothing: a test seeds a vault with metadata files in the old format, builds the tree, reads through the tree, `ModelInterface` and the orchestrator readers, rebuilds the tree, and checks that no `write`, `rename`, `remove` or `mkdir` reached the adapter and every file is byte for byte the same; the spy is shown to work by a real change afterwards
    - Executed: also tested: empty tag folders (a file and no notes) come back with their metadata; a vault with no `.TagNodeMeta` gets one; delete, move the file back, reload, and the metadata and the file are identical to the original
    - Executed: the storage section of `docs/manual-test-checklist.md` now lists the items that need a real Obsidian: no rewrite at startup (checked by size and modified time), persistence after reload, restore from the trash, an unreadable file, and the start time on a large vault
    - Not measured here: the start time with the real Obsidian adapter (A5-04 measured the fake vault only); the owner records it, with the other manual storage items, in the Run record
    - Left unchecked until the manual storage checks are recorded in the Run record (owner runs them)
    - _Requirements: 7.2, 7.11, 7.13_

  - [ ]* 8.6 Write property test for the Web Crypto hash helper
    - **Property 9: Hash helper matches the legacy digest** (rerun against the new helper)
    - **Validates: Requirements 7.2, 7.13**

  - [ ]* 8.7 Write property test for the trash replace
    - **Property 10: Trashed metadata replace is safe (D-31)**
    - **Validates: Requirements 7.9**

- [ ] 9. A6: Release readiness
  - [ ] 9.1 Sync manifest, versions and package (A6-01)
    - Same version in `manifest.json`, `package.json` and `versions.json`; keep the current version while D-32 is open
    - Set the author to `semisenioritis`; remove an empty `fundingUrl`
    - _Requirements: 8.1, 8.2, 8.3, 8.5, 19.3_

  - [ ] 9.2 Add the license (A6-02)
    - MIT text, year 2026, holder `semisenioritis`; `package.json` license `MIT`
    - _Requirements: 8.3, 8.4_

  - [ ] 9.3 Write the README (A6-03)
    - Cover the topics in Requirement 8.6 and list the deliberate behavior changes
    - _Requirements: 8.6, 20.4_

  - [x] 9.4 Add the release workflow with attestations (A6-04)
    - Skipped by owner decision. No workflow was written in Phase A, and the release findings (manifest drift, missing attestations) stay open. `npm run check:versions` from A6-01 can be wired into CI when the task is picked up. Closed marker, no code change
    - Original scope: tag equals the manifest version without `v`; attest `main.js` and `styles.css`
    - _Requirements: 8.7, 8.8, 8.11_

  - [x] 9.5 Review the settings tab (A6-05)
    - Keep `display()` while D-33 is open; add defaults and validation for each setting
    - Executed: D-33 default applied (`display()` stays, `minAppVersion` stays 1.7.2, one accepted `settings-tab/prefer-setting-definitions` finding). `normalizeSettings(raw)` in `settings.ts` fills missing or wrong-typed fields with defaults, drops unknown fields and returns a new object; `loadSettings` uses it and the plugin's initial `settings` is a copy of `DEFAULT_SETTINGS`. Tests in `src/__tests__/settings.test.ts`
    - _Requirements: 8.9, 8.12, 8.13_

  - [x] 9.6 Write the design docs (A6-06)
    - Write `docs/rollback-design.md`; `docs/lock-design.md` already exists (A2-01), so review and extend it
    - The `docs/lock-design.md` review records the A4-17 state tables and notes that the D-35 description ("overwrites `SelfLegend`") was corrected by A4-12 (D-42)
    - Link the Manual_Checklist
    - Executed: `docs/rollback-design.md` and `docs/architecture.md` written; `docs/lock-design.md` reviewed and extended with the A4-12 to A4-17 fixes (D-42, D-43, D-44, D-48) and updated known gaps; `README.md` links the four design notes and the Manual_Checklist; `docs/architecture.md` stays a pointer until B8-03
    - _Requirements: 8.10_

- [ ] 10. Checkpoint - Phase A complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 20. Phase C: UI and UX polish (C0 to C9, runs after task 10 and before task 11)
  - Source plan: `codebase_plan/05_phase_c_ui_ux/` (each sub-task names its plan file, for example `C0-01` is `C0_baseline_and_design_language/01_test_vault_and_theme_matrix.md`). Branch `ui/ux`.
  - Visual only (Req 21.2, 19.13): every task record states "no behavior change" and lists any script edit under "Script touch". Each task passes `npm run lint`, `npm run check`, `npm run test` and `npm run build`, loads in the test vault and attaches before and after captures in Default light and dark (Req 21.5, 21.6). Where markup must reach the 12 item blocks of `MainView.svelte`, use one scripted edit and check the block count before and after.
  - No new dependency, icon pack or CSS framework (Req 21.31). Existing tests and golden files are not edited; a task that needs a test change has changed behavior and stops.
  - _Requirements: 21.1, 21.2, 21.3, 21.5, 21.6, 21.31, 19.13_

  - [ ] 20.1 Set up the test vault and theme matrix (C0-01)
    - Extend the checklist's test vault with a UI set of notes (90-character title, many items, all six legend colors, deep paths) and write the Theme_Matrix (D-67: Default light and dark, Minimal, Things and Catppuccin)
    - Progress: step 1 is done. The sections "UI test data" and "Theme matrix" are written in docs/manual-test-checklist.md. Still to do by a person: install the four themes and build the vault cases (steps 2 and 3)
    - No style change before C0 ends
    - Acceptance: the vault opens with every case present and the matrix is written down
    - _Requirements: 21.7, 21.29_

  - [ ] 20.2 Capture the baseline and check the Obsidian variables (C0-02)
    - Capture surfaces S1 to S14 in the first matrix theme, light and dark; check each Obsidian variable the plan assumes in the running app and fill the table in the plan file; confirm or drop audit item UI-23
    - Progress: the variable check ran in Default dark and is recorded in the plan file (all 28 variables defined; `--icon-m` is 16 px, `--nav-item-padding` is `4px 8px 4px 24px`, view padding is `12px 12px 32px`). The owner skipped the full capture set. The icon-name check moved to 20.8 and 20.9, the UI-23 check to 20.7 and the UI-31 check to 20.13
    - Store captures under `docs/ui/baseline/` and add `docs/ui/` to `.gitignore`; captures are never committed and none go in the README (D-66)
    - _Requirements: 21.7, 21.29_

  - [x] 20.3 Publish the design language (C0-03)
    - Create `docs/ui-design-language.md` from `02_design_language.md` plus a short "how to add UI" guide; link it from `AGENTS.md`
    - Progress: `docs/ui-design-language.md` exists with 12 sections, built from `02_design_language.md` with the C0-02 corrections (two glyph sizes `s` and `xl` only; tree rows use Obsidian's row size and list rows use `--tf-gap-1` and `--tf-gap-2`; about 30 `--tf-*` tokens). It also has a "How to add a control" section, a "How to add a color" section, a parked-ideas section and a review checklist. `AGENTS.md` links to it in the UX and copy guidelines, and `README.md` lists it in the design notes line. The token table still has to be checked against `styles.css` after 20.5
    - Its token table must match `styles.css` after 20.5
    - _Requirements: 21.7, 21.30_

  - [ ] 20.4 Add the root class and scoping (C1-01)
    - Script touch: `TagExplorerView` in `src/main.ts` adds the class `tag-folder-explorer` to `contentEl`; no logic change
    - The root rule sets `padding: 0` because the view's `.view-content` has `padding: 12px 12px 32px` (C0-02); the panes then fill the tab edge to edge. This is a visible change: the 12 px inset and the 32 px bottom gap disappear
    - Acceptance: the class is present in a normal window and a popout; no `--tf-*` variable on `body`
    - _Requirements: 21.10, 21.14_

  - [ ] 20.5 Add the token layer and `npm run check:ui` (C1-02)
    - Define the `--tf-*` tokens once on `.tag-folder-explorer`, each mapped to an Obsidian variable (only `--tf-duration` and `--tf-ease` are constants); add `scripts/check-ui.mjs` and the `check:ui` script (dev tool outside the bundle, D-72); the stored baseline was later replaced by an `ALLOWED` list of owner exceptions in the script (D-70)
    - Include `--tf-font-title` (`calc(var(--font-ui-medium) * 1.2)`), added to `docs/ui-design-language.md` for the metadata header name; it is a `calc()` over an Obsidian variable, not a constant
    - Include the focus tokens --tf-focus-ring (--background-modifier-border-focus), --tf-focus-shadow (  0 0 2px ring) and --tf-focus-shadow-inset (inset 2 px ring), as listed in docs/ui-design-language.md; only :focus-visible draws them
    - Acceptance: `npm run check:ui` runs and reports the baseline; tokens resolve in DevTools inside the view
    - _Requirements: 21.9, 21.10, 21.28_

  - [ ] 20.6 Draw the legend palette from Obsidian colors (C1-03)
    - Script touch: `TagExplorer.svelte` `colorDictionary` and `getColorForName` return values; the color-passing `style=` expressions in `MainView.svelte` and `MetadataView.svelte`; nothing stored changes and the legend cycling logic stays
    - Map `red`, `orange`, `yellow`, `green`, `blue` and `purple` to `--tf-legend-*` from `--color-*` (D-60); one swatch style for cards, rows and the metadata panel
    - Acceptance: no hex value left for legend colors; the six names round-trip through stored metadata with the tests unchanged; one example test maps each name to its token class
    - _Requirements: 21.9, 21.15_

  - [ ] 20.7 Clean up global classes and collisions (C1-04)
    - Script touch: class strings in `src/modals.ts` (`addClass`) and `src/settings.ts`; this task only renames and removes, dialog layout changes in 20.27
    - Acceptance: `check:ui` reports zero for `no-unprefixed-global` and `no-obsidian-class-rule`; core dialogs look the same with the plugin on and off
    - Re-check UI-23 here (the C0-02 check was not run): capture a core delete dialog with the rule present and again after it is removed, and compare the button row
    - _Requirements: 21.14, 21.28_

  - [ ] 20.8 Add the `Icon` component (C2-01)
    - New component on `setIcon` with sizes `s` and `xl` from `--tf-icon-s`, `--tf-icon-xl` and matching stroke tokens (`--icon-m` equals `--icon-s`, so no `m` size), `currentColor`, works in a popout (D-59); a typed `iconNames.ts`
    - In a development build the component logs an unknown icon name once (the console check with `require("obsidian")` is not available)
    - Script touch: new files only
    - _Requirements: 21.11_

  - [ ] 20.9 Add the icon map and replace the pasted SVGs (C2-02)
    - Script touch: markup only; replace the 71 pasted `<svg>` elements and commented-out copies, the 12 item blocks of `MainView.svelte` by one scripted edit
    - Acceptance: no `<svg` in components; every icon name resolves (the development log from 20.8 is clean); record template line counts before and after
    - _Requirements: 21.11, 21.28_

  - [ ] 20.10 Style the state glyphs (C2-03)
    - Script touch: `MetadataView.svelte` (six `<summary>` icon children), class names in `MainView.svelte` and `BottomStatusBar.svelte`; no logic
    - Tag folders carry the accent, notes are neutral (D-62)
    - Acceptance: glyphs, section markers and the divider are visible in a light theme; changing the accent recolors folder glyphs and pins; no `no-color-literal` hits from glyphs
    - _Requirements: 21.11, 21.16, 21.9_

  - [ ] 20.11 Reduce surfaces and dividers (C3-01)
    - Two background tiers (`--tf-bg`, `--tf-bg-panel`) and one divider style in `TagExplorer.svelte`; CSS and class changes only, no script touch
    - Acceptance: no double line anywhere
    - _Requirements: 21.17, 21.9_

  - [ ] 20.12 Rebuild the header and toolbar (C3-02), owner review gate
    - Script touch: in `TagExplorer.svelte`, `div role="button"` becomes `button` and Enter-only `onkeydown` forwarders are dropped; click handlers unchanged
    - Add the `tooltip` action (`use:tooltip`, `setTooltip`, D-71); it must exist before 20.28; two rows (navigation and action) without the "Options:" label (D-61, decided)
    - Gate: after this task the owner reviews captures S1, S6 and S9 against the native references and before 20.13 (D-61 is decided: two rows; the one-row layout is dropped)
    - Acceptance: no `div role="button"` remains; every toolbar button has an accessible name and a tooltip; hover, pressed, focus-visible and disabled are visible in the matrix themes, also with Minimal
    - Acceptance: the navigation row and the action row are each 36 px high, and the fixed chrome in the main column (two 36 px rows plus the 24 px status line) is 96 px or less (D-61)
    - _Requirements: 21.13, 21.19, 21.24_

  - [ ] 20.13 Draw the path bar (C3-03)
    - Script touch: `TagExplorer.svelte` splits `currentPath` into display segments (derived value), an `$effect` scrolls the bar to its end, the Home click handler moves to the first segment
    - Also check UI-31 here (not run in C0-02): open the 7-level folder and confirm the last segment is visible in the path bar
    - Breadcrumb in which the vault name segment keeps the Home action and every other segment except the last is a `<button>` that opens that level through the existing folder-open handler (history, focus and metadata update as for a folder click), with a hover fill and a tooltip with the full path (D-69, a trial); no inline style
    - Commit the clickable segments separately from the visual restyle so the trial can be reverted alone; reverting leaves a non-clickable breadcrumb with the same look
    - This is the one decided exception to "visual only" (D-57)
    - Acceptance: the current folder is always visible; Home still works; clicking a middle segment opens that level and records it in back and forward history
    - _Requirements: 21.12, 21.27_

  - [ ] 20.14 Restyle the sidebars (C3-04)
    - Resize handles, collapsed panels and widths; remove static `style:` props; markup of the handles only, no other script touch
    - Acceptance: handle line visible on hover in all themes; resizing and collapsing behave as before
    - _Requirements: 21.12, 21.18_

  - [ ] 20.15 Rework the status line and loading state (C3-05)
    - Script touch: `BottomStatusBar.svelte` template; the overlay in `TagExplorer.svelte` keeps its condition
    - Status shows only "Ready" or "Working" and no item counts (D-68, decided)
    - Acceptance: Ready and Working differ in text and icon; overlay text is legible; spinner is static under reduced motion
    - Acceptance: the status line is 24 px high and right-aligned (D-61)
    - _Requirements: 21.20, 21.27_

  - [ ] 20.16 Set tag tree row metrics and root rows (C4-01)
    - Script touch: markup only in `TagTreeView.svelte`; tree rows take size and colors from Obsidian (`--nav-item-*`; `--nav-item-padding` is `4px 8px 4px 24px` with chevron room, so list rows do not use it)
    - Acceptance: row height, indent and hover match the file explorer; `check:ui` clean for the file
    - _Requirements: 21.18, 21.14_

  - [ ] 20.17 Show current, selected and drop states in the tree (C4-02)
    - Script touch: `TagExplorer.svelte` passes `focusedObjectType` and `focusedObjectPath` to `TagTreeView` as props; `TagTreeView.svelte` adds `class:is-active` and `class:tag-folder-drop-target` from existing state
    - Acceptance: exactly one current folder is marked; row height does not change while dragging; the drop highlight covers the row only
    - _Requirements: 21.18, 21.19_

  - [ ] 20.18 Redraw grid cards (C5-01)
    - Script touch: scripted class edit adding `tag-folder-card` and `tag-folder-card-folder` or `-note` to the 6 + 6 grid blocks and replacing `.icon-blocks` wrappers; check the block count before and after
    - Acceptance: a 90-character name wraps to two lines and clips with an ellipsis; folder and note cards differ clearly in light and dark
    - _Requirements: 21.16, 21.18_

  - [ ] 20.19 Redraw list rows (C5-02), owner review gate
    - CSS and the `tag-folder-row` class from 20.18; row height about 32 px (line height plus `--tf-gap-1` `--tf-gap-2` padding, not `--nav-item-padding`); fixed marker slots, one-line truncated names
    - Gate: after this task the owner reviews captures S2 to S4 in the matrix themes against the native references before 20.20
    - Acceptance: about 20 rows fit where the old list showed about 12 (record real numbers)
    - _Requirements: 21.18, 21.6_

  - [ ] 20.20 Redraw the details table (C5-03)
    - Script touch: CSS and class names; header label strings follow 20.30; column definitions, widths and ids unchanged
    - Acceptance: no border or vertical divider; column resizing works and shows its handle; hover, selected and keyboard focus are visible
    - _Requirements: 21.18, 21.19, 21.22_

  - [ ] 20.21 Redraw pin and legend markers (C5-04)
    - Script touch: class names on the two buttons in the 12 blocks, part of the scripted edit; no handler changes
    - Acceptance: a keyboard user can reveal and operate both markers; no click lands on an invisible marker; legend colors match the Obsidian palette in every theme; label the pin action "Pin" or "Unpin" by state
    - _Requirements: 21.15, 21.19, 21.22_

  - [ ] 20.22 Unify selection, hover, divider and empty state (C5-05)
    - Script touch: `class:` expressions for selected and drop-target classes from existing props and state; the old `.active` class is renamed
    - Acceptance: hover, selected, focus and drop target are four distinct looks; the divider is visible in light and dark; `check:ui` clean for `MainView.svelte`
    - _Requirements: 21.18, 21.19, 21.28_

  - [ ] 20.23 Make the metadata header compact (C6-01), owner review gate
    - Script touch: markup of the three hero blocks in `MetadataView.svelte`; no logic
    - Compact flat header with glyph, name and path in place of the gradient tile (D-63, decided); the name uses `--tf-font-title` (1.2 x `--font-ui-medium`), semibold, `--tf-text`, per `docs/ui-design-language.md`
    - Gate: after this task the owner reviews a before and after capture of the hero (D-63)
    - Acceptance: header height 56 px or less at all panel widths; works for a 90-character name and the home state
    - _Requirements: 21.25_

  - [ ] 20.24 Restyle sections and fields (C6-02)
    - Script touch: label strings lose the trailing colon and section titles change case (listed in 20.30); marker markup from 20.10
    - Acceptance: markers visible in light themes; a 60-character path wraps without horizontal scroll
    - _Requirements: 21.22, 21.19_

  - [ ] 20.25 Restyle inputs, tag pills and legend rows (C6-03)
    - Script touch: class names only; `onchange` bindings and handlers untouched
    - Acceptance: inputs look like Obsidian inputs and show a focus state; tag pills match the editor's tags; the swatch matches the one on cards
    - _Requirements: 21.15, 21.19_

  - [x] 20.26 Raindrop link, file content and empty states (C6-04), skipped by the owner (D-70)
    - Skipped by owner decision (D-70). The Raindrop button stays as it is: fixed Raindrop blue (`#3e95bb` on `#1c82ae29`) and a label revealed on hover. `check:ui` allows its two color literals and two `px` font sizes through `ALLOWED` in `scripts/check-ui.mjs`, and its motion durations use the shared tokens. Closed marker, no code change
    - The whole plan file C6-04 is skipped, so the file content area and the metadata empty states are not restyled in this task either
    - Acceptance: none; the button works as before and the Raindrop link, validation and save logic are unchanged
    - _Requirements: 21.26, 21.9_

  - [ ] 20.27 Restyle the dialogs (C7-01)
    - Script touch: `src/modals.ts` element construction and class names for the three dialog classes; only title strings change in `orchestrator.ts` (per 20.30); `ModalConfig` gets an optional `destructive` flag that only picks `mod-warning` over `mod-cta` (D-64)
    - Acceptance: type, Enter to confirm and Escape to cancel work; delete dialogs show a warning confirm button; core dialogs are unchanged with the plugin enabled; `modalConfirm.test.ts` and `modalPrompts.test.ts` unchanged and passing
    - _Requirements: 21.21, 21.22_

  - [ ] 20.28 Tidy the context menu and tooltips (C7-02)
    - Needs the `tooltip` action from 20.12
    - Script touch: `handleContextMenu` in `MainView.svelte`: labels, order, separators, `setWarning` and the label chosen from pinned state; dead commented-out blocks stay
    - Acceptance: menu matches the wording inventory; `check:ui` reports zero `no-title-tooltip`; tooltips appear in a popout
    - _Requirements: 21.13, 21.22_

  - [ ] 20.29 Touch up the settings tab (C7-03)
    - Script touch: `settings.ts` class names and optional `setDesc` strings; the tab stays native and `display()` stays (D-33)
    - Acceptance: textareas are usable and aligned with Obsidian's other settings in all matrix themes
    - _Requirements: 21.14, 21.22_

  - [ ] 20.30 Write the wording inventory (C7-04)
    - List every user-facing string Phase C changes with the owner's decision, keeping the word "file", never "note" (D-65, decided); notices in `utils/messages.ts` change only for typos such as "Dulpicate"; sentence case, no trailing "!", no emoji in dialog titles
    - Acceptance: every changed string appears in the inventory; no test that asserts a user-facing string fails
    - _Requirements: 21.22, 21.23_

  - [ ] 20.31 Unify interaction states (C8-01)
    - One set of hover, focus, active, disabled and error rules for every control; CSS only, no script touch
    - Focus rings use --tf-focus-shadow (buttons, pills) and --tf-focus-shadow-inset (cards, rows, summaries) from the token layer (20.5); no per-component ring colors
    - Acceptance: every interactive element shows a visible ring on keyboard focus and none after a mouse click
    - _Requirements: 21.19, 21.18_

  - [ ] 20.32 Unify motion and feedback states (C8-02)
    - Script touch: class names only; one `--tf-duration` and `--tf-ease`, nothing animates under `prefers-reduced-motion`; busy, empty and error states share one look
    - Acceptance: `grep` finds no literal transition duration in components
    - _Requirements: 21.20_

  - [ ] 20.33 Run the theme matrix pass (C9-01)
    - Check every surface in each matrix theme, light and dark, with the accent changed once, a larger font size, a narrow window and a popout window
    - Acceptance: the checklist passes, or each exception has an owner decision in the log
    - _Requirements: 21.29, 19.14_

  - [x] 20.34 Update the checklist and design docs (C9-02)
    - Update the UI section of `docs/manual-test-checklist.md` and `docs/ui-design-language.md` to match what shipped; wire `npm run check:ui` into CI and the project scripts (no hit beyond the `ALLOWED` Raindrop entries, D-70)
    - _Requirements: 21.28, 21.30_

  - [ ] 20.35 Sign off and hand over to Phase B (C9-03)
    - Record the owner's sign-off on the before and after captures in the decisions log; confirm D-69 (keep clickable path segments or revert that commit to non-clickable segments); update the B7 task files; merge `ui/ux` unless the owner says otherwise; the owner decides (D-32) whether the interface ships as its own release
    - The C9 captures become the reference for the pixel-identical gate of tasks 17.3 and 17.4
    - _Requirements: 21.1, 21.30, 17.16, 19.14_

- [ ] 21. Checkpoint - Phase C complete, owner sign-off
  - Ensure all tests pass and `npm run check:ui` reports no hit beyond the `ALLOWED` Raindrop entries (D-70). The owner has signed off C9. Task 11 (B1) starts only after this checkpoint. Ask the user if questions arise.
  - _Requirements: 21.1, 21.28, 21.30_

- [ ] 11. B1: Composition root, queue, context and synchronizer
  - Starts only after task 21 (Phase C sign-off, C9) and the owner's go-ahead (Req 21.1)
  - [ ] 11.1 Create the composition root and `PluginContext` (B1-01)
    - Add `src/services.ts` with `createServices()`; reduce `main.ts` to lifecycle code of about 120 lines
    - No nullable public `treeRoot`, `controller` or `model`; use `register*` helpers
    - _Requirements: 9.1, 9.2, 9.3, 9.5, 9.6, 9.7_

  - [ ] 11.2 Implement `OperationLock` (B1-02)
    - Serial queue, release in `finally`, busy-state subscription, `whenIdle()`; nested calls run inside the parent turn
    - Replace the inconsistency flag and `owner` parameter
    - Remove the `owner` parameter that the status readers still carry (they stopped taking the flag in A4-16)
    - Also remove `BUSY_ERROR` and the busy branch of `reportFailure`
    - _Requirements: 10.1, 10.2, 10.3, 10.5, 10.9, 20.1, 4.35_

  - [ ] 11.3 Implement `OperationContext`, `Journal` and `Orchestrator.run` (B1-03)
    - New `batchId` per top-level operation; nested calls inherit it; convert thrown errors to a failed `Result`
    - No `svelte/store` or Plugin imports in the backend; mirror lock state in `ui/lockStatus.ts`
    - _Requirements: 10.4, 10.6, 10.7, 10.8, 10.10, 10.11, 10.12_

  - [ ] 11.4 Implement `TreeSynchronizer` (B1-04)
    - Idempotent diff; hold events while busy and replay after drain; rename `eventlistener.ts` to `eventListener.ts`
    - Keep what A4-04 built: `createBatchDebouncer` (`utils/debounce.ts`), the 400 ms and 2000 ms constants, the shared key per note path, the hold-until-attach behavior, disposal, and `batchTreeUpdates` with `treeChanged()`; the synchronizer uses them and does not rebuild them
    - Own-write detection and the replay queue for events that arrive while the lock is busy are added here (they were left to B1 in A4-04); sync keeps reading the note fresh and never uses the `cache` argument of `changed` (D-50)
    - _Requirements: 11.1, 11.2, 11.3, 11.5, 11.6, 20.2_

  - [ ] 11.5 Add the cycle check and CI guard (B1-05)
    - `madge --circular` or `import/no-cycle`; run in `npm run check` and CI
    - _Requirements: 9.4_

  - [ ]* 11.6 Write property test for well-formed Results
    - **Property 1: Mutations always return a well-formed Result**
    - **Validates: Requirements 2.4, 10.12**

  - [ ]* 11.7 Write property test for the operation queue
    - **Property 11: Operation queue runs serially and recovers from failure**
    - **Validates: Requirements 10.1, 10.2**

  - [ ]* 11.8 Write property test for nested batch ids
    - **Property 12: Nested operations share their root batch**
    - **Validates: Requirements 10.6, 10.7**

  - [ ]* 11.9 Write property test for idempotent replay
    - **Property 13: Replayed sync is idempotent**
    - **Validates: Requirements 11.1, 11.4**

  - [ ]* 11.10 Write property test for events during a busy queue
    - **Property 14: No external event is lost while the queue is busy**
    - **Validates: Requirements 11.2, 11.3**

  - [ ]* 11.11 Write property test for sync before broadcast
    - **Property 2: Sync completes before broadcast**
    - **Validates: Requirements 4.2**

- [ ] 12. B2: Queries and change events
  - [ ] 12.1 Implement `TreeQueries` (B2-01)
    - Lock-free methods for left tree, main view, right panel and row details with camelCase names; never return the whole `TreeRoot`
    - _Requirements: 12.1, 12.3, 12.4, 10.9_

  - [ ] 12.2 Return batched status data (B2-02)
    - Main-view rows carry legend, pinned and bookmark status; `FileLeaf` keeps an attribute snapshot
    - _Requirements: 12.2_

  - [ ] 12.3 Implement `ChangeBus` and scopes (B2-03)
    - Scopes `tree`, `node:<path>`, `file:<path>`; remove `refreshKey` counters
    - _Requirements: 12.5, 12.6, 12.8_

  - [ ] 12.4 Migrate read call sites (B2-04)
    - Remove `ModelInterface` and controller `read*` methods
    - _Requirements: 12.7_

  - [ ]* 12.5 Write property test for synchronous status rows
    - **Property 15: Main view rows always carry status data synchronously**
    - **Validates: Requirements 12.2**

  - [ ]* 12.6 Write property test for unrecognized queries
    - **Property 16: Unrecognized queries never leak the whole tree**
    - **Validates: Requirements 12.4**

  - [ ]* 12.7 Write property test for change scope
    - **Property 17: Change scope reaches only the sections that show the changed file**
    - **Validates: Requirements 12.6**

- [ ] 13. B3: Generic attribute engine
  - [ ] 13.1 Inventory the methods and write descriptors (B3-01)
    - `operations/attributeDescriptors.ts` for legend, pinned and bookmark
    - The descriptors carry the four lock state tables as data (`transitions`: note legend, note pinned, folder legend, folder pinned); the behavior fixed in A4-12 to A4-16 is the baseline
    - _Requirements: 13.1, 13.2, 13.9_

  - [ ] 13.2 Implement the engine (B3-02)
    - `attributeService.ts`: add, remove, cycle, lock, unlock, read; build 🏠 and 🔒 strings in one place; physical edit before virtual edit
    - _Requirements: 13.1, 13.3, 13.5, 13.8_

  - [ ] 13.3 Implement file attributes (B3-03)
    - `attributeFile.ts`
    - Keep one legend color per tag path (D-43) and do the check and the write in a single `processFrontMatter` callback (D-48)
    - _Requirements: 13.1, 13.4, 13.7, 13.8, 13.9_

  - [ ] 13.4 Implement folder attributes (B3-04)
    - `attributeFolder.ts`; implement the fixed rules: lock and unlock flip `locked` only and keep the color (D-42, D-48), with the check and the write as one read-check-write on the store cache
    - Keep the unused `metadata` variables in the lock methods (D-17)
    - Document the lock state tables in `docs/lock-design.md`
    - The folder JSON written equals the JSON the Orchestrator writes after A4-12 to A4-16 for the same calls
    - _Requirements: 13.1, 13.4, 13.7, 13.9_

  - [ ] 13.5 Migrate callers and delete old methods (B3-05)
    - The A7-03 table passes as updated by A4-12 to A4-17, with no further change; engine files total at most about 600 lines
    - _Requirements: 13.2, 13.6, 13.7, 13.9_

  - [ ]* 13.6 Write property test for locked attributes
    - **Property 18: A locked attribute never changes under cycle**
    - Holds together with Property 24 (task 7.24), which covers every other operation on a locked entry
    - **Validates: Requirements 13.3**

- [ ] 14. B4: Structural operations
  - [ ] 14.1 Set up the operation module layout (B4-01)
    - Create `operations/` with `tagTreeOps`; enforce no lock and no `Modal` imports there
    - _Requirements: 14.4, 14.5_

  - [ ] 14.2 Move file operations to `fileOps` (B4-02)
    - create, rename, removeFromFolder, hardDelete, move, copy, updateDescription
    - Fix `hardDelete` on an untagged note (tag path `""`): it must not fail on the root metadata update after the file is trashed, and it must invalidate the cache and broadcast; extend `hardDeleteFile.test.ts` (found in 7.1)
    - Carry lock-related variables, `sourceTagNode` and `fileName` unchanged into the new module; do not delete them (D-17)
    - Keep the `checkFileName` check in `createFileInTagFolder` and in the create and rename paths (D-38, D-39)
    - _Requirements: 14.1, 14.8, 14.10, 14.11, 14.12_

  - [ ] 14.3 Move folder operations to `folderOps` (B4-03)
    - Split into `folderCopyOps` if over about 300 lines
    - Carry lock-related variables, `sourceTagNode`, `fileName` and the unenforced lock checks unchanged into the new modules; do not delete them (D-17)
    - Found in A5-05, not fixed: `duplicateFolder("b")` on a top-level folder fails with "Failed to retrieve created duplicate node", before and after A5 (recorded in `folderMetadataScenario.txt`); unrelated to storage; investigate and fix here, and update the golden file deliberately if the fix changes it
    - _Requirements: 14.2, 14.10, 14.11, 14.12_

  - [ ] 14.4 Move clipboard operations to `clipboardOps` (B4-04)
    - Validate the payload with `readClipboardPayload` and keep the A4-05 behavior (skip missing items, D-51; `reportPasteResult`; no `blind` parameter)
    - Follow-up from A4-05: check the results of the sub-operations (`moveFileToFolder`, `copyFileToFolder`, `recreateFolder`, `moveFolderToFolder`) and report a paste that fails halfway; add a test that injects a failing sub-operation
    - Carry any lock-related variables unchanged into the new module; do not delete them (D-17)
    - _Requirements: 14.3, 6.8, 6.63 to 6.72, 14.12_

  - [ ] 14.5 Move modal prompts to `ui/modals` (B4-05)
    - Prompts call `UiApi`; keep the name checks in `utils/nameValidation.ts` and the existing checks in the create and rename paths; no cleaning helpers
    - _Requirements: 14.5, 14.6, 14.8_

  - [ ] 14.6 Move workspace helpers to `ui/workspaceHelpers.ts` (B4-06)
    - Inject `app`; remove `window.app`
    - `revealFileInNavigation` returns a `Result` and shows a `Notice` on failure
    - _Requirements: 14.7, 4.34_

  - [ ] 14.7 Dismantle the old orchestrator (B4-07)
    - Delete `src/orchestrator.ts`; `app/orchestrator.ts` at most about 200 lines
    - `toHashtagSafe` and `toSafeFileName` are removed, replaced by `utils/nameValidation.ts`
    - _Requirements: 14.9_

  - [ ]* 14.8 Write property test for failed physical edits
    - **Property 19: A failed physical edit leaves the tree unchanged**
    - **Validates: Requirements 13.8, 14.10**

- [ ] 15. B5: UI API
  - [ ] 15.1 Implement `UiApi` (B5-01)
    - Groups `files`, `folders`, `attributes`, `clipboard`; `attributes.cycle(kind, target, ...)`; typed `Result<T>`; fix the `updateFolderRaindropioLink` typo; document the surface in `app/uiApi.ts`
    - _Requirements: 15.1, 15.2, 15.3, 15.6, 15.7_

  - [ ] 15.2 Migrate Svelte call sites (B5-02)
    - Components import only `UiApi`, `TreeQueries` types, view-model types and `TreeState`
    - Replace the `reportResult(await controller...)` calls with `UiApi` calls and keep `reportFailure`
    - _Requirements: 15.4, 4.35_

  - [ ] 15.3 Remove the controller and model interface (B5-03)
    - Delete `controllerInterface.ts` and `modelInterface.ts`
    - _Requirements: 15.5_

- [ ] 16. B6: `io/` split and pure domain model
  - [ ] 16.1 Create `io/noteEditor` (B6-01)
    - All note YAML edits; delete `fileEditor.ts` after `knip` confirms no unused exports remain
    - _Requirements: 16.1, 16.5, 16.9_

  - [ ] 16.2 Move `folderMetaStore` and clipboard into `io/` (B6-02)
    - `io/clipboard.ts` is the only user of `navigator.clipboard`
    - Note: the store already lives in `io/` (`io/folderMetaStore.ts`, `io/folderJson.ts`, A5-01), so only the clipboard moves
    - _Requirements: 16.1, 16.4_

  - [ ] 16.3 Make the domain classes pure (B6-03)
    - `FileLeaf` takes a `TFile`-like value object and a tag reader interface; add a lint rule that blocks forbidden imports in `domain/`
    - _Requirements: 16.2, 16.3_

  - [ ] 16.4 Consolidate types (B6-04)
    - Delete `interfaces.ts`; keep an interface only with two implementations or a test double
    - _Requirements: 16.5, 16.6_

  - [ ] 16.5 Add `ensureNode` and the single-pass build (B6-05)
    - Replace the four insertion loops; walk `vault.getMarkdownFiles()` once
    - _Requirements: 16.7, 16.8_

  - [ ]* 16.6 Write property test for insertion order
    - **Property 20: Tree insertion order does not affect the resulting structure**
    - **Validates: Requirements 16.7**

- [ ] 17. B7: Svelte layer
  - [ ] 17.1 Implement `TreeState` (B7-01)
    - Runes `$state` object updated through `ChangeBus`; remove `bind:this` calls and exported-function APIs; never assign a derived value
    - _Requirements: 17.1, 17.2, 17.10_

  - [ ] 17.2 Confirm the `Icon` component (B7-02)
    - The component is built and the pasted SVG is replaced in Phase C (tasks 20.8 to 20.10); this task reduces to the acceptance greps
    - Confirm no `<svg` is left in any component; move `Icon.svelte` and `iconNames.ts` into `ui/svelte/`; `npm run check:ui` still reports no hit beyond `ALLOWED`
    - _Requirements: 17.3, 17.15, 21.11_

  - [ ] 17.3 Split `MainView` (B7-03)
    - Components at most about 400 lines; busy state in the status bar; keep the building and failed messages from A4-03
    - Move markup without restyling; the split is accepted when the C9 captures of the same surfaces in T1 to T4, light and dark, are pixel-identical and `npm run check:ui` still passes
    - The plan findings were refreshed after Phase C (`MainView.svelte` is 2,637 lines); check the line numbers again before starting
    - _Requirements: 17.4, 17.13, 17.14, 17.15, 17.16_

  - [ ] 17.4 Split `TagExplorer`, `TagTreeView` and `MetadataView` (B7-04)
    - Remove debug logging and commented-out blocks
    - Move markup without restyling; accepted when the C9 captures in T1 to T4, light and dark, are pixel-identical and `npm run check:ui` still passes
    - The plan sizes were refreshed after Phase C (`TagExplorer.svelte` 1,057 lines, `TagTreeView.svelte` 848, `MetadataView.svelte` 780); check the line numbers again before starting
    - _Requirements: 17.4, 17.12, 17.15, 17.16_

  - [ ] 17.5 Confirm theming and CSS (B7-05)
    - The work is done in Phase C (tasks 20.4 to 20.32); after the split this task reduces to the acceptance greps
    - Confirm no hex, `rgb()` or `hsl()` value, no static `style=`, no `title=` and no unprefixed global class, except the Raindrop button entries in `ALLOWED` (D-70); `npm run check:ui` still reports no other hit; the C9 captures of light and dark themes still match
    - _Requirements: 17.5, 17.6, 17.7, 17.15, 17.16_

  - [ ] 17.6 Improve accessibility (B7-06)
    - Keyboard operation, roles, labels, visible focus
    - Stays in Phase B: Phase C only draws focus rings, the selected state and contrast
    - _Requirements: 17.8_

  - [ ] 17.7 Remove `experimental.async` (B7-07)
    - From `esbuild.config.mjs` and `svelte.config.js`
    - _Requirements: 17.9_

  - [ ] 17.8 Extract `TagExplorerView` into `ui/TagExplorerView.ts` (B7-08)
    - Move the class from `main.ts`, keeping the A3-02 render queue, `closed` flag and `getState` fallback and the `src/__tests__/viewMounting.test.ts` suite; add window-scoped listeners
    - _Requirements: 17.11, 6.9_

- [ ] 18. B8: Naming, formatting and docs
  - [ ] 18.1 Rename files (B8-01)
    - camelCase for TypeScript except `FileLeaf`, `TagNode`, `TreeRoot`; PascalCase for Svelte; two-step `git mv` for `eventlistener.ts`
    - _Requirements: 18.1, 18.2, 18.3_

  - [ ] 18.2 Format with tabs (B8-02)
    - Run Prettier on surviving and new files
    - _Requirements: 18.4_

  - [ ] 18.3 Write the architecture docs (B8-03)
    - As-is and to-be diagrams matching the final code
    - _Requirements: 18.5_

  - [ ] 18.4 Run the final checks (B8-04)
    - Confirm the final `src/` layout, file sizes, `main.ts` scope, zero scanner findings except documented exceptions; record results against `architecture_and_roadmap.md` section 6
    - _Requirements: 18.6, 18.7, 18.8, 18.9, 19.1, 19.5, 19.6, 19.7, 19.9_

- [ ] 19. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Each task references specific requirements for traceability.
- Property tests validate the universal correctness properties; unit tests validate examples and edge cases.
- Requirement 5.9 asks for one execution of the Manual_Checklist in a test vault after task 6.5, recorded in its Run record before task 7.1 starts. That step needs a person and is not a coding task, so it has no task here; it is stated as a gate in the note under task 7. Behavior-changing tasks in A4, A5, A6 and B7 keep the checklist items current (Req 5.15).
- Checkpoint 5 must pass before Phase A behavior changes start (Requirement 5.10).
- A6 progress: task 9.5 is done (D-33 default applied, `normalizeSettings`). Task 9.4 (release workflow) was skipped by the owner and is a closed marker; requirements 8.7, 8.8 and 8.11 apply only if it is picked up later. Tasks 9.1 to 9.3 and 9.6 are not changed here.
- Phase C (task 20) needs a running Obsidian with the test vault and human review. Capturing the baseline and the matrix captures, running the theme matrix pass, the owner reviews at the gates (after 20.12 for the toolbar, after 20.13 for the D-69 trial, after 20.19, after 20.23 for the metadata header) and the owner sign-off in 20.35 are manual steps that a person performs, like the Requirement 5.9 run. They are not coding tasks, and the coding tasks only prepare and record them. The tasks in task 20 carry no property tests (Phase C changes no behavior); they are checked by `npm run check:ui`, acceptance greps, the unchanged test suite and captures.
- Execution order: 1 to 10, then 20 and 21, then 11 to 19. In the dependency graph, the Phase C waves come after the last Phase A wave and before the B1 waves.
- A5 progress: tasks 8.1 to 8.5 are done (D-55 is the default for staged create and remove; D-31 was decided in 8.3). Nothing is left in A5 except the optional property tests 8.6 and 8.7 and the owner's manual storage checks.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3", "1.4"] },
    { "id": 3, "tasks": ["1.5"] },
    { "id": 4, "tasks": ["2.1"] },
    { "id": 5, "tasks": ["2.2"] },
    { "id": 6, "tasks": ["2.3"] },
    { "id": 7, "tasks": ["2.4"] },
    { "id": 8, "tasks": ["2.5", "2.7"] },
    { "id": 9, "tasks": ["2.6"] },
    { "id": 10, "tasks": ["2.8"] },
    { "id": 11, "tasks": ["2.9"] },
    { "id": 12, "tasks": ["3.1"] },
    { "id": 13, "tasks": ["3.2"] },
    { "id": 14, "tasks": ["3.3"] },
    { "id": 15, "tasks": ["3.4"] },
    { "id": 16, "tasks": ["3.5"] },
    { "id": 17, "tasks": ["4.1"] },
    { "id": 18, "tasks": ["4.2", "4.3"] },
    { "id": 19, "tasks": ["4.4"] },
    { "id": 20, "tasks": ["4.5"] },
    { "id": 21, "tasks": ["6.1", "6.2", "6.3", "6.4", "6.5"] },
    { "id": 22, "tasks": ["6.6", "6.7", "6.8"] },
    { "id": 23, "tasks": ["7.1"] },
    { "id": 24, "tasks": ["7.2"] },
    { "id": 25, "tasks": ["7.3"] },
    { "id": 26, "tasks": ["7.4"] },
    { "id": 27, "tasks": ["7.5"] },
    { "id": 28, "tasks": ["7.6"] },
    { "id": 29, "tasks": ["7.7"] },
    { "id": 30, "tasks": ["7.8"] },
    { "id": 31, "tasks": ["7.9"] },
    { "id": 32, "tasks": ["7.10", "7.11", "7.12", "7.13", "7.14"] },
    { "id": 33, "tasks": ["7.15"] },
    { "id": 34, "tasks": ["7.16"] },
    { "id": 35, "tasks": ["7.20"] },
    { "id": 36, "tasks": ["7.17"] },
    { "id": 37, "tasks": ["7.18"] },
    { "id": 38, "tasks": ["7.19"] },
    { "id": 39, "tasks": ["7.21"] },
    { "id": 40, "tasks": ["7.22"] },
    { "id": 41, "tasks": ["7.23", "7.24", "7.25"] },
    { "id": 42, "tasks": ["8.1"] },
    { "id": 43, "tasks": ["8.2"] },
    { "id": 44, "tasks": ["8.3"] },
    { "id": 45, "tasks": ["8.4"] },
    { "id": 46, "tasks": ["8.5"] },
    { "id": 47, "tasks": ["8.6", "8.7"] },
    { "id": 48, "tasks": ["9.1"] },
    { "id": 49, "tasks": ["9.2", "9.4", "9.5", "9.6"] },
    { "id": 50, "tasks": ["9.3"] },
    { "id": 51, "tasks": ["20.1"] },
    { "id": 52, "tasks": ["20.2"] },
    { "id": 53, "tasks": ["20.3", "20.4"] },
    { "id": 54, "tasks": ["20.5", "20.30"] },
    { "id": 55, "tasks": ["20.6", "20.7"] },
    { "id": 56, "tasks": ["20.8"] },
    { "id": 57, "tasks": ["20.9"] },
    { "id": 58, "tasks": ["20.10"] },
    { "id": 59, "tasks": ["20.11"] },
    { "id": 60, "tasks": ["20.12"] },
    { "id": 61, "tasks": ["20.13"] },
    { "id": 62, "tasks": ["20.14"] },
    { "id": 63, "tasks": ["20.15"] },
    { "id": 64, "tasks": ["20.16"] },
    { "id": 65, "tasks": ["20.17"] },
    { "id": 66, "tasks": ["20.18"] },
    { "id": 67, "tasks": ["20.19"] },
    { "id": 68, "tasks": ["20.20"] },
    { "id": 69, "tasks": ["20.21"] },
    { "id": 70, "tasks": ["20.22"] },
    { "id": 71, "tasks": ["20.23"] },
    { "id": 72, "tasks": ["20.24"] },
    { "id": 73, "tasks": ["20.25"] },
    { "id": 74, "tasks": ["20.26"] },
    { "id": 75, "tasks": ["20.27", "20.29"] },
    { "id": 76, "tasks": ["20.28"] },
    { "id": 77, "tasks": ["20.31"] },
    { "id": 78, "tasks": ["20.32"] },
    { "id": 79, "tasks": ["20.33"] },
    { "id": 80, "tasks": ["20.34"] },
    { "id": 81, "tasks": ["20.35"] },
    { "id": 82, "tasks": ["11.2", "11.3"] },
    { "id": 83, "tasks": ["11.1", "11.6", "11.7", "11.8"] },
    { "id": 84, "tasks": ["11.4"] },
    { "id": 85, "tasks": ["11.5", "11.9", "11.10", "11.11"] },
    { "id": 86, "tasks": ["12.1", "12.3"] },
    { "id": 87, "tasks": ["12.2"] },
    { "id": 88, "tasks": ["12.4", "12.5", "12.6", "12.7"] },
    { "id": 89, "tasks": ["13.1"] },
    { "id": 90, "tasks": ["13.2"] },
    { "id": 91, "tasks": ["13.3", "13.4"] },
    { "id": 92, "tasks": ["13.5"] },
    { "id": 93, "tasks": ["13.6"] },
    { "id": 94, "tasks": ["14.1"] },
    { "id": 95, "tasks": ["14.2"] },
    { "id": 96, "tasks": ["14.3"] },
    { "id": 97, "tasks": ["14.4"] },
    { "id": 98, "tasks": ["14.5", "14.6"] },
    { "id": 99, "tasks": ["14.7"] },
    { "id": 100, "tasks": ["14.8"] },
    { "id": 101, "tasks": ["15.1"] },
    { "id": 102, "tasks": ["15.2"] },
    { "id": 103, "tasks": ["15.3"] },
    { "id": 104, "tasks": ["16.1", "16.2"] },
    { "id": 105, "tasks": ["16.3"] },
    { "id": 106, "tasks": ["16.4"] },
    { "id": 107, "tasks": ["16.5"] },
    { "id": 108, "tasks": ["16.6"] },
    { "id": 109, "tasks": ["17.1", "17.7"] },
    { "id": 110, "tasks": ["17.2", "17.8"] },
    { "id": 111, "tasks": ["17.3"] },
    { "id": 112, "tasks": ["17.4"] },
    { "id": 113, "tasks": ["17.5"] },
    { "id": 114, "tasks": ["17.6"] },
    { "id": 115, "tasks": ["18.1"] },
    { "id": 116, "tasks": ["18.2"] },
    { "id": 117, "tasks": ["18.3"] },
    { "id": 118, "tasks": ["18.4"] }
  ]
}
```
