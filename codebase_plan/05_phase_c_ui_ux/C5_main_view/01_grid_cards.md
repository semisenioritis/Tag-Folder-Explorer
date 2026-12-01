# C5-01 Grid cards

## Goal

Cards are quiet tiles: a glyph, a name, and two small markers, with room to breathe.

## Findings

UI-01, UI-05, UI-26, UI-44. Cards use `padding: 12px 8px`, a 12 px grid gap, and `.icon-blocks { font-size: 28px }` for an SVG that is 24 px. Hover uses a border color as the fill. The content area has `padding: 10px 5px 2px 5px`.

## Design

| Property | Value |
|---|---|
| Grid | `repeat(auto-fill, minmax(112px, 1fr))`, gap `--tf-gap-3` |
| Content area padding | `--tf-gap-4` on all sides |
| Card | transparent, radius `--tf-radius-m`, padding `--tf-gap-3` `--tf-gap-2`, column layout, gap `--tf-gap-2` |
| Glyph | `Icon` size `xl`. Folder: `--tf-accent-text`. Note: `--tf-text-muted` |
| Name | `--tf-font-small`, `--tf-text`, centered, 2-line clamp, `overflow-wrap: anywhere` |
| Hover | `--tf-bg-hover` |
| Selected | `--tf-bg-selected` and `box-shadow: inset 0 0 0 1px var(--tf-accent)` |
| Pin and legend dot | see [C5-04](04_pin_and_legend_markers.md) |

Cards have no border at rest or on hover.

## Script touch

The scripted class edit: add `tag-folder-card` and `tag-folder-card-folder` or `-note` to the 6 + 6 grid blocks (in the pinned and unpinned sections) and replace `.icon-blocks` wrappers. Selected state reads the focused path (same props as C4-02).

## Steps

1. Run the scripted class edit; verify the counts.
2. Replace the grid, card, glyph, and name rules.
3. Capture S2 in T1 to T4 with the long-name and 200-item cases.

## Acceptance

- A 90-character name wraps to two lines and clips with an ellipsis; nothing overflows the card.
- A folder card and a note card differ clearly in light and dark.

## Depends on

C2-03, C4-02 (shared selected-state wiring).
