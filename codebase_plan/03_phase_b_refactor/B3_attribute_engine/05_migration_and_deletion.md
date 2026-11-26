# B3-05 Migration and deletion

## Goal

All callers use the engine, and the old methods are deleted from `orchestrator.ts` and `controllerInterface.ts`.

## Callers of the old methods

- `ControllerInterface` (about 35 wrappers for the attribute methods, lines 330 to 953).
- `orchestrator.ts` itself: structural operations call attribute methods as clean-up or carry-over steps (`removeFileFromFolder`, `moveFolderToFolder`, `moveFileToFolder`, `duplicateFolder`, `recreateFolder`, `copyFileToFolder`, paste). Search with `grep -n "Legend\|Pinned\|Bookmark" src/orchestrator.ts`.
- Svelte components, through the controller (B5-02 migrates them).

## Steps

1. Introduce `AttributeService` into `createServices`.
2. Add a temporary adapter in the old `Orchestrator`: each old method becomes a one-line delegation to the engine (`return this.attributes.cycle(ctx, descriptors.pinned.file, {...})`). This keeps `ControllerInterface` and the Svelte components working unchanged while the engine is verified in the running plugin.
3. Run the equivalence tests and the manual checklist (attribute section). Fix differences.
4. Replace internal callers (structural operations) with direct engine calls using `ctx`.
5. Delete the temporary delegating methods once B4 and B5 have moved all callers. If B4 and B5 are not complete by then, leave the delegations and track their removal in B4-07 and B5-03.
6. Delete the now-unused helper code and imports in `orchestrator.ts`.

## Acceptance

- `orchestrator.ts` is smaller by about 4,000 lines (record the actual number).
- A7-03 table passes against the engine only.
- Manual checklist attribute section passes.
- `grep` finds no `addPinnedToFile`-style method names in `src` other than in docs.

## Depends on

B3-03, B3-04.
