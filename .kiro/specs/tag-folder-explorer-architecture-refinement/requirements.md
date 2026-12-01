# Requirements Document

## Introduction

Tag Folder Explorer is a desktop-only Obsidian community plugin (TypeScript, Svelte 5, esbuild) that builds virtual folders from nested YAML frontmatter tags. Folder metadata (description, legend, pinned, bookmark, Raindrop link) is stored as one JSON file per tag folder in the hidden vault folder `.TagNodeMeta`.

This feature delivers the plan in `codebase_plan/`. Phase A fixes review warnings and correctness issues in place (A0 to A7). Phase C polishes the user interface visually (C0 to C9, `codebase_plan/05_phase_c_ui_ux/`). Phase B restructures the code base into layers with one-way dependencies (B1 to B8). The requirements honor the owner decisions in `codebase_plan/00_context_and_decisions/02_decisions_log.md` and the rules in `AGENTS.md`.

Phase order: A0, A1, A2, A3, A7, A4, A5, A6, then C0 to C9, then B1 to B8 (D-56, owner). Phase A is complete. The Phase C folder is numbered `05` only to keep existing links valid. B1 depends on C9. Requirement 21 (Phase C) sits after Requirement 8 in this document, and its number follows the order in which it was added. Items still open in the decisions log (D-32 to D-34, D-37, D-40, D-41, D-49 and D-51) have a stated default behavior below. D-55 is a default (A5-02) and is stated in Requirement 7. D-30, D-31, D-38 and D-39 are decided and are reflected in the requirements below. D-30 (owner): the command "Pull all tags from body into metadata" stays and is reimplemented so that it never writes the note body.

D-50 is decided (owner, A4-02 review, applied in A4-04): the metadata cache is read only for the first build after launch, and every sync handler, including the one triggered by the metadata cache `changed` event, reads the note itself. D-49 stays open with its default behavior.

D-52 is decided (owner, A4 review): the ribbon icon and the command "Launch tag file explorer" open a new tab every time and never focus an existing explorer. Task A4-07 (reuse the existing leaf) was removed from the plan and its number is unused. The other A4 numbers did not change. D-54 is a default (A4-08): a changed "Folders to skip in tree" is applied by one debounced rebuild through the shared flag. D-55 is a default (A5-02, tasks A5-01 and A5-02 are done): the FolderMetaStore registers or removes folder metadata in memory at once and writes the file in the background, where the caller cannot wait. D-53 is decided (owner, A4-08 review): an entry matches the folder itself and every path that starts with the entry followed by `/`, so `Subject/Maths` no longer excludes `Subject/Maths2`.

D-35 is superseded by D-42. D-42 to D-48 are decided (lock and legend fixes, tasks A4-12 to A4-17) and are reflected in the requirements below.

D-56 and D-57 are decided (owner): Phase C runs before Phase B and is visual only, with no behavior, data or API change. D-58, D-59, D-60, D-62, D-64, D-71 and D-72 are defaults and are stated in Requirement 21. D-61, D-63, D-65, D-66, D-67, D-68, D-69 and D-70 are decided (owner) and are stated in Requirement 21: D-61 two-row toolbar, D-63 compact flat metadata header, D-65 the word "file" stays in user-facing text, D-66 no screenshots are committed and captures stay local and git-ignored, D-67 the theme matrix is Default light and dark, Minimal, Things and Catppuccin, D-68 the status line shows Ready or Working only, D-69 path segments are clickable as a trial that is committed on its own and can be reverted alone, and D-70 the existing Raindrop button stays as it is (fixed Raindrop blue, label revealed on hover, C6-04 skipped). D-69 is the one exception to "visual only". Phase C does the visual work of B7-02 (icons) and B7-05 (theming and CSS), which shrink to acceptance greps, and B7-06 (accessibility) stays in Phase B (Requirement 17).

## Glossary

- **Plugin**: The Tag Folder Explorer Obsidian plugin.
- **Tree**: The in-memory virtual folder tree made of TreeRoot, TagNode and FileLeaf objects.
- **TreeRoot**, **TagNode**, **FileLeaf**: The domain classes for the tree root, a virtual tag folder, and a note in a folder.
- **Orchestrator**: The single entry point for all mutations of notes, folders and folder metadata.
- **OperationLock**: The serial queue that runs one mutation at a time and publishes a busy state.
- **OperationContext**: An object with `batchId` and `parent` that groups nested operations of one user action.
- **Journal**: A hook interface that receives operations grouped by `batchId`, for future undo and redo. It is a no-op in this feature.
- **ChangeBus**: The publisher of scoped change events (`tree`, `node:<path>`, `file:<path>`).
- **TreeSynchronizer**: The component that applies external vault and metadata changes to the Tree.
- **EventListener**: The component in `eventlistener.ts` (renamed `eventListener.ts` in B1-04) that subscribes to the vault and metadata cache events and passes them to the Orchestrator sync handlers.
- **Batch_Debouncer**: The utility `createBatchDebouncer({ delayMs, maxWaitMs, run })` in `utils/debounce.ts`, with `schedule`, `cancel`, `flush` and `dispose`. It uses one quiet-period timer for all notes, so a burst of changed notes becomes one batch.
- **Tree_Batch**: The Orchestrator method `batchTreeUpdates(work)`. Inside a batch, `treeChanged()` only records that the Tree changed, and the outermost batch invalidates the cache and notifies the views once.
- **TreeQueries**: The read-only, lock-free query service that returns view models per UI section.
- **UiApi**: The slim facade through which the UI invokes mutations.
- **TreeState**: The reactive Svelte state object that holds the tree, the current path and navigation state.
- **noteEditor**: The `io/` module that edits note YAML frontmatter.
- **FolderMetaStore** (`folderMetaStore`): The `io/` module (`io/folderMetaStore.ts`, with the pure merge rules in `io/folderJson.ts`) that reads and writes folder metadata JSON through `vault.adapter` with an in-memory cache and one write chain for the whole store.
- **Attribute_Engine**: The single generic service for legend, pinned and bookmark operations (kinds) on files and folders.
- **Metadata_Folder**: The hidden vault folder `.TagNodeMeta`.
- **Review_Scanner**: The Obsidian community plugin review bot, reproduced locally by ESLint with `eslint-plugin-obsidianmd`.
- **Lint_Pipeline**: The npm scripts `lint`, `check`, `test` and `build`, and from Phase C (C1-02) the UI_Guard script `check:ui`.
- **Phase_C**: The UI and UX polish phase C0 to C9, which runs after Phase A and before Phase B (D-56) and changes only how the Plugin looks and reads.
- **Design_Tokens**: The `--tf-*` CSS custom properties defined once on the view root class `.tag-folder-explorer`, each mapped to an Obsidian CSS variable (D-58).
- **Icon_Component**: The one Svelte component `Icon` that renders every glyph through Obsidian's `setIcon`, with two sizes, `s` and `xl` (D-59).
- **UI_Guard**: The dev script `scripts/check-ui.mjs`, run as `npm run check:ui`, that counts color literals, pasted SVG, static inline styles, `title=` attributes, pixel font sizes and unprefixed global classes (D-72). It is not part of the bundle.
- **Theme_Matrix**: The fixed list of themes and settings on which Phase C is verified in light and dark (D-67), defined in C0-01.
- **Design_Language**: The rules every Phase C task follows, published in C0-03 as `docs/ui-design-language.md`.
- **Legend_Palette**: The six legend colors red, orange, yellow, green, blue and purple, drawn from the Obsidian variables `--color-red` to `--color-purple` while the stored color names stay unchanged (D-60).
- **Composition_Root**: The `createServices()` function that builds and wires all services once.
- **PluginContext**: A narrow interface exposing `app`, `manifest` and `settings` to services, so no service imports the Plugin class.
- **Release_Workflow**: The GitHub Actions workflow that builds and publishes a tagged release with attestations.
- **Manual_Checklist**: `docs/manual-test-checklist.md`.

## Requirements

### Requirement 1: Lint, type-check, format and test harness (A0)

**User Story:** As a maintainer, I want a working lint, type-check, format and test pipeline, so that every later task can show measurable results.

#### Acceptance Criteria

1. THE Lint_Pipeline SHALL provide the npm scripts `lint`, `check`, `test` and `build`.
2. THE Lint_Pipeline SHALL run ESLint 10 with `eslint-plugin-obsidianmd`, configured to reproduce the Review_Scanner findings.
3. THE Lint_Pipeline SHALL run `svelte-check` as part of `check`.
4. THE Lint_Pipeline SHALL format files with Prettier configured for tab indentation.
5. THE Plugin repository SHALL enable `strict` in `tsconfig.json` and SHALL keep `noUnusedLocals` disabled while the D-17 lock-related items exist (owner decision), until the lock refinement revisits it.
6. THE Plugin repository SHALL remove the unused `.eslintrc` and `.eslintignore` files.
7. THE Plugin repository SHALL remove unused packages from `package.json` and pin the `obsidian` dependency to an explicit version.
8. THE Plugin repository SHALL replace the `builtin-modules` dependency.
9. THE Plugin repository SHALL stop tracking `dist/manifest.json`, `dist/styles.css`, `mainold.ts.txt` and other build artifacts or junk files.
10. THE Plugin repository SHALL preserve the rollback register sample files under `docs/`.
11. THE Lint_Pipeline SHALL run Vitest with a mock of the `obsidian` module and at least one passing test.
12. WHEN the Lint_Pipeline completes the A0 tasks, THE Plugin SHALL show the same observable behavior as before the tasks.

