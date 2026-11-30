# C2-03 State glyphs: folder, note, pin, status, markers

## Goal

Glyph color and weight say what a thing is and what state it is in, using theme variables only.

## Findings

UI-01, UI-03, UI-05, UI-07. Folder glyph `#c1acec` and note glyph `#ffffffB0` are fixed. The metadata section marker is a white base64 SVG. The status icon is red or green with no text.

## Design

| Glyph | Rule |
|---|---|
| Folder (card, row, metadata hero) | `--tf-accent-text`. Tag folders are virtual, so they carry the accent. This is the plugin's recognizable signature (D-62) |
| Note (card, row) | `--tf-text-muted` |
| Pin | Unpinned: `--tf-text-faint`, shown on hover or focus-within. Pinned: `--tf-accent-text`, always shown |
| Collapse chevron (sidebars, metadata sections) | `--tf-text-muted`; the metadata `summary` contains an `<Icon name="chevron-right">` that rotates 90 degrees when `details[open]` |
| Status | `check` (muted) with text "Ready"; `loader` (spinning) with text "Working". Color follows `--tf-success` only for the check. See C3-05 |
| Toolbar glyphs | `--tf-text-muted`, hover `--tf-text` |

The base64 marker in `MetadataView.svelte` (line 762) and the `stroke: white` rule are deleted. No data-URI SVG remains in CSS.

## Script touch

`MetadataView.svelte`: six `<summary>` elements get an icon child. `MainView.svelte` and `BottomStatusBar.svelte`: class names for the glyph colors. No logic.

## Steps

1. Apply the color rules through classes on the icon wrappers.
2. Replace the details marker.
3. Check contrast in T1 to T4, light and dark: folder glyph on `--tf-bg` and on hover fill; note glyph on both.

## Acceptance

- In a light theme, note glyphs, section markers, and the divider are all visible.
- Changing the accent color recolors folder glyphs and pins.
- `check:ui` shows no `no-color-literal` hits from glyphs.

## Depends on

C2-02.
