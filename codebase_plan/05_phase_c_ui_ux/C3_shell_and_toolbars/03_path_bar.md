# C3-03 Path bar

## Goal

The path bar reads like a breadcrumb and always shows where the user is.

## Findings

UI-20. The path is one string: a bold vault name in `--color-base-60` (inline style) followed by the path. It sits in a `border-radius: 16px` pill with hidden scrollbars and starts scrolled to the left, so a deep path may hide the current folder (**verify in C0-02**, finding UI-31).

## Design

- The container is transparent, with no pill. It reads like Obsidian's note breadcrumb.
- Segments: vault name (this segment is the old Home button, `home` icon plus name), then each tag segment, separated by a muted chevron icon. The last segment is `--tf-text` with medium weight. Earlier segments are `--tf-text-muted`.
- When the path is wider than the bar, the bar shows its **end**: the current folder is always visible, with the start faded or ellipsized.
- The vault name segment keeps the Home action (`goToHomeFolder`). **Every other segment is clickable and opens that level (D-69, a trial).** Segments are `<button>` elements with hover fill and a tooltip with the full path. The last segment (the current folder) is not a button.
- Long segment names truncate with an ellipsis and have a tooltip.

**Trial (D-69):** clickable segments are a new interaction. They are committed separately from the visual restyle so they can be reverted alone if the UX is bad in review. Navigating to a level uses the same handler as opening a folder (history, focus, and metadata update as for a normal folder click).

## Script touch

`TagExplorer.svelte`: split `currentPath` into segments (derived value) and call the existing folder-open path for a clicked segment. A small `$effect` scrolls the bar to its end when the path changes. The Home button's click handler moves to the first segment.

## Steps

1. Build the segment markup and styles.
2. Add scroll-to-end.
3. Test with the 7-level path and a 90-character segment.

## Acceptance

- The current folder is always visible, however deep.
- No inline style on the path bar.
- The Home action still works from the first segment.
- Clicking a middle segment opens that level and records it in back and forward history like any folder click.
- Reverting the trial leaves a non-clickable breadcrumb with the same look.

## Depends on

C3-02.