### Requirement 2: Shared type definitions (A1)

**User Story:** As a maintainer, I want named types in place of untyped values, so that the compiler and type-aware lint rules can detect errors.

#### Acceptance Criteria

1. THE Plugin SHALL provide a `src/types/` module containing `Frontmatter`, `FolderMetadata`, `FileMetadata`, `SelfLegend`, `PinnedState`, `Result<T>`, `ClipboardPayload`, `NavState` and the Obsidian private-API shims.
2. THE Plugin SHALL type every `processFrontMatter` callback parameter with `Frontmatter`.
3. THE Plugin SHALL parse folder metadata JSON through a typed helper that returns `FolderMetadata`.
4. THE Plugin SHALL return `Result<T>` from every mutation, in place of untyped `{ success, error }` objects with `error?: any`.
5. THE Plugin SHALL type the output of `serializeTree`.
6. THE Plugin SHALL access Obsidian private APIs only through typed shims in `obsidianShims.ts`.
7. THE Plugin SHALL type the Svelte module declaration and `setState` parameters.
8. THE Plugin SHALL type clipboard payloads through `ClipboardPayload` and the guard `isClipboardPayload`.
9. THE Plugin SHALL use type guards or `unknown` narrowing instead of `as` casts to resolve type warnings.
10. WHEN a suppression comment is unavoidable, THE Plugin SHALL include a description in the comment and list the suppression in the A1 overview.
11. WHEN A1 is complete, THE Review_Scanner SHALL report zero `no-unsafe-*`, `no-explicit-any` and `no-redundant-type-constituents` findings, except documented exceptions.
12. WHEN A1 is complete, THE Plugin SHALL show the same observable behavior as before A1.

### Requirement 3: Mechanical lint fixes (A2)

**User Story:** As a maintainer, I want unused code, dead code and simple rule violations removed, so that the scanner findings drop without design decisions.

#### Acceptance Criteria

1. THE Plugin SHALL contain no unused imports or unused variables, except the documented D-17 lock-related items (about 15, in `orchestrator.ts`) covered by criterion 2.
2. THE Plugin SHALL keep the D-17 lock-related code (the lock strings in move, duplicate, recreate and remove-folder, plus `sourceTagNode`, `fileName`, `currLegendColor` and the `metadata` of the lock methods) unchanged, and SHALL NOT delete, rename, annotate or refactor it, and SHALL list these items as documented lint exceptions.
3. THE Plugin SHALL record the intent of the D-17 lock-related code in `docs/lock-design.md`.
4. THE Plugin SHALL fix all `no-useless-escape`, `no-useless-assignment`, `no-empty`, `no-prototype-builtins`, `await-thenable` and `require` findings.
5. THE Plugin SHALL use `activeDocument` in place of `document`, `activeWindow` timers in place of global timers, `instanceof` in place of type casts, and `createEl` in place of `document.createElement`.
6. THE Plugin SHALL obtain the config folder through `app.vault.configDir`.
7. THE Plugin SHALL use sentence case for the command name "Launch tag file explorer" and the view name "Tag explorer", and SHALL keep the command and view IDs unchanged.
8. THE Plugin SHALL delete `writeToRollbackRegister`, the four `*Test` event handlers and commented-out code.
9. THE Plugin SHALL keep a no-op `Journal` hook in place of the rollback register, and SHALL document the rollback idea in `docs/rollback-design.md`.
10. THE Plugin SHALL provide one copy each of the hash helper and the vault-path helper. The file-name sanitiser (`sanitizeFileName`, `toHashtagSafe`) was collapsed in A2-04 and later removed, because names are checked and not cleaned (D-38, D-39).
11. THE Plugin SHALL route diagnostic output through a `logger` utility, and SHALL contain no direct `console` calls.
12. THE Plugin SHALL use `import type` for classes used only as types.
13. THE Orchestrator source file SHALL remain unformatted by Prettier until it is deleted (D-29).

### Requirement 4: Promise correctness and user feedback (A3)

**User Story:** As a user, I want failed operations to be reported and actions to complete in order, so that the tree matches my notes and I know when something fails.

#### Acceptance Criteria

1. THE Plugin SHALL await or explicitly handle every promise, so that `no-floating-promises` and `no-misused-promises` report zero findings.
2. WHEN a note is renamed or modified outside the Plugin, THE TreeSynchronizer SHALL complete the tree update before the tree broadcast.
3. WHEN the Svelte view is re-mounted, THE Plugin SHALL await the previous unmount before mounting.
4. THE Plugin SHALL handle errors in commands and in `activateTagExplorerView`.
5. THE Plugin modals SHALL accept async callbacks and await them.
6. IF an operation started by the user fails, THEN THE Plugin SHALL show a `Notice` with a short, specific message that states what failed and why.
7. IF an operation started from a modal fails, THEN THE modal SHALL stay open and THE Plugin SHALL show a `Notice`, and WHEN the operation succeeds, THE modal SHALL close (policy defined in task A3-05).
8. WHILE decision D-37 is open, WHEN a note is renamed into an excluded folder outside the Plugin, THE TreeSynchronizer SHALL keep the current behavior (the note stays in the tree, because the delete handler is called with the new path while the path map holds the old path), and the characterization test SHALL record it as current behavior.
9. WHEN a modal confirm handler is asynchronous, THE modal SHALL disable the confirm button while the handler runs and SHALL close after the handler succeeds (A3-04).
10. IF a modal confirm handler fails, THEN THE modal SHALL stay open, SHALL enable the confirm button again and SHALL show `Notice("Action failed: <reason>")`.
11. WHEN a note or folder is renamed to a name that already exists, THE Plugin SHALL complete the rename with a number appended (`name 1` for notes, `name_1` for folders) and SHALL NOT report an error.
12. WHEN the user confirms a rename prompt, THE Plugin SHALL check the typed name and SHALL NOT clean the name silently (D-38).
13. THE note-name check SHALL refuse an empty name and a name that contains any of `\ / : * ? " < > | # ^ [ ]`.
14. THE folder-name check SHALL trim surrounding whitespace, SHALL convert each run of whitespace characters into one `_`, SHALL keep typed underscores unchanged, and SHALL accept only the characters `A-Z a-z 0-9 _ -` in the result.
15. IF a typed name consists only of whitespace, THEN THE rename prompt SHALL treat the name as empty and SHALL refuse the name.
16. IF a typed name is unsafe, THEN THE Plugin SHALL refuse the name before any note, tag or metadata file is touched, SHALL keep the dialog open and SHALL show a `Notice` that lists the disallowed characters.
17. WHEN the user confirms the new-note prompt or the new-folder prompt, THE Plugin SHALL apply the same name check as the rename prompt before any note, tag, node or lock flag is touched (D-39).
18. WHEN the user confirms the new-note prompt or the new-folder prompt with a blank name, THE Plugin SHALL use the default name `Untitled`.
19. THE Plugin SHALL provide `checkFileName`, `checkFolderName` and `InvalidNameError` in `utils/nameValidation.ts`.
20. THE `renameFolder` operation SHALL NOT check the name itself, because `moveFolderToFolder` calls `renameFolder` with a generated name and a failed check would leave the move half done.
21. WHILE decision D-40 is open, THE folder-name check SHALL accept ASCII characters only, aligned with `checkIfTagIsValid`, and widening `checkIfTagIsValid` and `checkFolderName` together SHALL be a separate task if the owner decides so.
22. THE Plugin SHALL provide `utils/notify.ts` with `notifyInfo(message)`, `notifyError(message, error?)`, `reportFailure(error)` and `reportResult(result)`, and `notify.ts` SHALL be the only module that creates a `Notice`.
23. WHEN `notifyError` is called with an error, THE notify module SHALL log the error through the logger and then show the `Notice`.
24. WHEN `reportResult` receives a successful or missing result, THE notify module SHALL show no `Notice`.
25. THE Plugin SHALL keep the wording of every notice in the `MESSAGES` object in `utils/messages.ts`, except the unsafe-name messages, which stay with the rules in `utils/nameValidation.ts`.
26. IF the error passed to `reportFailure` is a `UserMessageError` (defined in `types/result.ts`, and `InvalidNameError` is one), THEN THE notify module SHALL show the message as written and SHALL NOT log the error as a fault.
27. IF the error passed to `reportFailure` is the `BUSY_ERROR` constant (text "Inconsistency flag is true"), THEN THE notify module SHALL show "Another action is still running. Try again in a moment."
28. IF the error passed to `reportFailure` is any other error, THEN THE notify module SHALL log the error and show "Action failed: <reason>".
29. THE operations SHALL NOT show notices themselves, so that a read such as `readLegendStatusOfFile`, which the UI calls once per row, cannot flash a notice per row.
30. THE Plugin SHALL show failure notices in the commands and startup code in `main.ts`, in all modal confirm handlers, in the pin, legend and folder duplication actions of `MainView`, in the drag-and-drop actions of `TagExplorer` and in the saves of `MetadataView`.
31. IF the user enters an invalid Raindrop link, THEN THE Plugin SHALL show a `Notice`.
32. WHEN the TreeSynchronizer fails to apply a change made outside the Plugin, THE Plugin SHALL log the failure and SHALL NOT show a `Notice`.
33. WHEN an operation succeeds, THE Plugin SHALL show no `Notice`, except a one-line summary for a bulk operation.
34. THE paste operation of task A4-05 SHALL return its refusals as `UserMessageError`s with the texts of Requirement 6, criteria 63 to 66 and 70, THE `reportPasteResult` function SHALL show them and the notice for skipped items (Requirement 6, criterion 69), and WHEN task B4-06 runs, `revealFileInNavigation` SHALL return a `Result` and show a `Notice` on failure.
35. WHEN task B1-02 replaces the lock flag with the OperationLock, THE Plugin SHALL remove `BUSY_ERROR` and the busy branch of `reportFailure`, and WHEN task B5-02 replaces the controller calls, THE Plugin SHALL replace the `reportResult(await controller...)` calls with UiApi calls and SHALL keep `reportFailure`.
36. THE Manual_Checklist SHALL contain the section "Notices (A3-05)" covering each failure path above that a person can trigger, and the unit tests SHALL cover the rest (a failed tree build and a metadata save that throws).

