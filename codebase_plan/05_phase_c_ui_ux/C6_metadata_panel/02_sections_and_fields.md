# C6-02 Sections and fields

## Goal

Sections collapse with a visible, theme-aware marker and fields line up in two columns.

## Findings

UI-03, UI-25. Section titles are uppercase 14 px 600 with `letter-spacing: 0.05em`. The marker is a base64 PNG-style SVG with a white stroke. Fields are `display: flex; justify-content: space-between` with the value right-aligned, and each label ends with a colon.

## Design

| Element | Rule |
|---|---|
| Section | `details` with `--tf-gap-3` bottom spacing; a hairline `--tf-divider` between sections; none after the last |
| Heading (`summary`) | `--tf-font-small`, `--tf-weight-semibold`, `--tf-text`, sentence case. Marker: `Icon chevron-right`, muted, rotates when open. Hover: heading color unchanged, row fill `--tf-bg-hover` |
| Field | CSS grid, columns `minmax(72px, 28%)` and `1fr`; row gap `--tf-gap-1` |
| Label | `--tf-font-smaller`, `--tf-text-muted`, no colon |
| Value | `--tf-font-small`, `--tf-text`, left aligned, `overflow-wrap: anywhere` |
| Path value | monospace, `--tf-font-smaller` |
| Padding | panel `--tf-gap-4` horizontally |

## Script touch

Label strings lose the trailing colon (C7-04 lists them). Section title strings change case. Marker markup from C2-03.

## Steps

1. Rewrite section and field rules.
2. Remove the base64 marker and `text-transform`.
3. Capture S8 in T1 to T4: folder with all sections, note with 12 tags.

## Acceptance

- Markers visible in light themes.
- A 60-character path wraps without horizontal scroll.

## Depends on

C6-01.
