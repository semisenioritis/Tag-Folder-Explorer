# Owner design intent and the plan's response

The owner explained why certain decisions were made. Each point below states the owner's explanation in full, then what the plan keeps, what it changes, and where.

---

## 1. Notes are read with `processFrontMatter`

**Owner:** `metadataCache.getFileCache()` and `getAllTags()` are faster, but they read from the cache. When the tag of a file is updated, the cache is not instantly refreshed, so these reads can be stale. One valid point: for the initial read while building the virtual tree for the first time, either function is fine.

**Assessment:** The stale-read concern is valid right after a write. The cost of `processFrontMatter` as a reader is that it is a read-modify-write API: it can reformat the user's YAML and it fires `modify` events that feed back into the sync handler. It also runs serially, once per note, at startup.

**Plan:**
- Initial tree build: use the cache for files that have one; fall back to a direct read for files without one.
- Reads after a write: `vault.read()` plus `getFrontMatterInfo` and `parseYaml`. Always fresh, never writes.
- Writes keep using `processFrontMatter`.
- Sync on `metadataCache` event `changed` (fires after re-parse, with fresh data) in addition to `modify`.
- Tasks: [A4-02](../02_phase_a_warnings_and_issues/A4_behavior_affecting_fixes/02_fresh_read_strategy.md), [A4-03](../02_phase_a_warnings_and_issues/A4_behavior_affecting_fixes/03_startup_cache_readiness.md), [A4-04](../02_phase_a_warnings_and_issues/A4_behavior_affecting_fixes/04_debounce_and_metadata_changed.md).

## 2. Folder metadata is stored with Node `fs` in `<vault>/.TagNodeMeta`

**Owner:** The UI is meant to support desktop only. The main reason `fs` is used is that all tag folder metadata is stored inside a hidden folder. This keeps the vault clean without locking all user data inside the plugin. One separate file per tag folder was chosen for easy deletion and easy undo of deletion. Deletion means the JSON file is moved to the trash folder in the vault and can be restored.

**Assessment:** All of this is valid. The only problem is the access method (Node `fs`), which the review bot flags as "Direct Filesystem Access".

**Plan:** Keep the hidden folder, one JSON per folder, the SHA-256 hashed file names, and the "move to `.trash`" deletion. Change only the access: `vault.adapter` (works on dot-folders) plus Web Crypto for the hash. Add an in-memory cache, loaded at startup, so lookups stay synchronous. `isDesktopOnly: true` stays. No data migration.
- Tasks: [A5](../02_phase_a_warnings_and_issues/A5_storage_via_adapter/00_overview.md), [B6](../03_phase_b_refactor/B6_io_split_pure_model/00_overview.md).

## 3. Hard-coded plugin path, `rollback-register.ndjson`

**Owner:** The rollback register is a feature that was not implemented, so most of it is half-baked. The idea was to keep a complete track of all actions performed through the tags UI, to provide undo and redo.

**Plan:** Remove the half-built code (`writeToRollbackRegister` has zero callers and a wrong-case path). Keep the idea: write it up in `docs/rollback-design.md`, move the two sample register files there as reference, and keep a `Journal` interface hook in the orchestrator (no-op for now) fed by `OperationContext.batchId` (see point 13).
- Tasks: [A2-04](../02_phase_a_warnings_and_issues/A2_mechanical_fixes/04_dead_code_and_duplicates.md), [A6-06](../02_phase_a_warnings_and_issues/A6_release_readiness/06_design_docs.md), [B1-03](../03_phase_b_refactor/B1_composition_root_queue_context/03_operation_context_and_journal.md).

## 4. License

**Owner:** The license should be MIT. Make the contents simple and default. Keep it in the name `semisenioritis`.

**Plan:** Standard MIT text, year 2026, holder `semisenioritis` (exact spelling as the owner wrote it; this differs from the current manifest author `semisemioritis`, which is updated to match).
- Task: [A6-02](../02_phase_a_warnings_and_issues/A6_release_readiness/02_license.md).

