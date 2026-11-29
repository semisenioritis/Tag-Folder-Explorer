# A4 Behavior-affecting fixes: overview

## Goal

Make the changes that alter what the plugin does, each one explicit, each one covered by a characterization test (A7) or a manual checklist item. These are the fixes where the owner's design reasons matter most.

## Why separate

A1 to A3 preserve behavior. A4 does not. Isolating these changes keeps the diff of "no behavior change" tasks reviewable and makes it possible to revert one behavior change without touching the rest.

## Tasks

| # | Task | Behavior change | Owner context |
|---|---|---|---|
| 01 | [`trashFile`](01_trash_file.md) | Deletion follows the user's setting | D-19 |
| 02 | [Fresh read strategy](02_fresh_read_strategy.md) | Reads after writes stop using `processFrontMatter`; initial build uses the cache | Owner point 1, D-21 |
| 03 | [Startup cache readiness](03_startup_cache_readiness.md) | Tree builds when metadata is actually ready; views handle "not ready" | Bug: `resolvedLinks` always truthy |
| 04 | [Debounce and `metadataCache` changed](04_debounce_and_metadata_changed.md) | Sync runs after re-parse, once per burst | Owner point 1 |
| 05 | [Clipboard payload validation](05_clipboard_payload_validation.md) | Bad payload fails cleanly | A1-08 |
| 06 | [Popout window listeners](06_popout_window_listeners.md) | Drag, timers, body class work in popouts; no leaks | Bot: `prefer-active-doc`, unreported findings |
| 07 | [Reuse the existing leaf](07_reuse_existing_leaf.md) | The command focuses an existing view | UX |
| 08 | [Exclusion parsing and settings recompute](08_exclusion_parsing_and_settings_recompute.md) | Trimmed lines; tree refreshes when settings change | Bug (unconfirmed) |
| 09 | [Remove body-tag functions](09_remove_body_tag_functions.md) | Unsafe body slicing code deleted; YAML-only scope documented | Owner point 5, D-02 |
| 10 | [Release the lock flag on every failure](10_release_lock_flag_on_every_failure.md) | A failed folder rename or file removal no longer leaves the UI locked | Bug found in A3-04 follow-up |
| 11 | [Rename a folder to its own name](11_rename_folder_to_its_own_name.md) | Renaming a folder to its current name does nothing instead of renaming it to `name_1` | Found in A3-04 follow-up, owner to confirm |

## Exit criteria

- Each task's "behavior change" statement is reflected in the manual checklist and, where possible, in a unit test.
- `npx eslint .`: `prefer-file-manager-trash-file`, `prefer-active-doc`, `prefer-window-timers` zero.
- Test vault run of the manual checklist passes.

## Depends on

A7 (tests exist), A3 (promise ordering fixed).

## Not in A4

- Reads stop taking the global lock, and operations queue instead of being rejected. These need the queue and are in B1-02.
- Storage via adapter is A5.