### Requirement 5: Characterization tests (A7)

**User Story:** As a maintainer, I want tests that pin today's behavior before behavior changes, so that later changes are deliberate.

#### Acceptance Criteria

1. THE Plugin test suite SHALL cover tree building from a fake vault, including `TreeRoot.create`, `recomputeTree` and `getSortedTree` output.
2. THE Plugin test suite SHALL cover external sync for create, rename, modify and delete.
3. THE Plugin test suite SHALL cover legend cycle order, pinned and bookmark toggles, and the lock rule that a 🔒 entry blocks cycling, using one table-driven test set.
4. THE Plugin test suite SHALL cover `hashTagPath`, `checkIfTagIsValid`, `checkFileName`, `checkFolderName`, tag normalization and `getTags`.
5. THE Plugin test suite SHALL compare serializer output and a sample vault against golden files in `src/__tests__/golden/`.
6. FOR ALL valid `FolderMetadata` values, serializing then parsing then serializing SHALL produce an equivalent value (round-trip property).
7. THE Plugin SHALL provide the Manual_Checklist with the sections Test vault, UI test data, Theme matrix, Startup and view, Tags and tree, File and folder operations, Naming and dialogs, Attributes, Folder metadata storage, UI and accessibility, Notices (A3-05), Release and Run record, covering drag and drop, modals, view state restore, popout windows and storage restore.
8. THE Plugin SHALL record current quirks, including the inverted Ctrl plus empty-parent drag-and-drop branch (D-34), the rename-into-excluded-folder behavior (D-37) and the space-in-tag-segment behavior (D-41), as tests or checklist entries marked as current behavior.
9. WHEN A7 is complete, THE Manual_Checklist SHALL have been executed once in a test vault by a person, and the result SHALL be recorded as a row in the Run record of the Manual_Checklist before the A4 tasks begin.
10. THE A7 tests SHALL run before the A4 and A5 tasks begin.
11. WHILE decision D-41 is open, THE Plugin SHALL keep the current behavior for tag segments that `addChildNode` rewrites, and the characterization tests (`treeBuild.test.ts`, `syncDiff.test.ts`) SHALL record it as current behavior.
12. THE A7-03 attribute table SHALL record the legend, pinned and lock findings (including the folder legend writes that are skipped and the second legend color on one note) as current behavior, and the tasks A4-12 to A4-17 SHALL be the only changes that flip those scenarios, each flip made deliberately.
13. THE Manual_Checklist SHALL record that copy, cut and paste of items, hard delete of a file, and lock, unlock and direct folder color have no user interface and are not checked by hand, and the unit tests SHALL cover them, including the validation of clipboard payloads (`pasteClipboard.test.ts`), and WHEN copy, cut and paste controls are built, THE Manual_Checklist SHALL be run once for paste with an empty clipboard, with text from another application, after deleting one of several copied notes, and with a note copied in one vault and pasted in another.
14. THE Manual_Checklist SHALL mark each item that records odd behavior as "current behavior" and SHALL reference the open decision (D-34, D-37, D-41 or D-51) where one applies, and SHALL tag each item that depends on later work with "(after A4-xx)", "(after A5)", "(after A6-01)" or "(after B7)".
15. WHEN a task changes a behavior that a Manual_Checklist item tagged "(after ...)" or marked "current behavior" describes, THE task SHALL update that item in the same change and SHALL name the item in its task record (criterion 11 of Requirement 19).

### Requirement 6: Behavior-affecting fixes (A4)

**User Story:** As a user, I want deletion, reading, startup and settings to behave correctly, so that my vault data stays consistent.

#### Acceptance Criteria

