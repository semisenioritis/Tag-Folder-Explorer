import { describe, expect, it, vi } from "vitest";

// Task 1 of the stale-view-rendering-fix spec: bug condition exploration for a hidden tab (1.5).
// Encodes expected behavior 2.5. Meant to FAIL on the unfixed code.

vi.mock("svelte", () => ({ mount: () => ({}), unmount: () => Promise.resolve() }));
vi.mock("../svelte-components/TagExplorer.svelte", () => ({ default: {} }));

import TagFolderPlugin, { TagExplorerView } from "../main";

describe("Bug condition exploration: hidden tab (stale-view-rendering-fix, task 1)", () => {
	it("1.5 hidden tab: a metadata-only change made while the tab is hidden refreshes it when shown", () => {
		const app = {
			workspace: { on: () => ({}), onLayoutReady: () => undefined },
			metadataCache: { on: () => ({}) },
			vault: { on: () => ({}) },
		};
		const plugin = new TagFolderPlugin(app as never, {} as never);
		// A description change does not touch the tree version.
		const treeRoot = { getSortedTree: () => ({ rootTags: [] }), getTreeVersion: () => 5 };
		plugin.treeRoot = treeRoot as never;

		let shown = true;
		const view = new TagExplorerView({ app } as never, plugin);
		(view as unknown as { containerEl: unknown }).containerEl = { isShown: () => shown };
		const component = {
			updateTreeData: vi.fn(),
			refreshCurrentNode: vi.fn(),
			getNavigationState: () => ({ currentPath: "", backPaths: [], forwardPaths: [] }),
		};
		view.component = component as never;
		plugin.addViewInstance(view);

		// the tab has seen version 5
		view.updateTree({ rootTags: [] }, 5);
		component.updateTreeData.mockClear();
		component.refreshCurrentNode.mockClear();

		// the tab is hidden; the user changes a description in another tab, which broadcasts
		shown = false;
		plugin.broadcastTreeUpdate();
		expect(component.refreshCurrentNode).not.toHaveBeenCalled(); // hidden views are skipped

		// the tab is shown again
		shown = true;
		(view as unknown as { onViewBecameActive(): void }).onViewBecameActive();

		// Expected: the tab refreshes. Bug: the tree version is still 5, so it does nothing.
		expect(component.refreshCurrentNode).toHaveBeenCalled();
	});
});
