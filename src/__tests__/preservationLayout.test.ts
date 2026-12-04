import { describe, expect, it, vi } from "vitest";
import { makeRng } from "./helpers/seededRandom";

// Task 2 of the stale-view-rendering-fix spec: preservation of the layout restore (3.7).
// Observed on the UNFIXED code: the view state holds the current path and the back and forward
// history, and a saved state is given back unchanged. Must pass before and after the fix.

vi.mock("svelte", () => ({ mount: () => ({}), unmount: () => Promise.resolve() }));
vi.mock("../svelte-components/TagExplorer.svelte", () => ({ default: {} }));

import TagFolderPlugin, { TagExplorerView } from "../main";

function makeView() {
	const app = {
		workspace: { on: () => ({}), onLayoutReady: () => undefined },
		metadataCache: { on: () => ({}) },
		vault: { on: () => ({}) },
	};
	const plugin = new TagFolderPlugin(app as never, {} as never);
	return new TagExplorerView({ app } as never, plugin);
}

function randomPath(rng: ReturnType<typeof makeRng>): string {
	const parts = Array.from({ length: rng.int(0, 3) }, () => rng.pick(["work", "home", "a b", "x"]));
	return parts.join("/");
}

describe("3.7 layout restore", () => {
	it("a saved state is given back unchanged before the first render", async () => {
		const rng = makeRng(707);
		for (let run = 0; run < 30; run++) {
			const view = makeView();
			const saved = {
				currentPath: randomPath(rng),
				backPaths: Array.from({ length: rng.int(0, 6) }, () => randomPath(rng)),
				forwardPaths: Array.from({ length: rng.int(0, 6) }, () => randomPath(rng)),
			};
			await view.setState(saved, {} as never);
			expect(view.getState()).toMatchObject(saved);
		}
	});

	it("a mounted component's navigation state is what is saved", () => {
		const rng = makeRng(708);
		for (let run = 0; run < 30; run++) {
			const view = makeView();
			const nav = {
				currentPath: randomPath(rng),
				backPaths: Array.from({ length: rng.int(0, 6) }, () => randomPath(rng)),
				forwardPaths: Array.from({ length: rng.int(0, 6) }, () => randomPath(rng)),
			};
			view.component = {
				updateTreeData: vi.fn(),
				refreshCurrentNode: vi.fn(),
				getNavigationState: () => nav,
			} as never;
			expect(view.getState()).toMatchObject(nav);
		}
	});

	it("a saved state in the wrong shape is ignored and gives a blank state", async () => {
		const view = makeView();
		await view.setState({ currentPath: 5, backPaths: "x" }, {} as never);
		expect(view.getState()).toMatchObject({ currentPath: "", backPaths: [], forwardPaths: [] });
	});
});