1. WHEN the Plugin deletes a note, THE Plugin SHALL call `fileManager.trashFile`, so that deletion follows the user's deletion setting (D-19).
2. WHEN the Plugin reads tags after a write, THE noteEditor SHALL read the note through `vault.read` and `parseYaml`, without `processFrontMatter` (D-21).
3. WHEN the Plugin builds the first Tree after launch (`TreeRoot.create`, which calls `recomputeTree(settings, "cached")`), THE Plugin SHALL use the metadata cache for notes that have a cache entry and a direct read for notes without one.
4. THE Plugin SHALL write tags and properties through `processFrontMatter` only.
5. WHEN the workspace layout is ready at startup, THE Plugin SHALL build the Tree once through `TreeRoot.create`, without waiting for the metadata cache `resolved` event, and SHALL report the build status as building, ready or failed through `getTreeStatus()`. WHILE the status is building, THE views SHALL display "Building tag tree...", and IF the build fails, THEN THE views SHALL display "The tag tree could not be built. Reload the plugin to try again." and the failure notice of A3-03 SHALL stay. WHEN the build ends, THE Plugin SHALL render every open view that is not yet mounted, inside the render queue (D-49, A4-03).
6. WHEN the metadata cache emits `changed` for a note, THE TreeSynchronizer SHALL sync that note after the re-parse by reading the note fresh through `vault.read` and `parseYaml`, and SHALL NOT use the `cache` argument of the event (D-50).
7. WHEN `vault.modify` or the metadata cache `changed` event arrives for one or more notes, THE EventListener SHALL pass the notes to the Batch_Debouncer under the path of each note, with `SYNC_DEBOUNCE_MS` set to 400 and `SYNC_MAX_WAIT_MS` set to 2000, so that a burst of events runs as one batch, the two events of one save count once per note, each note is synced once per batch and the views refresh once per batch (A4-04).
8. IF the clipboard cannot be read, holds no tag folder payload, holds content that fails `isClipboardPayload`, or holds more than `MAX_CLIPBOARD_ITEMS` items, THEN THE Plugin SHALL show a `Notice` with the message of criteria 63 to 66 and SHALL leave the Tree unchanged.
9. THE Plugin SHALL register drag, timer and body-class listeners on the window that hosts the view, including popout windows, and SHALL remove them on unload.
10. WHEN the user runs the command "Launch tag file explorer" or clicks the ribbon icon, THE Plugin SHALL open a new tab every time, whether or not a Tag explorer leaf exists, and SHALL NOT change or focus an existing explorer (D-52, A4-07 removed).
11. THE Plugin SHALL parse the "Folders to skip in tree" setting with `parseExcludedFolders` in `utils/excludedFolders.ts`, which handles every line break (`\n`, `\r\n`, `\r`), spaces and tabs around an entry, slashes at either end, backslashes (through `normalizePath`), repeated slashes, blank lines and repeated entries, drops an entry that is only slashes, and keeps case significant, and `TreeRoot.recomputeTree` SHALL use it.
12. WHEN the user changes the "Folders to skip in tree" setting, THE Plugin SHALL rebuild the Tree after the typing has paused for `EXCLUSION_UPDATE_DELAY_MS` (800 ms, at most `EXCLUSION_UPDATE_MAX_WAIT_MS` (30 s) while the user keeps typing), and only WHEN the parsed list differs from the list the Tree was built with, through `Orchestrator.recomputeTreeFromSettings(settings)`, which takes the shared flag, reads every note fresh and notifies the views once (D-54).
13. THE Plugin SHALL delete the body-tag functions `removeTagFromFileBody`, `removeTagFromFile`, `replaceTagInFileBody`, `replaceTagInFile`, `convertBodyTagsToYaml` and `extractAllTagsFromFileBody`, together with the functions `readAllTagsFromFile`, `hasTag` and `hasTagAnywhere`, which have no caller (`readAllTagsFromFile` mixed in body tags, which D-02 rules out), after a usage check (D-02).
14. THE Plugin SHALL keep the command "Pull all tags from body into metadata" (id `pull-tags-into-frontmatter`, D-30 decided by the owner) and SHALL reimplement `shiftTagsFromBodyToMetadata` so that it reads the note content once through `vault.read` (not the metadata cache), collects the tags that `checkIfTagIsValid` accepts from the same string with the pure parser `utils/bodyTags.ts` while skipping the properties block, fenced code blocks, inline code, headings that start with `#` and numbers such as `#123`, skips a tag the Plugin cannot use (for example `#café`) while still adding the other tags, and writes only the missing tags to the `tags` property with `processFrontMatter`, keeping the existing order, and not writing at all WHEN no tag needs adding. The notice "Could not move tags into properties." SHALL appear only WHEN the note cannot be read or written.
15. THE command `pull-tags-into-frontmatter` SHALL NOT write the note body (no `vault.process`, no offsets, no slicing), so the body is byte-identical before and after, and a second run on the same note SHALL change nothing.
16. THE Plugin SHALL read and write tags in YAML frontmatter only, and SHALL treat notes with only inline `#tags` as untagged.
17. WHILE decision D-34 is open, THE Plugin SHALL keep the current drag-and-drop behavior for Ctrl plus empty source parent.
18. THE Plugin SHALL release the lock flag on every error return of every operation that takes the flag, so that a failed `renameFolder` (the removal of the old tag fails) or a failed `removeFileFromFolder` (the `TFile` is missing) leaves the Plugin unlocked (A4-10).
19. THE Plugin SHALL have the tests for criterion 18 written and failing before the fix, and the release-on-failure tests SHALL be reused when B1-02 replaces the flag with the OperationLock.
20. WHEN a folder is renamed to its own current name, THE Plugin SHALL return success with the path unchanged, SHALL edit no note, SHALL rename no metadata file and SHALL NOT broadcast a change (A4-11).
21. WHEN a folder is renamed to a name that a sibling folder has, THE Plugin SHALL append a number (`name_1`).
22. WHEN `moveFolderToFolder` calls `renameFolder` with a generated name, THE Plugin SHALL keep the current behavior.
23. THE owner has decided for the behavior change of criterion 20 (recorded in A4-11): a case-only name change stays a new name, and an unchanged name closes the dialog without a notice.
24. THE owner decision on D-41 SHALL be requested before the A4 tasks that change the read and sync paths start, and IF the owner decides on a fix, THEN the fix SHALL use one shared helper for the segment lookup and SHALL update the pinned tests deliberately.
25. WHEN a folder legend color is set and the folder already has a color, THE Orchestrator SHALL replace the stored color with the new color (A4-12, D-42).
26. IF the folder `SelfLegend` is locked, THEN THE Orchestrator SHALL refuse a set, a clear and a cycle of the folder legend with the message "SelfLegend is locked" and SHALL write nothing.
27. IF the color to set equals the stored folder legend color, THEN THE Orchestrator SHALL refuse the call with the message "This folder's legend is already <color>" and SHALL write nothing.
28. IF a folder legend clear is requested and the folder has no legend color, THEN THE Orchestrator SHALL refuse the call with the message "This folder has no legend color to remove" and SHALL write nothing.
29. WHEN a folder legend lock is requested and `SelfLegend.locked` is false or missing, THE Orchestrator SHALL set `locked` to true and keep the stored color, and IF `locked` is already true, THEN THE Orchestrator SHALL refuse the call with the message "SelfLegend is already locked".
30. WHEN a folder legend unlock is requested and `SelfLegend.locked` is true, THE Orchestrator SHALL set `locked` to false and keep the stored color, and IF `locked` is not true, THEN THE Orchestrator SHALL refuse the call with the message "SelfLegend is already unlocked".
31. WHEN `moveFolderToFolder`, `duplicateFolder` or `recreateFolder` calls a folder legend operation that is refused, THE Orchestrator SHALL continue the parent operation and SHALL NOT abort because of the refusal message, and a test SHALL cover each of the three callers (A4-12). `removeFolderFromFolder` does not call a folder legend operation.
32. WHEN a legend color is set on a note for a tag path, THE Orchestrator SHALL remove the entry for that tag path from every other color list of the note and add it to the new color list in one `processFrontMatter` call, so that the note holds at most one color per tag path (A4-13, D-43).
33. IF the color to set is already the color of the note for that tag path, THEN THE Orchestrator SHALL refuse the call with the message "This note's legend is already <color>" and SHALL write nothing.
34. THE Plugin SHALL NOT rewrite a note that already holds two colors for one tag path at startup or load time, and WHEN the next set or cycle of the legend runs on that tag path, THE Orchestrator SHALL leave exactly one color.
35. IF a legend cycle or update of a note is refused because the tag path is locked, THEN THE Orchestrator SHALL return the message `File has locked tag path: 🔒/ <tagPath>` with the actual tag path, and the Plugin source SHALL contain no `${...}` placeholder inside a plain (non-template) string (A4-14, D-44).
36. WHEN a successful write changes the JSON of a tag folder, THE FolderMetaStore write layer SHALL set `modified` to the current time in the same write, and THE callers SHALL NOT set `modified` themselves, and a `modified` value that a caller passes next to other keys SHALL be ignored (A4-15, D-45).
37. IF a write to the JSON of a tag folder is refused or would store the values already stored, THEN THE write layer SHALL NOT write and SHALL NOT change `modified`, and THE write layer SHALL NOT change `created` on any write, except that a payload holding only `modified` SHALL be kept as an explicit touch for the structural operations (move, copy, rename, create, remove), and `TagNode.createNewMeta` SHALL write `created` and `modified` as the same instant.
38. THE status readers for legend, pinned and bookmark of notes and folders SHALL NOT take, set or read the shared flag and SHALL NOT return the busy text, so that reading the statuses of 50 notes at once returns 50 real values, including while a write runs (A4-16, D-46).
39. WHEN a lock or unlock is requested for a note legend, note pinned entry, folder legend or folder pinned state, THE Orchestrator SHALL check the current state and apply the transition in one step, following the state tables in `A4_behavior_affecting_fixes/17_lock_and_unlock_state_machine.md` (A4-17, D-48).
40. IF a lock or unlock request does not fit the current state, THEN THE Orchestrator SHALL refuse it with a message and leave the stored data byte-identical, with `modified` unchanged.
41. THE Orchestrator SHALL keep at most one entry per tag path across all legend colors of a note, and SHALL NOT hold an owned entry and a locked entry for one tag path at the same time.
42. WHEN a lock is followed by an unlock on the same note or folder, THE Orchestrator SHALL return the note or folder to its previous state, including the legend color.
43. WHEN a lock or unlock changes a note, THE Orchestrator SHALL read the current list and write the new list inside one `processFrontMatter` callback.
44. THE Plugin SHALL keep these accepted quirks as current behavior (D-47): a bookmark remove on an unbookmarked folder returns "already false" and leaves `false` stored, and empty lists left in a note's YAML after the last entry is removed stay in place.
45. THE tests for A4-12 to A4-17 SHALL be written and failing on the current code before each fix, and `lockStateMachine.test.ts` SHALL cover every cell of the state tables and one seeded randomized sequence that checks the invariants.
46. THE task A4-15 SHALL be done before or together with A4-12 and A4-17, and the tasks A4-12, A4-13 and A4-17 SHALL be done together, because they change the same methods.
47. THE Plugin SHALL NOT build the lock user interface in this feature, and SHALL keep the D-17 lock code, including variables that look unused, without deleting or renaming it.
48. WHEN `recomputeTree` is called by any caller other than `TreeRoot.create`, THE Plugin SHALL read every note fresh through `vault.read` and `parseYaml`, so that the result is correct when the metadata cache is stale (A4-02).
49. THE Plugin SHALL pass the read mode (`cached` or `fresh`) as a parameter down to `processFile`, and SHALL NOT store the read mode in a field, so that the mode of the first build cannot leak into a later call (A4-02).
50. THE Plugin SHALL NOT register a listener for the metadata cache `resolved` event, SHALL NOT rebuild or refresh the Tree on `resolved`, and SHALL NOT call `TreeRoot.create` more than once per load, because `resolved` fires again after every edit (D-49, A4-03).
51. THE noteEditor read helpers `readAllFileYaml`, `readSpecificYamlSection`, `extractAllTagsFromYaml` and `hasFrontMatter` SHALL NOT call `processFrontMatter` with a read-only callback, and the cached and fresh readers `readFrontmatterCached`, `readFrontmatterFresh` and `readFrontmatter(app, file, mode)` SHALL live in `utils/frontmatter.ts` (A4-02).
52. WHEN the persisted metadata cache entry of a note is older than the note file at the first Tree build, THE EventListener SHALL already be subscribed before the build and SHALL hold the `changed` event until the build ends, and THE TreeSynchronizer SHALL then sync the note, so that the Tree shows the new tags shortly after startup without the user touching the note (D-49, A4-04).
53. THE Batch_Debouncer SHALL use `window.setTimeout`, SHALL limit the delay of a batch to `maxWaitMs` while events keep arriving, SHALL NOT run two batches at the same time, and IF a batch fails, THEN THE Batch_Debouncer SHALL log the error and run the next batch (A4-04).
54. WHEN a note is created, renamed or deleted, THE EventListener SHALL handle the event at once, without the debounce delay.
55. WHEN a note is deleted, THE EventListener SHALL cancel the waiting change of that note.
56. WHEN a note is renamed, THE EventListener SHALL hand the waiting change of that note to the new path.
57. IF a note no longer exists when a batch runs, THEN THE batch SHALL skip that note, so that a deleted note is not added back to the Tree as untagged.
58. WHEN the Orchestrator runs a batch of sync handlers through `batchTreeUpdates`, THE Orchestrator SHALL invalidate the cache and notify the views once for the outermost batch, and only if a handler recorded a change.
59. WHILE the Tree is being built, THE EventListener SHALL hold the create, rename, delete and change events it receives until `attach(orchestrator)` is called, and THE Plugin SHALL then apply them in order.
60. IF the Tree build fails, THEN THE Plugin SHALL dispose the EventListener, and WHEN the Plugin unloads, THE Plugin SHALL dispose the EventListener, so that no timer stays pending after either case.
61. WHEN the metadata cache `changed` or `vault.modify` event is the echo of a write made by the Plugin, THE TreeSynchronizer SHALL handle it like any other change, SHALL re-read the note, SHALL find nothing to change in the Tree and SHALL refresh the views once, because an external edit of a non-tag property must still refresh an open details panel.
62. WHILE a plugin operation holds the lock flag, THE Plugin SHALL drop an event that arrives, as it does today, until task B1 adds the replay queue and the own-write detection, and WHEN B1-04 completes, criteria 2 and 3 of Requirement 11 replace this behavior (D-23).
63. IF the clipboard cannot be read (for example no permission or the window is not focused), THEN THE `pasteFilesAndFolders` operation SHALL log the cause, SHALL return the error "Could not read the clipboard." and SHALL change nothing (A4-05).
64. IF the clipboard holds no item of the type `CLIPBOARD_TYPE`, or holds a payload with no items, THEN THE `pasteFilesAndFolders` operation SHALL return the error "Nothing to paste." and SHALL change nothing.
65. IF the clipboard holds an item of the type `CLIPBOARD_TYPE` whose content fails `isClipboardPayload` or cannot be parsed, THEN THE `pasteFilesAndFolders` operation SHALL return the error "The clipboard does not contain tag folder items." and SHALL change nothing.
66. IF the payload holds more than `MAX_CLIPBOARD_ITEMS` (10,000) items, THEN THE `pasteFilesAndFolders` operation SHALL return the error "Too many items to paste. The limit is 10,000." before it looks at any item, and SHALL change nothing.
67. THE function `readClipboardPayload(items)` in `types/clipboard.ts` SHALL answer `ok`, `none`, `invalid` or `too-large` and SHALL NOT throw, and copy, cut and paste SHALL use the one constant `CLIPBOARD_TYPE`.
68. WHILE decision D-51 is open, WHEN a payload holds items that no longer exist or that would be pasted into themselves or into their own subfolders, THE `pasteFilesAndFolders` operation SHALL skip those items, SHALL paste the remaining items, SHALL list the skipped items in `invalidFiles` and `invalidFolders` of the result and SHALL return success.
69. WHEN the paste result carries skipped items, THE `reportPasteResult` function in `utils/notify.ts` SHALL show the one-line notice "Skipped N items that no longer exist or cannot be pasted here.", and WHEN the result is a failure, THE `reportPasteResult` function SHALL show its message as written, and WHEN the result is a success without skipped items, THE `reportPasteResult` function SHALL show no notice, and THE paste control, when built, SHALL call `reportPasteResult` in place of `reportResult`.
70. IF every item of the payload is skipped, THEN THE `pasteFilesAndFolders` operation SHALL fail with "None of the copied items can be pasted here." and SHALL change nothing.
71. THE `pasteFilesAndFolders` operation SHALL release the lock flag on every return, SHALL return its errors as `UserMessageError`s and SHALL NOT take a `blind` parameter (orchestrator and controller).
72. WHILE task B4-04 is not done, THE `pasteFilesAndFolders` operation SHALL ignore the results of its sub-operations (`moveFileToFolder`, `copyFileToFolder`, `recreateFolder`, `moveFolderToFolder`), so a sub-operation that fails halfway is not reported (D-51), and task B4-04 SHALL report it.
73. WHILE the shared flag is held by another action when the pause ends, THE Plugin SHALL retry the rebuild of criterion 12 after the same delay without a notice, and IF the setting is saved while the first build is running, THEN THE Plugin SHALL apply it right after that build.
74. WHEN the rebuild of criterion 12 succeeds, THE Plugin SHALL show one notice "These folders to skip do not exist in the vault: A, B." with at most five names, SHALL still save and apply those entries, SHALL show no such notice at startup, and SHALL dispose the pending rebuild in `onunload`.
75. THE Plugin SHALL match an entry of "Folders to skip in tree" against a folder path by whole path segments (D-53): an entry excludes the folder with that path and every path that starts with the entry followed by `/`, so `Excluded` excludes `Excluded` and `Excluded/Sub` but not `ExcludedToo` or `Excl`, and `Subject/Maths` excludes `Subject/Maths` and `Subject/Maths/Algebra` but not `Subject/Maths2` or `Subject/Mathematics`; THE matching SHALL be applied in `TreeRoot.isExcludedFolder`, and the tests of A7-01 and A4-08 that pinned the prefix match SHALL assert the new behavior.
76. WHILE task B1 is not done, THE rebuild of criterion 12 SHALL drop file events that arrive during it, as during any action, and a tag folder that existed only through notes in a newly skipped folder SHALL stay as an empty folder because its `.TagNodeMeta` file is kept.

