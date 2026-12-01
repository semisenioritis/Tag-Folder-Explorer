# C3-02 Header and toolbar

## Goal

Toolbar buttons look and behave like Obsidian's icon buttons, in two rows with clear groups.

## Findings

UI-13, UI-19, UI-21, UI-22. Buttons are `div role="button"` drawn as filled tiles with 10 px radius and 3 px margins. The "Options:" label occupies the action row. Delete fills red on hover.

## Design

- **Element:** a real `<button type="button" class="clickable-icon tag-folder-icon-button">` with an `aria-label`. The base look comes from the `tag-folder-icon-button` rule (transparent, `--tf-radius-control`, muted icon, `--tf-bg-hover` on hover, `--tf-bg-active` when pressed). It does not rely on `clickable-icon` being styled by the theme, but adding the class lets themes that style it apply their look.
- **Disabled:** back and forward use the `disabled` attribute (today: a CSS class plus `pointer-events: none`). Opacity 40%.
- **Danger:** Delete is a muted icon. On hover and focus the icon turns `--tf-danger`. No fill.
- **Groups:** a 1 px vertical `--tf-divider` (height of the icon) separates groups. Gaps are `--tf-gap-1`.
- **Rows:** as in the layout in the [overview](00_overview.md): navigation row, then action row. Heights come from `--tf-toolbar-row-h`.
- **Tooltips:** a small `tooltip` action (`src/svelte-components/tooltip.ts`) calls `setTooltip(node, text)` and updates when the text changes. All toolbar buttons get one: "Back", "Forward", "Go to parent folder", "Refresh", "New note", "New folder", "Rename", "Delete", "Sort order", "View". Texts follow the wording rules. The sort and view buttons say "Change sort order" and "Change view" because the sort flag is a boolean and the code does not name the current order.
- **Sidebar header buttons** (view mode, sort, collapse) use the same button rule.

## Script touch

`TagExplorer.svelte` markup: `div role="button"` becomes `button`; `onkeydown` handlers that only forward Enter are dropped because a button handles Enter and Space natively. The click handlers are unchanged. The state used for `class:disabled` becomes `disabled=`. The label "Options:" is removed. These are presentation and semantics only.

## Steps

1. Add the `tooltip` action and the button rule.
2. Convert the buttons one group at a time (navigation, action, sidebar headers).
3. Reorder per the layout and add group dividers.
4. Capture S6 in T1 to T4; compare with the file explorer's header.

## Acceptance

- No `div role="button"` remains in `TagExplorer.svelte`.
- Every toolbar button has an accessible name and a tooltip.
- Hover, pressed, focus-visible, and disabled states are visible in T1 to T4.
- Buttons look right with Minimal enabled (which restyles `button`).

## Depends on

C3-01, C2-02.
