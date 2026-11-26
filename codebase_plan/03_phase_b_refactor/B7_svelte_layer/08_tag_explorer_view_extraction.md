# B7-08 `TagExplorerView` extraction

## Goal

The view class lives in its own file, mounts the component with the new state objects, awaits unmount, and stores navigation through `TreeState`.

## Current (`main.ts`, about L100 to 270)

`TagExplorerView extends ItemView` with `component`, `plugin`, `currentTreeVersion`, `savedState`; `getViewType` (`'tag-explorer-view'`), `getDisplayText` (`'Tag Explorer'`), `getState`/`setState`, `onOpen` (registers with the plugin, `active-leaf-change` listener for lazy refresh), `onViewBecameActive`, `refreshTree`, `updateTree`, `renderView`, `onClose`.

## Target (`ui/TagExplorerView.ts`)

```ts
export class TagExplorerView extends ItemView {
	constructor(leaf: WorkspaceLeaf, private getServices: () => Promise<Services> | null) {...}
	getViewType() { return VIEW_TYPE_TAG_EXPLORER; }
	getDisplayText() { return "Tag explorer"; }          // sentence case
	getIcon() { return "folder-tree"; }
	async onOpen() { const services = await this.getServices(); this.state = new TreeState(...); await this.mountComponent(); }
	getState() { return { ...super.getState(), ...this.state?.getNavState() }; }
	async setState(state: unknown, result: ViewStateResult) { ...restore via isNavState; await super.setState(...); }
	async onClose() { this.state?.dispose(); await unmount(this.component); }
}
```

- No `plugin` reference stored in the view (the scanner's newest layer has `no-view-references-in-plugin` and `no-plugin-as-component`; keep references one-way: the plugin does not hold views, the view receives a services getter).
- Lazy refresh on `active-leaf-change` is replaced by `ChangeBus` versions: on becoming visible compare `bus.version` with the last rendered version.
- Mount uses context for `api`, `queries`, `state`, `prompts`, `workspaceHelpers`, `notify`.
- `getDisplayText` string: "Tag explorer" (sentence case) while keeping the view type id (do not change the id).
- Show a loading state until services resolve (A4-03).
- `contentEl` is emptied only after `await unmount(...)` (A3-02).

## Steps

1. Create the file; move the logic; wire to `TreeState`.
2. Update `main.ts`: `registerView(VIEW_TYPE_TAG_EXPLORER, leaf => new TagExplorerView(leaf, () => this.services))`.
3. Remove `activeViews`, `addViewInstance`, `removeViewInstance`, `getTreeVersion`, `broadcastTreeUpdate` from the plugin class.

## Acceptance

- `main.ts` has no reference to the view class except `registerView`.
- Open, close, reload, restore layout, two simultaneous views, popout window all work.

## Depends on

B7-01, B1-01.
