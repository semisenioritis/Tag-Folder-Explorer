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

## Acceptance

- No exception in any listed case.
- Notices appear as specified.

## Behavior change

Previously an exception or silent failure; now a clean failure with a message.

## Depends on

A1-08, A3-05.
