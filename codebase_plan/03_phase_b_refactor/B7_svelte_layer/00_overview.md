# B7 Svelte layer: overview

## Goal

Smaller, single-purpose components fed by one reactive state object; no pasted SVGs, no hard-coded colors, a usable keyboard and screen-reader experience, and no experimental compiler features.

## Findings addressed

- `MainView.svelte` 1,889 lines (duplicated card markup, context menu building, drag and drop, three view modes); `TagExplorer.svelte` 1,153; `TagTreeView.svelte` 789; `MetadataView.svelte` 787.
- Push versus pull state: `bind:this` refs typed `any`, exported `updateTreeData`, `refreshCurrentNode`, `getNavigationState`, `refreshKey` counters.
- `$derived(await ...)` needing `experimental.async`; assignment to a derived value.
- Hard-coded colors (`#c1acec`, `#ffffffB0`, `#e84545`, `#3cb44a`, `#1c82ae29`, `#3e95bb`, `#333`, legend colors).
- About 67 inline `style=` attributes; global CSS class names unprefixed.
- Accessibility gaps.
- Debug logging and commented-out blocks in components.
- `TagExplorerView` living in `main.ts`.

## Tasks

| # | Task |
|---|---|
| 01 | [`TreeState`](01_tree_state.md) |
| 02 | [`Icon` component](02_icon_component.md) |
| 03 | [Split `MainView`](03_split_mainview.md) |
| 04 | [Split `TagExplorer`, `TagTreeView`, `MetadataView`](04_split_other_components.md) |
| 05 | [Theming and CSS](05_theming_and_css.md) |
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
