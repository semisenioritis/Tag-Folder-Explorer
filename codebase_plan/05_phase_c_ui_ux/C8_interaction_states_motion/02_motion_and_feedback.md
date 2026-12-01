# C8-02 Motion and feedback states

## Goal

Motion is short, quiet, and optional. Busy, empty, and error states share one visual language.

## Findings

Transitions today: `0.2s ease` on tile backgrounds, `0.3s ease` on dot opacity, `0.2s ease` on sidebar width, `0.25s` and `0.4s` on the Raindrop button, and an infinite 1 s spinner. None respects `prefers-reduced-motion`.

## Design

| Motion | Rule |
|---|---|
| Hover and press fills | `background-color var(--tf-duration) var(--tf-ease)` |
| Marker reveal | `opacity` for `--tf-duration`; layout never moves |
| Chevron rotation | `transform var(--tf-duration) var(--tf-ease)` |
| Sidebar collapse | width transition at `--tf-duration` (kept) |
| Spinner | 1 s linear rotation, replaced by a static icon under reduced motion |
| Raindrop reveal | kept by owner decision (D-70, C6-04 skipped); durations use the shared tokens |
| Reduced motion | `@media (prefers-reduced-motion: reduce)` sets `--tf-duration: 0ms` and stops the spinner |

**Feedback states**

| State | Presentation |
|---|---|
| Busy (shared flag) | Status line "Working" with spinner. Overlay only for the startup build |
| Empty folder or no data | Centered muted icon and one sentence |
| Action failed | Obsidian `Notice` (already used through `utils/notify`). No inline error UI is added |
| Action not allowed (dragging a note onto a note) | No state change; cursor shows `not-allowed` while over the target (`dropEffect`); no new message |

## Script touch

None beyond class names. `dropEffect` is already handled by `handleDragOverDisabled`; only the visual cue is checked.

## Steps

1. Replace literal durations with tokens.
2. Add the reduced-motion block.
3. Verify with the OS reduced-motion setting on.

## Acceptance

- `grep` finds no literal transition duration in components.
- With reduced motion on, nothing animates.

## Depends on

C8-01.
