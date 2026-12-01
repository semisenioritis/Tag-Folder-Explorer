# Current UI audit

Status of the interface as it is on branch `ui/ux`, before any Phase C change. Evidence points to files and lines at the time of the audit (`styles.css`, `src/svelte-components/*.svelte`, `src/modals.ts`, `src/settings.ts`, `src/main.ts`). Counts come from searches over those files.

## 1. What the UI is today

```mermaid
flowchart TB
  subgraph VIEW["TagExplorerView (ItemView): one Svelte tree in contentEl"]
    direction LR
    subgraph L["Left sidebar 'Tag Tree'"]
      LH["header: collapse, title, view-mode button, sort button"]
      LT["TagTreeView: native tree-item classes"]
    end
    subgraph M["Main column"]
      MH["main-header 40px: back, forward, home, path, refresh, parent"]
      MS["main-subheader 40px: 'Options:' label, sort, rename, new file, new folder, view mode, delete"]
      MV["MainView: blocks, list, or details; pinned section, divider, rest"]
      SB["BottomStatusBar 30px: one colored icon"]
    end
    subgraph R["Right sidebar 'Metadata'"]
      RH["header: title, collapse"]
      RM["MetadataView: hero tile, collapsible sections"]
    end
  end
  DLG["Modals: input, confirmation, single select"]
  MENU["Context menu: native Menu"]
  SET["Settings tab: native Setting"]
```

| Surface | File | Lines (script + markup + style) |
|---|---|---|
| Shell and toolbars | `TagExplorer.svelte` | 1,442 |
| Left tree | `TagTreeView.svelte` | 903 |
| Main view | `MainView.svelte` | 2,969 |
| Metadata panel | `MetadataView.svelte` | 774 |
| Status bar | `BottomStatusBar.svelte` | 59 |
| Dialogs | `modals.ts` | about 230 |
| Global CSS | `styles.css` | 40 |

## 2. What already works and stays

- **The tree uses Obsidian's own classes** (`tree-item`, `nav-folder`, `nav-file`, `tree-item-self`, `tree-item-inner`, `tree-item-flair`). It already looks like the file explorer. Phase C builds on it and does not replace it.
- **The context menu is the native `Menu`**, with Obsidian icon names.
- **The settings tab uses the native `Setting` API.**
- **Most surfaces use semantic variables** (`--background-primary`, `--background-secondary`, `--text-muted`, `--background-modifier-border`), so basic light and dark switching works.
- **The three-pane layout, collapsible sidebars, and resize handles** are a good fit for the plugin and stay.
- **Hover-revealed pin and legend controls** are the right idea for a quiet interface. They need a keyboard and focus path (C5), not removal.
- **Drag-over highlight** uses `color-mix()` over the accent. That technique is kept.

## 3. Findings

Severity: **S1** broken or unreadable in some themes, or hides state. **S2** inconsistent with Obsidian or with itself. **S3** polish.

### 3.1 Broken or unreadable (S1)

| ID | Finding | Evidence |
|---|---|---|
| UI-01 | File icons are drawn in `#ffffffB0` (white, 69%). On a light theme they are close to invisible. | `MainView.svelte` stroke at lines 1025, 1248, 1468, 1691, 2026, 2433 |
| UI-02 | The section divider between pinned and other items is `#ffffff0a` (white, 4%). Invisible on light themes, faint on dark. | `MainView.svelte` 2832 to 2836 |
| UI-03 | The collapse marker of every metadata section is a base64 SVG with `stroke="white"`. Invisible on light themes. | `MetadataView.svelte` 762 |
| UI-04 | **The selected item is not shown.** `TagExplorer` keeps `focusedObjectType/Path/Parent` (lines 74 to 77) and uses it for the metadata panel, **Rename** and **Delete**. No row or card has a selected style. The only cue is the `:focus` outline, which is lost when the user clicks a toolbar button. Delete therefore acts on something the user cannot see. | `TagExplorer.svelte` 130 to 133, 370 to 390; no `is-active` or `selected` class in any component |
| UI-05 | Folder icons use a fixed lavender `#c1acec` that ignores the user's accent color and has low contrast on light backgrounds. | `MainView.svelte` stroke at lines 923, 1146, 1366, 1589, 1838, 2245 |
| UI-06 | The empty legend button keeps its click area at `opacity: 0`. An invisible target can cycle a legend color by accident. | `MainView.svelte` `.legend-button` 2715, `.hidden` 2816 |
| UI-07 | The status bar shows state by color alone (`#3cb44a` or `#e84545` book icon) with no text. | `BottomStatusBar.svelte` |

### 3.2 Inconsistent with Obsidian or with itself (S2)

