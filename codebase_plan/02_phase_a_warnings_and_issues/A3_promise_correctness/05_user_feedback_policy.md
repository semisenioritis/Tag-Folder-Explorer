# A3-05 User feedback policy

## Goal

One consistent rule for when the user is told something. Today there are zero `new Notice(...)` calls, so every failure is invisible.

## Policy

| Situation | Feedback |
|---|---|
| An operation started by the user fails (`success: false`) | `Notice` with a short, specific message (what failed and why, from `errorMessage`) |
| An operation succeeds | No `Notice` for routine actions (rename, move, pin). The tree updates. Exceptions: bulk operations (paste of many items) may show a one-line summary |
| The plugin ignores an action because another is running | After B1, the action queues, so no message. Before B1, a `Notice`: "Another action is still running. Try again in a moment." |
| An external sync fails | `logger.error` only (the user did not trigger it) |
| Startup failure | One `Notice`, then a clear empty state in the view |
| Invalid user input (empty name, forbidden characters) | Inline error in the modal if possible, else a `Notice` |

Message style (from `AGENTS.md` UX guidance): sentence case, short, action oriented, no jargon, no trailing technical dump. Technical details go to `logger.error`.

## Steps

1. Add `utils/notify.ts` with `notifyError(message: string, error?: unknown)` and `notifyInfo(message: string)` (wrap `Notice`; log the error through the logger).
2. Apply in: `main.ts` commands (A3-03), modal confirm handlers (A3-04), `fileEditor.createNewFile` failure (L38 to 40), the rename failure (L135), `pasteFilesAndFolders` invalid payload (A1-08), and the "inconsistency flag" rejection branch (until B1).
3. List the error messages in one place (a constants object) so wording stays consistent.

## Acceptance

- Each failure path listed shows a `Notice` in a test vault (manual checklist items).
- No `Notice` shows for a normal success.

## Behavior change

New, intended: failures are visible.

## Depends on

A2-05 (logger).

## Result (executed)
- **New modules.** `utils/notify.ts`: `notifyInfo(message)`, `notifyError(message, error?)` (logs the real error, then shows the notice), `reportFailure(error)` (chooses the wording) and `reportResult(result)` (nothing for a success or a missing result). `utils/messages.ts`: the wording of every notice in one `MESSAGES` object. Messages about unsafe names stay next to the rules in `nameValidation.ts`. `notify.ts` is the only place that creates a `Notice`.
- **`reportFailure` rules.** A `UserMessageError` (new, in `types/result.ts`; `InvalidNameError` is one) is shown as written and not logged as a fault. The busy rejection becomes "Another action is still running. Try again in a moment." Anything else is "Action failed: <reason>" and is logged.
- **The busy error is now a constant.** The 47 operations that returned the text `"Inconsistency flag is true"` return `BUSY_ERROR` (same text). Nothing is notified from inside the operations, because those 47 include a read (`readLegendStatusOfFile`) that the UI calls for every row while rendering. A notice there would flash once per row.
- **Applied.** `main.ts` (the pull-tags command, opening the explorer, building the tree). All modal confirm handlers, through `reportFailure`, so a failed create or rename (for example "Failed to create file", "Failed to rename physical file") is now seen. The user actions in the Svelte files that threw their result away: pin and legend toggles and folder duplication in `MainView`, the seven drag-and-drop calls in `TagExplorer`, and the four saves in `MetadataView`, whose catch blocks now also show a notice. An invalid Raindrop link now shows a notice (a code comment asked for it). Reads were left alone.
- **Not applied, on purpose.** Copy, cut and paste: no UI calls them yet, so there is nowhere to show a notice. A4-05 adds "Nothing to paste" and "Clipboard does not contain tag folder items" to `MESSAGES` when it wires them. `revealFileInNavigation` returns nothing and only logs; B4-06 gives it a Result and a notice. Failures of changes made outside the plugin are only logged, as the policy says.
- **Cleanup.** B1-02 removes the lock flag, `BUSY_ERROR` and the busy branch of `reportFailure` with it. B5-02 replaces the `reportResult(await controller...)` calls with `UiApi` calls and keeps `reportFailure`.
- **Tests.** `notify.test.ts`, `busyRejection.test.ts` (18 operations refuse with `BUSY_ERROR` and touch neither the flag nor the tree) and additions to `modalConfirm.test.ts`. The Svelte wiring has no component tests; it is checked by `svelte-check`, the build and the new "Notices" section of `docs/manual-test-checklist.md`.
