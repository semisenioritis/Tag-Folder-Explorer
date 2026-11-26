# B5-02 Migrate Svelte call sites

## Goal

Every UI action calls `UiApi` (or a prompt function), and every read calls `TreeQueries` or reads `TreeState`.

## Steps

1. Provide `api`, `queries`, `state`, `prompts`, `workspaceHelpers`, and `notify` to the components through Svelte context (`setContext` in `TagExplorer` or in `mount()` props) instead of the nullable `controller` and `model` props. The `if (!model) throw ...` check (`TagExplorer.svelte` L43 to 45) disappears because `TagExplorerView` mounts only when services are ready (B1-01).
2. Replace calls one component per commit, in this order: `MetadataView`, `TagExplorer` (drag and drop), `MainView` (context menu, pin and legend buttons), `TagTreeView`.
3. Fix the mismatch where the UI reads a color from `cycleLegendForFolder`/`cyclePinnedOfFolder` results typed as `{ success, error }` (`MainView.svelte` about L416 and L480): use `result.value`.
4. Replace the `result.error` text uses with `errorMessage(result.error)` where needed (A1-04).
5. Replace the `!` non-null assertions (`controller!.x`) that come from the nullable prop.
6. Remove the extended `Props` interface members `controller` and `model`.
7. Drag and drop: keep the logic in a `dropHandler.ts` (B7-03) that calls `api`. Record the Ctrl plus empty-parent branch behavior: inside `ctrlPressed`, `sourceParentPath == ""` calls `moveFileToFolder` while the other branch calls `copyFileToFolder`; this looks inverted. Add a test and ask the owner before changing it (manual checklist item from A7-05).

## Acceptance

- `grep -R "controller" src/svelte-components` returns nothing.
- `svelte-check` passes; manual checklist passes.

## Depends on

B5-01, B2-04, B4-05.
