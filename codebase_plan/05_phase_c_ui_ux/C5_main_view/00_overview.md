# C5 Main view: overview

## Goal

The three views of a folder (grid, list, table) are quiet, consistent, and show selection, pins, and legend colors clearly. This is where the plugin's own identity is strongest, so the rules (accent for tag folders, neutral for notes) are applied here first.

## Findings addressed

UI-01, UI-02, UI-04, UI-05, UI-06, UI-10, UI-26, UI-27, UI-28, UI-44, UI-45.

## Tasks

| # | Task |
|---|---|
| 01 | [Grid cards](01_grid_cards.md) |
| 02 | [List rows](02_list_rows.md) |
| 03 | [Details table](03_details_table.md) |
| 04 | [Pin and legend markers](04_pin_and_legend_markers.md) |
| 05 | [Selection, hover, divider, and empty state](05_selection_hover_divider_empty.md) |

## Working method

`MainView.svelte` has 12 near-identical item blocks. The CSS in tasks 01 to 05 targets shared classes (`tag-folder-card`, `tag-folder-row`, `tag-folder-cell`), added to all 12 blocks in one scripted edit at the start of C5-01 and checked by count (6 folder blocks, 6 note blocks). After that, each task is CSS only.

## Review gate

After C5-02, the owner reviews captures S2 to S4 in T1 to T4 against the native references.

## Exit criteria

- No hard-coded color, pixel font size, or static inline style in `MainView.svelte`.
- Selected, hover, focus, and drop-target states are distinct and visible in all three views.
- Pinned items are recognizable without hovering. Unpinned items show the pin on hover and focus.
- Notes are readable in light themes.

## Depends on

C1, C2, C3.
