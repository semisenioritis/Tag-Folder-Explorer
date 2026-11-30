# Product

Tag Folder Explorer is a desktop-only Obsidian community plugin. It builds virtual folders from nested YAML frontmatter tags (for example `a/b/c`).

- Tags are read and written in YAML frontmatter only. Notes with only inline `#tags` count as untagged.
- Folder metadata (description, legend, pinned, bookmark, Raindrop link) is stored as one JSON file per tag folder in the hidden vault folder `.TagNodeMeta`. File names are the lowercase hex SHA-256 of the tag path.
- Deleted folder metadata moves to `<vault>/.trash/TagNodeMetadata/`. Users restore it by moving the file back.
- `isDesktopOnly` stays `true`. The plugin `id` and all command IDs are stable and must not change.
- No network calls except opening a user-supplied Raindrop link. No telemetry. Read and write only inside the vault.

Active work: `.kiro/specs/tag-folder-explorer-architecture-refinement/`. The source plan is in `codebase_plan/`, and its decisions log (`codebase_plan/00_context_and_decisions/02_decisions_log.md`) is authoritative. Do not contradict a recorded decision. Open items (D-31 to D-34, D-37, D-40, D-41, D-49 and D-51) keep the default behavior stated in the requirements. D-30 is decided: the command "Pull all tags from body into metadata" (id `pull-tags-into-frontmatter`) stays. It is reimplemented to copy body tags into the `tags` property with `processFrontMatter` and never writes the note body. D-17 is decided: the lock-related code (including variables that look unused) is a backend feature for a future UI. Do not delete, rename or refactor it, and keep variables that look unused. Its behavior is corrected only through A4-12 to A4-17 (D-42 to D-48, D-35 is superseded): folder legend set, clear, lock and unlock really write, one legend color per note and tag path, `modified` is set in the lowest write layer, status readers never take the flag, and lock and unlock are checked state transitions. The lock UI is still not built. See `docs/lock-design.md`.
