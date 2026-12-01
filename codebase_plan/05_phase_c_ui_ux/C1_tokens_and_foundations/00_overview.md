# C1 Tokens and foundations: overview

## Goal

One scoped token layer that maps the plugin to Obsidian's variables, a legend palette taken from Obsidian's colors, and a clean global stylesheet. After C1 the later tasks only consume tokens.

## Findings addressed

UI-10, UI-11, UI-14, UI-15, UI-16 (by providing tokens), UI-23.

## Tasks

| # | Task |
|---|---|
| 01 | [Root class and scoping](01_root_class_and_scoping.md) |
| 02 | [Token layer and a UI check script](02_token_layer_and_check_script.md) |
| 03 | [Legend palette](03_legend_palette.md) |
| 04 | [Global class cleanup and collisions](04_global_class_cleanup.md) |

## Exit criteria

- `.tag-folder-explorer` is the root of every plugin view and tokens resolve inside it only.
- `npm run check:ui` exists and fails on hex colors, pasted `<svg`, static `style=`, `title=`, and unprefixed global classes (it may list known exceptions until C2 to C8 remove them).
- Legend colors come from Obsidian's color variables and the stored names are unchanged.
- `styles.css` has no unprefixed class and no rule that targets an Obsidian class.

## Depends on

C0.
