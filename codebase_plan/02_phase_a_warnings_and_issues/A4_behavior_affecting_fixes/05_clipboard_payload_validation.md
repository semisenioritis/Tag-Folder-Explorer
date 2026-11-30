# A4-05 Clipboard payload validation

## Goal

Paste never throws on a clipboard that is empty, unrelated, or malformed, and the plugin states what it reads and writes.

## Findings

- Clipboard Access (bot): `orchestrator.ts` writes `application/x-obsidian-tag-folder-explorer` (JSON), `application/json`, `text/plain` (vault file paths and tag paths) at about 2983 to 3054, and reads with `navigator.clipboard.read()` at about 3090.
- Paste reads only the custom MIME type but parses it into `any` and iterates `files` without a check; a malformed payload throws inside the loop.
- Privacy: the plain-text flavor exposes vault paths to other applications (expected for copy and paste), and anything can place a payload with the custom MIME on the clipboard.

## Steps

1. Typing and guard from [A1-08](../A1_shared_types/08_clipboard_payload_typing.md).
2. Paste flow:
   - No custom MIME item: return `{ success: false, error: "Nothing to paste" }` and show a `Notice`.
   - Invalid JSON or guard fails: `Notice` "Clipboard does not contain tag folder items".
   - Items refer to paths that no longer exist: skip those, continue with the rest, and return the list of invalid items (the current return type already supports "invalid items"; keep it) and show a one-line summary.
3. Limit sizes: reject payloads with more than a sensible number of entries (for example 10,000) to avoid freezing the UI.
4. README (A6-03): a "Clipboard" paragraph describing exactly what is written (JSON payload with tag paths and file paths; plain text version) and what is read (only the custom MIME type), and that nothing leaves the machine.
5. Manual checklist items: paste with empty clipboard, with text from another app, with a payload that references deleted notes.

## What was done

- **`types/clipboard.ts`:** `CLIPBOARD_TYPE`, `MAX_CLIPBOARD_ITEMS` (10,000) and `readClipboardPayload(items)`. It finds the item with the plugin's type, parses it with the A1-08 guard, and answers `ok`, `none` (no item of the plugin's type, or a payload with no items), `invalid` (the type is there but the content is not a payload, or cannot be read) or `too-large`. It never throws. Copy, cut and paste use the one constant, so the type string cannot drift.
- **`orchestrator.ts` `pasteFilesAndFolders`:**
  - A clipboard that cannot be read (no permission, window not focused) returns "Could not read the clipboard." and logs the cause.
  - The four read results map to the messages: "Nothing to paste.", "The clipboard does not contain tag folder items.", and "Too many items to paste. The limit is 10,000." The size check runs before any item is looked at.
  - Items that no longer exist, or that would be pasted into themselves or their own subfolders, are skipped and listed in `invalidFiles` and `invalidFolders`. The rest is pasted, and the result is a success that carries the lists. When nothing is left, the paste fails with "None of the copied items can be pasted here." and changes nothing.
  - Every return releases the lock flag. The error values are `UserMessageError`s, so the notice shows the message as written.
- **`utils/notify.ts`:** `reportPasteResult(result)`: a failure shows its message, a success shows nothing, except "Skipped N items that no longer exist or cannot be pasted here." when something was skipped. The paste control, when it exists, calls this instead of `reportResult`.
- **Removed parameter:** `blind` is gone from `pasteFilesAndFolders` (orchestrator and controller). With `blind` false the old code refused the whole paste and returned the lists for a confirmation dialog that was never built. The plan asks for skip-and-continue, so the parameter no longer meant anything. Nothing called paste with it.

Left alone: the sub-operations of a paste (`moveFileToFolder`, `copyFileToFolder`, `recreateFolder`, `moveFolderToFolder`) return results that paste ignores, so one that fails halfway is not reported. Nothing in the UI calls paste yet. Fix it with the clipboard operations in B4-04.

## Acceptance

- No exception in any listed case.
- Notices appear as specified.

## Behavior change

Previously an exception or silent failure; now a clean failure with a message.

## Depends on

A1-08, A3-05.