### Requirement 7: Folder metadata storage through the vault adapter (A5)

**User Story:** As a user, I want folder metadata stored in the hidden folder without Node filesystem access, so that the plugin passes review and my existing metadata keeps working.

#### Acceptance Criteria

1. THE FolderMetaStore SHALL read, write, list, rename and remove files through `vault.adapter` with `normalizePath`.
2. THE FolderMetaStore SHALL name each metadata file with the lowercase hexadecimal SHA-256 of the tag path, computed with Web Crypto, producing the same names as the current `createHash('sha256')` implementation.
3. THE FolderMetaStore SHALL store one JSON file per tag folder in the Metadata_Folder.
4. WHEN the Plugin starts, THE FolderMetaStore SHALL load all metadata files into an in-memory map before the Tree is built.
5. WHILE the cache is loaded, THE FolderMetaStore SHALL serve reads synchronously from the map.
6. WHEN the Plugin writes folder metadata through an awaited write (update, rename or remove), THE FolderMetaStore SHALL write through the adapter first and SHALL change the map only after the file write succeeded.
7. WHEN the Plugin deletes a tag folder, THE FolderMetaStore SHALL move its JSON file to `<vault>/.trash/TagNodeMetadata/`.
8. WHEN the user restores the file into the Metadata_Folder and the Plugin reloads, THE FolderMetaStore SHALL load the restored metadata.
9. WHEN a file with the same name already exists in `<vault>/.trash/TagNodeMetadata/`, THE FolderMetaStore SHALL replace it, so that the trash keeps the newest version (D-31, decided by the owner in A5-03). THE FolderMetaStore SHALL write the new content over the older file and only then delete the source, so that IF the write fails, THEN the older trashed copy SHALL remain and the file SHALL stay in the Metadata_Folder.
9a. WHEN the Plugin moves a file to the trash and `<vault>/.trash` or `<vault>/.trash/TagNodeMetadata` is missing, THE FolderMetaStore SHALL create the missing folder, and SHALL leave an existing folder alone.
10. THE Plugin source SHALL contain no import of `fs`, `path` or `crypto`.
11. WHEN a vault with existing Metadata_Folder files is opened, THE Plugin SHALL load all existing folder metadata without data migration.
12. THE Plugin SHALL keep `isDesktopOnly` set to `true` (D-05).
13. FOR ALL tag paths, THE hash helper SHALL return a 64-character lowercase hexadecimal string equal to the SHA-256 of the UTF-8 tag path.
14. WHEN `new TagNode(...)` creates folder metadata, THE FolderMetaStore SHALL register the entry in memory at once through `createStaged` and SHALL write the file in the background (D-55).
15. WHEN `removeChildNode` deletes a tag folder, THE FolderMetaStore SHALL remove the entry from memory at once through `removeStaged` and SHALL move the file to `<vault>/.trash/TagNodeMetadata/` in the background (D-55).
16. IF a background write started by `createStaged` fails, or a file with that name already exists on disk, THEN THE FolderMetaStore SHALL log the problem and SHALL take the entry out of memory again.
17. IF a background file move started by `removeStaged` fails, THEN THE FolderMetaStore SHALL log the failure.
18. WHEN `whenIdle` is called, THE FolderMetaStore SHALL resolve after every write started before the call has finished, and THE `recomputeTree` operation SHALL wait for background writes before it reads the store.
19. IF an awaited write (update, rename or remove) fails, THEN THE FolderMetaStore SHALL leave the in-memory entry unchanged and SHALL return false.
20. THE FolderMetaStore SHALL run all writes one after another through one write chain for the whole store, so that two read-modify-write steps cannot overlap.
21. WHEN `load()` reads a file whose name is not the hash of the `path` stored inside the file, THE FolderMetaStore SHALL skip that file.
22. THE FolderMetaStore SHALL drop one leading `#` from a tag path in one place before it computes the file name, so that existing files load unchanged.
23. THE Lint_Pipeline SHALL enforce a `no-restricted-imports` rule that forbids imports of `fs`, `path`, `crypto` and `electron`, including the `node:` forms, in `src/`.
24. THE FolderMetaStore `load()` SHALL NOT throw. IF the Metadata_Folder cannot be listed or a file cannot be read, THEN `load()` SHALL return false and SHALL keep what it read, and `TreeRoot.create` SHALL show one notice (`MESSAGES.metadataLoadFailed`) and SHALL build the Tree without that metadata (A5-04). A file skipped on purpose (wrong name, damaged JSON, no `path`) SHALL NOT count as a failure.
25. IF a metadata file with the target name exists on disk but was not loaded, THEN a FolderMetaStore `update` (add or append) SHALL refuse to write, so that a failed or partial load never replaces a real file with a new one (A5-04).
24. THE FolderMetaStore `load()` SHALL NOT throw. IF the Metadata_Folder cannot be listed or a file cannot be read, THEN `load()` SHALL return false and SHALL keep what it read, and `TreeRoot.create` SHALL show one notice (`MESSAGES.metadataLoadFailed`) and SHALL build the Tree without that metadata (A5-04). A file skipped on purpose (wrong name, damaged JSON, no `path`) SHALL NOT count as a failure.
25 THE README SHALL list each deliberate behavior change in this requirement.

