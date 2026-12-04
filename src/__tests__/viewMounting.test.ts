import { beforeEach, describe, expect, it, vi } from "vitest";

// A3-02: a new component must never be mounted before the old one has finished unmounting.
// Svelte 5's unmount() returns a Promise. These tests control when that promise settles and count
// how many components are alive at the same time ("live"), so a double mount shows up as live > 1.

const h = vi.hoisted(() => ({
	log: [] as string[],
	live: new Set<number>(),
	maxLive: 0,
	nextId: 0,
	/** When true, unmount() only settles when the test calls the functions in `pending`. */
	manual: false,
	pending: [] as Array<() => void>,
	failNextMount: false,
	/** Text of the placeholder elements the view created. */
	shown: [] as string[],
}));

vi.mock("svelte", () => ({
	mount: (_component: unknown, options: { props: Record<string, unknown> }) => {
		if (h.failNextMount) {
			h.failNextMount = false;
			throw new Error("mount failed");
		}
		const id = ++h.nextId;
		h.live.add(id);
		h.maxLive = Math.max(h.maxLive, h.live.size);
		h.log.push(`mount ${id}`);
		const p = options.props;
		return {
			id,
			updateTreeData: () => undefined,
			refreshCurrentNode: () => undefined,
			getNavigationState: () => ({
				currentPath: (p.initialCurrentPath as string | undefined) ?? "",
				backPaths: (p.initialBackPaths as string[] | undefined) ?? [],
				forwardPaths: (p.initialForwardPaths as string[] | undefined) ?? [],
			}),
		};
	},
	unmount: (component: { id: number }) => {
		h.log.push(`unmount-start ${component.id}`);
		const finish = () => {
			h.live.delete(component.id);
			h.log.push(`unmount-end ${component.id}`);
		};
		if (!h.manual) return Promise.resolve().then(finish);
		return new Promise<void>((resolve) => {
			h.pending.push(() => {
				finish();
				resolve();
			});
		});
	},
}));
vi.mock("../svelte-components/TagExplorer.svelte", () => ({ default: {} }));

import { TagExplorerView } from "../main";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Settle every pending unmount, including ones that get queued while settling. */
async function settleAll(until: Promise<unknown>[]): Promise<void> {
	let done = false;
	void Promise.all(until).then(
		() => (done = true),
		() => (done = true),
	);
	for (let i = 0; i < 50 && !done; i++) {
		await flush();
		h.pending.shift()?.();
	}
}

function makeView() {
	const plugin = {
		settings: {},
		controller: {} as unknown,
		model: {} as unknown,
		treeRoot: { getSortedTree: () => ({}) } as unknown,
		getTreeStatus: (): "building" | "ready" | "failed" => "ready",
		getTreeVersion: () => 0,
		getChangeStamp: () => 0,
		getRebuildState: (): "idle" => "idle",
		addViewInstance: vi.fn(),
		removeViewInstance: vi.fn(),
	};
	const leaf = {
		app: {
			workspace: { on: () => ({}), requestSaveLayout: () => undefined },
		},
	};
	const view = new TagExplorerView(leaf as never, plugin as never);
	(view as unknown as { contentEl: unknown }).contentEl = {
		empty: () => h.log.push("empty"),
		addClass: () => undefined,
		createDiv: (options: { text?: string }) => {
			h.shown.push(options.text ?? "");
			return {};
		},
	};
	return { view, plugin };
}

beforeEach(() => {
	h.log.length = 0;
	h.live.clear();
	h.maxLive = 0;
	h.nextId = 0;
	h.manual = false;
	h.pending.length = 0;
	h.failNextMount = false;
	h.shown.length = 0;
});

describe("TagExplorerView mounting", () => {
	it("onOpen mounts exactly one component and registers the view", async () => {
		const { view, plugin } = makeView();
		await view.onOpen();
		expect(h.live.size).toBe(1);
		expect(plugin.addViewInstance).toHaveBeenCalledWith(view);
	});

	it("setState before the view is opened does not mount anything", async () => {
		const { view } = makeView();
		await view.setState({ currentPath: "a" }, {} as never);
		expect(h.live.size).toBe(0);
		expect(h.log).toEqual([]);
	});

	it("setState mounts the new component only after the old one finished unmounting", async () => {
		const { view } = makeView();
		await view.onOpen();
		h.log.length = 0; // only look at what the re-render does
		h.manual = true;

		const pending = view.setState({ currentPath: "a" }, {} as never);
		await flush();
		expect(h.log).not.toContain("mount 2");

		await settleAll([pending]);
		await pending;

		// the old component is gone before the container is emptied and the new one mounted
		expect(h.log).toEqual(["unmount-start 1", "unmount-end 1", "empty", "mount 2"]);
		expect(h.maxLive).toBe(1);
	});

	it("overlapping setState calls never leave two components mounted, and the last state wins", async () => {
		const { view } = makeView();
		await view.onOpen();
		h.manual = true;

		const first = view.setState({ currentPath: "a" }, {} as never);
		const second = view.setState({ currentPath: "b" }, {} as never);
		await settleAll([first, second]);
		await Promise.all([first, second]);

		expect(h.maxLive).toBe(1);
		expect(h.live.size).toBe(1);
		expect(view.getState().currentPath).toBe("b");
	});

	it("onClose waits for the unmount to finish", async () => {
		const { view, plugin } = makeView();
		await view.onOpen();
		h.manual = true;

		let closed = false;
		const closing = view.onClose().then(() => (closed = true));
		await flush();
		expect(closed).toBe(false);

		await settleAll([closing]);
		await closing;
		expect(closed).toBe(true);
		expect(h.live.size).toBe(0);
		expect(plugin.removeViewInstance).toHaveBeenCalledWith(view);
	});

	it("a render that was queued before the view closed does not mount after the close", async () => {
		const { view } = makeView();
		await view.onOpen();
		h.manual = true;

		const rendering = view.setState({ currentPath: "a" }, {} as never);
		const closing = view.onClose();
		await settleAll([rendering, closing]);
		await Promise.all([rendering, closing]);

		expect(h.live.size).toBe(0);
	});

	it("getState keeps the restored navigation while the old component is still unmounting", async () => {
		const { view } = makeView();
		await view.onOpen();
		h.manual = true;

		const pending = view.setState(
			{ currentPath: "a/b", backPaths: ["x"], forwardPaths: ["y"] },
			{} as never,
		);
		await flush();

		// the window in which no component exists: a layout save here must not write a blank state
		expect(view.getState()).toMatchObject({
			currentPath: "a/b",
			backPaths: ["x"],
			forwardPaths: ["y"],
		});

		await settleAll([pending]);
		await pending;
	});

	it("a failed render does not block later renders", async () => {
		const { view } = makeView();
		await view.onOpen();

		h.failNextMount = true;
		await expect(view.setState({ currentPath: "a" }, {} as never)).rejects.toThrow(
			"mount failed",
		);
		expect(h.live.size).toBe(0);

		await view.onOpen();
		expect(h.live.size).toBe(1);
	});
});

