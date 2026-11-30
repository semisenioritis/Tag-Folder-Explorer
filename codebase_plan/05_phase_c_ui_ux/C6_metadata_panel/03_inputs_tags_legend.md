# C6-03 Inputs, tag pills, and legend rows

## Goal

Text areas, tag pills, and legend rows use Obsidian's form and tag styling.

## Findings

`.description-text` sets a background, a radius, and `resize: none` but not padding, border, or focus, so the result depends on the theme's `textarea` rules. Tag pills are custom buttons that borrow `--tag-background` and `--text-accent`. Legend rows have a `#333`-bordered dot and an unlabeled textarea per row. The `.circle` class exists in two components with different needs.

## Design

- **Text areas:** `--background-modifier-form-field` background, `1px solid var(--tf-border)`, radius `--tf-radius-s`, padding `--tf-gap-2`, `--tf-font-small`. Focus: border `--background-modifier-border-focus` and the native focus ring. `field-sizing: content` stays (growing area). Minimum 2 rows.
- **Tag pills:** `<button>` styled from `--tag-*` variables (background, color, border, radius, size, padding) and their hover variants. The pill looks like a tag in the editor.
- **Legend rows:** a grid row: swatch (14 px, shared `.tag-folder-swatch`), then an input styled like the text areas but one line. No `#333` border. Rows sit in a list with `--tf-gap-1` spacing.

## Script touch

Class names. The `onchange` bindings and handlers are untouched.

## Steps

1. Replace `.description-text`, `.legend-*`, and `.tag-pill` rules.
2. Check the textarea in Minimal (which restyles inputs heavily).
3. Capture S8.

## Acceptance

- Inputs look like Obsidian's inputs and show a focus state.
- Tag pills match the editor's tags in each theme.
- The swatch matches the one on cards.

## Depends on

C6-02, C1-03.
