# B7 Svelte layer: overview

## Phase C note

[Phase C](../../05_phase_c_ui_ux/00_overview.md) runs before this sub-phase (D-56). It already did the visual work of [02](02_icon_component.md) (icons) and [05](05_theming_and_css.md) (theming and CSS). Those two tasks shrink to their acceptance greps. Tasks [03](03_split_mainview.md) and [04](04_split_other_components.md) must move markup without restyling: each split is accepted when the Phase C captures (C9) are pixel-identical in the theme matrix. Line numbers in the findings below describe the code before Phase C and must be re-derived. [06](06_accessibility.md) is unchanged: Phase C only draws focus, selection, and contrast.

## Goal

Smaller, single-purpose components fed by one reactive state object; no pasted SVGs, no hard-coded colors, a usable keyboard and screen-reader experience, and no experimental compiler features.

## Findings addressed

- After Phase C: `MainView.svelte` 2,637 lines (duplicated card markup, context menu building, drag and drop, three view modes); `TagExplorer.svelte` 1,057; `TagTreeView.svelte` 848; `MetadataView.svelte` 780; `BottomStatusBar.svelte` 60; `Icon.svelte` 34; `styles.css` 215.
- Push versus pull state: `bind:this` refs typed `any`, exported `updateTreeData`, `refreshCurrentNode`, `getNavigationState`, `refreshKey` counters.
- `$derived(await ...)` needing `experimental.async`; assignment to a derived value.
- Hard-coded colors: done in Phase C. Only the Raindrop button's `#1c82ae29` and `#3e95bb` remain, by owner decision (D-70).
- Inline `style=` attributes and unprefixed global classes: done in Phase C. The 11 `style=` attributes left are dynamic values.
- Accessibility gaps.
- Debug logging and commented-out blocks in components.
- `TagExplorerView` living in `main.ts`.

## Tasks

| # | Task |
|---|---|
| 01 | [`TreeState`](01_tree_state.md) |
| 02 | [`Icon` component](02_icon_component.md) (done in Phase C, C2) |
| 03 | [Split `MainView`](03_split_mainview.md) |
| 04 | [Split `TagExplorer`, `TagTreeView`, `MetadataView`](04_split_other_components.md) |
| 05 | [Theming and CSS](05_theming_and_css.md) (done in Phase C, C1 and C3 to C8) |
| 06 | [Accessibility](06_accessibility.md) |
| 07 | [Remove experimental async](07_remove_experimental_async.md) |
| 08 | [`TagExplorerView` extraction](08_tag_explorer_view_extraction.md) |

## Exit criteria

- No Svelte file above about 400 lines (script plus markup plus style, split style where needed).
- No `bind:this` to child components for method calls; no exported functions used as an API.
- `svelte-check` reports zero errors and warnings (or documented exceptions).
- `experimental.async` removed from `esbuild.config.mjs` and `svelte.config.js`.
- Manual checklist UI and accessibility sections pass in light and dark themes.

## Depends on

B5 (`UiApi`), B2 (`TreeQueries`, `ChangeBus`).
