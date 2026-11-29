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
		controller: null,
		model: null,
		treeRoot: null,
		getTreeVersion: () => 0,
		addViewInstance: vi.fn(),
		removeViewInstance: vi.fn(),
	};
	const leaf = {
		app: {
			workspace: { on: () => ({}), requestSaveLayout: () => undefined },
		},
	};
	const view = new TagExplorerView(leaf as never, plugin as never);
	(view as unknown as { contentEl: unknown }).contentEl = { empty: () => h.log.push("empty") };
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
