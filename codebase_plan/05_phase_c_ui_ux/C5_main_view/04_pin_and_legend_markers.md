# C5-04 Pin and legend markers

## Goal

Markers are small, theme-aware, reachable by keyboard, and never invisible click targets.

## Findings

UI-06, UI-10. The legend button is 20 px with a 1 px `#333` border, 50% opacity, and `opacity: 0` when empty but still clickable. The pin button (`.top-left`) is `opacity: 0%` until hover. Neither appears on keyboard focus.

## Design

| Marker | Position | Look | Visibility |
|---|---|---|---|
| Pin | Card: top-left. List and table: pin slot | `Icon` size `s`. Unpinned: `--tf-text-faint`. Pinned: `--tf-accent-text` | Pinned: always. Unpinned: on hover, on `:focus-within` of the card or row, and on `:focus-visible` of the marker itself |
| Legend dot | Card: bottom-right. List and table: legend slot | 10 px circle, `--tf-swatch` fill, inset ring `color-mix(in srgb, var(--tf-text) 20%, transparent)` | Colored: always. None: dashed faint ring on hover or focus only |

- A marker's hit area is at least 20 x 20 px and does not change when it appears.
- A hidden marker uses `visibility: hidden` plus `pointer-events: none`, so it cannot be clicked or focused while hidden. It becomes visible on hover or focus-within of its row. This closes the hidden-click-target problem.
- Hover on the marker itself: `--tf-bg-hover` behind it.
- Tooltips: "Pin" or "Unpin" and "Change legend color", with the current color name when set.

## Script touch

Class names on the two buttons in the 12 blocks (part of the scripted edit). No handler changes.

## Steps

1. Restyle markers with the shared swatch from C1-03.
2. Check Tab order reaches markers and reveals them.
3. Capture all marker states in T1 to T4.

## Acceptance

- A keyboard user can reveal and operate both markers.
- No click is possible on an invisible marker.
- Legend colors match the Obsidian palette in every theme.

## Depends on

C1-03, C5-01.
