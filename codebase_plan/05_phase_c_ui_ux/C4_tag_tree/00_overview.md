# C4 Tag tree: overview

## Goal

The left tree looks and behaves like Obsidian's file explorer, and shows which folder is open.

## Findings addressed

UI-04 (tree part), UI-27, UI-29, and the extra padding around the tree. The tree is the part of the plugin that already uses Obsidian's classes, so this sub-phase is small and mostly removes overrides.

## Tasks

| # | Task |
|---|---|
| 01 | [Row metrics, root rows, and counts](01_row_metrics_and_root_rows.md) |
| 02 | [Current, selected, and drop states](02_current_selected_and_drop_states.md) |

## Exit criteria

- Side by side with the file explorer in T1 to T4, rows have the same height, indent, chevron, hover, and count style.
- The open folder and the selected item are visible in the tree.
- Dragging over a row does not shift the layout.
- All five tree modes (tags, untagged, empty folders, all files, all folders) are captured and consistent.

## Depends on

C1, C2, C3-01.