## 5. Fragile body-tag editing

**Owner:** The exact issue found by analysis was one the owner met earlier: slicing the file by cached offsets corrupts it when the cache is stale. Because of that, handling of tags in the body was avoided entirely, and only tags in YAML metadata are handled. Initially, all tags throughout the file were planned.

**Plan:** The scope stays YAML-only. Delete the body-slicing functions (`removeTagFromFileBody`, `removeTagFromFile`, `replaceTagInFileBody`, `replaceTagInFile`, `convertBodyTagsToYaml`, `extractAllTagsFromFileBody`) after confirming with a usage check. One exception needs the owner's decision: the command **Pull all tags from body into metadata** (id `pull-tags-into-frontmatter`) calls `shiftTagsFromBodyToMetadata`, which reads body tags. Either keep the command with a safe reimplementation (offsets computed from the same content string inside `vault.process`) or remove it (decision D-30). Document YAML-only scope in the README: inline `#tags` are ignored, so such notes show as untagged. If body tags return later, the safe method is to read fresh content inside `vault.process` and compute offsets from that content.
- Tasks: [A4-09](../02_phase_a_warnings_and_issues/A4_behavior_affecting_fixes/09_remove_body_tag_functions.md), [A6-03](../02_phase_a_warnings_and_issues/A6_release_readiness/03_readme.md).

## 6. The orchestrator is a god object

**Owner:** Exactly. The point was to prevent race conditions and corruption of real data by having one single "individual in charge" who orchestrates all reads, writes, and updates, so everyone is always in sync even if windows have to wait synchronously for their responses. This protective mentality came with its shortcomings and duplication.

**Assessment:** The principle (single authority over mutations) is right. Two gaps: when the flag is set, new operations are dropped with an error and nobody waits; and the flag is released by hand in about 60 places, so one missed reset locks the UI.

**Plan:** Keep the orchestrator as the sole entry for mutations. Replace the flag with a serial queue (`OperationLock.run(fn)`, try/finally scoped), so operations wait their turn, which matches "windows wait for their response". Reads do not take the lock; they read the in-memory tree. The orchestrator's logic moves into operation modules.
- Tasks: [B1](../03_phase_b_refactor/B1_composition_root_queue_context/00_overview.md), [B3](../03_phase_b_refactor/B3_attribute_engine/00_overview.md), [B4](../03_phase_b_refactor/B4_structural_operations/00_overview.md).

## 7. `ControllerInterface` is almost pure pass-through

**Owner:** The point was to give the Svelte UI complete access to one file instead of individual actions. Instead of giving the UI direct access to every orchestrator function, a one-to-one wrapper was written containing only the functions the UI needs. A similar mentality was used for the model interface. Later, more functionality was added as required.

**Plan:** Keep the idea of one object the UI calls. Replace it with a slim `UiApi`, defined by the UI's needs and grouped (files, folders, attributes, clipboard). With the generic attribute engine, the 40 wrapper methods collapse into calls such as `attributes.cycle('pinned', 'file', ...)`.
- Task: [B5](../03_phase_b_refactor/B5_ui_api/00_overview.md).

## 8. The backend depends on the plugin and the UI

**Owner:** This is probably an implementation error. The goal was to keep the flag synced in both places.

**Plan:** Keep the synced flag as a concept. The lock exposes a subscription. A small UI-layer adapter mirrors it into a Svelte readable. The backend imports neither the plugin class nor `svelte/store`.
- Tasks: [B1-01](../03_phase_b_refactor/B1_composition_root_queue_context/01_composition_root_and_plugin_context.md), [B1-02](../03_phase_b_refactor/B1_composition_root_queue_context/02_operation_lock_queue.md).

## 9. Model, storage, and file editing are mixed

**Owner:** Probably a bad decision. The motivation was to aggregate all "physical file edit" functions together.

