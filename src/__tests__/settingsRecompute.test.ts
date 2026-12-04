import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Notice } from "obsidian";
import { EXCLUSION_UPDATE_DELAY_MS } from "../constants";
import { Orchestrator } from "../orchestrator";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { BUSY_ERROR } from "../types/result";
import { createFakeVault, type FakeNote, type FakeVault } from "./helpers/fakeVault";

vi.mock("svelte", () => ({ mount: () => ({}), unmount: () => Promise.resolve() }));
vi.mock("../svelte-components/TagExplorer.svelte", () => ({ default: {} }));

import TagFolderPlugin from "../main";

// A4-08: a change of "Folders to skip in tree" takes effect without a reload. The text area saves
// on every keystroke, so the tree is rebuilt once the typing has paused, and only when the list of
// folders really changed. The rebuild takes the shared flag, so no action runs against a tree that
// is half built.

const notices = () => Notice as unknown as { shown: string[]; reset(): void };

const notes: Record<string, FakeNote> = {
	"Projects/p.md": { frontmatter: { tags: ["a"] } },
	"Excluded/e.md": { frontmatter: { tags: ["secret"] } },
	"Archive/o.md": { frontmatter: { tags: ["old"] } },
	"root.md": {},
};

let vault: FakeVault | undefined;

beforeEach(() => {
	notices().reset();
	vi.useFakeTimers();
	vi.stubGlobal("window", globalThis);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vault?.dispose();
	vault = undefined;
});

/** A plugin on a fake vault, with the real tree. `build` false leaves the build to the test. */
async function start(options: { skip?: string; build?: boolean } = {}) {
	vault = createFakeVault(notes);
	let layoutReady: (() => unknown) | undefined;
	const doc = { body: { classList: { toggle: () => true, remove: () => undefined } } };
	const app = vault.app as unknown as Record<string, Record<string, unknown>>;
	app.workspace = {
		containerEl: { ownerDocument: doc },
		iterateAllLeaves: () => undefined,
		on: () => ({}),
		onLayoutReady: (cb: () => unknown) => {
			layoutReady = cb;
		},
	};
	app.vault.on = () => ({});
	app.metadataCache.on = () => ({});

	const plugin = new TagFolderPlugin(vault.app, {} as never);
	(plugin as unknown as { data: unknown }).data = { folderPathsToSkip: options.skip ?? "" };
	await plugin.onload();
	const broadcast = vi.spyOn(plugin, "broadcastTreeUpdate");
	if (options.build !== false) await layoutReady!();

	return {
		v: vault,
		plugin,
		broadcast,
		build: () => layoutReady!(),
		tree: () => plugin.treeRoot!,
		/** What the user does: types in the text area, which saves on every change. */
		type: async (text: string) => {
			plugin.settings.folderPathsToSkip = text;
			await plugin.saveSettings();
		},
		inTree: (path: string) => plugin.treeRoot!.fileLeafRetriever(path) !== null,
		wait: (ms: number) => vi.advanceTimersByTimeAsync(ms),
	};
}

describe("a changed setting reaches the tree without a reload", () => {
	it("the tree is rebuilt after the typing pauses, and the views are told once", async () => {
		const t = await start();
		expect(t.inTree("Excluded/e.md")).toBe(true);
		const version = t.tree().getTreeVersion();

		await t.type("Excluded");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS - 1);
		expect(t.inTree("Excluded/e.md")).toBe(true);
		expect(t.broadcast).not.toHaveBeenCalled();

		await t.wait(1);
		expect(t.inTree("Excluded/e.md")).toBe(false);
		expect(t.inTree("Projects/p.md")).toBe(true);
		// the tag folder stays as an empty folder, because its metadata file is still there
		expect(t.tree().getNode("secret")?.getFiles().size ?? 0).toBe(0);
		expect(t.tree().getTreeVersion()).toBeGreaterThan(version);
		expect(t.broadcast).toHaveBeenCalledTimes(1);
	});

	it("removing an entry brings the folder back", async () => {
		const t = await start({ skip: "Excluded" });
		expect(t.inTree("Excluded/e.md")).toBe(false);

		await t.type("");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);

		expect(t.inTree("Excluded/e.md")).toBe(true);
		expect(t.tree().getNode("secret")).not.toBeNull();
	});

	it("typing a path letter by letter rebuilds once, with the final text", async () => {
		const t = await start();
		const recompute = vi.spyOn(t.tree(), "recomputeTree");

		for (const text of ["E", "Ex", "Exc", "Excl", "Exclu", "Excluded"]) {
			await t.type(text);
			await t.wait(200);
		}
		expect(recompute).not.toHaveBeenCalled();
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);

		expect(recompute).toHaveBeenCalledTimes(1);
		expect(t.tree().getSkipFolderPath()).toEqual(["Excluded"]);
	});

	it("text that is changed and then changed back before the pause does not rebuild", async () => {
		const t = await start();
		const recompute = vi.spyOn(t.tree(), "recomputeTree");

		await t.type("Excluded");
		await t.wait(300);
		await t.type("");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS * 2);

		expect(recompute).not.toHaveBeenCalled();
		expect(vi.getTimerCount()).toBe(0);
	});

	it("a new line, spaces or Windows line breaks that leave the same folders do not rebuild", async () => {
		const t = await start({ skip: "Excluded" });
		const recompute = vi.spyOn(t.tree(), "recomputeTree");

		for (const text of [
			"Excluded\n",
			"  Excluded  ",
			"/Excluded/",
			"Excluded\r\n\r\n",
			"Excluded\nExcluded",
		]) {
			await t.type(text);
		}
		await t.wait(EXCLUSION_UPDATE_DELAY_MS * 2);

		expect(recompute).not.toHaveBeenCalled();
		expect(vi.getTimerCount()).toBe(0);
	});

	it("another setting does not rebuild the tree", async () => {
		const t = await start();
		const recompute = vi.spyOn(t.tree(), "recomputeTree");

		t.plugin.settings.debugLogging = true;
		t.plugin.settings.fieldsToSkip = "tags";
		t.plugin.settings.showObsMetaData = true;
		await t.plugin.saveSettings();
		await t.wait(EXCLUSION_UPDATE_DELAY_MS * 2);

		expect(recompute).not.toHaveBeenCalled();
		expect(vi.getTimerCount()).toBe(0);
	});

	it("a rebuild reads every note again, so it also picks up notes that changed meanwhile", async () => {
		const t = await start();
		t.v.frontmatter.set("Projects/p.md", { tags: ["changed"] });

		await t.type("Excluded");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);

		expect(t.tree().getAllInstancesOfFile("p", "Projects/p.md")).toEqual(["changed"]);
	});
});

