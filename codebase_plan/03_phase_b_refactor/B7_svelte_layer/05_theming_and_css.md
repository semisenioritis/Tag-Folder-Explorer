# B7-05 Theming and CSS

> **Phase C note (D-56, D-58):** the tokens, legend palette, prefixed classes, and removal of hard-coded colors and static inline styles are done in [C1](../../05_phase_c_ui_ux/C1_tokens_and_foundations/00_overview.md) and C3 to C8. Here the task reduces to: after the component split, `npm run check:ui` still reports zero and the "Acceptance" greps below pass. Findings and line numbers below describe the code before Phase C.

## Goal

The UI follows the user's theme, in light and dark, and plugin CSS cannot collide with Obsidian or other plugins.

## Findings

- Hard-coded colors: `MetadataView.svelte` 571 to 572 (`#1c82ae29`, `#3e95bb`), 739 (`#333`); `TagExplorer.svelte` 1116 (`#e84545` hover), 275 to 282 (legend colors `#ff0000`, `#00ff00`, `#0000ff`, `#ffff00`, `#ff8800`, `#800080`), 631 (inline `color: var(--color-base-60)`), stray `;;` at 1043 and 1127; icon strokes in `MainView`, `BottomStatusBar` (`#c1acec`, `#ffffffB0`, `#e84545`, `#3cb44a`).
- About 67 inline `style=` attributes (`MainView` 35, `TagExplorer` 31, `MetadataView` 1).
- `styles.css`: unprefixed class names (`.modal-input`, `.modal-left-button`, `.modal-right-button`, `.modal-button-container`, `.setting-item-control-wide`, `.setting-item-data-contents`).
- Scanner rule `no-static-styles-assignment` (newest layer, error): static inline styles are flagged.

## Design

- **Tokens:** define plugin CSS variables in `styles.css` under a prefix, mapped to Obsidian variables, for example `--tag-folder-accent: var(--interactive-accent)`, `--tag-folder-muted: var(--text-muted)`, `--tag-folder-border: var(--background-modifier-border)`, `--tag-folder-danger: var(--text-error)`, `--tag-folder-success: var(--text-success)`.
- **Legend colors:** the six legend colors (Red, Orange, Yellow, Green, Blue, Purple) map to Obsidian color variables where they exist (`--color-red`, `--color-orange`, `--color-yellow`, `--color-green`, `--color-blue`, `--color-purple`), via classes `.tag-folder-legend-red` etc. The stored value (the color name string) is unchanged; only presentation changes. Today `getColorForName` returns a hex or `'none'`; replace with a class name or CSS variable.
- **Dynamic color:** where a runtime color is unavoidable use a CSS variable set through `style:--legend-color={value}` in Svelte (a dynamic style, not a static one).
- **Static inline styles:** move to classes.
- **Prefix all global classes** with `tag-folder-`: modal classes and settings classes, in `styles.css`, `modals.ts` (`addClass`), `settings.ts`, and Svelte `<style>` blocks where they are global (`:global`).
- **Contrast check:** verify icons and text in the default light and dark themes, plus one popular theme (for example Minimal).
- Keep `styles.css` small; component-specific styles stay scoped in the components (`css: 'injected'` build option).

## Steps

1. Add tokens and legend classes to `styles.css`.
2. Replace hard-coded values per component (one component per commit).
3. Rename global classes with the prefix and update usages.
4. Remove the template boilerplate comment and leftover debug rules from `styles.css` (A0-04, if not done).
5. Manual: light and dark, plus a third-party theme.

## Acceptance

- No hex colors in components or `styles.css`, except values inside Obsidian variable fallbacks and the Raindrop button in `MetadataView.svelte` (`#3e95bb`, `#1c82ae29`, and its 12 px label), which the owner keeps as designed (D-70). `check:ui` lists it in `ALLOWED`.
- No static `style=` attributes.
- Grep for the old unprefixed class names returns nothing.

## Depends on

B7-02, B7-03, B7-04.
