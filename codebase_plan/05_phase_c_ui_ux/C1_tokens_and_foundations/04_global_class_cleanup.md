# C1-04 Global class cleanup and collisions

## Goal

`styles.css` contains only plugin-prefixed rules and no rule that restyles Obsidian.

## Findings

UI-23, UI-24. `styles.css` defines `.modal-input`, `.modal-button-container`, `.modal-left-button`, `.modal-right-button`, `.setting-item-control-wide`, `.setting-item-data-contents`. `.modal-button-container` is a class Obsidian's own dialogs use (confirmed or dropped in C0-02), so it can change the look of every dialog in the app.

## Design

Rename every plugin class and delete rules that target Obsidian classes:

| Today | After |
|---|---|
| `.modal-input` | `.tag-folder-modal-input` (or removed if C7-01 uses the native input style) |
| `.modal-button-container` | **removed**; Obsidian's own rule applies |
| `.modal-left-button`, `.modal-right-button` | **removed**; dialogs use `mod-cta` and plain buttons (C7-01) |
| `.setting-item-control-wide` | `.tag-folder-setting-wide` |
| `.setting-item-data-contents` | `.tag-folder-setting-textarea` |
| `.tag-folder-modal-body` | unchanged (already prefixed) |

`styles.css` is organized in sections with a comment each: tokens, view root, shared swatch, dialogs, settings, Properties-panel rule.

## Script touch

Class strings in `src/modals.ts` (`addClass`) and `src/settings.ts`. Dialog markup and layout change in C7-01; this task only renames and removes.

## Steps

1. Grep every use of the six names.
2. Rename in code and CSS.
3. Compare a core dialog and the plugin's dialogs against the C0-02 captures.

## Acceptance

- `npm run check:ui` reports zero for `no-unprefixed-global` and `no-obsidian-class-rule`.
- Core dialogs look the same with the plugin on and off.
- The plugin's dialogs still work (they will look plainer until C7-01).

## Depends on

C1-02.
