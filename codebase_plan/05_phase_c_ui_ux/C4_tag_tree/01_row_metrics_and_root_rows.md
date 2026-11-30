# C4-01 Row metrics, root rows, and counts

## Goal

Rows take their size, spacing, and colors from Obsidian's `--nav-item-*` variables with no plugin override except where the plugin has extra content.

## Findings

UI-29, plus: `.sidebar-content` adds 12 px of padding around a tree that already has Obsidian's own spacing; the root rows ("Tags", "Untagged Files") use the accent color for their title; a custom class `my-tree` sits on the row title; the chevron SVG is pasted for each row (six places) instead of using the native collapse icon.

## Design

- The tree container keeps `nav-files-container`, `tree-item`, `nav-folder`, `nav-file`. Row height, padding, hover, chevron rotation, indentation guides, and counts come from Obsidian.
- Panel padding around the tree: `--tf-gap-2`.
- Root rows ("Tags", "Untagged files", and the equivalents in the other modes) use normal text color and `--tf-weight-medium`. They are headings by weight, not by color.
- The chevron uses Obsidian's `right-triangle` icon through the `Icon` component (name `right-triangle`) inside `tree-item-icon collapse-icon`, so Obsidian's collapse rotation applies. The pasted `<svg class="svg-icon right-triangle">` blocks go.
- Counts keep `tree-item-flair` in `--tf-text-faint`.
- File rows keep no icon (as in the file explorer).
- `main-folder-title` loses its accent rule. `my-tree` is removed if nothing else uses it.

## Script touch

Markup only in `TagTreeView.svelte`.

## Steps

1. Remove overrides, then compare with the file explorer and add back only what is needed.
2. Replace the six pasted chevrons.
3. Capture the five tree modes in T1 to T4.

## Acceptance

- Row height, indent, and hover match the file explorer.
- `check:ui` clean for `TagTreeView.svelte`.

## Depends on

C2-02.
