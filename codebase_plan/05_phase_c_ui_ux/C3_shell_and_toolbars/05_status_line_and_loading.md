# C3-05 Status line and loading

## Goal

The state of the plugin is readable as text, and busy states do not wash out the screen.

## Findings

UI-07, UI-30. The 30 px status bar shows one colored book icon at the right edge. The loading overlay sets `opacity: 0.3` on the whole overlay, so its spinner and bold text are at 30%.

## Design

**Status line.** About 24 px, left aligned, `--tf-font-smaller`, `--tf-text-muted`.

| State | Content |
|---|---|
| Ready | `check` icon (`--tf-success`) and "Ready" |
| Working (the shared flag is set) | spinning `loader` icon and "Working" |

The two states have different text, so they do not depend on color. The shared flag already exists (`inconsistencyFlag` store); the status line only displays it.

Optional (D-68, default: no): a count of items in the current folder, for example "12 folders, 34 notes". The data is in the main view already, but it is new content, so it needs the owner's approval.

**Loading overlay.** A scrim over the content with `background: color-mix(in srgb, var(--tf-bg) 70%, transparent)`, a 20 px spinner (2 px ring in `--tf-border` with an accent arc), and a muted normal-weight line of text under it. Opacity applies to the scrim only. The existing "Building tag tree" message text is unchanged.

## Script touch

`BottomStatusBar.svelte` template. The overlay markup in `TagExplorer.svelte` keeps its condition.

## Steps

1. Rewrite the status template and styles.
2. Rewrite the overlay styles.
3. Trigger a busy state (a long move) and the startup build; capture S10.

## Acceptance

- Ready and Working differ in text and icon, not only color.
- The overlay text is fully legible.
- Spinner animation stops under `prefers-reduced-motion` (it becomes a static icon; see C8-02).

## Depends on

C3-01, C2-03.
