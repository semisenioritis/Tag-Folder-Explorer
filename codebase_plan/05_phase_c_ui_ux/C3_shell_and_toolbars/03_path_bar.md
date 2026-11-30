# C3-03 Path bar

## Goal

The path bar reads like a breadcrumb and always shows where the user is.

## Findings

UI-20. The path is one string: a bold vault name in `--color-base-60` (inline style) followed by the path. It sits in a `border-radius: 16px` pill with hidden scrollbars and starts scrolled to the left, so a deep path may hide the current folder (**verify in C0-02**, finding UI-31).

## Design

- The container is transparent, with no pill. It reads like Obsidian's note breadcrumb.
- Segments: vault name (this segment is the old Home button, `home` icon plus name), then each tag segment, separated by a muted chevron icon. The last segment is `--tf-text` with medium weight. Earlier segments are `--tf-text-muted`.
- When the path is wider than the bar, the bar shows its **end**: the current folder is always visible, with the start faded or ellipsized.
- The vault name segment keeps the Home action (`goToHomeFolder`). Other segments are text.
- Long segment names truncate with an ellipsis and have a tooltip.

Not in this task (D-69, default: no): making each segment clickable to jump to that level. It is a new interaction and goes to the owner as a proposal with the captures.

## Script touch

`TagExplorer.svelte`: split `currentPath` into segments for display (derived value, no state change). A small `$effect` scrolls the bar to its end when the path changes. The Home button's click handler moves to the first segment.

## Steps

1. Build the segment markup and styles.
2. Add scroll-to-end.
3. Test with the 7-level path and a 90-character segment.

## Acceptance

- The current folder is always visible, however deep.
- No inline style on the path bar.
- The Home action still works from the first segment.

## Depends on

C3-02.
