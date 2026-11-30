# C7-03 Settings tab

## Goal

The settings tab stays native and gets small touches.

## Findings

The tab uses `Setting` throughout, which is right. Gaps: two textareas use plugin classes whose rules were unprefixed (C1-04), and neither text area says how to enter values (one per line). Names are in sentence case already.

## Design

- Rename classes as in C1-04. Give the textareas a readable width and height (about 28 characters wide at the panel's default, 4 rows) using `--tf-gap-*`, not pixel literals.
- Add one-line descriptions where an input has none ("One folder path per line."), if the owner approves the copy (D-65).
- No setting headings are added; there are only four settings.
- Check the tab in all matrix themes and in the narrow settings layout.

## Script touch

`settings.ts` class names and optional `setDesc` strings.

## Acceptance

- Textareas are usable and aligned with Obsidian's other settings in all themes.

## Depends on

C1-04.