| ID | Finding | Evidence |
|---|---|---|
| UI-10 | **Colors not from the theme.** 14 distinct hard-coded colors: `#e84545`, `#3cb44a`, `#c1acec`, `#ffffffB0`, `#ffffff0a`, `#1c82ae29`, `#3e95bb`, `#333`, and the six legend colors `#ff0000`, `#00ff00`, `#0000ff`, `#ffff00`, `#ff8800`, `#800080`. | grep over components |
| UI-11 | **Legend colors are pure RGB primaries** and ignore the theme's palette. Obsidian ships `--color-red`, `--color-orange`, `--color-yellow`, `--color-green`, `--color-blue`, `--color-purple`. **Folders and notes also disagree:** folder dots go through the dictionary (`green` is `#00ff00`), but note dots write the stored value straight into `background-color` (`MainView.svelte` 1044, from `getFileButtonColor` at 413), so the browser's CSS color names apply (`green` is `#008000`). The same legend color can render differently on a folder and on a note (to verify in C0-02). | `TagExplorer.svelte` 263 to 270; `MainView.svelte` 938 to 942, 1044 |
| UI-12 | **Too many surface tones.** One screen mixes `--background-primary`, `-primary-alt`, `-secondary`, `-secondary-alt`, a gradient, and `--background-modifier-border` used as a hover fill. Obsidian uses two tiers plus hover and selected. | `TagExplorer.svelte` 1190 to 1430; `MainView.svelte` 2650 to 2654; `MetadataView.svelte` 534 |
| UI-13 | **Toolbar tiles are not Obsidian buttons.** Each header button is a `div role="button"` drawn as a filled rounded tile (`--background-primary-alt`, radius 10px, 3px margins). Obsidian's icon buttons are transparent with a hover fill (`clickable-icon`, `--clickable-icon-radius`). | `TagExplorer.svelte` 1341 to 1410 |
| UI-14 | **Nine distinct border radii** (3, 4, 5, 6, 8, 10, 16, 999px, 50%) with no scale. Obsidian provides `--radius-s/m/l/xl`. | grep `border-radius` |
| UI-15 | **No spacing scale.** Raw pixel values (3, 4, 5, 6, 8, 10, 12, 14, 16, 20) instead of the 4 px grid variables `--size-4-*`. | all `<style>` blocks |
| UI-16 | **24 hard-coded `font-size: Npx` declarations** instead of `--font-ui-smaller/small/medium`. Themes that retune the UI scale cannot reach the plugin. | MainView 9, MetadataView 11, TagExplorer 3, TagTreeView 1 |
| UI-17 | **71 pasted `<svg>` elements** and 67 static inline `style=` attributes (MainView 35, TagExplorer 31, MetadataView 1). Icon size, stroke, and padding vary by place (`padding:2px` on 20 px, 15 px pin, 24 px cards, 16 or 18 px elsewhere). Obsidian icons use `--icon-s/m/l/xl` with matching stroke widths. | grep |
| UI-18 | **Double borders on sidebars.** `.sidebar` has a 1px border on all sides and `.left-sidebar` or `.right-sidebar` adds another on one side. Headers add a bottom border on a different tier. | `TagExplorer.svelte` 1190 to 1225 |
| UI-19 | **Two stacked 40 px toolbar rows plus a 30 px status bar** use 110 px of the main column for chrome. The label "Options:" repeats what the icons say. Sticky offsets are hard-coded (`top: 40px`), so changing a height breaks the stack. | `TagExplorer.svelte` 1303 to 1335 |
| UI-20 | **The path bar is one string.** The vault name is bold with `color: var(--color-base-60)` (a palette step, not a semantic color) in an inline style. Segments are not clickable. | `TagExplorer.svelte` 737 to 742 |
| UI-21 | **Delete button hover fills the tile with `#e84545`** while the icon keeps its color. Obsidian shows danger by text or icon color (`--text-error`) and keeps fills for modal buttons. | `TagExplorer.svelte` 1411 |
| UI-22 | **Tooltips are inconsistent.** `title=` (native OS tooltip) is used 10 times; `aria-label` (Obsidian's styled tooltip) 46 times. The home, refresh, and parent-folder buttons have neither a visible label nor a tooltip. | grep |
| UI-23 | **Global CSS collides with Obsidian.** `styles.css` defines `.modal-button-container`, a class Obsidian's own dialogs use, so the rule can leak into other modals (verify in C1-04). It also defines unprefixed `.modal-input`, `.modal-left-button`, `.modal-right-button`, `.setting-item-control-wide`, `.setting-item-data-contents`. | `styles.css` |
| UI-24 | **Dialogs do not follow Obsidian's pattern.** Inputs are 80% wide, confirm and cancel sit at 15% insets on opposite sides, neither is styled as primary (`mod-cta`), and destructive confirmations are not marked (`mod-warning`). | `styles.css`, `modals.ts` |
| UI-25 | **Metadata headings are shouting.** Section titles are 14px, 600, uppercase, letter-spaced. Obsidian uses sentence case at the UI small size. Field values are right-aligned, which makes multi-line values hard to scan. | `MetadataView.svelte` 622 to 660 |
| UI-26 | **Item hover uses a border color as a fill** (`--background-modifier-border`) and the `:focus` state is identical to hover. | `MainView.svelte` 2652 to 2692 |
| UI-27 | **Drag-over adds a border**, which grows the element by 2 px and shifts the layout while dragging. | `TagTreeView.svelte` 899 to 903; `MainView.svelte` 2827 |
| UI-28 | **List rows are airy and centered.** Rows have 12px 14px padding and 12px gaps, and the label is centered with a 15px left margin inside a row layout. Obsidian rows are compact and left-aligned. | `MainView.svelte` 2662 to 2720 |
| UI-29 | **Root rows in the tree use the accent color** for their title (`.main-folder-title`). The file explorer does not. | `TagTreeView.svelte` 895 (used at 513, 565, 646, 725, 774, 842) |
| UI-30 | **The loading overlay fades its own text.** `opacity: 0.3` is set on the whole overlay, so the spinner and the "Building" text are at 30%, and the text is bold. | `TagExplorer.svelte` 1139 to 1170 |
| UI-31 | **A deep path may hide the current folder.** The path pill scrolls horizontally with hidden scrollbars and starts at the left (to verify in C0-02). | `TagExplorer.svelte` 1416 to 1440 |

### 3.3 Polish (S3)

| ID | Finding | Evidence |
|---|---|---|
| UI-40 | Resize handles are 5 px wide with a cursor change and no visible line or hover state. | `TagExplorer.svelte` 1178 |
| UI-41 | Wording is Title Case where Obsidian and the project rules use sentence case: "Tag Tree", "Options:", "Copy File To...", "Sort Order: Tree View". | `AGENTS.md` UX guidelines |
| UI-42 | Typo in the menu: "Dulpicate Folder". A tooltip ends with "!": "Rename File/Folder!". | `MainView.svelte` 260; `TagExplorer.svelte` 858 |
| UI-43 | Menu label "Toggle Pin" does not say what will happen. The pinned state is known, so "Pin" or "Unpin" is possible. | `MainView.svelte` 99, 203 |
| UI-44 | The main content area has uneven padding (`10px 5px 2px 5px`). | `MainView.svelte` 2612 to 2618 |
| UI-45 | The details table has an outer border, vertical column dividers, rows with 30% bottom borders, a 2-line clamp, and `max-height: 45px`. It reads as a spreadsheet rather than as a list. | `MainView.svelte` 2847 to 2969 |
| UI-46 | The Raindrop button has a fixed brand blue and a width animation that jumps the layout (`max-width` transition). | `MetadataView.svelte` 545 to 600 |
| UI-47 | Commented-out legacy SVGs and markup remain in templates (about 12 blocks), visible to anyone reading the code but not to the user. Removed as a side effect of C2, not a goal. | `TagExplorer.svelte` |
| UI-48 | `.collapsed` sidebars leave a 40 px strip with a bordered header and a chevron. | `TagExplorer.svelte` 1207 |

## 4. Measurements to track

| Measure | Before | Target (C9) | After |
|---|---|---|---|
| Distinct hard-coded colors | 14 | 0 | 2 (Raindrop button only, D-70) |
| Pasted `<svg>` in components | 71 | 0 | 0 |
| Static inline `style=` | 67 | 0 | 0 (11 dynamic ones remain) |
| Distinct border radii | 9 | 3 (all from `--radius-*` or `--clickable-icon-radius`) | 3 token radii (`--tf-radius-control`, `-s`, `-m`), plus shape values (`50%`, `999px`, `1px`, theme `--tag-radius`) |
| Background tiers on one screen | 5 plus a gradient | 2 plus hover and selected | 2 (`--tf-bg-panel` and the main surface), plus hover, selected, active and field fills |
| Fixed chrome height in the main column | 110 px | 96 px (two 36 px rows and a 24 px status line, D-61; the action row was raised from 32 px after review) | 96 px (36 + 36 + 24) |
| `font-size: Npx` declarations | 24 | 0 | 2 (Raindrop button only, D-70) |
| Tooltips via `title=` | 10 | 0 | 0 |
| Global unprefixed CSS classes | 6 | 0 | 0 |
| Surfaces with a visible selected state | 0 | all item lists | grid, list, details, and tree |

## 5. Scorecard

| Surface | Fit with Obsidian | Minimal | Main gaps |
|---|---|---|---|
| Left tree | Good | Good | Current folder not shown, drag border shift, accent root titles |
| Shell and toolbars | Weak | Weak | Tile buttons, two rows, double borders, string path, color-only status |
| Main view | Weak | Fair | Hard-coded icon colors, no selection, airy lists, spreadsheet table |
| Metadata panel | Fair | Weak | Uppercase headings, invisible markers, gradient hero, right-aligned values |
| Dialogs | Weak | Fair | Custom buttons and widths, global class collision |
| Context menu | Good | Fair | Case, typo, no separators or danger styling |
| Settings tab | Good | Good | Minor copy and grouping |