describe("the rebuild and the shared flag", () => {
	it("takes the flag for the rebuild and gives it back", async () => {
		const t = await start();
		const seen: boolean[] = [];
		const original = t.tree().recomputeTree.bind(t.tree());
		vi.spyOn(t.tree(), "recomputeTree").mockImplementation(async (...args) => {
			seen.push(t.plugin.getTagExplorerInconsistentStateFlag());
			await original(...args);
		});

		await t.type("Excluded");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);

		expect(seen).toEqual([true]);
		expect(t.plugin.getTagExplorerInconsistentStateFlag()).toBe(false);
	});

	it("waits while another action runs and then rebuilds, without a notice", async () => {
		const t = await start();
		const recompute = vi.spyOn(t.tree(), "recomputeTree");
		t.plugin.setTagExplorerInconsistentStateFlag(true);

		await t.type("Excluded");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);
		expect(recompute).not.toHaveBeenCalled();
		await t.wait(EXCLUSION_UPDATE_DELAY_MS * 3);
		expect(recompute).not.toHaveBeenCalled();

		t.plugin.setTagExplorerInconsistentStateFlag(false);
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);

		expect(recompute).toHaveBeenCalledTimes(1);
		expect(t.inTree("Excluded/e.md")).toBe(false);
		expect(notices().shown).toEqual([]);
	});

	it("a failed rebuild shows one notice and gives the flag back", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
		const t = await start();
		vi.spyOn(t.tree(), "recomputeTree").mockRejectedValue(new Error("disk error"));

		await t.type("Excluded");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);

		expect(notices().shown).toEqual([
			"Could not update the tag tree after the folder setting changed.",
		]);
		expect(t.plugin.getTagExplorerInconsistentStateFlag()).toBe(false);
		expect(error).toHaveBeenCalled();
	});

	it("a failed rebuild is not repeated by itself", async () => {
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		const t = await start();
		const recompute = vi.spyOn(t.tree(), "recomputeTree").mockRejectedValue(new Error("x"));

		await t.type("Excluded");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS * 5);

		expect(recompute).toHaveBeenCalledTimes(1);
	});
});

describe("entries that are not folders", () => {
	it("one notice lists them after the rebuild", async () => {
		const t = await start();

		await t.type("Excluded\nNope\nAlso/Missing");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);

		expect(notices().shown).toEqual([
			"These folders to skip do not exist in the vault: Nope, Also/Missing.",
		]);
		// they are still saved and still applied, so a folder created later is skipped
		expect(t.tree().getSkipFolderPath().sort()).toEqual(["Also/Missing", "Excluded", "Nope"]);
	});

	it("no notice when every entry is a folder, however it was typed", async () => {
		const t = await start();

		await t.type("/Excluded/\nArchive\\");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);

		expect(notices().shown).toEqual([]);
	});

	it("a long list is cut to five names", async () => {
		const t = await start();

		await t.type("a1\na2\na3\na4\na5\na6\na7");
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);

		expect(notices().shown).toEqual([
			"These folders to skip do not exist in the vault: a1, a2, a3, a4, a5 and 2 more.",
		]);
	});

	it("no notice at startup for a setting that was saved earlier", async () => {
		await start({ skip: "Gone" });

		expect(notices().shown).toEqual([]);
	});
});

