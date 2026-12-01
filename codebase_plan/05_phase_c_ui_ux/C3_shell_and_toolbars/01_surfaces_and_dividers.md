# C3-01 Surfaces and dividers

## Goal

Reduce the shell to two background tiers and one divider style, the way Obsidian's own panes look.

## Findings

UI-12, UI-18. The shell uses `--background-secondary` for sidebars, `--background-secondary-alt` for headers and the main header, `--background-primary-alt` for the sub-header, and `--background-primary` for the main area. Each sidebar has a border on all four sides, and one more border on the side that faces the content.

## Design

| Region | Background | Edges |
|---|---|---|
| Root | `--tf-bg` | none |
| Left and right panels | `--tf-bg-panel` | no outline; the resize handle is the divider |
| Panel header | transparent (inherits the panel) | no border |
| Main column | `--tf-bg` | none |
| Navigation row | transparent | none |
| Action row | transparent | one hairline `--tf-divider` underneath, separating chrome from content |
| Status line | transparent | none |

Headers that stay put while content scrolls (`position: sticky`) take the background of their region so content does not show through. Sticky offsets come from `--tf-toolbar-row-h` custom properties, not literal `top: 40px`.

## Script touch

None. Class and CSS changes in `TagExplorer.svelte`.

## Steps

1. Remove `border` from `.sidebar` and the three border-side rules.
2. Replace the five background values with tokens as in the table.
3. Replace sticky `top` values with variables.
4. Capture S1 in T1 to T4.

## Acceptance

- Only `--tf-bg` and `--tf-bg-panel` appear as background tiers in `TagExplorer.svelte`.
- No visible double line anywhere.

## Depends on

C1-02.
