# C2 Iconography: overview

## Goal

Every glyph comes from Obsidian's own icon set through one component, at Obsidian's sizes and stroke widths, in theme colors. This also removes about 1,500 lines of pasted SVG markup from the templates.

## Findings addressed

UI-01, UI-03, UI-05, UI-07, UI-17, UI-47.

## Tasks

| # | Task |
|---|---|
| 01 | [Icon component](01_icon_component.md) |
| 02 | [Icon map and replacing the pasted SVGs](02_icon_map_and_replace.md) |
| 03 | [State glyphs: folder, note, pin, status, markers](03_state_glyphs.md) |

## Exit criteria

- `npm run check:ui` reports zero `no-pasted-svg`.
- Icons render in light and dark in all matrix themes, and follow the accent color where they use it.
- Two glyph sizes only: `--icon-s` and `--icon-xl` (`--icon-m` equals `--icon-s` in current Obsidian).

## Relationship to Phase B

This is [B7-02](../../03_phase_b_refactor/B7_svelte_layer/02_icon_component.md) done early. The component lives next to the others for now (`src/svelte-components/Icon.svelte`) and moves to `ui/svelte/` in B7-03.

## Depends on

C1.