### Requirement 8: Release readiness (A6)

**User Story:** As the owner, I want a consistent manifest, license, README and release process, so that the plugin can be published to the community directory.

#### Acceptance Criteria

1. THE Plugin SHALL use the same version in `manifest.json`, `package.json` and `versions.json`, and `versions.json` SHALL map each released version to its `minAppVersion`.
2. WHILE decision D-32 is open, THE Plugin SHALL keep the current manifest version until the owner selects the next version and the lowest `minAppVersion` the code needs.
3. THE Plugin SHALL use `semisenioritis` as the author in `manifest.json`, `package.json` and `LICENSE` (D-08).
4. THE Plugin SHALL provide a `LICENSE` file with the standard MIT text, year 2026 and holder `semisenioritis` (D-07), and the `package.json` license field SHALL read MIT.
5. THE Plugin SHALL NOT include an empty `fundingUrl` in `manifest.json`.
6. THE Plugin README SHALL describe installation, usage, settings, YAML-only tag scope, desktop-only status, the Metadata_Folder and how to restore from `.trash`, clipboard use, the Raindrop link, network use and known limits.
7. WHERE the owner picks up task A6-04 (skipped for Phase A by owner decision), THE Release_Workflow SHALL build `main.js`, `manifest.json` and `styles.css` from a tag that equals the `manifest.json` version without a leading `v`.
8. WHERE the owner picks up task A6-04, THE Release_Workflow SHALL attach GitHub artifact attestations for `main.js` and `styles.css`.
9. WHILE `minAppVersion` is below 1.13 (D-33 default applied), THE Plugin settings tab SHALL keep the `display()` method.
10. THE Plugin SHALL provide `docs/rollback-design.md`, `docs/architecture.md`, `docs/lock-design.md` and the Manual_Checklist, linked from the README, where `docs/lock-design.md` (created in task A2-01, extended in task A6-06) records the Phase A lock fixes of A4-12 to A4-17 (D-42 to D-48) and the remaining known gaps, and records that the "overwrites SelfLegend" gap (D-35) was corrected by A4-12 (D-42), and where `docs/architecture.md` points to `codebase_plan/architecture_and_roadmap.md` until B8-03 replaces it.
11. WHERE the Release_Workflow exists, WHEN it completes, THE release assets SHALL equal the output of `npm run build`.
12. THE Plugin SHALL provide sensible defaults and validation for every setting.
13. WHEN settings are loaded, THE Plugin SHALL build a new settings object in which a missing or wrong-typed field has its default and unknown fields are dropped, and THE shared `DEFAULT_SETTINGS` SHALL NOT be mutated.

### Requirement 21: UI and UX polish (Phase C, C0 to C9)

Execution order: this requirement runs after Requirement 8 (Phase A) and before Requirement 9 (Phase B). The number 21 keeps the existing requirement numbers stable.

**User Story:** As a user, I want a modern, minimal interface that looks like it belongs in Obsidian and still reads as its own tool, so that the explorer feels coherent in every theme without any change in what it does.

#### Acceptance Criteria

1. THE Plugin SHALL run Phase_C after Phase A and before Phase B (D-56), and WHEN the owner has signed off C9, THE Plugin SHALL allow B1 to start, and B1 SHALL NOT start before that sign-off.
2. THE Phase_C tasks SHALL change only colors, surfaces, borders, icons, layout, states, motion and wording (D-57), and SHALL NOT change behavior, stored data, the UiApi or controller surface, the plugin `id`, any command ID or any stored legend color name.
3. IF a Phase_C task needs a script change, THEN THE task SHALL limit the change to presentation wiring and SHALL list it under "Script touch" in the task record.
4. IF a Phase_C idea adds UI content or behavior, THEN THE idea SHALL be recorded in the decisions log first and SHALL NOT be built until the owner decides.
5. WHEN a Phase_C task completes, THE Lint_Pipeline SHALL pass `npm run lint`, `npm run check`, `npm run test` and `npm run build`, and THE Plugin SHALL load in the test vault.
6. WHEN a Phase_C task completes, THE task record SHALL attach captures of the surfaces it touched in at least the Default light and Default dark themes.
7. WHEN C0 completes, THE test vault, THE Theme_Matrix, the baseline captures and the Design_Language SHALL exist, and no style change SHALL be made before C0 completes.
8. THE Plugin SHALL complete C1 and C2 before C3 to C7, and SHALL complete the `tooltip` action of C3-02 before C7.
9. THE Plugin SHALL contain no hex, `rgb()` or `hsl()` color value in `styles.css` or in any `.svelte` file, and `color-mix()` over variables SHALL be allowed.
10. THE Plugin SHALL define the Design_Tokens once on `.tag-folder-explorer`, not on `body` or `:root`, and each token SHALL map to an Obsidian CSS variable, with a constant only for `--tf-duration` and `--tf-ease` (D-58).
11. THE Plugin SHALL render every glyph through the Icon_Component on Obsidian's `setIcon` in two sizes (`--icon-s` and `--icon-xl`; `--icon-m` equals `--icon-s` in current Obsidian, so it is not used), SHALL contain no pasted `<svg` in any component, and SHALL add no icon pack (D-59).
12. THE Plugin SHALL contain no static `style=` attribute in any component, and SHALL pass dynamic values through CSS variables.
13. THE Plugin SHALL attach every tooltip through `setTooltip` and SHALL contain no `title=` attribute in any component (D-71).
14. THE Plugin SHALL prefix every global CSS class with `tag-folder-` and SHALL keep component styles scoped.
15. THE Plugin SHALL draw the Legend_Palette for folders and notes from one set of `--color-*` variables, and SHALL keep the stored color names `red`, `orange`, `yellow`, `green`, `blue` and `purple` unchanged (D-60).
16. THE Plugin SHALL show tag folders with the accent color and notes in neutral colors, and SHALL add no brand color beyond the Legend_Palette (D-62).
17. THE Plugin SHALL use at most two background tiers per surface, plus the hover and selected fills.
18. WHEN an element is hovered, selected or dragged over, THE Plugin SHALL keep the element size unchanged.
19. THE Plugin SHALL show the current selection, the item that rename and delete act on, at all times, and SHALL show a visible focus ring on every interactive element reached by keyboard.
20. THE Plugin SHALL use one transition duration and one easing for all motion, and WHILE the user prefers reduced motion, THE Plugin SHALL show no animation.
21. THE Plugin SHALL present the new, rename and delete dialogs in the native pattern (D-64): a full-width input, a right-aligned button row, `mod-cta` on the confirm button, and `mod-warning` on the confirm button of a destructive dialog, selected through an optional `destructive` flag on `ModalConfig`.
22. THE Plugin SHALL use sentence case in all user-facing text, SHALL correct the typo "Dulpicate", SHALL show no trailing "!", SHALL show no emoji in dialog titles, and SHALL label the pin action "Pin" or "Unpin" according to the state of the item.
23. THE Plugin SHALL list every changed user-facing string in the wording inventory of C7-04 with the owner's decision, and THE Plugin SHALL keep the word "file" in user-facing text and SHALL NOT use "note" for markdown files (D-65).
24. THE Plugin SHALL show the toolbar in two rows, a navigation row and an action row, without the label "Options:", SHALL make the navigation row and the action row each 36 px high and the status line 24 px high, and SHALL keep the fixed chrome in the main column at 96 px or less, down from 110 px (D-61).
25. THE Plugin SHALL show the metadata panel header as a compact flat header with glyph, name and path, in place of the gradient tile (D-63).
26. THE Plugin SHALL keep the existing Raindrop button as it is, with its fixed Raindrop blue and its label revealed on hover, SHALL draw its motion durations from the shared tokens, and SHALL keep the link, validation and save logic unchanged (D-70, owner decision; C6-04 was skipped).
27. THE status line SHALL show only "Ready" or "Working" and no item counts, right-aligned (D-68, D-61), and THE path bar SHALL draw the path as a breadcrumb in which the vault name segment opens the home folder and every other segment except the last opens that level through the same handler as a folder click, so history, focus and the metadata panel update as for a normal folder click (D-69, a trial). IF the owner reverts the D-69 trial, THEN THE path bar SHALL keep the same look with segments that are not clickable.
28. THE UI_Guard SHALL fail WHEN it finds a color literal, a pasted SVG, a static inline style, a `title=` attribute, a pixel font size or an unprefixed global class that the `ALLOWED` list in `scripts/check-ui.mjs` does not name, and THE `ALLOWED` list SHALL name only the Raindrop button (two color literals and two pixel font sizes, D-70), so that THE UI_Guard reports no other hit at C9 (D-72).
29. WHEN C9 runs the Theme_Matrix pass, THE Plugin SHALL be readable and correct in light and dark in each theme of the Theme_Matrix, with the accent color changed once, a larger font size, a narrow window and a popout window, and THE Theme_Matrix SHALL be Default (light and dark), Minimal, Things and Catppuccin (D-67), and the captures SHALL be kept only in the local, git-ignored folders `docs/ui/baseline/` and `docs/ui/after/`, out of the repository and out of the README (D-66).
30. WHEN C9 completes, THE `docs/ui-design-language.md` file SHALL exist and match what shipped, THE UI section of the Manual_Checklist SHALL be updated, and THE owner SHALL have signed off the before and after captures.
31. THE Phase_C tasks SHALL add no new dependency, no icon pack and no CSS framework.

