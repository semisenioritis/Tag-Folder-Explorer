# C6 Metadata panel: overview

## Goal

The right panel reads like Obsidian's Properties and backlinks panels: flat, sentence case, scannable.

## Findings addressed

UI-03, UI-10, UI-25, UI-46, and the extras noted below.

## Tasks

| # | Task |
|---|---|
| 01 | [Header and hero](01_header_and_hero.md) |
| 02 | [Sections and fields](02_sections_and_fields.md) |
| 03 | [Inputs, tag pills, and legend rows](03_inputs_tags_legend.md) |
| 04 | [Raindrop link, file content, and empty states](04_raindrop_content_empty.md) (skipped by owner, D-70) |

## Review gate

After C6-01, the owner reviews a before and after capture of the header (D-63, decided: compact flat header).

## Exit criteria

- No uppercase text, no gradient, no data-URI image, no hard-coded color in `MetadataView.svelte`.
- All sections have visible markers in light and dark.
- Long values (a long path, 12 tags, a long description) do not break the layout at the narrowest panel width.

## Depends on

C1, C2, C3-04.
