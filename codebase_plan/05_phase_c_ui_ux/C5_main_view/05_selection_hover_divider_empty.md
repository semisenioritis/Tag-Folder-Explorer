# C5-05 Selection, hover, divider, and empty state

## Goal

The remaining shared pieces of the main view.

## Findings

UI-02, UI-04, UI-26, UI-27. The pinned divider is `#ffffff0a` at 5 px with 20 px margins. The empty state is a padded muted paragraph. `.active` (drop target) adds a border.

## Design

- **Selected** and **hover**: one rule set for cards, rows, and table rows, using tokens (see C5-01). `:focus` and hover are different: focus-visible adds an inset accent ring; hover is a fill only.
- **Drop target:** `tag-folder-drop-target` class (as in C4-02): fill plus inset ring, no border.
- **Pinned divider:** a 1 px `--tf-divider` line with `--tf-gap-3` margin above and below. No caption (adding a "Pinned" label is a copy change for D-65 review).
- **Empty state:** centered column, `Icon` size `xl` in `--tf-text-faint`, one sentence in `--tf-text-muted`. The sentence is the one that exists today, with sentence case.
- **Background drop zone** (dropping on the empty area): the content area shows a faint inset ring while a drag is over it (the handler `handleBackgroundDragOver` exists).

## Script touch

`class:` expressions for the selected and drop-target classes (the data is in props and state). The old `.active` class is renamed.

## Steps

1. Rewrite the shared state rules.
2. Replace the divider and empty state.
3. Capture all three views with selected, hover, and drop states in T1 to T4.

## Acceptance

- Hover, selected, focus, and drop target are four distinct looks.
- The divider is visible in light and dark.
- `check:ui` clean for `MainView.svelte`.

## Depends on

C5-02, C5-03, C5-04.
