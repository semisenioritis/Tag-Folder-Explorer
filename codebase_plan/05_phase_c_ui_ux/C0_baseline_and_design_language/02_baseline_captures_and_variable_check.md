# C0-02 Baseline captures and variable check

## Goal

Record how every surface looks now, check what the plan assumes about Obsidian, and compare with native surfaces.

## Surfaces to capture

| ID | Surface | States |
|---|---|---|
| S1 | Whole view, three panes | Grid view, default window |
| S2 | Main view, grid | Pinned and unpinned items, legend dots in every color, hover, selected (as far as the old UI shows it) |
| S3 | Main view, list | Same states |
| S4 | Main view, details table | Header, hover, long names, column resize |
| S5 | Left tree | Expanded, collapsed, hover, drag-over, current folder, untagged group |
| S6 | Toolbars | Normal, hover, pressed, disabled back button, delete hover |
| S7 | Path bar | Short and 7-level path |
| S8 | Metadata panel | Folder with legend and Raindrop link, file with 12 tags, empty home |
| S9 | Sidebars | Collapsed left, collapsed right, narrowest width |
| S10 | Status and loading | Ready, busy, loading overlay |
| S11 | Dialogs | Input, confirmation, single select |
| S12 | Context menus | Folder, file |
| S13 | Settings tab | Whole tab |
| S14 | Empty and error | Empty folder, no-data metadata |

**Native references** (same theme, same capture size): file explorer, search results, backlinks panel, a core dialog (for example delete confirmation), and the Properties panel. The new UI is compared with these in C3 to C7 reviews.

## Variable and behavior check

In the developer console (**Ctrl+Shift+I**), read the computed value on `document.body` for each name below and note present or missing:

`--nav-item-background-hover`, `--nav-item-background-active`, `--nav-item-background-selected`, `--divider-color`, `--divider-color-hover`, `--divider-width`, `--clickable-icon-radius`, `--icon-s`, `--icon-xl`, `--icon-xl-stroke-width`, `--radius-s`, `--radius-m`, `--font-ui-small`, `--tag-background`, `--tag-radius`, `--color-red`, `--color-orange`, `--color-purple`, `--background-modifier-form-field`, `--header-height` (**verify**), `--nav-item-padding`.

Then check:

1. **UI-23:** open a core dialog (for example delete a note) with the plugin disabled and enabled. Does the button row differ? If yes, the global `.modal-button-container` rule leaks.
2. `getIconIds()` (from the `obsidian` module in the dev build, or the icon picker) contains every icon name in [C2-02](../C2_iconography/02_icon_map_and_replace.md). Record any missing name and its replacement.
3. `.view-content` padding inside a plain `ItemView` (does the plugin get Obsidian's default padding?).
4. Does `setTooltip` render in a popout window?

## Steps

1. Capture S1 to S14 in T1 light and dark. Capture the full matrix for S1, S2, S5, and S8 only (the rest in C9).
2. Capture the native references in T1.
3. Run the variable and behavior check. Correct the design language and the token table where a variable is missing or named differently.
4. Store captures under `docs/ui/baseline/` and add `docs/ui/` to `.gitignore`. Captures stay local and are not committed (D-66).

## Acceptance

- Captures exist for S1 to S14 in T1 light and dark.
- The variable check results are written in this file (table at the bottom, filled in at execution).
- UI-23 is confirmed or dropped in the audit.

## Depends on

C0-01.
