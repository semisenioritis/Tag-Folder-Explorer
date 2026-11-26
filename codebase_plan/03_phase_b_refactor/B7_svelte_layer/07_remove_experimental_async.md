# B7-07 Remove experimental async

## Goal

The build does not depend on Svelte's experimental async compiler option.

## Findings

- `MetadataView.svelte` L30: `let metadataViewData = $derived(await model.getrightSidebarData(...))`; `metadataViewData` is also assigned at L233 (`metadataViewData = await model.getrightSidebarData(...)`), and `raindropUrlValue = ""` is assigned at about L195 while being a `$derived.by`.
- `experimental: { async: true }` is set in `esbuild.config.mjs` (L49 to 52) and `svelte.config.js` (L5 to 7).
- The feature is experimental and can change or break between Svelte releases.

## Design

- `state.rightPanel` (in `TreeState`, B7-01) holds `{ status: 'loading' | 'ready' | 'error', data }`. `TreeState` calls `queries.rightPanel(...)` when the focused item changes or when a `node`/`file` bus event concerns it, and sets the status.
- The component renders from `state.rightPanel`; local editable fields are `$state` seeded by an `$effect` when `data` changes (`$effect` writing `$state`, not a `$derived` that is later assigned).
- `{#await ...}` blocks in `MainView` (details rows) disappear with B2-02 (batched data) or become a lazy per-row call with an explicit `$state`.
- After removing all `await` inside `$derived` and in the template, delete the `experimental.async` options in both configs. Rebuild; `svelte-check` must pass.

## Steps

1. Implement the state in `TreeState` (B7-01) and switch `MetadataView` (B7-04).
2. Remove the options from the two configs; build.
3. Search for remaining `$derived(await` and `{#await` and handle each.

## Acceptance

- `grep -R "experimental" esbuild.config.mjs svelte.config.js` returns nothing.
- The right panel shows a loading state, then data; edits save and the panel reflects them.

## Depends on

B7-01, B7-04.
