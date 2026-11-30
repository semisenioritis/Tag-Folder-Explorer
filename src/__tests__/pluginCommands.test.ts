import { Notice } from "obsidian";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A3-03: command, ribbon and startup callbacks handle their promises. A failure reaches the user as
// a Notice instead of an unhandled rejection, and revealLeaf is awaited. Vitest fails a run on an
// unhandled rejection, so these tests also prove none is left behind.

const h = vi.hoisted(() => ({
	shift: vi.fn<(app: unknown, file: unknown) => Promise<boolean>>(),
	createTree: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}));

vi.mock("svelte", () => ({ mount: () => ({}), unmount: () => Promise.resolve() }));
vi.mock("../svelte-components/TagExplorer.svelte", () => ({ default: {} }));
vi.mock("../TreeRoot", () => ({ TreeRoot: { create: (...a: unknown[]) => h.createTree(...a) } }));
vi.mock("../fileEditor", async (importOriginal) => ({
	...(await importOriginal<typeof import("../fileEditor")>()),
	shiftTagsFromBodyToMetadata: (app: unknown, file: unknown) => h.shift(app, file),
}));

import TagFolderPlugin from "../main";
import { EventListener } from "../eventlistener";

/** The mock Notice records what was shown; the real obsidian types do not know about that. */
const notices = () => Notice as unknown as { shown: string[]; reset(): void };

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

interface Deferred {
	promise: Promise<void>;
	resolve(): void;
	reject(error: unknown): void;
}
function deferredValue<T>() {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((res) => {
		resolve = res;
	});
	return { promise, resolve };
}

function deferred(): Deferred {
	let resolve!: () => void;
	let reject!: (error: unknown) => void;
	const promise = new Promise<void>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

function makeEnv() {
	let layoutReady: (() => unknown) | undefined;
	const leaf = { setViewState: vi.fn((_state: unknown) => Promise.resolve()) };
	const mainDocument = { body: { classList: { toggle: vi.fn(), remove: vi.fn() } } };
	const workspace = {
		// the main window's document, and no popout windows
		containerEl: { ownerDocument: mainDocument },
		iterateAllLeaves: vi.fn(),
		on: vi.fn((_name: string, _cb: unknown) => ({})),
		onLayoutReady: (cb: () => unknown) => {
			layoutReady = cb;
		},
		getActiveFile: vi.fn((): unknown => null),
		getLeaf: vi.fn(() => leaf),
		revealLeaf: vi.fn((_leaf: unknown): Promise<void> => Promise.resolve()),
	};
	const offref = vi.fn();
	const app = {
		workspace,
		metadataCache: {
			resolvedLinks: {},
			on: vi.fn((_name: string, _cb: unknown) => ({ ref: true })),
			offref,
		},
		vault: { on: vi.fn((_name: string, _cb: unknown) => ({})) },
	};
	const plugin = new TagFolderPlugin(app as never, {} as never);
	const command = (id: string) => {
		const c = (
			plugin as unknown as { commands: Array<{ id: string; callback?: () => unknown }> }
		).commands.find((x) => x.id === id);
		if (!c?.callback) throw new Error(`command ${id} not registered`);
		return c.callback;
	};
	const ribbon = () =>
		(plugin as unknown as { ribbon: Array<{ callback: () => unknown }> }).ribbon[0].callback;
	return {
		app,
		plugin,
		leaf,
		workspace,
		offref,
		command,
		ribbon,
		layoutReady: () => layoutReady!(),
	};
}

beforeEach(() => {
	notices().reset();
	h.shift.mockReset();
	h.createTree.mockReset();
	h.createTree.mockResolvedValue({
		getTreeVersion: () => 1,
		getSortedTree: () => ({}),
		getSkipFolderPath: () => [],
	});
});
afterEach(() => {
	vi.unstubAllGlobals();
});

describe("command: pull tags from body into metadata", () => {
	it("tells the user to open a note when there is no active file", async () => {
		const env = makeEnv();
		await env.plugin.onload();

		await env.command("pull-tags-into-frontmatter")();

		expect(notices().shown).toEqual(["Open a note first."]);
		expect(h.shift).not.toHaveBeenCalled();
	});

	it("shows nothing when the tags were moved", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		const file = { path: "a.md" };
		env.workspace.getActiveFile.mockReturnValue(file);
		h.shift.mockResolvedValue(true);

		await env.command("pull-tags-into-frontmatter")();

		expect(h.shift).toHaveBeenCalledWith(env.app, file);
		expect(notices().shown).toEqual([]);
	});

	it("shows a notice when the move reports failure (it returns false instead of throwing)", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		env.workspace.getActiveFile.mockReturnValue({ path: "a.md" });
		h.shift.mockResolvedValue(false);

		await env.command("pull-tags-into-frontmatter")();

		expect(notices().shown).toEqual(["Could not move tags into properties."]);
	});

	it("shows a notice instead of an unhandled rejection when the move throws", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		env.workspace.getActiveFile.mockReturnValue({ path: "a.md" });
		h.shift.mockRejectedValue(new Error("boom"));

		await expect(env.command("pull-tags-into-frontmatter")()).resolves.toBeUndefined();

		expect(notices().shown).toEqual(["Could not move tags into properties."]);
	});
});

