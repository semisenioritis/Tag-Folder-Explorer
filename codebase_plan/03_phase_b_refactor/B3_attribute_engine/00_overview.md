# B3 Attribute engine: overview

## Goal

Replace about 35 near-identical methods (legend, pinned, bookmark; file and folder; add, remove, cycle, lock, unlock) with one engine driven by small descriptors. This is the largest deletion in the refactor (about 4,000 lines) and removes the repetition that created most of the type-safety warnings.

## Findings addressed

- `orchestrator.ts` 3254 to 6626: the families (see [01_layering_and_cycles.md](../../01_current_state_analysis/02_architecture_and_coupling/01_layering_and_cycles.md)).
- The 60 copies of the lock protocol (gone with B1).
- About 38 `Record<string, any>` locals and about 35 `error?: any` signatures (gone with A1; the duplication disappears here).
- Repeated 🏠 and 🔒 string construction.
- Known quirks to preserve or consciously change (see below).

## Owner context

- Locking intent (kept): pinned or legend-marked items must not be unpinned or have their legend changed while locked. Existing behavior is preserved by tests (A7-03) and refined later by the owner.
- The `owner` flag is replaced by `OperationContext` (B1-03).

## Tasks

| # | Task |
|---|---|
| 01 | [Inventory and descriptors](01_inventory_and_descriptors.md) |
| 02 | [Engine design](02_engine_design.md) |
| 03 | [File attributes](03_file_attributes.md) |
| 04 | [Folder attributes](04_folder_attributes.md) |
| 05 | [Migration and deletion](05_migration_and_deletion.md) |

## Exit criteria

- The A7-03 table-driven tests pass against the engine **unchanged** (same table that pinned the old methods).
- The old methods are deleted from `orchestrator.ts`.
- The engine plus descriptors are under about 600 lines in total, in files under about 300 lines each.
- Known quirks either preserved with a test and a `docs/lock-design.md` note, or changed with a decision-log entry.

## Depends on

B1 (lock, context, bus), A7-03, A1-03 (typed metadata).
