# 01 Structure and data flow: overview

## What this sub-phase records

How the code is laid out, what each file does, and how data moves at startup, on reads, on writes, and on external file changes.

## Files

| File | Content |
|---|---|
| [01_file_inventory.md](01_file_inventory.md) | Per-file table: line count, responsibility, key symbols, project imports |
| [02_runtime_flows.md](02_runtime_flows.md) | Startup, view mounting, read path, write path, folder metadata, external changes |

## Three layers

| Layer | Files | Role |
|---|---|---|
| Plugin shell | `main.ts` (523 lines) | Plugin lifecycle, plus `TagExplorerView` (the Svelte host `ItemView`) |
| Backend | `orchestrator.ts` (7,305), `controllerInterface.ts` (966), `modelInterface.ts` (144), `TreeRoot.ts` (1,216), `TagNode.ts` (764), `FileLeaf.ts` (245), `fileEditor.ts` (1,706), `eventlistener.ts` (202), `modals.ts` (242), `settings.ts` (124), `interfaces.ts` (805), `windows.ts` (107), `store.ts` (3) | Tree model, write operations, vault event sync, facades |
| UI | `MainView.svelte` (1,889), `TagExplorer.svelte` (1,153), `TagTreeView.svelte` (789), `MetadataView.svelte` (787), `BottomStatusBar.svelte` (38) | Svelte 5 runes UI |

The layering idea is sound. The implementation breaks it in the places listed in [02_architecture_and_coupling](../02_architecture_and_coupling/00_overview.md).
