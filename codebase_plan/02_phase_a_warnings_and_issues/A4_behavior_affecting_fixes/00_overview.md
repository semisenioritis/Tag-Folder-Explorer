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
| 08 | [Exclusion parsing and settings recompute](08_exclusion_parsing_and_settings_recompute.md) | Trimmed lines; tree refreshes when settings change | Bug (unconfirmed) |
| 09 | [Remove body-tag functions](09_remove_body_tag_functions.md) | Unsafe body slicing code deleted; YAML-only scope documented | Owner point 5, D-02 |
| 10 | [Release the lock flag on every failure](10_release_lock_flag_on_every_failure.md) | A failed folder rename or file removal no longer leaves the UI locked | Bug found in A3-04 follow-up |
| 11 | [Rename a folder to its own name](11_rename_folder_to_its_own_name.md) | Renaming a folder to its current name does nothing instead of renaming it to `name_1` | Found in A3-04 follow-up, owner to confirm |
| 12 | [Folder legend: set, clear, lock, unlock](12_folder_legend_replace_and_lock.md) | Folder legend writes that were silently skipped now work; same-color and nothing-to-clear are refused with a message | D-42, found in A7-03 |
| 13 | [One legend color per note](13_one_legend_color_per_note.md) | Setting a color replaces the old one; the same color is refused | D-43, found in A7-03 |
| 14 | [Locked legend messages](14_locked_legend_messages.md) | The refusal text shows the tag path instead of `${lockedTagPath}` | D-44, found in A7-03 |
| 15 | [Folder `modified` timestamp](15_folder_modified_timestamp.md) | `modified` is set in one place on every successful write of a folder's JSON | D-45, found in A7-03 |
| 16 | [Status readers do not take the flag](16_status_readers_do_not_take_the_flag.md) | Legend and pin colors show on every row, not only the first | D-46, found in A7-03 |
| 17 | [Lock and unlock state machine](17_lock_and_unlock_state_machine.md) | Every lock and unlock is a checked transition; refused calls write nothing; no unrecoverable state | D-48, found in A7-03 |

Task number 07 is unused. The task "reuse the existing leaf" was removed by the owner (D-52): the ribbon icon and the command keep opening a new tab each time. The other tasks keep their numbers, because code comments, tests and other documents refer to them.

## Exit criteria

- Each task's "behavior change" statement is reflected in the manual checklist and, where possible, in a unit test.
- `npx eslint .`: `prefer-file-manager-trash-file`, `prefer-active-doc`, `prefer-window-timers` zero.
- Test vault run of the manual checklist passes.

## Depends on

A7 (tests exist), A3 (promise ordering fixed).

## Not in A4

- Operations queue instead of being rejected. This needs the queue and is in B1-02. (The status readers stop taking the flag earlier, in A4-16.)
- Storage via adapter is A5.
