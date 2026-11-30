# B7-01 `TreeState`

## Goal

One reactive object (Svelte 5 runes) holds the UI's data and navigation state. Components read from it; the change bus updates it. No pushing into child components.

## Current mechanism (to replace)

- `TagExplorerView.updateTree(treeData, version)` calls `component.updateTreeData?.(...)` and `component.refreshCurrentNode?.()`.
- `TagExplorer.svelte` exports `updateTreeData`, `refreshCurrentNode`, `getNavigationState`; holds `tagTreeViewRef`, `mainViewRef` (`bind:this`, typed `any`) and `mainViewRefreshKey`.
- `TagTreeView` and `MainView` re-derive on a `refreshKey` counter (`void refreshKey`).
- Navigation: `currentPath`, `backPaths`, `forwardPaths` live in `TagExplorer` with `onNavigationChange` to the view for `requestSaveLayout`.

## Design

`ui/treeState.svelte.ts` (a `.svelte.ts` module so runes work outside components):

```ts
export class TreeState {
	// navigation
	currentPath = $state("");
	backPaths = $state<string[]>([]);
	forwardPaths = $state<string[]>([]);
	focused = $state<{ type: 'folder' | 'file'; path: string; parent: string }>({ type: 'folder', path: "", parent: "" });
	// data
	tree = $state<SerializedTreeData | null>(null);
	mainView = $state<MainViewModel | null>(null);
	rightPanel = $state<RightPanelModel | null>(null);
	loading = $state(false);
	busy = $state<LockState>(...);                 // from the lock adapter
	// derived: viewMode, sort flags, collapsed sidebars and widths (persisted in view state)
	constructor(queries: TreeQueries, bus: ChangeBus, opts: { onNavigationChange(): void; sortFlags });
	navigate(path: string): void;  goBack(): void;  goForward(): void;
	refresh(scope: ChangeScope): void;             // re-queries only what the scope affects
	getNavState(): NavState;  restore(state: Partial<NavState>): void;
	dispose(): void;                               // unsubscribes from the bus
}
```

- `refresh(scope)`: `tree`: `leftTree` and `mainView` for `currentPath`; `node`: `mainView` if the node is the current path or its parent or child; `file`: patch the row from a fresh `mainView` query; `lock`: update `busy`.
- Navigation functions are moved from `TagExplorer.svelte` (`handleUpdate`, `goBack`, `goForward`, `getNearestExistingPath` becomes `queries.nearestExistingPath`).
- Persistence: `TagExplorerView.getState/setState` use `state.getNavState()` and `restore(...)` with the `isNavState` guard (A1-07).
- `TagExplorerView` creates one `TreeState` per view and passes it to the component through `mount(props)` and Svelte context.

## Steps

1. Implement `TreeState` with unit tests (Vitest can run runes in `.svelte.ts` if the Svelte compiler plugin is configured for tests; otherwise isolate the pure logic: path history functions in a plain class and wrap with `$state` in the `.svelte.ts` file).
2. Move the navigation logic and tests.
3. Switch components one by one to read `state.*`; remove the exported functions, `bind:this`, and `refreshKey` props.
4. Remove `onNavigationChange` prop wiring in favor of the constructor option.

## Acceptance

- No `export function` used as a component API; no `bind:this` for method calls.
- A bus event for one file does not re-query the left tree (counter test).
- Navigation restore, back and forward work (manual).

## Depends on

B2-03, B2-04, B5.
