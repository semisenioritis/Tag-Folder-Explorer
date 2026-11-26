# Layering problems and import cycles

## Orchestrator is a god object

`orchestrator.ts` is 7,305 lines (about 57 percent of the TypeScript) with about 90 public methods. Five jobs:

| Job | Where | Evidence |
|---|---|---|
| Vault event sync | L94 to 400 | `syncExternalFileCreation`, `Rename`, `Modify`, `Delete` |
| Structural file and folder operations | L403 to 3250 | create, rename, remove, move, copy, duplicate, recreate, cut, copy, paste |
| Per-item attribute operations | L3254 to about 6700 | legend, pinned, bookmark, lock, each for file and folder |
| Reads | `readLegendStatusOfFile`, `readPinnedStatusOfFile`, and similar | Called through `controller.read*` from Svelte; parallel to `ModelInterface` |
| UI prompting | about L6740 to 7250, `trigger*Modal` | Opens modals from the "write coordinator" |
| Also | `writeToRollbackRegister`, `toHashtagSafe` (6889), `toSafeFileName` (6903), `revealFileInNavigation` (7254), lock flag | Utilities and unfinished features |

Copy-paste families in the attribute section (file and folder variants):

| Family | Lines | Methods |
|---|---|---|
| Legend, file | 3254 to 4088 | `addLegendToFile`, `removeLegendFromFile`, `cycleLegendOfFile`, `updateLegendOfFile`, `addLegendLockToFile`, `removeLegendLockFromFile` (6) |
| Pinned, file | 4089 to 4580 | `addPinnedToFile`, `removePinnedFromFile`, `cyclePinnedOfFile`, `addPinnedLockToFile`, `removePinnedLockFromFile` (5) |
| Pinned, folder | 4581 to 5153 | `addPinnedToFolder`, `removePinnedFromFolder`, `cyclePinnedOfFolder`, `addPinnedLockToFolder`, `removePinnedLockFromFolder` (5) |
| Bookmark, file and folder | 5154 to 5674 | `addBookmarkToFile`, `removeBookmarkFromFile`, `cycleBookmarkOfFile` plus the three `...Folder` versions (6) |
| Legend, folder | 5675 to 6184 | `addLegendToFolder`, `removeLegendFromFolder`, `cycleLegendForFolder`, `updateLegendForFolder`, `addLegendLockToFolder`, `removeLegendLockFromFolder` (6) |
| Readers | 6185 to 6626 | `readLegendStatusOfFile`, `readPinnedStatusOfFile`, `readBookmarkStatusOfFile` (3), plus folder readers |

That is about 32 mutators plus 3 to 6 readers. Each follows the same template: lock guard, `fileLeafRetriever`, `TFile` check, build key (`🏷-Legend-<color>`), read metadata, build prefixed (`🏠/<tagPath>`) and locked (`🔒/ <tagPath>`) strings, edit a list, `replaceMetadataSection`, same `catch`.

Differences that make this "not a mechanical merge": legend and pinned keys have different value shapes (folder keys are objects, e.g. `SelfLegend.legend/.locked`, `Pinned.pinned/.locked`; file keys are string arrays), and `cycleLegendOfFile` has its own color search loop (3543 to 3568).

## `ControllerInterface` is a pure pass-through (966 lines)

- Every method has the shape `return await this.orchestrator.x(...)`, about 60 times.
- Its header (L7 to 9) promises "validation/error handling" that is not present.
- It carries a stray `console.log("attempting to call orchestrator")` (L700) and an inconsistent `owner` default (`true` almost everywhere, `false` at L779).
- All of its `any` occurrences (55 real code occurrences) come from `error?: any` and `Record<string, any>` in method signatures.

## Reads are split three ways

- `ModelInterface` (144 lines): tree, main view, right-panel data, per-row details.
- `controller.read*Status*` through the orchestrator.
- Svelte calls `model.getDetailedViewData` once per row inside `{#await}`.
- `getrightSidebarData` (L49 to 75) and `getDetailedViewData` (L125 to 143) are near-duplicates.

## Import cycles

| Cycle | Edge | Note |
|---|---|---|
| `main.ts` and `orchestrator.ts` | `main` imports `Orchestrator` (L7); `orchestrator` imports `TagFolderPlugin` from `main` (L7) | Used as a type only, but written as a value import. With `verbatimModuleSyntax: true` this is a runtime edge |
| `main.ts` and `settings.ts` | `main` imports `DEFAULT_SETTINGS`, `TagFolderSettingTab` (L31); `settings` imports `TagFolderPlugin` from `main` (L2) | Type-only use |
| `main` to `eventlistener` to `orchestrator` to `main` | `main` imports `EventListener` (L8); `eventlistener` imports `Orchestrator` (L4) | `eventlistener.ts` and `controllerInterface.ts` use `Orchestrator` only as a type but import it as a value |

Fix: `import type`, and a narrow `PluginContext` interface (`broadcastTreeUpdate`, lock accessors, `app`, `manifest`) instead of the plugin class. Done in [B1-01](../../03_phase_b_refactor/B1_composition_root_queue_context/01_composition_root_and_plugin_context.md); the cheapest part (`import type`) is already in [A2](../../02_phase_a_warnings_and_issues/A2_mechanical_fixes/00_overview.md).

## Backend reaches into the UI and the plugin

- `Orchestrator` imports the plugin class (L7), calls `plugin.broadcastTreeUpdate()`, `getTagExplorerInconsistentStateFlag()`, `setTagExplorerInconsistentStateFlag()`, and imports a Svelte store (`inconsistencyFlag`, L9).
- `ModelInterface` imports `fileEditor` (L5) and never uses `metadataReadAllFrontmatter`.

## `interfaces.ts` mirrors the classes (805 lines)

`IFileLeaf` (12), `ITagNode` (171), `ITreeRoot` (465), `ISerializedTagNode` (716) each have one implementation. `frontendFolder` (750) and `frontendFile` (769) use lower-camelCase without the `I` prefix. The Svelte files import `FileData`, `TagNodeData`, `SerializedTreeData`.

## `main.ts` is not lifecycle-only

`TagExplorerView` (about L100 to 270), the active-view set, tree version passthrough, `broadcastTreeUpdate`, the metadata-visibility CSS toggle, and `console.log(this.treeRoot)` all live in `main.ts`. Also: unused imports `Editor` and `MarkdownView` (L1), a commented-out `ExplorerView` (L50 to 110), a commented `activateView`, and a commented block in `getTreeVersion`.
