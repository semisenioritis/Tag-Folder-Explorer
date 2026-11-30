# Decisions log

Status values: **Decided** (owner confirmed), **Default** (proposed by the plan, owner did not object), **Open** (needs an answer).

| ID | Topic | Decision | Status | Source |
|---|---|---|---|---|
| D-01 | Order of work | Fix warnings and issues first (Phase A), refactor after (Phase B) | Decided | Owner |
| D-02 | Tag scope | YAML frontmatter tags only; body tags ignored and documented | Decided | Owner (point 5) |
| D-03 | Folder metadata location | Keep hidden `.TagNodeMeta` folder, one JSON per folder, SHA-256 hashed names, deletion = move to `.trash` | Decided | Owner (point 2) |
| D-04 | Folder metadata access | Switch from Node `fs` to `vault.adapter` + Web Crypto, with in-memory cache; no data migration | Default | Plan, answered by owner's explanation |
| D-05 | Platform | Desktop only; `isDesktopOnly: true` stays | Decided | Owner (point 2) |
| D-06 | Rollback register | Remove half-built code; keep the idea in docs; keep a no-op `Journal` hook | Default | Owner (point 3) |
| D-07 | License | MIT, simple default text, holder `semisenioritis`, year 2026 | Decided | Owner |
| D-08 | Author name | Must be `semisenioritis` everywhere. Manifest currently says `semisemioritis`; change it | Decided | Owner (final message) |
| D-09 | Single authority for mutations | Keep the orchestrator as sole mutation entry; replace flag with serial queue | Default | Owner (point 6) |
| D-10 | Facade for UI | Replace `ControllerInterface` with slim `UiApi`; keep the "one object" idea | Default | Owner (point 7) |
| D-11 | Lock decoupling | Backend does not import plugin or `svelte/store`; UI adapter mirrors lock state | Default | Owner (point 8) |
| D-12 | Physical edits | Aggregate in `io/` (`noteEditor`, `folderMetaStore`); model classes pure | Default | Owner (point 9) |
| D-13 | File naming | camelCase for all TS files except `FileLeaf`, `TagNode`, `TreeRoot`; `eventlistener.ts` becomes `eventListener.ts` | Decided | Owner (point 10) |
| D-14 | Indentation | Tabs everywhere; apply to surviving and new files only | Decided | Owner (point 11) |
| D-15 | Tests | Vitest unit tests plus `docs/manual-test-checklist.md` | Decided | Owner (point 12) |
| D-16 | `owner` flag | Replace with `OperationContext { batchId, parent }`; journal groups by `batchId` | Default | Owner (point 13) |
| D-17 | Unused lock variables in move, duplicate, recreate, remove-folder, and the related unfinished-looking items (`sourceTagNode`, `fileName`, `currLegendColor`, the lock methods' `metadata`) | **Keep as is.** The lock code is a backend feature that will be linked to UI functionality later. Do not delete or rename it. Consequences: about 15 `no-unused-vars` findings remain in `orchestrator.ts` as documented exceptions, and `noUnusedLocals` cannot be enabled until the lock refinement. The intent is recorded in `docs/lock-design.md` (A6-06) | Decided | Owner (A2-01 review) |
| D-18 | Reads | One `TreeQueries` with per-section methods; batched status data; scoped change events | Default | Owner (point 14) |
| D-19 | `vault.trash(file, true)` | Replace with `fileManager.trashFile(file)`. Behavior change: follows the user's deletion setting instead of always using system trash | Default | Bot finding |
| D-20 | `.svelte` file names | Stay PascalCase (Svelte convention) | Default | Plan |
| D-21 | Reads after writes | Fresh read via `vault.read` plus `parseYaml`; cache only for the initial tree build | Default | Owner (point 1) |
| D-22 | Busy operations | Queue them; do not reject | Default | Owner (point 6) |
| D-23 | External events during a plugin operation | Replay after the queue drains; do not drop | Default | Plan |
| D-24 | Lint harness | ESLint 10 with `eslint-plugin-obsidianmd`, modeled on the scanner's configuration | Decided | Owner ("install eslint if you require") |
| D-25 | Diagrams before work | Draw current and target architecture before starting | Decided | Owner |
| D-26 | Documentation | The whole plan lives in `codebase_plan/` (this folder), nothing from the conversation lost | Decided | Owner |
| D-27 | Behavior to preserve | Existing legend and pinned lock behavior (🔒 entries block cycling) stays as is until refined | Decided | Owner |
| D-28 | Test ordering | A7 (characterization tests) runs after A3 and before A4 | Default | Plan |
| D-29 | Reformatting | Do not reformat the soon-to-be-deleted `orchestrator.ts`; format surviving and new files | Default | Plan |
| D-30 | Command "Pull all tags from body into metadata" | **Decided (owner): keep the command.** It is not tied to the other body-tag functions, and it copies body tags into the properties without changing the body, which is useful. A4-09 deletes the other body-slicing functions and reimplements this command safely: read the note's content once, collect the tags, and write them to the `tags` property with `processFrontMatter`, never editing the body | Decided | Owner |
| D-31 | Trashed metadata name collisions | **Open (low).** Deleting, recreating, and deleting the same tag folder gives the same name in `.trash/TagNodeMetadata/`. Default: same as today (overwrite). Alternative: timestamp suffix to keep every version | Open | Task A5-03 |
| D-32 | Next release version and `minAppVersion` | **Open.** Repository manifest says 1.0.1 / 1.7.2; the published release differs. Choose the next version (suggested 1.0.2, or 1.1.0 if Phase A includes visible changes) and confirm the lowest `minAppVersion` the code needs | Open | Task A6-01 |
| D-33 | Settings API level | **Open (low).** Keep `display()` (allowed below minAppVersion 1.13) or raise the minimum and adopt `getSettingDefinitions()` for settings search. Default: keep `display()` | Open | Task A6-05 |
| D-34 | Ctrl plus empty-parent drag-and-drop branch | **Open.** In `TagExplorer.onItemDrop`, with Ctrl and an empty source parent the code calls move, while the non-empty parent calls copy; looks inverted. Recorded as current behavior; ask before changing | Open | Tasks B5-02, B7-03 |
| D-35 | Lock-method quirk | **Corrected in A7-03.** The folder legend lock and unlock methods do not overwrite `SelfLegend`. They check, then write through the add-only call, which skips an existing key. So lock works only on a folder with no legend yet, and unlock never works. Superseded by D-42 (fixed in A4-12) | Superseded by D-42 | A7-03, owner review |
| D-36 | Command and view labels | Sentence case: command "Launch tag file explorer", view name "Tag explorer"; ids unchanged | Default | A2-03, B7-08 |
| D-37 | Renaming a note into an excluded folder does not remove it from the tree | **Open (found in A3-01).** `syncExternalFileRename` delegates to the delete handler with the new path, but the path map still holds the note under the old path, so the lookup misses and the note stays in the tree. A3-01 only adds the missing `await` and records this as a test. Fix proposal: delete by the old path. Not done without the owner's go-ahead because it changes behavior | Open | A3-01 |
| D-38 | Names typed for a rename | **Decided (owner, A3-04 follow-up).** A name is checked, never silently changed. An unsafe name does not start the rename, the dialog stays open, and a notice says which characters are not allowed. Note names: not `\ / : * ? " < > | # ^ [ ]`, and not empty. Folder names: only `A-Z a-z 0-9 _ -` (the same set the tag writer accepts, so a rename cannot fail halfway). Only surrounding whitespace is trimmed, and in a folder name **a run of spaces becomes one underscore** (owner change after A3-04: first spaces were refused, then each space became its own underscore). Any whitespace character counts as a space, and a run of mixed whitespace is one underscore (`a   b` gives `a_b`). Underscores that were typed are kept and are not merged with it (`a _ b` gives `a___b`). Whitespace around the name is trimmed first, and a name of only spaces counts as empty (it never becomes `___`). A space together with a character that is not allowed still refuses the name, and the message does not list the space. Applies to the rename prompt (the only place a rename name is typed) and, through D-39, to the new file and new folder prompts. A name that already exists still gets a number (`name 1`, `name_1`). | Decided | Owner |
| D-39 | Creating a note or folder checks the typed name too | **Decided (owner), implemented.** Same flow as D-38. `createFileInTagFolder`, `createFolderInFolder` and `fileEditor.createNewFile` no longer clean names; an unsafe name is refused before anything is touched (no note, no tag, no node, no lock flag), the dialog stays open and shows the notice. A **blank** name (empty or only spaces) still means "use the default name `Untitled`", as before. `sanitizeFileName` and `toHashtagSafe` (`utils/fileNames.ts`) were removed because nothing uses them any more | Decided | Owner |
| D-40 | Non-English letters and emoji in folder names | **Open.** D-38 aligns folder names with `checkIfTagIsValid`, which accepts ASCII only. Before, such a name was accepted for an empty folder and failed (after removing the old tag from the notes) for a folder with notes. If Unicode tags should work, widen `checkIfTagIsValid` and `checkFolderName` together, in one task | Open | A3-04 follow-up |
| D-41 | Tag segments with a space (or other characters `addChildNode` rewrites) | **Open (found in A7-01 and A7-02).** `TagNode.addChildNode` rewrites a segment (`my tag` becomes `my_tag`), but the callers look the child up by the typed name. Initial build (`addFileToTagPath`): a note tagged `my tag/sub tag` is attached nowhere and disappears from the tree (not even untagged). Creation sync (`syncExternalFileCreation`): a note tagged `my tag` is filed as untagged and an empty `my_tag` folder appears. Pinned as current behavior in `treeBuild.test.ts` and `syncDiff.test.ts`. Fix options: look the child up by the rewritten name, or sanitize the segment before lookup, in one shared helper. Not changed without the owner's go-ahead because it changes what users see | Open | A7-01, A7-02 |
| D-42 | Folder legend set, clear, lock, unlock | **Decided (owner, A7-03 review).** Set replaces an existing color (refused while locked). Setting the color the folder already has stops with the message "This folder's legend is already <color>"; clearing when there is none stops with "This folder has no legend color to remove". Lock only works when the key is empty or false, unlock only when it is true ("SelfLegend is already unlocked" otherwise). Lock and unlock keep the color. The UI for these is planned, not built. Lock and unlock follow the state table of D-48. Lock and unlock follow the state table of D-48. Task A4-12 | Decided | Owner |
| D-43 | One legend color per note and tag path | **Decided (owner).** Set removes the folder's entry from the other color lists and adds the new one; the same color is refused with "This note's legend is already <color>". Cycle and update already behave so. Task A4-13 | Decided | Owner |
| D-44 | Locked-legend refusal text | **Decided (owner).** The text contains the tag path (`File has locked tag path: 🔒/ <tagPath>`). Task A4-14 | Decided | Owner |
| D-45 | `modified` on folder writes | **Decided (owner).** `modified` is always kept in sync: set in the lowest write layer on every successful change of a folder's JSON, never on a refused or unchanged write, `created` untouched. Task A4-15 | Decided | Owner |
| D-46 | Status readers and the flag | **Decided (owner confirmed it is a bug).** The legend and pinned readers took the flag, so parallel row reads returned blanks for every row but the first. No reader touches the flag, in A4, not at B1-02. Task A4-16 | Decided | Owner |
| D-47 | Accepted quirks | **Decided (owner).** A bookmark remove on an unbookmarked folder returns "already false" and leaves `false` stored: kept, it is accurate. Empty lists left in a note's YAML after removing the last entry: kept | Decided | Owner |
| D-48 | Lock and unlock | **Decided (owner).** The lock must work, as a safe state machine: every lock and unlock is a checked transition applied in one step, refused calls write nothing, unlock returns exactly to the previous state, a tag path is never owned and locked at once. The lock UI is still not built (D-17). Task A4-17 | Decided | Owner |
| D-49 | When the tree is built at startup | **Default (plan option (a), A4-03).** Build once at layout ready, using the metadata cache and a fresh read for notes without a cache entry. Do not wait for `resolved` (it fires again after every edit). Views opened earlier show a message and render when the build ends. Notes whose stored cache entry is older than the file are corrected by the `changed` handler of A4-04 | Default | Plan |

## Items the owner has not answered yet

1. ~~**D-17:**~~ Decided: keep the lock-related code as is (see the log row above). Not an open item any more.
2. **D-32:** Next release version and the real `minAppVersion`.
3. **D-31, D-33, D-34:** low-impact; defaults apply unless the owner says otherwise.
4. **D-41:** how to handle tag segments that contain a space (notes can disappear from the tree or be filed as untagged). Decide before A4, which touches the same read and sync paths.

Each open item is attached to the task that needs it. That task states what to do while the item is open.

## Inconsistencies noticed (so they are not lost)

- Author spelling: the manifest has `semisemioritis`; the owner asked for `semisenioritis`. Decision D-08 sets `semisenioritis` in `manifest.json`, `package.json` `author`, and `LICENSE`. The `authorUrl` (`https://atharvadhamankar.github.io/`) is not part of this change.
- `package.json` license field says MIT while `LICENSE` is currently the 0BSD-style Obsidian sample text. Task A6-02 aligns them.
- The `.eslintrc` and `.eslintignore` files are dead under ESLint 10 and are removed in A0.
- The previous attempt at a `codebase_plan` folder (six files) was reverted by the owner and no longer exists on disk. This folder is a fresh, complete rewrite.