### Requirement 9: Composition root and plugin context (B1-01)

**User Story:** As a maintainer, I want services built once in one place, so that no import cycles or nullable service fields exist.

#### Acceptance Criteria

1. THE Composition_Root SHALL construct the Orchestrator, TreeQueries, UiApi, TreeSynchronizer, noteEditor, FolderMetaStore, OperationLock and ChangeBus once.
2. THE Plugin class SHALL contain only lifecycle code, command registration, ribbon registration and view registration, in at most about 120 lines.
3. THE Plugin services SHALL access the Plugin only through PluginContext.
4. THE Plugin SHALL contain no import cycle, and a CI check SHALL fail the build when a cycle exists.
5. THE Plugin SHALL register every event, DOM and interval listener through the `register*` helpers.
6. WHEN the Plugin unloads, THE Plugin SHALL release all listeners without leaks.
7. THE Plugin SHALL NOT expose nullable public `treeRoot`, `controller` or `model` fields.

### Requirement 10: Operation queue and operation context (B1-02, B1-03)

**User Story:** As a user, I want actions to wait their turn, so that concurrent actions cannot corrupt my notes or metadata.

#### Acceptance Criteria

1. WHEN a mutation is requested while another mutation runs, THE OperationLock SHALL queue the request and run it after the previous one completes.
2. THE OperationLock SHALL release its turn in a `finally` block, including when the operation throws.
3. WHEN the queue state changes, THE OperationLock SHALL publish the busy state to subscribers.
4. THE Orchestrator SHALL be the only entry point that mutates notes, folders and folder metadata (D-09).
5. THE Plugin SHALL NOT contain a manual `setInconsistencyFlag` call or an `owner` parameter.
6. WHEN a top-level operation starts, THE Orchestrator SHALL open an OperationContext with a new `batchId`.
7. WHEN an operation calls another operation, THE nested operation SHALL inherit the `batchId` of its parent context.
8. THE Orchestrator SHALL send each completed operation to the Journal, grouped by `batchId`.
9. THE reads served by TreeQueries SHALL run without taking the OperationLock, and WHEN task B1-02 removes the flag, THE Plugin SHALL also remove the `owner` parameter that the status readers still carry after A4-16.
10. THE backend SHALL NOT import `svelte/store` or the Plugin class (D-11).
11. THE UI layer SHALL mirror the OperationLock busy state into a Svelte readable through a `lockStatus` adapter.
12. THE Orchestrator SHALL convert thrown errors to a failed `Result`.

### Requirement 11: Tree synchronizer (B1-04)

**User Story:** As a user, I want edits made outside the plugin to appear in the tree, so that the tree always matches my vault.

#### Acceptance Criteria

1. WHEN a vault create, rename, modify or delete event or a metadata `changed` event occurs, THE TreeSynchronizer SHALL apply an idempotent diff between the note tags and the Tree.
2. WHILE the OperationLock is busy, THE TreeSynchronizer SHALL hold incoming events and replay them after the queue drains (D-23).
3. THE TreeSynchronizer SHALL NOT drop an event received during a plugin operation.
4. WHEN the same event is applied twice, THE TreeSynchronizer SHALL produce the same Tree as applying it once.
5. WHEN the TreeSynchronizer applies a change, THE TreeSynchronizer SHALL emit a scoped change event on the ChangeBus.
6. THE `eventlistener.ts` file SHALL be renamed `eventListener.ts` and SHALL register the vault listeners that feed the TreeSynchronizer.

### Requirement 12: Queries and change events (B2)

**User Story:** As a UI developer, I want one read path and scoped refresh, so that one change refreshes only the affected sections.

#### Acceptance Criteria

1. THE TreeQueries SHALL provide read-only methods per UI section: left tree, main view, right panel and row details.
2. THE TreeQueries SHALL return the status data (legend, pinned, bookmark) of all rows in the main-view result, so that the main view makes no per-row async call.
3. THE TreeQueries methods SHALL use consistent camelCase names, with no `getleftSidebarTree`, `getrightSidebarData` or `getmainViewData`.
4. THE TreeQueries SHALL NOT return the whole TreeRoot for an unrecognized request.
5. THE ChangeBus SHALL publish events with the scope `tree`, `node:<path>` or `file:<path>`.
6. WHEN a single file changes, THE ChangeBus SHALL refresh the sections that show that file and no other section.
7. THE Plugin SHALL NOT contain `ModelInterface` or controller `read*` methods after the read call sites are migrated.
8. THE Plugin SHALL NOT use `refreshKey` counters to force UI refresh.

### Requirement 13: Generic attribute engine (B3)

**User Story:** As a maintainer, I want one engine for legend, pinned and bookmark operations, so that about 35 duplicate methods disappear.

#### Acceptance Criteria

1. THE Attribute_Engine SHALL support the kinds legend, pinned and bookmark, the targets file and folder, and the operations add, remove, cycle, lock and unlock, driven by descriptors.
2. THE Attribute_Engine SHALL pass the A7 table-driven tests as the table stands after the tasks A4-12 to A4-17, with no further change to the table.
3. WHILE a 🔒 entry exists for a legend or pinned attribute, THE Attribute_Engine SHALL block cycling of that attribute (D-27).
4. THE Attribute_Engine SHALL implement the fixed lock rules, where lock and unlock change `locked` only and keep the color (D-42, D-48), SHALL preserve the unused `metadata` variables in the lock methods until the lock refinement (D-17), and SHALL document the lock state tables in `docs/lock-design.md`.
5. THE Attribute_Engine SHALL construct the 🏠 and 🔒 strings in one place.
6. THE Plugin SHALL delete the old legend, pinned and bookmark methods from `orchestrator.ts`.
7. THE Attribute_Engine and descriptors SHALL total at most about 600 lines, in files of at most about 300 lines each.
8. WHEN an attribute operation succeeds, THE Attribute_Engine SHALL write the physical edit before the virtual Tree edit.
9. THE Attribute_Engine SHALL reproduce the behavior fixed by A4-12 to A4-16 (folder legend rules, one color per note, locked-legend message, `modified` rule and readers without the flag), and the folder JSON that THE Attribute_Engine writes SHALL equal the JSON that the Orchestrator writes after A4-12 to A4-16 for the same calls.

### Requirement 14: Structural operations (B4)

**User Story:** As a maintainer, I want file, folder and clipboard operations in focused modules, so that the Orchestrator is no longer a god object.

#### Acceptance Criteria

1. THE Plugin SHALL provide `operations/fileOps` with create, rename, removeFromFolder, hardDelete, move, copy and updateDescription.
2. THE Plugin SHALL provide `operations/folderOps` with create, rename, remove, move, duplicate, recreate, updateDescription and updateRaindropLink.
3. THE Plugin SHALL provide `operations/clipboardOps` with copy, cut and paste that validate the payload.
4. THE Plugin SHALL provide shared tree helpers in `operations/tagTreeOps`.
5. THE operation modules SHALL NOT acquire the OperationLock and SHALL NOT import `Modal` or open UI.
6. THE input, confirm and select modals and the rename, new, delete, copy and move prompts SHALL live in `ui/modals` and SHALL call the UiApi.
7. THE `revealFileInNavigation`, `openFileInNewTab`, `openTagExplorerInNewTab` and `openRaindropInSidebar` helpers SHALL live in `ui/workspaceHelpers.ts` with the `app` injected, with no use of `window.app`.
8. THE Plugin SHALL keep the name checks in `utils/nameValidation.ts` (`checkFileName`, `checkFolderName`, `InvalidNameError`) and the checks in the create and rename paths when the operations move, and no name-cleaning helper SHALL exist.
9. THE file `src/orchestrator.ts` SHALL NOT exist, and `app/orchestrator.ts` SHALL be at most about 200 lines.
10. WHEN a physical edit fails, THE operation SHALL return a failed `Result` and SHALL leave the Tree unchanged.
11. THE operation modules SHALL be at most about 300 lines each, and `folderOps` MAY split into `folderOps` and `folderCopyOps`.
12. THE Plugin SHALL carry the lock-related variables and the unenforced lock checks in move, duplicate and recreate into the new modules unchanged (D-17).