**Plan:** Keep the aggregation as one `io/` folder for all physical edits: `noteEditor` (note YAML) and `folderMetaStore` (hidden-folder JSON). `TreeRoot`, `TagNode`, and `FileLeaf` become pure and stop calling `fs`.
- Task: [B6](../03_phase_b_refactor/B6_io_split_pure_model/00_overview.md).

## 10. File casing is mixed

**Owner:** Prefer camelCase for all file names. The three main components `FileLeaf`, `TagNode`, and `TreeRoot` have a capital first letter on purpose, for easy identification.

**Plan:** camelCase everywhere except those three. The only rename needed is `eventlistener.ts` to `eventListener.ts`. On Windows this is a case-only rename, so it needs a two-step `git mv`. Svelte components stay PascalCase (Svelte convention; owner's rule is about TS file names, to be confirmed if needed).
- Task: [B8-01](../03_phase_b_refactor/B8_naming_formatting_docs/01_file_naming.md).

## 11. Indentation

**Owner:** Low priority, but prefers tabs everywhere.

**Plan:** `.editorconfig` already says tabs. Add Prettier with tabs. Apply it only to files that survive the refactor and to new files; do not reformat the 7,300-line orchestrator because it is being dismantled.
- Tasks: [A0-01](../02_phase_a_warnings_and_issues/A0_harness_and_tooling/01_lint_and_format_pipeline.md), [B8-02](../03_phase_b_refactor/B8_naming_formatting_docs/02_tab_formatting.md).

## 12. Tests

**Owner:** Unit tests with a manual test checklist.

**Plan:** Vitest unit tests for pure logic, plus `docs/manual-test-checklist.md`. The review scanner ignores test files, so tests do not add to the warning count.
- Tasks: [A0-05](../02_phase_a_warnings_and_issues/A0_harness_and_tooling/05_test_harness.md), [A7](../02_phase_a_warnings_and_issues/A7_characterization_tests/00_overview.md).

## 13. Inconsistent `owner` default in the controller

**Owner:** The `owner` concept is important. A controller function can be called directly by a user action or by another controller function. The first call is the owner. When another function calls it, the callee is not the owner. It was tracked for the rollback register: knowing which action chunks were processed together as a batch, and how far a rollback must go, lets undo and redo work smoothly.

**Assessment:** This explains why `owner` defaults to `true` almost everywhere and `false` in a few reads. It is a good concept, expressed as a boolean that every method must handle by hand (`if ((!flag && owner) || !owner) { if (owner) set(true) ... if (owner) set(false) }`, about 60 copies).

**Plan:** Replace the boolean with an `OperationContext { batchId, parent }`. The first call opens a batch, nested calls inherit it, and a future undo/redo journal groups entries by `batchId`. Nested calls can no longer forget to release the lock.
- Task: [B1-03](../03_phase_b_refactor/B1_composition_root_queue_context/03_operation_context_and_journal.md).

## 14. Reads are split three ways

**Owner:** The reason was to streamline UI population. To refresh only one section of the UI, calling a single function does it. Probably not the best solution.

**Plan:** Keep the per-section idea. One `TreeQueries` class with per-section methods. Two additions: batch the per-row status reads (legend, pinned, bookmark) into the main-view data so the UI stops making N async calls per render; and make change notifications scoped (`tree`, `node:<path>`, `file:<path>`) so one section can refresh without a full-tree broadcast.
- Task: [B2](../03_phase_b_refactor/B2_queries_and_change_events/00_overview.md).

---

## Additional owner statements about locking

**Owner:** "Locking was intended so that if certain files are pinned or have a legend in a folder, then they should not be unpinned or have their legend data changed. Keep it for now, and we will refine it later."

**Plan:** The existing lock behavior (legend and pinned cycling blocked when the lock entry exists) stays untouched. A `docs/lock-design.md` records the intent for the later refinement. **Decided (D-17):** the lock-related code in move, duplicate, recreate, and remove-folder is a backend feature whose UI is not built yet. It stays in the code exactly as it is, including the currently unused variables. It is not deleted, renamed, or refactored away in Phase A or Phase B.
