# B4-04 Clipboard operations

## Goal

Copy, cut, and paste become small operations over a clipboard adapter, with validated payloads.

## Current behavior

- `copyFilesAndFolders(listOfFilePaths, listOfTagPaths, parentTagPath)` (2961) and `cutFilesAndFolders` (3018) write the payload with `navigator.clipboard.write` and a `ClipboardItem` holding three MIME types: `application/x-obsidian-tag-folder-explorer` (JSON), `application/json`, `text/plain` (newline-joined file paths and tag paths).
- `pasteFilesAndFolders(destinationTagPath, blind = false)` (3075 to about 3250) reads `navigator.clipboard.read()`, uses only the custom MIME type, then, per item, calls copy or move operations for files (`copyFileToFolder`, `moveFileToFolder`) and folders (`recreateFolder`, `moveFolderToFolder`), skipping invalid items, and returns `{ success, invalidItems?, error? }`. `blind` (meaning to confirm: probably skip validity checks).
- Unused variables in this function: `sourceTagNode` (3156), `fileName` (3167, 3200).

## Target

- `io/clipboard.ts`: `writePayload(payload: ClipboardPayload, plainText: string)` and `readPayload(): Promise<ClipboardPayload | null>` using the browser clipboard API; validates with `isClipboardPayload` (A1-08). This is the only module that touches `navigator.clipboard`.
- `operations/clipboardOps.ts`: `copy(ctx, items)`, `cut(ctx, items)`, `paste(ctx, destination, options)`.
- Paste calls the file and folder operations with the same `ctx`; the batch is one `batchId` (so a future undo reverts the whole paste).
- The plain-text flavor stays (users may paste it elsewhere); the README documents it (A6-03).
- A cut followed by paste moves; a copy followed by paste copies; the payload's `mode` says which. After a successful cut-paste, the clipboard payload is cleared or left (decide: clearing prevents a second paste of moved items; the old code's behavior is to leave it; check and preserve unless it is a bug).

## Steps

1. Port the three functions; separate `io/clipboard.ts`.
2. Tests: with a fake clipboard (in-memory) assert copy-then-paste copies, cut-then-paste moves, invalid items are reported, a garbage payload fails cleanly (A4-05).
3. `sourceTagNode` and `fileName` are D-17 related (possible unfinished lock or paste logic). Keep them unchanged unless the owner says otherwise.

## Acceptance

- Tests pass; manual checklist clipboard items pass.

## Depends on

B4-02, B4-03, A4-05.
