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