describe("TagExplorerView before the tag tree is ready", () => {
	function notReady(status: "building" | "failed") {
		const made = makeView();
		made.plugin.controller = null as never;
		made.plugin.model = null as never;
		made.plugin.treeRoot = null as never;
		made.plugin.getTreeStatus = () => status;
		return made;
	}

	it("shows a loading message and mounts nothing while the tree is being built", async () => {
		const { view } = notReady("building");
		await view.onOpen();
		expect(h.live.size).toBe(0);
		expect(h.log).toContain("empty");
		expect(h.shown).toEqual(["Building tag tree..."]);
	});

	it("shows that the build failed, and mounts nothing", async () => {
		const { view } = notReady("failed");
		await view.onOpen();
		expect(h.live.size).toBe(0);
		expect(h.shown).toEqual([
			"The tag tree could not be built. Reload the plugin to try again.",
		]);
	});

	it("restoring a saved layout before the tree is ready keeps the saved navigation, and mounts later with it", async () => {
		const { view, plugin } = notReady("building");
		await view.setState(
			{ currentPath: "a/b", backPaths: ["x"], forwardPaths: [] },
			{} as never,
		);
		await view.onOpen();
		expect(h.live.size).toBe(0);
		expect(view.getState()).toMatchObject({ currentPath: "a/b", backPaths: ["x"] });

		plugin.controller = {} as never;
		plugin.model = {} as never;
		plugin.treeRoot = { getSortedTree: () => ({}) } as never;
		plugin.getTreeStatus = () => "ready";
		await view.renderIfNotMounted();

		expect(h.live.size).toBe(1);
		expect(view.getState()).toMatchObject({ currentPath: "a/b", backPaths: ["x"] });
	});

	it("renderIfNotMounted mounts once the services exist, and replaces the loading message", async () => {
		const { view, plugin } = notReady("building");
		await view.onOpen();
		plugin.controller = {} as never;
		plugin.model = {} as never;
		plugin.treeRoot = { getSortedTree: () => ({}) } as never;
		plugin.getTreeStatus = () => "ready";

		await view.renderIfNotMounted();

		expect(h.live.size).toBe(1);
		expect(h.log.filter((l) => l.startsWith("mount"))).toHaveLength(1);
	});

	it("renderIfNotMounted does nothing when a component is already mounted", async () => {
		const { view } = makeView();
		await view.onOpen();
		const before = [...h.log];

		await view.renderIfNotMounted();

		expect(h.log).toEqual(before);
		expect(h.live.size).toBe(1);
	});

	it("renderIfNotMounted on a view that was closed mounts nothing", async () => {
		const { view } = notReady("building");
		await view.onOpen();
		await view.onClose();
		const { plugin } = {
			plugin: (view as unknown as { plugin: Record<string, unknown> }).plugin,
		};
		plugin.controller = {};
		plugin.model = {};
		plugin.treeRoot = { getSortedTree: () => ({}) };
		plugin.getTreeStatus = () => "ready";

		await view.renderIfNotMounted();

		expect(h.live.size).toBe(0);
	});

	it("two tree-ready calls in a row mount one component", async () => {
		const { view, plugin } = notReady("building");
		await view.onOpen();
		plugin.controller = {} as never;
		plugin.model = {} as never;
		plugin.treeRoot = { getSortedTree: () => ({}) } as never;
		plugin.getTreeStatus = () => "ready";

		await Promise.all([view.renderIfNotMounted(), view.renderIfNotMounted()]);

		expect(h.live.size).toBe(1);
		expect(h.maxLive).toBe(1);
		// mounted once, not mounted and then replaced
		expect(h.log.filter((l) => l.startsWith("mount"))).toHaveLength(1);
	});
});
