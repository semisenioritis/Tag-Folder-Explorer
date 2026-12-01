# C1-03 Legend palette

## Goal

Draw legend colors from Obsidian's palette so they follow the theme, and keep one swatch style for cards, rows, and the metadata panel.

## Findings

UI-10, UI-11, UI-06. `getColorForName` in `TagExplorer.svelte` (line 272) returns pure RGB hex values for six names (`red`, `green`, `blue`, `yellow`, `orange`, `purple`) and `"none"` otherwise. `"none"` is not a valid `background-color`, so the browser ignores it. The result is passed as a prop to `MainView` and `MetadataView`, which write it into inline `style=`. Note dots do not use it: `MainView.svelte` writes the value from `getFileButtonColor` (line 413) straight into `background-color`, so a note's `green` is the browser's `#008000` while a folder's is `#00ff00` (to verify in C0-02, UI-11).

## Design

- The stored value does not change. It is still the color name.
- `getColorForName(name)` returns a CSS variable reference, for example `var(--tf-legend-red)`, or an empty string for an unknown name. `--tf-legend-*` map to `--color-red`, `--color-orange`, `--color-yellow`, `--color-green`, `--color-blue`, `--color-purple`.
- Consumers set a custom property, not a color: `style:--tf-swatch={getColorForName(name)}`. A shared class `.tag-folder-swatch` (a global rule in `styles.css`, used in the main view and the metadata panel) reads `background-color: var(--tf-swatch)`.
- Swatch look: a filled circle with an inset ring `color-mix(in srgb, var(--tf-text) 20%, transparent)`, so it is visible on any background. Size comes from the surface (10 px on cards and rows, 14 px in the metadata panel).
- Empty state: no fill, dashed faint ring, shown on hover and keyboard focus only (placed in C5-04).
- The `colorDictionary` prop and its type disappear from `MainView` and `MetadataView` props if no one else reads them. Removing a prop is a presentation change here because the data is only used to color a dot. If another use exists, keep the prop and change only the values.

## Script touch

`TagExplorer.svelte` `colorDictionary` and `getColorForName` return values; the `style=` expressions in `MainView.svelte` and `MetadataView.svelte` that pass the color. No change to what is stored or to the legend cycling logic.

## Steps

1. Add `--tf-legend-*` tokens (done in C1-02).
2. Change `getColorForName` and its dictionary.
3. Update the 12 item blocks and the metadata legend rows to set `--tf-swatch` (scripted edit, count check 12 + legend rows). Note dots (`fileButtonColors[path]`) go through `getColorForName` too, so folders and notes use one palette.
4. Capture all six colors in T1, T2, T3, light and dark. Check each against its background.

## Acceptance

- No hex value left for legend colors.
- Switching theme or accent changes the swatches.
- The six names still round-trip through the stored metadata (unit tests unchanged and passing).

## Depends on

C1-02.
