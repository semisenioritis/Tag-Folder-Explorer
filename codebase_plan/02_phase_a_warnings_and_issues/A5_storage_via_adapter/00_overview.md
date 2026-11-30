# A5 Storage via adapter: overview

## Goal

Remove every use of Node `fs`, `path`, and `crypto` from `src/`, while keeping the folder metadata layout and the hashed file names exactly as they are, so existing data loads unchanged and the "move to trash to undo deletion" design stays.

## Owner context (point 2)

- Desktop only (`isDesktopOnly: true` stays).
- Folder metadata lives in a hidden folder to keep the vault clean without locking all user data inside the plugin.
- One JSON file per tag folder: easy deletion and easy undo of deletion. Deletion moves the file to the vault's trash folder, so it can be restored.

All of that is kept. Only the access method changes.

## Findings addressed

- Bot: "Direct Filesystem Access: Uses the Node.js fs module to access the filesystem outside of the Obsidian vault API. Can read and write any file on the system."
- `require('crypto')` x2 (A2-02 handles the lint finding; A5 removes the dependency).
- About 35 `fs` calls in `fileEditor.ts`, `TagNode.ts`, `TreeRoot.ts` (inventory in [03_storage_and_model.md](../../01_current_state_analysis/02_architecture_and_coupling/03_storage_and_model.md)).

## Design in one paragraph

A `FolderMetaStore` (first in `utils/` or a new `io/` folder; B6 finalizes the location) wraps `app.vault.adapter` (`exists`, `read`, `write`, `mkdir`, `rename`, `remove`, `list`) with `normalizePath`. File names are `sha256(tagPath)` hex computed with Web Crypto (`crypto.subtle.digest`, same hex output as Node's `createHash('sha256')`). An in-memory `Map<tagPath, FolderMetadata>` is loaded once at startup (so the synchronous reads in the tree and the UI keep working) and every write goes through the cache first, then to the adapter. The store is async for writes and for the initial load; reads from the cache are synchronous.

## Tasks

| # | Task |
|---|---|
| 01 | [FolderMetaStore design](01_folder_meta_store_design.md) |
| 02 | [Replace `fs` usage per file](02_replace_fs_usage.md) |
| 03 | [Trash move via adapter](03_trash_move_via_adapter.md) |
| 04 | [Startup scan via adapter](04_startup_scan_via_adapter.md) |
| 05 | [Async ripple and verification](05_async_ripple_and_verification.md) |

## Exit criteria

- No import of `fs`, `path`, or `crypto` in `src/` (a lint rule or a grep check in CI).
- A vault with existing `.TagNodeMeta` files loads with all folder metadata intact.
- Delete a tag folder: JSON appears under `<vault>/.trash/TagNodeMetadata/`; restore by moving it back: metadata returns after reload.
- The manual checklist storage section passes.

## Depends on

A7 (tests pin the hash names and the metadata shapes), A4-03 (startup order).

## Follow-up

B6 moves the store into the `io/` layer and makes `TreeRoot`, `TagNode`, and `FileLeaf` pure.
