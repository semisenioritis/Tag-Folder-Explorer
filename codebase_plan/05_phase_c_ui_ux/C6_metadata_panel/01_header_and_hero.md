# C6-01 Header and hero

## Goal

The top of the panel shows what is selected, without a large decorative tile.

## Findings

The hero is a 150 px square tile with a diagonal gradient between two background tiers, 25 px padding, a 1 px stroke folder glyph in the accent, and the Raindrop pill floating at its corner (UI-46). It repeats three times (home, folder, note) in the markup and takes about a third of a narrow panel.

## Design (D-63, default)

- A compact header: glyph (`Icon` size `xl`; folder in `--tf-accent-text`, note in `--tf-text-muted`) on the left, the name in `--tf-font-medium` semibold on the right, the path under it in `--tf-font-smaller` muted monospace.
- No tile, gradient, or border.
- The Name and Path fields in "General info" remain (content is unchanged); the header is a summary.
- Alternative for the owner to compare: keep a smaller, flat tile (72 px, `--tf-bg-hover` fill, no gradient) with the glyph centered. Both are captured.
- The home (empty name) state shows the vault glyph (`home`) and the text "Home".

## Script touch

Markup for the three hero blocks in `MetadataView.svelte`. No logic.

## Steps

1. Build the header block once as a snippet used by the three states (a local `{#snippet}` is markup reuse, not a refactor).
2. Capture the default and the alternative in T1 to T4.
3. Owner picks.

## Acceptance

- Header height 56 px or less at all panel widths.
- Works for a 90-character name and for the home state.

## Depends on

C2-03.
