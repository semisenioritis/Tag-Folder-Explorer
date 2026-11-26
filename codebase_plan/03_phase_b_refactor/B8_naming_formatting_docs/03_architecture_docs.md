# B8-03 Architecture docs

## Goal

The repository documents the final architecture, the layer rules, and how to add a feature, so the "platform to build on" goal is real.

## Documents

### `docs/architecture.md`

- The final component diagram (copy of the to-be diagram from the roadmap, updated to match the code), the write and sync sequence, and the layer rules from B1-05 (what may import what).
- Responsibilities per folder: `domain`, `io`, `app`, `operations`, `ui`, `utils`, `types`.
- The three-phase operation pattern: physical edit, virtual edit, scoped event.
- Lock and queue behavior; the `OperationContext` and `Journal` hook.

### `docs/adding-a-feature.md`

Recipes with file lists:
- Add a new attribute kind (a descriptor plus a UI button).
- Add a new tree operation (an operation function, an `Orchestrator` method, a `UiApi` method, a UI action, a test).
- Add a new view mode or panel (a component, `TreeState` field, query).
- Add a setting.
- Add a command.

### `docs/folder-metadata.md`

The `.TagNodeMeta` layout: hash naming, JSON shape (`FolderMetadata`), trash location, restore procedure, and the rule "do not edit while Obsidian is running; reload the plugin after external edits".

### Existing docs

`docs/rollback-design.md`, `docs/lock-design.md`, `docs/manual-test-checklist.md` (A6-06, A7-05) linked from the README.

### `README.md`

Update the development section with the real commands, the folder layout, and links to the docs.

## Steps

1. Write the documents from the code as it is, not as planned (re-read the layout).
2. Review with the owner.
3. Keep `codebase_plan/` as the historical record; the `docs/` files are the living documentation.

## Acceptance

- A new contributor can add a legend-like attribute by following `adding-a-feature.md` without reading the orchestrator history.

## Depends on

B1 to B7.