### Requirement 15: UI facade (B5)

**User Story:** As a UI developer, I want one slim API shaped by UI needs, so that the 60-method controller wrapper is gone.

#### Acceptance Criteria

1. THE UiApi SHALL group its methods as files, folders, attributes and clipboard.
2. THE UiApi SHALL expose attribute operations through calls of the form `attributes.cycle(kind, target, ...)`.
3. THE UiApi SHALL return `Result<T>` with a correct type for every method.
4. THE Svelte components SHALL import only UiApi, TreeQueries types, view-model types and TreeState.
5. THE files `controllerInterface.ts` and `modelInterface.ts` SHALL NOT exist.
6. THE UiApi surface SHALL be documented in one file.
7. THE UiApi SHALL use consistent method names, with no `updateFolderRaindropioLink` typo.

### Requirement 16: `io/` split and pure domain model (B6)

**User Story:** As a maintainer, I want all physical edits in `io/` and pure domain classes, so that the model is testable without Obsidian.

#### Acceptance Criteria

1. THE noteEditor SHALL contain all note YAML edits, and THE FolderMetaStore SHALL contain all Metadata_Folder access, both in `io/`.
2. THE `domain/` modules (`TreeRoot`, `TagNode`, `FileLeaf`) SHALL NOT import `obsidian`, `io/`, `app/`, `ui/` or Svelte, and a lint rule SHALL enforce this.
3. THE FileLeaf SHALL take a `TFile`-like value object and a tag reader interface, not `App`.
4. THE Plugin SHALL provide `io/clipboard.ts` as the only module that uses `navigator.clipboard`.
5. THE files `fileEditor.ts` and `interfaces.ts` SHALL NOT exist.
6. THE Plugin SHALL define an interface in `types/` only where two implementations or a test double exist.
7. THE TreeRoot SHALL provide one `ensureNode` insertion routine in place of the four duplicated loops.
8. WHEN building the initial Tree, THE TreeRoot SHALL walk `vault.getMarkdownFiles()` once.
9. THE Plugin SHALL remove unused `fileEditor` exports confirmed by `knip`.

### Requirement 17: Svelte layer (B7)

**User Story:** As a user, I want a themed, accessible and responsive UI, so that the plugin looks native and works with keyboard and screen readers.

#### Acceptance Criteria

1. THE TreeState SHALL hold the tree, current path and navigation state as a reactive runes object, updated through ChangeBus events.
2. THE Svelte components SHALL NOT use `bind:this` to call child methods, and SHALL NOT use exported functions as an API.
3. THE Plugin SHALL provide an `Icon` component and SHALL contain no pasted inline SVG markup in other components. The Icon_Component is built in C2 (Requirement 21), so B7-02 only confirms that no `<svg` is left and moves `Icon.svelte` and `iconNames.ts` into `ui/svelte/`.
4. THE Plugin SHALL split `MainView`, `TagExplorer`, `TagTreeView` and `MetadataView` into components of at most about 400 lines each.
5. THE Plugin SHALL use Obsidian CSS variables in place of hard-coded colors, and SHALL prefix all global CSS class names. Phase C does this work (C1 and C3 to C8, Requirement 21), so B7-05 only confirms after the component split that `npm run check:ui` still reports no hit beyond `ALLOWED` (the Raindrop button, D-70) and the acceptance greps of B7-05 pass.
6. THE Plugin SHALL replace inline `style=` attributes with CSS classes, except for dynamic values, which go through CSS variables. Phase C does this work, and B7-05 only confirms it (criterion 5).
7. THE Plugin SHALL display correctly in light and dark themes, and each component split of B7-03 and B7-04 SHALL move markup without restyling, so that the C9 captures of the Theme_Matrix stay pixel-identical after the split.
8. THE interactive elements SHALL be operable by keyboard, SHALL expose roles and labels, and SHALL show a visible focus state. Task B7-06 (accessibility and the keyboard model) stays in Phase B, and Phase C only draws the focus ring, the selected state and the contrast (Requirement 21, criterion 19).
9. THE Plugin SHALL remove the `experimental.async` option from `esbuild.config.mjs` and `svelte.config.js`.
10. THE Plugin SHALL NOT assign to a derived value.
11. THE `TagExplorerView` SHALL live in `ui/TagExplorerView.ts` and SHALL await unmount before re-mounting.
12. THE Plugin SHALL contain no debug logging and no commented-out blocks in components.
13. WHEN the OperationLock is busy, THE status bar SHALL display the busy state.
14. WHILE the Tree build status is building, THE Svelte views SHALL display "Building tag tree...", IF the build fails, THEN THE Svelte views SHALL display "The tag tree could not be built. Reload the plugin to try again.", and WHEN the build ends, THE Svelte views that were opened earlier SHALL render the Tree (D-49).
15. WHEN a B7 task completes, THE UI_Guard SHALL report no hit beyond `ALLOWED`, and THE line numbers in the B7 findings, which were refreshed after Phase C, SHALL be checked again before the task starts.
16. WHEN a B7 split changes markup, THE split SHALL be accepted only WHEN the captures of the same surfaces in the Theme_Matrix match the C9 captures pixel for pixel in T1 to T4, light and dark, and `npm run check:ui` still passes.

### Requirement 18: Naming, formatting and documentation (B8)

**User Story:** As the owner, I want consistent names, tab formatting and documentation, so that the code base follows my conventions.

#### Acceptance Criteria

1. THE Plugin SHALL name every TypeScript file in camelCase, except `FileLeaf`, `TagNode` and `TreeRoot` (D-13).
2. THE Plugin SHALL keep Svelte component file names in PascalCase (D-20).
3. THE Plugin SHALL rename `eventlistener.ts` to `eventListener.ts` with a two-step `git mv`.
4. THE Plugin SHALL format surviving and new files with tab indentation (D-14).
5. THE Plugin SHALL provide architecture documentation matching the final code, with the as-is and to-be diagrams.
6. THE Plugin source SHALL have no file above about 300 lines, except documented exceptions.
7. THE Plugin SHALL provide the final layout under `src/`: `main.ts`, `settings.ts`, `constants.ts`, `services.ts`, `types/`, `domain/`, `io/`, `app/`, `operations/`, `ui/` and `utils/`.
8. THE Plugin SHALL keep `main.ts` limited to lifecycle code.
9. WHEN B8 completes, THE Plugin SHALL meet all success criteria in `architecture_and_roadmap.md` section 6, and the results SHALL be recorded.

### Requirement 19: Review scanner and project rule compliance (cross-cutting)

**User Story:** As the owner, I want the plugin to meet Obsidian policies, so that the community directory accepts it.

#### Acceptance Criteria

1. WHEN Phase A and Phase B are complete, THE Review_Scanner SHALL report zero findings, except documented exceptions.
2. THE Plugin SHALL keep `id` unchanged and SHALL keep all existing command IDs unchanged.
3. THE Plugin SHALL keep the `minAppVersion` equal to the lowest version whose APIs the code uses.
4. THE Plugin SHALL NOT commit `node_modules/`, `main.js` or other generated files.
5. THE Plugin SHALL NOT make network requests, except to open a user-supplied Raindrop link.
6. THE Plugin SHALL read and write only inside the vault.
7. THE Plugin SHALL NOT include telemetry.
8. THE Plugin SHALL use sentence case in all user-facing UI strings.
9. THE Plugin SHALL NOT add features beyond those in the plan, except where this document states a deliberate behavior change.
10. WHEN a task completes, THE Lint_Pipeline SHALL pass `npm run lint`, `npm run check`, `npm test` and `npm run build`.
11. WHEN a task changes behavior, THE task record SHALL state the behavior change and name the covering test or Manual_Checklist item.
12. THE Plugin SHALL record the lint finding count before and after each sub-phase in the sub-phase overview.
13. THE Phase_C tasks SHALL make no behavior change (D-57), so each Phase_C task record SHALL state "no behavior change", and a task that cannot say so SHALL stop and ask the owner (criterion 11 does not apply to Phase_C).
14. WHEN Phase C completes, THE UI_Guard SHALL report no hit beyond `ALLOWED` (D-70), THE Theme_Matrix pass SHALL be recorded, and THE row "UI coherence" of the verification table in `architecture_and_roadmap.md` SHALL be met.

### Requirement 20: Documented deliberate behavior changes

**User Story:** As a user, I want to know which behaviors change, so that I am not surprised.

#### Acceptance Criteria

1. WHEN a second action starts while one runs, THE Plugin SHALL queue it, in place of rejecting it with "Inconsistency flag is true" (D-22).
2. WHEN an external file change arrives during a plugin operation, THE Plugin SHALL replay it afterwards, in place of dropping it.
3. WHEN the Plugin deletes a note, THE Plugin SHALL follow the user's deletion setting, in place of always using the system trash (D-19).
4. THE README SHALL list each deliberate behavior change in this requirement.
5. THE Phase_C tasks SHALL add no entry to this requirement, because Phase C changes no behavior, data or API (D-57), and only the look, the icons and the wording of the interface change.
