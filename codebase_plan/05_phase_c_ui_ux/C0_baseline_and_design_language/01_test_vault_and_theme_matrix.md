# C0-01 Test vault and theme matrix

## Goal

One repeatable setup for judging the UI, so a change can be compared before and after.

## Findings

The manual checklist has a test vault for behavior. It has no data that stresses layout (long names, many items, all legend colors) and no theme list.

## Design

**Vault.** Extend the checklist's test vault with a "UI" set of notes:

| Case | Why |
|---|---|
| A note with a 90-character title and one with no spaces | Name wrapping and truncation in cards, rows, tree |
| A tag chain 7 levels deep with long segment names | Path bar overflow, tree indentation |
| A folder with 200 notes | Scrolling, table header, performance of hover states |
| 6 pinned folders and 6 pinned notes | The pinned section and its divider |
| One item for each legend color and one with none | Legend dot in all states |
| Notes with 0, 1, and 12 tags; a note with a long description | Metadata panel layout |
| An empty tag folder | Empty state |

**Theme matrix.** Each is checked in light and dark where the theme supports both:

| # | Theme | Why |
|---|---|---|
| T1 | Default | The baseline |
| T2 | Minimal | Restyles buttons, inputs, tabs, and the file explorer heavily |
| T3 | Things | Popular, retuned colors and radii |
| T4 | One flat, high-contrast or low-chroma theme chosen by the owner | Contrast and variable coverage |

Also vary: **accent color** (default purple and one other hue), **Appearance → Font size** (default and one larger), **window width** (wide, and sidebars narrowed to their minimum), and one **popout window**.

**File names.** `ui-<surface>-<theme>-<light|dark>-<state>.png`, for example `ui-main-grid-t1-dark-pinned.png`.

## Steps

1. Write the vault additions into `docs/manual-test-checklist.md` (section "UI test data") and list the matrix there.
2. Ask the owner to confirm T3 and T4 (D-67). Default: Minimal, Things, and the owner's daily theme.
3. Build the vault.

## Acceptance

- The vault opens and every case above is present.
- The matrix is written down with the owner's choices.

## Depends on

None.
