# Phase B: refactor

## Goal

Restructure the code base into layers with one-way dependencies, so debugging means looking at one layer, new features land in the right place, and no file is a god object. Phase B starts only after Phase A (the code is typed, lint-clean, tested, and free of Node filesystem access) and after [Phase C](../05_phase_c_ui_ux/00_overview.md) (the interface is settled and signed off, D-56). Because of Phase C, the B7 tasks for icons and theming are already done, and each B7 split is accepted when the Phase C captures stay pixel-identical.

## Owner intent preserved

- **Single authority for mutations** (point 6): `Orchestrator` stays the only entry for changes; reads come from `TreeQueries`.
- **One object for the UI** (point 7): `UiApi`.
- **One folder for physical edits** (point 9): `io/`.
- **Per-section refresh** (point 14): per-section queries and scoped change events.
- **Owner/batch tracking for rollback** (point 13): `OperationContext.batchId` and a `Journal` hook.
- **Capitalized `FileLeaf`, `TagNode`, `TreeRoot`** (point 10), camelCase otherwise.
- **Tabs** (point 11). **Unit tests plus a manual checklist** (point 12).

## Target source layout

```
src/
  main.ts                    lifecycle only
  settings.ts                settings type, defaults, tab
  constants.ts               VIEW_TYPE_TAG_EXPLORER, ids, folder names
  services.ts                createServices() composition root
  types/                     Result, Frontmatter, metadata, view models, nav state, clipboard
  domain/                    TreeRoot.ts, TagNode.ts, FileLeaf.ts (pure; no Obsidian, fs, Svelte)
  io/                        noteEditor.ts, folderMetaStore.ts, clipboard.ts
  app/                       orchestrator.ts, operationLock.ts, operationContext.ts, journal.ts,
                             changeBus.ts, treeQueries.ts, treeSynchronizer.ts, uiApi.ts
  operations/                fileOps.ts, folderOps.ts, clipboardOps.ts, attributeService.ts, attributeDescriptors.ts
  ui/                        TagExplorerView.ts, treeState.ts, lockStatus.ts, workspaceHelpers.ts,
                             modals/ (inputModal.ts, confirmModal.ts, selectModal.ts), svelte/ (components)
  utils/                     logger.ts, notify.ts, hash.ts, nameValidation.ts, tags.ts, debounce.ts
  __tests__/ , __mocks__/    tests (ignored by the scanner)
docs/                        design docs, checklist
```

The scanner recommends splitting any file above about 200 to 300 lines. Phase B enforces that, with documented exceptions (generated or table-like code only).

## Sub-phases and order

| ID | Sub-phase | Depends on |
|---|---|---|
| [B1](B1_composition_root_queue_context/00_overview.md) | Composition root, queue, context, synchronizer | Phase A, Phase C (C9) |
| [B2](B2_queries_and_change_events/00_overview.md) | `TreeQueries` and `ChangeBus` | B1 |
| [B3](B3_attribute_engine/00_overview.md) | Generic attribute engine | B1, A7-03 |
| [B4](B4_structural_operations/00_overview.md) | Structural operations, modals to UI, orchestrator dismantled | B2, B3 |
| [B5](B5_ui_api/00_overview.md) | `UiApi`, controller and model interface removed | B4 |
| [B6](B6_io_split_pure_model/00_overview.md) | `io/` split, pure domain, types consolidation | A5, B4 |
| [B7](B7_svelte_layer/00_overview.md) | Svelte layer | B5, B2 |
| [B8](B8_naming_formatting_docs/00_overview.md) | Naming, formatting, docs, final checks | B6, B7 |

The dependency graph is in the [roadmap](../architecture_and_roadmap.md#task-dependency-graph).

## Rules for every Phase B task

1. **Green at every step.** `npm run lint`, `npm run check`, `npm test`, and `npm run build` pass after each task. The plugin loads in a test vault.
2. **Strangler approach.** Introduce the new component beside the old one, move callers one group at a time, delete the old code when no caller remains. Do not leave both in the code base at the end of a sub-phase.
3. **Equivalence over invention.** The A7 characterization tests define the behavior. A failing test means the move was wrong, unless the change is recorded as deliberate (decisions log).
4. **One responsibility per file.** About 200 to 300 lines per file.
5. **No new behavior.** New features are out of scope; the structure exists to make them cheap later.
6. **Update this plan** when a task changes shape, and record real file sizes and lint counts in each sub-phase overview.

## Exit criteria for the whole phase

- No file above about 300 lines (except documented exceptions).
- No import cycles (checked in CI).
- No `fs`, `path`, `crypto` imports; no `window.app`; no `any` outside narrow shims.
- `Orchestrator`, `ControllerInterface`, `ModelInterface`, `fileEditor.ts`, `interfaces.ts`, `windows.ts`, `store.ts` do not exist in their old form.
- `npx eslint .` shows zero findings except documented exceptions.
- Manual checklist passes; release workflow builds a tagged release.
