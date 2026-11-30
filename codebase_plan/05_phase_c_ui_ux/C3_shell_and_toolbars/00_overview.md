# C3 Shell and toolbars: overview

## Goal

Calm the frame around the content: two surface tiers, one divider style, native-style icon buttons, a readable path bar, visible resize handles, and a quiet status line. This sub-phase changes the most visible part of the plugin and carries the main layout decision (D-61).

## Findings addressed

UI-07, UI-12, UI-13, UI-18, UI-19, UI-20, UI-21, UI-22 (toolbar part), UI-30, UI-40, UI-48.

## Proposed layout

```
Left panel          Main column                                              Right panel
+--------------+    +------------------------------------------------+    +--------------+
| < Tag tree   |    | back fwd up | vault > tag > tag > current  refresh|    | Metadata   > |
|   view  sort |    | + note  + folder  rename     sort view | delete  |    |              |
| (tree)       |    |------------------------------------------------|    | (properties) |
|              |    | (cards, rows, or table)                        |    |              |
|              |    |                                                |    |              |
|              |    | * Ready                                        |    |              |
+--------------+    +------------------------------------------------+    +--------------+
```

- **Navigation row** (about 36 px): back, forward, parent, the path bar, refresh. The home button becomes the first segment of the path bar (the vault name) and keeps its action.
- **Action row** (about 32 px): create and rename on the left; sort and view mode, then delete, on the right. The "Options:" label is gone.
- **Status line** (about 24 px).
- Fixed chrome: 92 px, down from 110 px. The alternative is a single row (60 px) with the actions in the same row; it is rejected as the default because the path bar needs the width, but it can be reviewed with captures (D-61).

## Tasks

| # | Task |
|---|---|
| 01 | [Surfaces and dividers](01_surfaces_and_dividers.md) |
| 02 | [Header and toolbar](02_header_and_toolbar.md) |
| 03 | [Path bar](03_path_bar.md) |
| 04 | [Sidebars: collapse, resize, widths](04_sidebars.md) |
| 05 | [Status line and loading](05_status_line_and_loading.md) |

## Review gate

After C3-02, the owner reviews captures S1, S6, and S9 against the native references and confirms or changes D-61 before C3-03 onward.

## Exit criteria

- At most two background tiers in the shell. No gradients.
- One divider style between regions; no double borders.
- All toolbar controls are `<button>` elements with a tooltip.
- Fixed chrome height in the main column is 92 px or less (or 60 px if the owner picks the one-row layout).
- Resize handles show a line on hover.
- `check:ui` reports zero hits in `TagExplorer.svelte` and `BottomStatusBar.svelte`.

## Depends on

C1, C2.
