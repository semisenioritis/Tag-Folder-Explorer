# B1-01 Composition root and `PluginContext`

## Goal

One place builds and wires every service. No class imports the plugin class. `main.ts` is lifecycle only.

## Current wiring (to replace)

`TagFolderPlugin.initializeTree()` assigns `this.treeRoot`, `this.controller`, `this.model` (public, nullable) and creates `Orchestrator`, `ControllerInterface`, `ModelInterface`, `EventListener` inline. `Orchestrator` receives the plugin and calls `plugin.broadcastTreeUpdate()`, `getTagExplorerInconsistentStateFlag()`, `setTagExplorerInconsistentStateFlag()`. `settings.ts` imports the plugin class for its setting tab.

## Design

```ts
// constants.ts
export const VIEW_TYPE_TAG_EXPLORER = "tag-explorer-view";   // keep the existing string value

// PluginContext: the only thing services know about the plugin
export interface PluginContext {
	readonly app: App;
	readonly manifest: PluginManifest;
	getSettings(): TagFolderPluginSettings;
	saveSettings(): Promise<void>;
	registerEvent(ref: EventRef): void;
}

// services.ts
export interface Services {
	lock: OperationLock;
	bus: ChangeBus;
	store: FolderMetaStore;      // from A5
	notes: NoteEditor;           // from A4/B6
	tree: TreeRoot;
	queries: TreeQueries;        // B2
	orchestrator: Orchestrator;
	uiApi: UiApi;                // B5
	sync: TreeSynchronizer;
}
export async function createServices(ctx: PluginContext): Promise<Services>;
```

`main.ts`:
```ts
export default class TagFolderPlugin extends Plugin {
	settings = structuredClone(DEFAULT_SETTINGS);
	services: Promise<Services> | null = null;
	async onload() {
		await this.loadSettings();
		this.registerView(VIEW_TYPE_TAG_EXPLORER, (leaf) => new TagExplorerView(leaf, () => this.services));
		this.addSettingTab(new TagFolderSettingTab(this.app, this));   // settings.ts imports PluginContext only
		registerCommands(this);                                        // commands/ folder
		this.app.workspace.onLayoutReady(() => { this.services = createServices(this).then(...) });
	}
}
```

Notes:
- Views receive a **promise or a ready signal** for `Services`, never `null`. Until ready the view shows a loading state (A4-03 introduced it in the old structure).
- `settings.ts` takes `PluginContext` (or the concrete plugin only as a type-only import in the setting tab constructor). No value import of `main`.
- Commands move to `commands/index.ts` with stable ids `pull-tags-into-frontmatter` and `launch-tag-file-explorer` (ids are API; do not rename).
- `onunload` disposes services in reverse order (cancel debounce timers, unsubscribe). Registered events are cleaned by Obsidian's `register*` helpers.

## Steps

1. Create `constants.ts` and use it in `main.ts` and the view (replaces the duplicated constant in `windows.ts`).
2. Add `PluginContext`; implement it in the plugin class (a thin object).
3. Create `services.ts` with `createServices`, moving the body of `initializeTree`.
4. Change `Orchestrator`, `EventListener`, `ControllerInterface`, `ModelInterface` to take what they need (`app`, `tree`, `lock`, `bus`, `store`) instead of the plugin.
5. Replace `plugin.broadcastTreeUpdate()` calls with `bus.emit(...)` (B2-03 defines the scopes; before that, `bus.emit({ kind: 'tree' })` with the same effect as the old broadcast).
6. Move `TagExplorerView` to `ui/TagExplorerView.ts`; the view subscribes to the bus instead of being pushed to by the plugin; the plugin's `activeViews` set and `getTreeVersion` pass-through disappear.
7. Move the commands and ribbon registration to `commands/index.ts`.
8. Replace `onunload`'s nulling of fields with `services.dispose()`.

## Acceptance

- `main.ts` holds only lifecycle, settings load and save, and registration calls.
- No file imports `TagFolderPlugin` as a value except where the plugin is constructed by Obsidian.
- Opening the explorer before the tree is ready shows a loading state, then the tree.
- Tests: `createServices` with the fake vault from A7 produces a working `Services`.

## Risks

- A large diff touching many constructors. Mitigation: do it in the order above, building after each step.
- The view's reliance on `plugin.getTreeVersion()` for lazy refresh on `active-leaf-change`. Replace by a version stored in `ChangeBus` or the `TreeState` (B7-01).

## Depends on

A4-03, A3-02.