describe("before the tree exists, and when the plugin unloads", () => {
	it("saving a setting while the tree is not built yet does nothing and does not throw", async () => {
		const t = await start({ build: false });

		await t.type("Excluded");

		expect(vi.getTimerCount()).toBe(0);
	});

	it("a setting saved while the tree is being built is applied after the build", async () => {
		const t = await start({ build: false });
		const create = TreeRoot.create.bind(TreeRoot);
		vi.spyOn(TreeRoot, "create").mockImplementation(async (...args) => {
			const tree = await create(...args);
			// the user saves a new setting just before the build finishes
			await t.type("Excluded");
			return tree;
		});

		await t.build();
		expect(t.inTree("Excluded/e.md")).toBe(true);
		await t.wait(EXCLUSION_UPDATE_DELAY_MS);

		expect(t.inTree("Excluded/e.md")).toBe(false);
	});

	it("unloading with a change waiting leaves no timer and does not rebuild", async () => {
		const t = await start();
		const recompute = vi.spyOn(t.tree(), "recomputeTree");
		await t.type("Excluded");
		expect(vi.getTimerCount()).toBe(1);

		t.plugin.onunload();

		expect(vi.getTimerCount()).toBe(0);
		await t.wait(EXCLUSION_UPDATE_DELAY_MS * 3);
		expect(recompute).not.toHaveBeenCalled();
	});

	it("a failed build does not leave a change waiting", async () => {
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		const t = await start({ build: false });
		vi.spyOn(TreeRoot, "create").mockRejectedValue(new Error("vault unreadable"));

		await t.build();
		await t.type("Excluded");

		expect(vi.getTimerCount()).toBe(0);
	});
});

describe("Orchestrator.recomputeTreeFromSettings", () => {
	const settings: TagFolderPluginSettings = {
		folderPathsToSkip: "",
		showObsMetaData: false,
		fieldsToSkip: "",
		debugLogging: false,
	};

	async function setup() {
		vault = createFakeVault(notes);
		const tree = await TreeRoot.create(vault.app, settings);
		let flag = false;
		const flagWrites: boolean[] = [];
		let broadcasts = 0;
		const plugin = {
			getTagExplorerInconsistentStateFlag: () => flag,
			setTagExplorerInconsistentStateFlag: (v: boolean) => {
				flag = v;
				flagWrites.push(v);
			},
			broadcastTreeUpdate: () => {
				broadcasts++;
			},
			setRebuildState: () => undefined,
		};
		return {
			tree,
			orchestrator: new Orchestrator(vault.app, tree, plugin as never),
			flagWrites,
			broadcasts: () => broadcasts,
			setFlag: (v: boolean) => (flag = v),
		};
	}

	it("rebuilds with the settings it is given, tells the views once, and takes and releases the flag", async () => {
		const o = await setup();

		const result = await o.orchestrator.recomputeTreeFromSettings({
			...settings,
			folderPathsToSkip: "Excluded",
		});

		expect(result).toEqual({ success: true });
		expect(o.tree.fileLeafRetriever("Excluded/e.md")).toBeNull();
		expect(o.broadcasts()).toBe(1);
		expect(o.flagWrites).toEqual([true, false]);
	});

	it("is refused while another action runs, and does nothing", async () => {
		const o = await setup();
		o.setFlag(true);
		const recompute = vi.spyOn(o.tree, "recomputeTree");

		const result = await o.orchestrator.recomputeTreeFromSettings({
			...settings,
			folderPathsToSkip: "Excluded",
		});

		expect(result).toEqual({ success: false, error: BUSY_ERROR });
		expect(recompute).not.toHaveBeenCalled();
		expect(o.flagWrites).toEqual([]);
		expect(o.broadcasts()).toBe(0);
	});

	it("gives the flag back and reports the error when the rebuild fails", async () => {
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		const o = await setup();
		vi.spyOn(o.tree, "recomputeTree").mockRejectedValue(new Error("boom"));

		const result = await o.orchestrator.recomputeTreeFromSettings(settings);

		expect(result.success).toBe(false);
		expect(o.flagWrites).toEqual([true, false]);
		expect(o.broadcasts()).toBe(0);
	});

	it("an action that starts during the rebuild is refused", async () => {
		const o = await setup();
		let duringRebuild: unknown;
		const original = o.tree.recomputeTree.bind(o.tree);
		vi.spyOn(o.tree, "recomputeTree").mockImplementation(async (...args) => {
			duringRebuild = await o.orchestrator.addPinnedToFile("root.md", "x");
			await original(...args);
		});

		await o.orchestrator.recomputeTreeFromSettings(settings);

		expect(duringRebuild).toEqual({ success: false, error: BUSY_ERROR });
	});
});