describe("opening the explorer", () => {
	it("activateTagExplorerView waits for revealLeaf", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		const reveal = deferred();
		env.workspace.revealLeaf.mockReturnValue(reveal.promise);

		let done = false;
		const opening = env.plugin.activateTagExplorerView().then(() => (done = true));
		await flush();
		expect(env.workspace.revealLeaf).toHaveBeenCalledWith(env.leaf);
		expect(done).toBe(false);

		reveal.resolve();
		await opening;
		expect(done).toBe(true);
		expect(env.leaf.setViewState).toHaveBeenCalledWith({
			type: "tag-explorer-view",
			active: true,
		});
	});

	it.each([
		["the command", (e: ReturnType<typeof makeEnv>) => e.command("launch-tag-file-explorer")],
		["the ribbon icon", (e: ReturnType<typeof makeEnv>) => e.ribbon()],
	])("%s shows a notice when opening fails, with no unhandled rejection", async (_n, pick) => {
		const env = makeEnv();
		await env.plugin.onload();
		env.leaf.setViewState.mockRejectedValue(new Error("no view"));

		pick(env)();
		await flush();

		expect(notices().shown).toEqual(["Could not open the tag explorer."]);
	});

	it("a revealLeaf failure also reaches the user", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		env.workspace.revealLeaf.mockRejectedValue(new Error("reveal failed"));

		env.command("launch-tag-file-explorer")();
		await flush();

		expect(notices().shown).toEqual(["Could not open the tag explorer."]);
	});

	it("shows nothing when opening works", async () => {
		const env = makeEnv();
		await env.plugin.onload();

		env.command("launch-tag-file-explorer")();
		await flush();

		expect(notices().shown).toEqual([]);
		expect(env.leaf.setViewState).toHaveBeenCalledTimes(1);
	});
});

