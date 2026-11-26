# 03 Refactor hotspots: overview

The owner's observation: the orchestrator sits at the center of everything, orchestrating all actions on the data and also providing all data to users for reading and interpreting. That is one code smell. This sub-phase lists every location where the code could be streamlined, ranked by how much each hurts debugging.

| # | Hotspot | Where | Seam to cut | Resolved in |
|---|---|---|---|---|
| 1 | Orchestrator does five jobs | `orchestrator.ts` (7,305 lines) | Sync, structural operations, attributes, reads, modals, utilities | B3, B4 |
| 2 | About 40 near-identical attribute methods | `orchestrator.ts` 3254 to 6626 | One engine with a descriptor per kind | [B3](../../03_phase_b_refactor/B3_attribute_engine/00_overview.md) |
| 3 | Pass-through controller | `controllerInterface.ts` (966) | Slim `UiApi` | [B5](../../03_phase_b_refactor/B5_ui_api/00_overview.md) |
| 4 | Reads split three ways | `ModelInterface`, `controller.read*`, per-row `{#await}` | One `TreeQueries` | [B2](../../03_phase_b_refactor/B2_queries_and_change_events/00_overview.md) |
| 5 | Lock flag and view tracking in the wrong places | `main.ts`, `store.ts`, `Orchestrator` | `OperationLock`, UI adapter, `ChangeBus` | [B1](../../03_phase_b_refactor/B1_composition_root_queue_context/00_overview.md) |
| 6 | Sync handlers duplicate tree-insertion logic | `orchestrator.ts` (create, modify), `TreeRoot` | `TreeRoot.ensureNode`, `TreeSynchronizer` | B1, B2 |
| 7 | `fileEditor.ts` mixes two systems | `fileEditor.ts` (1,706) | `noteEditor` and `folderMetaStore` | [B6](../../03_phase_b_refactor/B6_io_split_pure_model/00_overview.md) |
| 8 | Model classes reach into storage and the vault | `TagNode`, `TreeRoot` | Pure domain classes | B6 |
| 9 | `interfaces.ts` mirrors the classes | `interfaces.ts` (805) | Merge into `types/` | B6 |
| 10 | Import cycles and wiring | `main`, `orchestrator`, `settings`, `eventlistener` | `createServices` and `PluginContext` | B1 |
| 11 | `main.ts` is not lifecycle-only | `main.ts` | Move `TagExplorerView` out | B1, B7 |
| 12 | The Svelte layer | `MainView.svelte` and others | Split, `TreeState`, `Icon` | [B7](../../03_phase_b_refactor/B7_svelte_layer/00_overview.md) |
| 13 | Cross-cutting uniformity | everywhere | `Result<T>`, logger, naming, typing, dead code, tests | A1, A2, A7, B8 |

## Files in this sub-phase

| File | Content |
|---|---|
| [01_orchestrator_and_attribute_duplication.md](01_orchestrator_and_attribute_duplication.md) | Hotspots 1 and 2 |
| [02_facades_reads_and_lock.md](02_facades_reads_and_lock.md) | Hotspots 3, 4, 5 |
| [03_sync_model_and_io.md](03_sync_model_and_io.md) | Hotspots 6, 7, 8, 9, 10 |
| [04_shell_ui_and_uniformity.md](04_shell_ui_and_uniformity.md) | Hotspots 11, 12, 13 |

## Layered target (summary)

Dependencies point downward. The tree model knows nothing about Obsidian, Svelte, or storage. That is what makes each layer testable and each bug traceable to one layer. See the full diagram in the [roadmap](../../architecture_and_roadmap.md#3-architecture-after-the-refactor-to-be).

```mermaid
flowchart TD
  UI[Svelte UI + modals] --> Cmd[Commands / operations]
  UI --> Q[TreeQueries read-only]
  Cmd --> Lock[OperationLock]
  Cmd --> Tree[TreeRoot / TagNode pure model]
  Cmd --> Notes[NoteTagService]
  Cmd --> Store[FolderMetadataStore]
  Sync[TreeSynchronizer] --> Tree
  Sync --> Notes
  Q --> Tree
  Cmd --> Bus[TreeState / change notifier]
  Sync --> Bus
  Bus --> UI
```

## Suggested order (first proposal, superseded by the two-phase roadmap)

1. Safety nets: typecheck and lint baseline, characterization tests around pure logic.
2. Break import cycles, introduce the composition root.
3. Extract `OperationLock` and `TreeQueries`, move all reads there.
4. Generic `AttributeService`, delete the duplicates.
5. Split remaining operations and modals, delete `ControllerInterface`.
6. Split `fileEditor.ts`, put the metadata store behind an interface.
7. Refactor Svelte last.

The final order, with warnings fixed first, is in the [roadmap](../../architecture_and_roadmap.md#5-roadmap).
