# B2 `TreeQueries` and `ChangeBus`: overview

## Goal

One read path for the UI, with per-section methods and batched data, and change notifications that say what changed so a section can refresh without a full-tree broadcast.

## Owner context (point 14)

"Reads are split three ways. The reason was to streamline the UI population: if I wanted to refresh only one section of the UI, calling this single function would do that. Probably not the best solution though." The per-section idea is valid and is kept. The problems are the three routes and the per-row async calls.

## Findings addressed

- `ModelInterface` (144 lines), controller status reads (`readLegendStatusOf*`, `readPinnedStatusOf*`, `readBookmarkStatusOf*`), and per-row `{#await model.getDetailedViewData(...)}` in `MainView.svelte` (about L1256, 1311, 1374).
- `getrightSidebarData` and `getDetailedViewData` are near-duplicates; `getrightSidebarData`'s fall-through returns the whole `TreeRoot` (L77).
- Mis-cased method names `getleftSidebarTree`, `getrightSidebarData`, `getmainViewData`.
- Reads that take the lock and return empty data when it is held (fixed in B1-02; here the reads are lock-free by construction).
- Full-tree broadcast on every change (`broadcastTreeUpdate` serializes everything), plus the `refreshKey` counter trick in Svelte.

## Tasks

| # | Task |
|---|---|
| 01 | [`TreeQueries` design](01_tree_queries_design.md) |
| 02 | [Batched status data](02_batched_status_data.md) |
| 03 | [`ChangeBus` and scopes](03_change_bus_and_scopes.md) |
| 04 | [Migrate read call sites](04_migrate_read_call_sites.md) |

## Exit criteria

- `ModelInterface` and the controller `read*` methods have no remaining callers.
- The main view makes no per-row async call.
- Changing one file refreshes the sections that show that file, not the whole UI (measured by a counter in tests).

## Depends on

B1.
