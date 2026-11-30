# C5-02 List rows

## Goal

List mode reads like a file explorer list: compact, left-aligned, with fixed slots for markers.

## Findings

UI-28. `.item-list` has `padding: 12px 14px` and the list has a 12 px gap. The name is centered with `margin-left: 15px` in a row layout.

## Design

| Property | Value |
|---|---|
| List | no gap; rows touch, as in the file explorer |
| Row | height 32 px (from `--nav-item-padding` plus line height), padding `--tf-gap-1` `--tf-gap-2`, radius `--tf-radius-s` |
| Layout | glyph (`Icon` size `s`), name (`flex: 1`, left-aligned, single line, ellipsis), legend slot, pin slot |
| Slots | Legend and pin slots have fixed width, so names in different rows end at the same place. Empty slots stay empty and reserve space |
| States | Same tokens as cards (hover, selected, focus) |

## Script touch

CSS and the `tag-folder-row` class from the C5-01 scripted edit.

## Steps

1. Replace `.item-list` and `.label-list` rules.
2. Capture S3 in T1 to T4 with the 200-item case.

## Acceptance

- Names are left-aligned, one line, truncated with an ellipsis.
- 20 rows fit in a window where the old list showed about 12 (record the real numbers).

## Depends on

C5-01.
