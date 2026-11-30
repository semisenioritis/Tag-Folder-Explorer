# C8-01 Interaction states

## Goal

The same state looks the same on every control.

## Findings

`:focus` and hover share one style on cards (UI-26). There is no `:focus-visible` rule on toolbar buttons, tree rows, or markers. Disabled is done with a class and `pointer-events: none` in one place.

## Design

| State | Look | Token |
|---|---|---|
| Hover | background fill | `--tf-bg-hover` |
| Pressed | background fill, icon at full text color | `--tf-bg-active` |
| Selected | background fill and inset 1 px ring on cards and rows | `--tf-bg-selected`, `--tf-accent` |
| Focus-visible | 2 px ring via `box-shadow`, offset 0 (inset for cells and rows) | new `--tf-focus-ring` = `--background-modifier-border-focus` |
| Disabled | opacity 40%, default cursor, not focusable (`disabled`) | none |
| Danger hover | icon or text turns `--tf-danger` | `--tf-danger` |
| Busy | status line shows Working; the control that started it is disabled where it can be | none |

Only `:focus-visible` draws a ring, so mouse clicks do not leave rings behind. A mouse click on a card selects it (fill) and does not show the ring.

## Script touch

None.

## Steps

1. Add `--tf-focus-ring` to the token layer and the table to the design language.
2. Apply the state rules from one shared block (a few selectors in `styles.css` for plugin controls: `.tag-folder-icon-button`, `.tag-folder-card`, `.tag-folder-row`, marker buttons), and delete the per-component copies.
3. Tab through the whole view in T1 to T4 and capture S1 with a ring on each kind of control.

## Acceptance

- Every interactive element shows a visible ring on keyboard focus.
- No ring appears after a mouse click.

## Depends on

C3 to C7.
