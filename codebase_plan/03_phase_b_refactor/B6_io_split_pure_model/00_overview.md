# B6 `io/` split and pure model: overview

## Goal

All physical edits live in `io/`. `TreeRoot`, `TagNode`, and `FileLeaf` become pure domain classes. Types are consolidated.

## Owner context (point 9)

"Model, storage, and file editing are mixed: probably a bad decision. The motivation was to aggregate all 'physical file edit' functions together." The aggregation is kept as one `io/` folder; the model stops reaching into it.

## Findings addressed

- `fileEditor.ts` (1,706 lines) mixes note editing (L13 to 1107) and the hashed-JSON folder metadata store (L1259 to 1706).
- `TagNode` and `TreeRoot` call `fs`; `TagNode` takes `App`; `FileLeaf` takes `App` and calls `processFrontMatter`.
- `interfaces.ts` mirrors the classes (805 lines); naming inconsistent (`frontendFolder`, `FileData`, `TagNodeData`).
- Tree insertion loop duplicated four times; double vault walk at startup.
- Possibly unused `fileEditor` exports (to verify with `knip`).

## Tasks

| # | Task |
|---|---|
| 01 | [`noteEditor`](01_note_editor.md) |
| 02 | [`folderMetaStore` into `io/`](02_folder_meta_store_into_io.md) |
| 03 | [Pure domain classes](03_pure_domain_classes.md) |
| 04 | [Types consolidation](04_types_consolidation.md) |
| 05 | [`ensureNode` and single-pass build](05_ensure_node_and_single_pass_build.md) |

## Exit criteria

- `fileEditor.ts` and `interfaces.ts` do not exist.
- `domain/` imports nothing from `obsidian`, `io/`, `app/`, `ui/` (lint rule from B1-05).
- `FileLeaf` takes a `TFile`-like value object and a tag reader interface, not `App`.
- Tree building walks `vault.getMarkdownFiles()` once.

## Depends on

A5 (storage via adapter), B4 (operations use the interfaces defined here).
