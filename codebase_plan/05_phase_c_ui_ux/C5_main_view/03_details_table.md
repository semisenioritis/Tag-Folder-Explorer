# C5-03 Details table

## Goal

The table is a clean data list, not a spreadsheet.

## Findings

UI-45. The table has an outer border and 8 px radius, a vertical divider in every header cell, a 30%-opacity bottom border on each row, 2-line clamping with `max-height: 45px`, and column resizers that are invisible. Columns today: Type, Name, Description, Path, Created Time, Last Mod Time, Contents, Parent, Legend, Pinned.

## Design

- No outer border or radius. The table sits on `--tf-bg`.
- Header: sticky, `--tf-font-smaller`, `--tf-text-muted`, one hairline `--tf-divider` underneath. No vertical dividers.
- Resizer: an 8 px hit area at the right edge of each header cell; a 1 px `--tf-divider` line appears on hover and while dragging.
- Rows: 32 px, no bottom border, hover and selected fills as in lists. Long text is one line with an ellipsis and a tooltip with the full value; the 2-line clamp and `max-height` go. Description and Contents use `--tf-text-muted`.
- Legend column shows the same swatch as cards. Pinned column shows the pin glyph or nothing.
- Type column shows the same `Icon` as the other views.
- Header labels follow the wording rules ("Created", "Modified"; D-65).

## Script touch

CSS and class names. Header label strings (C7-04). The column definitions (`detailsColumns`, widths, ids) are unchanged.

## Steps

1. Rewrite the table rules.
2. Add the tooltip action to truncated cells.
3. Capture S4 in T1 to T4: narrow window, 200 rows, column resize.

## Acceptance

- No border and no vertical divider in the table.
- Column resizing works and shows its handle.
- Row hover, selected, and keyboard focus are visible.

## Depends on

C5-01.
