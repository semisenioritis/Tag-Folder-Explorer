# A1-08 Clipboard payload typing (RC8)

## Goal

The clipboard JSON payload used for copy, cut, and paste has a type and a guard, instead of `any` and unvalidated reads.

## Cause

`orchestrator.ts:3092` `let toPaste: any = null`, assigned from `JSON.parse` at about 3099. Everything read from `toPaste.mode`, `.files`, `.folders`, `.parent` (3099 to 3219) is unsafe. Unvalidated content also throws inside the paste loop at about 3112 if `files` is undefined, and any process can place a payload with the custom MIME type on the system clipboard.

## Payload (from `copyFilesAndFolders` and `cutFilesAndFolders`, about 2983 to 3054)

Written as `ClipboardItem` with three MIME types: `application/x-obsidian-tag-folder-explorer` (JSON), `application/json`, `text/plain` (newline-joined file paths and tag paths). Fields observed on read: `mode` (copy or cut), `files` (string paths), `folders` (tag paths), `parent` (the tag path the items were copied from). Confirm the exact field names by reading the write side before finalizing the type.

## Steps

1. `types/clipboard.ts`:
   ```ts
   export interface ClipboardPayload { mode: 'copy' | 'cut'; files: string[]; folders: string[]; parent: string }
   export function isClipboardPayload(v: unknown): v is ClipboardPayload;
   ```
2. In `pasteFilesAndFolders`, parse into `unknown`, validate with the guard, and return `{ success: false, error: 'Clipboard does not contain tag folder items' }` when it fails (a normal case, not an exception).
3. Reading `navigator.clipboard.read()` requires a user gesture and permission in some contexts; keep current behavior and error handling.
4. Test the guard with valid payloads, missing fields, wrong types, and extra fields.

## Acceptance

- Zero findings in the paste cluster 3092 to 3219.
- Pasting garbage from the clipboard returns a clean failure and a `Notice` (A3-05), not a thrown exception.

## Behavior change

Paste from a malformed payload now fails cleanly instead of throwing. This is a robustness fix; it is also listed in [A4-05](../A4_behavior_affecting_fixes/05_clipboard_payload_validation.md) for the validation messages.

## Depends on

A1-01, A1-04.
