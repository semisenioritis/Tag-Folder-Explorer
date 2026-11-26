# A3 Promise correctness: overview

## Goal

Every promise is awaited, handled, or explicitly ignored, and failures reach the user. This fixes real ordering bugs, not only lint findings.

## Findings addressed

| Rule | Count | Real effect |
|---|---|---|
| `no-floating-promises` | 10 | Un-awaited `syncExternalFileCreation/Delete` inside Rename and Modify makes the broadcast run before the tree changed; un-awaited `unmount()` risks double mount; command errors vanish |
| `no-misused-promises` | 12 | Modal `onConfirm: async` callbacks are called synchronously; failures are silent and the modal closes regardless |
| `await-thenable` | 9 | Handled in A2-02 (listed for completeness) |
| Zero `new Notice(...)` | n/a | No user feedback on any failure |

Details: [02_promise_findings.md](../../01_current_state_analysis/04_obsidian_bot_report/02_promise_findings.md).

## Tasks

| # | Task |
|---|---|
| 01 | [Await the sync handlers](01_await_sync_handlers.md) |
| 02 | [Svelte unmount and mount ordering](02_svelte_unmount_mount.md) |
| 03 | [Commands and `activateTagExplorerView`](03_commands_and_activate_view.md) |
| 04 | [Modals accept async callbacks](04_modals_async_aware.md) |
| 05 | [User feedback policy](05_user_feedback_policy.md) |

## Exit criteria

- `no-floating-promises` and `no-misused-promises` report zero.
- Renaming or modifying a file outside the plugin updates the tree immediately (verified in the manual checklist).
- A failed operation shows a `Notice` with a short message and the modal stays open or closes according to the policy in A3-05.

## Depends on

A2 (`await-thenable` and unused code removed; logger exists for error reporting).

## Notes

A full queue (B1) later replaces the "drop events while busy" behavior. A3 only fixes ordering inside the existing handlers.