describe("building the tag tree at startup", () => {
	it("sets up the services and shows nothing when it works", async () => {
		const env = makeEnv();
		await env.plugin.onload();

		await env.layoutReady();

		expect(env.plugin.treeRoot).not.toBeNull();
		expect(env.plugin.controller).not.toBeNull();
		expect(env.plugin.model).not.toBeNull();
		expect(notices().shown).toEqual([]);
	});

	it("shows one notice and leaves the services empty when it fails, without rejecting", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		h.createTree.mockRejectedValue(new Error("vault unreadable"));

		await expect(env.layoutReady()).resolves.toBeUndefined();

		expect(notices().shown).toEqual(["Tag folder explorer could not build the tag tree."]);
		expect(env.plugin.treeRoot).toBeNull();
		expect(env.plugin.controller).toBeNull();
		expect(env.plugin.model).toBeNull();
	});

	it("builds once at layout ready, without waiting for the metadata cache and without a 'resolved' listener", async () => {
		// A4-03: `resolvedLinks` is always an object, so the old "wait for resolved" branch could
		// never run. The build does not need to wait either: a note without a cache entry is read
		// from disk (A4-02). The `resolved` event also fires after every later edit, so a listener
		// for it would rebuild the tree again and again.
		const env = makeEnv();
		await env.plugin.onload();
		await env.layoutReady();
		expect(h.createTree).toHaveBeenCalledTimes(1);
		expect(env.plugin.treeRoot).not.toBeNull();
		const events = env.app.metadataCache.on.mock.calls.map((c) => c[0]);
		expect(events).not.toContain("resolved");
		expect(env.offref).not.toHaveBeenCalled();
	});

	it("listens for file changes before the tree is built, so nothing that changes meanwhile is missed (A4-04)", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		const building = deferredValue<unknown>();
		h.createTree.mockReturnValue(building.promise);

		const startup = env.layoutReady();
		await flush();

		// the build is still running, and the listener is already subscribed
		expect(env.plugin.getTreeStatus()).toBe("building");
		expect(env.app.vault.on.mock.calls.map((c) => c[0]).sort()).toEqual([
			"create",
			"delete",
			"modify",
			"rename",
		]);
		expect(env.app.metadataCache.on.mock.calls.map((c) => c[0])).toEqual(["changed"]);

		building.resolve({
			getTreeVersion: () => 1,
			getSortedTree: () => ({}),
			getSkipFolderPath: () => [],
		});
		await startup;
		expect(env.plugin.getTreeStatus()).toBe("ready");
	});

	it("subscribes once, however the build ends up", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		await env.layoutReady();

		expect(env.app.vault.on).toHaveBeenCalledTimes(4);
		expect(env.app.metadataCache.on).toHaveBeenCalledTimes(1);
	});

	it("stops the listener when the build fails, so no timer or held event is left", async () => {
		const dispose = vi.spyOn(EventListener.prototype, "dispose");
		const env = makeEnv();
		await env.plugin.onload();
		h.createTree.mockRejectedValue(new Error("vault unreadable"));

		await env.layoutReady();

		expect(dispose).toHaveBeenCalledTimes(1);
		dispose.mockRestore();
	});

	it("stops the listener when the plugin unloads", async () => {
		const dispose = vi.spyOn(EventListener.prototype, "dispose");
		const env = makeEnv();
		await env.plugin.onload();
		await env.layoutReady();
		expect(dispose).not.toHaveBeenCalled();

		env.plugin.onunload();

		expect(dispose).toHaveBeenCalledTimes(1);
		dispose.mockRestore();
	});

	it("unloading before the tree was built does not fail", async () => {
		const env = makeEnv();
		await env.plugin.onload();

		expect(() => env.plugin.onunload()).not.toThrow();
	});

	it("reports the build status: building, then ready", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		expect(env.plugin.getTreeStatus()).toBe("building");
		await env.layoutReady();
		expect(env.plugin.getTreeStatus()).toBe("ready");
	});

	it("reports the status failed when the build fails", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		h.createTree.mockRejectedValue(new Error("vault unreadable"));
		await env.layoutReady();
		expect(env.plugin.getTreeStatus()).toBe("failed");
	});

	it("tells every open view when the build ends, so a view opened early can render", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		const early = { renderIfNotMounted: vi.fn(() => Promise.resolve()) };
		const second = { renderIfNotMounted: vi.fn(() => Promise.resolve()) };
		env.plugin.addViewInstance(early as never);
		env.plugin.addViewInstance(second as never);
		await env.layoutReady();
		expect(early.renderIfNotMounted).toHaveBeenCalledTimes(1);
		expect(second.renderIfNotMounted).toHaveBeenCalledTimes(1);
	});

	it("tells the open views also when the build fails, so they can show that", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		const view = { renderIfNotMounted: vi.fn(() => Promise.resolve()) };
		env.plugin.addViewInstance(view as never);
		h.createTree.mockRejectedValue(new Error("vault unreadable"));
		await env.layoutReady();
		expect(view.renderIfNotMounted).toHaveBeenCalledTimes(1);
	});

	it("a view that fails to render does not break the build or the other views", async () => {
		const env = makeEnv();
		await env.plugin.onload();
		const broken = {
			renderIfNotMounted: vi.fn(() => Promise.reject(new Error("render failed"))),
		};
		const fine = { renderIfNotMounted: vi.fn(() => Promise.resolve()) };
		env.plugin.addViewInstance(broken as never);
		env.plugin.addViewInstance(fine as never);
		await expect(env.layoutReady()).resolves.toBeUndefined();
		expect(fine.renderIfNotMounted).toHaveBeenCalledTimes(1);
		expect(env.plugin.getTreeStatus()).toBe("ready");
	});
});
