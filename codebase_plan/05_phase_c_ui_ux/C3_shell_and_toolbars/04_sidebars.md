# C3-04 Sidebars: collapse, resize, widths

## Goal

Resize handles look like Obsidian's, collapsed panels take little space, and widths are not set by static inline styles.

## Findings

UI-40, UI-48, UI-17 (inline styles). Handles are 5 px wide with a cursor and nothing else. A collapsed sidebar is a 40 px strip with a bordered header. The right sidebar has `style:min-width`, `style:max-width="450px"`, and a computed width in the markup.

## Design

- **Handle:** an 8 px wide hit area; a 1 px line in `--tf-divider`; on hover or while dragging, the line uses `--divider-color-hover` and `--divider-width-hover`. No animation.
- **Collapsed panel:** 36 px wide, no border, the chevron button only; the title is hidden. Obsidian's collapsed sidebars are fully hidden; this plugin keeps a strip so the panel can be reopened without a ribbon, which is a plugin-specific need (kept).
- **Widths:** the dynamic width remains an inline `style:width` (a value that changes at runtime). The static min and max move to CSS: `.tag-folder-panel { min-width: ...; max-width: ... }` using the existing numbers (250 px minimum and 450 px maximum for the right panel; the left panel numbers are read from the code when the task runs and kept).
- **Panel padding:** `--tf-gap-2` around the tree, `--tf-gap-4` around the metadata panel.

## Script touch

None beyond the markup of the handles and the removal of static `style:` props.

## Steps

1. Restyle the handles.
2. Restyle the collapsed state.
3. Move static widths to CSS.
4. Capture S9 in T1 to T4. Drag the handle at both extremes.

## Acceptance

- Handle line visible on hover in all themes.
- No static inline style in the shell.
- Resizing and collapsing behave as before.

## Depends on

C3-01.
