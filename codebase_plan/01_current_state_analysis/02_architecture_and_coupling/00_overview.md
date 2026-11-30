# 02 Architecture and coupling: overview

## What this sub-phase records

Where the as-is design breaks its own layering, and why.

| File | Content |
|---|---|
| [01_layering_and_cycles.md](01_layering_and_cycles.md) | God object, pass-through facade, three-way read split, import cycles |
| [02_state_and_lock.md](02_state_and_lock.md) | The lock flag, the `owner` parameter, view tracking, nullable plugin fields |
| [03_storage_and_model.md](03_storage_and_model.md) | `fs` use in the model, duplicated helpers, `interfaces.ts`, `fileEditor.ts` split points |

## The three root coupling problems

1. **The orchestrator is both the write coordinator and a service for everything else.** It reaches into the plugin, the UI store, modals, the clipboard, and the workspace.
2. **The model is not pure.** `TreeRoot` and `TagNode` read and write the filesystem.
3. **State is duplicated and synchronized by hand.** The lock lives in two places; the tree version lives in three (plugin, `TreeRoot`, each view).

Each is resolved by a Phase B sub-phase: [B1](../../03_phase_b_refactor/B1_composition_root_queue_context/00_overview.md), [B6](../../03_phase_b_refactor/B6_io_split_pure_model/00_overview.md), and [B2](../../03_phase_b_refactor/B2_queries_and_change_events/00_overview.md).
