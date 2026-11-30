# C6-04 Raindrop link, file content, and empty states

## Goal

The last pieces of the panel match the rest.

## Findings

UI-46. The Raindrop button has a fixed blue (`#3e95bb` on `#1c82ae29`), reveals its label with a `max-width` transition, and floats over the hero. The "File Content" area is a raw read-only textarea. Empty states are plain muted paragraphs.

## Design (D-70, default)

- **Raindrop:** a plain secondary button in the Raindrop section, with the `cloud` icon and the text "Open in Raindrop", in neutral colors (no brand blue). It sits beside the URL field's section, not over the hero. No width animation. The link, validation, and save logic do not change.
- **File content:** monospace `--tf-font-smaller`, same text area style, read-only look (`--tf-bg-hover` background, no focus ring), collapsed by default as it is today.
- **Empty states:** the same centered icon and sentence pattern as the main view (C5-05).

## Script touch

Markup and class names. The Raindrop button's `onclick` and visibility condition stay.

## Steps

1. Restyle and move the button.
2. Restyle file content and empty states.
3. Capture S8 and S14.

## Acceptance

- No fixed brand color or width animation remains.
- The Raindrop button works as before.

## Depends on

C6-03.
