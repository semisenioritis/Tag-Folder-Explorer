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

## Execution guide

Captures need a running Obsidian, so this part is done by hand. `docs/ui/` is git-ignored (D-66). Create `docs/ui/baseline/` and save captures there with the naming from the checklist.

### Console snippets

Open the developer console (**Ctrl+Shift+I**) with the tag explorer view open.

**1. Variables.** Prints each variable and `MISSING` if the theme does not define it:

```js
const names = ["--nav-item-background-hover","--nav-item-background-active","--nav-item-background-selected","--divider-color","--divider-color-hover","--divider-width","--divider-width-hover","--clickable-icon-radius","--icon-s","--icon-m","--icon-xl","--icon-xl-stroke-width","--radius-s","--radius-m","--font-ui-small","--font-ui-smaller","--tag-background","--tag-radius","--color-red","--color-orange","--color-yellow","--color-green","--color-blue","--color-purple","--background-modifier-form-field","--background-modifier-border-focus","--header-height","--nav-item-padding"];
const s = getComputedStyle(document.body);
console.table(names.map(n => ({ name: n, value: s.getPropertyValue(n).trim() || "MISSING" })));
```

**2. Icon names.** `require("obsidian")` is not available in the console, so this check moved: C2-01's `Icon` component logs any unknown icon name once in a development build, and C2-02 is not accepted until the log is clean. Optional shortcut if your Obsidian exposes the function globally (`typeof getIconIds`); it prints `false` for any missing icon:

```js
const ids = new Set(getIconIds());
const wanted = ["folder-tree","file","folder-open","gallery-horizontal-end","folders","arrow-down-wide-narrow","arrow-down-narrow-wide","arrow-left","arrow-right","arrow-up","folder-output","home","refresh-cw","text-cursor-input","file-plus","folder-plus","layout-grid","stretch-horizontal","rows-3","table","logs","trash-2","chevron-left","chevron-right","chevron-down","folder","file-text","pin","cloud","check","loader","right-triangle"];
console.table(wanted.map(n => ({ name: n, found: ids.has(n) || ids.has("lucide-" + n) })));
```

**3. View padding.** The plugin's view type is `tag-explorer-view`:

```js
const el = document.querySelector('.workspace-leaf-content[data-type="tag-explorer-view"] .view-content');
console.log(getComputedStyle(el).padding);
```

### UI-23 collision check (`.modal-button-container`)

1. With the plugin enabled, delete a throwaway note in the file explorer and capture the dialog.
2. Disable the plugin, repeat, capture again.
3. If the button row differs (spacing, alignment), the global rule leaks. Record the result below.

### Deep path check (UI-31)

Open the 7-level folder and note whether the last segment is visible in the path bar.

### Results (fill in)

Run on Obsidian with the Default dark theme. The full capture set was skipped by the owner.

| Check | Result |
|---|---|
| Variables missing | None. All 28 are defined, including `--header-height` (40px). |
| Differences from the docs | `--icon-m` is 16px, the same as `--icon-s` (docs say 18px); only two glyph sizes are used. `--nav-item-padding` is `4px 8px 4px 24px` (chevron room), so list rows do not use it. `--divider-width-hover` is 3px. `--tag-radius` is `2em`. |
| Icons missing | Not checked (`require("obsidian")` is unavailable). Moved to C2-01 and C2-02. |
| View padding | `12px 12px 32px`. The plugin's view is inset today; C1-01 removes the padding. |
| UI-23 leak confirmed | Not run. Re-checked in C1-04 by comparing a core dialog before and after the rule is removed. |
| UI-31 current folder hidden | Not run. Checked in C3-03 with the 7-level path. |