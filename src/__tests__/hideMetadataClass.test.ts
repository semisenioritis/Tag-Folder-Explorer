import { beforeEach, describe, expect, it, vi } from "vitest";
import { openDocuments } from "../utils/windowDocuments";

vi.mock("svelte", () => ({ mount: () => ({}), unmount: () => Promise.resolve() }));
vi.mock("../svelte-components/TagExplorer.svelte", () => ({ default: {} }));

import TagFolderPlugin from "../main";

// A4-06: the class that hides the plugin's own properties in the properties panel must be on the
// body of every window, because the CSS selector starts with `body.`. A note opened in a popout
// window is in a different document, so a class on the main window's body does not reach it.

const CLASS = "tag-folder-hide-metadata";

/** A document with just enough of a body to hold classes. */
function makeDoc(name: string) {
	const classes = new Set<string>();
	return {
		name,
		classes,
		body: {
			classList: {
				add: (c: string) => void classes.add(c),
				remove: (c: string) => void classes.delete(c),
				toggle: (c: string, force?: boolean) => {
					const on = force ?? !classes.has(c);
					if (on) classes.add(c);
					else classes.delete(c);
					return on;
				},
				contains: (c: string) => classes.has(c),
			},
		},
	};
}

type FakeDoc = ReturnType<typeof makeDoc>;

function makeWorkspace(main: FakeDoc, popouts: FakeDoc[]) {
	const handlers = new Map<string, (...args: unknown[]) => void>();
	return {
		containerEl: { ownerDocument: main },
		iterateAllLeaves: (callback: (leaf: unknown) => void) => {
			callback({ view: { containerEl: { ownerDocument: main } } });
			for (const doc of popouts) callback({ view: { containerEl: { ownerDocument: doc } } });
		},
		on: vi.fn((name: string, cb: (...args: unknown[]) => void) => {
			handlers.set(name, cb);
			return { name };
		}),
		onLayoutReady: () => undefined,
		getActiveFile: () => null,
		/** A popout window opens: Obsidian passes the workspace window and the browser window. */
		openWindow: (doc: FakeDoc) => handlers.get("window-open")!({}, { document: doc }),
	};
}

describe("openDocuments", () => {
	it("is the main document and the document of every popout, each once", () => {
		const main = makeDoc("main");
		const popA = makeDoc("a");
		const popB = makeDoc("b");
		const workspace = makeWorkspace(main, [popA, popB, popA]);

		const docs = openDocuments(workspace as never);

		expect([...docs].map((d) => (d as unknown as FakeDoc).name).sort()).toEqual([
			"a",
			"b",
			"main",
		]);
	});

	it("is the main document alone when nothing is popped out", () => {
		const main = makeDoc("main");

		const docs = openDocuments(makeWorkspace(main, []) as never);

		expect(docs.size).toBe(1);
	});

	it("includes the main document even when no leaf is open", () => {
		const main = makeDoc("main");
		const workspace = {
			containerEl: { ownerDocument: main },
			iterateAllLeaves: () => undefined,
		};

		expect([...openDocuments(workspace as never)]).toEqual([main]);
	});
});

function makePlugin(options: { showObsMetaData?: boolean; popouts?: FakeDoc[] } = {}) {
	const main = makeDoc("main");
	const popouts = options.popouts ?? [];
	const workspace = makeWorkspace(main, popouts);
	const app = {
		workspace,
		metadataCache: { on: vi.fn(() => ({})) },
		vault: { on: vi.fn(() => ({})) },
	};
	const plugin = new TagFolderPlugin(app as never, {} as never);
	(plugin as unknown as { data: unknown }).data = {
		showObsMetaData: options.showObsMetaData ?? false,
	};
	return { plugin, main, popouts, workspace };
}

describe("the hide-metadata class on every window", () => {
	beforeEach(() => {
		vi.stubGlobal("activeDocument", undefined);
	});

	it("is added to the main window and to each popout when the plugin loads", async () => {
		const pop = makeDoc("pop");
		const { plugin, main } = makePlugin({ popouts: [pop] });

		await plugin.onload();

		expect(main.classes.has(CLASS)).toBe(true);
		expect(pop.classes.has(CLASS)).toBe(true);
	});

	it("is not added when the setting shows Obsidian's metadata, and is removed if it was there", async () => {
		const pop = makeDoc("pop");
		const { plugin, main } = makePlugin({ showObsMetaData: true, popouts: [pop] });
		main.classes.add(CLASS);
		pop.classes.add(CLASS);

		await plugin.onload();

		expect(main.classes.has(CLASS)).toBe(false);
		expect(pop.classes.has(CLASS)).toBe(false);
	});

	it("follows the setting in every window when it changes", async () => {
		const pop = makeDoc("pop");
		const { plugin, main } = makePlugin({ popouts: [pop] });
		await plugin.onload();

		plugin.settings.showObsMetaData = true;
		await plugin.saveSettings();
		expect([main.classes.has(CLASS), pop.classes.has(CLASS)]).toEqual([false, false]);

		plugin.settings.showObsMetaData = false;
		await plugin.saveSettings();
		expect([main.classes.has(CLASS), pop.classes.has(CLASS)]).toEqual([true, true]);
	});

	it("is added to a popout that opens later", async () => {
		const { plugin, workspace } = makePlugin();
		await plugin.onload();
		const late = makeDoc("late");

		workspace.openWindow(late);

		expect(late.classes.has(CLASS)).toBe(true);
	});

	it("is not added to a popout that opens later while the setting shows Obsidian's metadata", async () => {
		const { plugin, workspace } = makePlugin({ showObsMetaData: true });
		await plugin.onload();
		const late = makeDoc("late");

		workspace.openWindow(late);

		expect(late.classes.has(CLASS)).toBe(false);
	});

	it("a popout that opens after the setting changed gets the new value", async () => {
		const { plugin, workspace } = makePlugin();
		await plugin.onload();
		plugin.settings.showObsMetaData = true;
		await plugin.saveSettings();
		const late = makeDoc("late");

		workspace.openWindow(late);

		expect(late.classes.has(CLASS)).toBe(false);
	});

	it("listens for new windows through the plugin, so Obsidian removes the listener on unload", async () => {
		const { plugin, workspace } = makePlugin();
		const registered = vi.spyOn(plugin, "registerEvent");

		await plugin.onload();

		expect(workspace.on).toHaveBeenCalledWith("window-open", expect.any(Function));
		expect(registered).toHaveBeenCalled();
	});

	it("is removed from every window when the plugin unloads", async () => {
		const pop = makeDoc("pop");
		const { plugin, main } = makePlugin({ popouts: [pop] });
		await plugin.onload();
		expect(pop.classes.has(CLASS)).toBe(true);

		plugin.onunload();

		expect(main.classes.has(CLASS)).toBe(false);
		expect(pop.classes.has(CLASS)).toBe(false);
	});

	it("is removed from a popout that opened after the load, too", async () => {
		const { plugin, workspace } = makePlugin();
		await plugin.onload();
		const late = makeDoc("late");
		workspace.openWindow(late);
		// Obsidian lists the new window's leaves from now on
		const original = workspace.iterateAllLeaves;
		workspace.iterateAllLeaves = (cb) => {
			original(cb);
			cb({ view: { containerEl: { ownerDocument: late } } });
		};

		plugin.onunload();

		expect(late.classes.has(CLASS)).toBe(false);
	});
});
