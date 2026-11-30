import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventListener, SYNC_DEBOUNCE_MS } from "../eventlistener";
import { Orchestrator } from "../orchestrator";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { createFakeVault, type FakeNote, type FakeVault } from "./helpers/fakeVault";

// A4-04, end to end: the real listener, orchestrator and tree over the fake vault. Only the events
// are driven by hand, the way Obsidian would send them.

const settings: TagFolderPluginSettings = {
	folderPathsToSkip: "",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

type Handler = (...args: unknown[]) => unknown;

let vault: FakeVault | undefined;

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("window", globalThis);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vault?.dispose();
	vault = undefined;
});

/** Starts the listener (before the build, as the plugin does) and gives back what a test needs. */
function start(notes: Record<string, FakeNote>) {
	vault = createFakeVault(notes);
	const handlers = new Map<string, Handler>();
	const fake = vault.app as unknown as {
		vault: { on: (name: string, cb: Handler) => unknown };
		metadataCache: { on: (name: string, cb: Handler) => unknown };
	};
	fake.vault.on = (name, cb) => (handlers.set(`vault:${name}`, cb), {});
	fake.metadataCache.on = (name, cb) => (handlers.set(`cache:${name}`, cb), {});

	const listener = new EventListener({ app: vault.app, registerEvent: () => undefined } as never);
	listener.registerListeners();

	let busy = false;
	let broadcasts = 0;
	const plugin = {
		getTagExplorerInconsistentStateFlag: () => busy,
		setTagExplorerInconsistentStateFlag: (v: boolean) => {
			busy = v;
		},
		broadcastTreeUpdate: () => {
			broadcasts++;
		},
	};

	return {
		v: vault,
		listener,
		broadcasts: () => broadcasts,
		/** The build, then the attach, as `initializeTree` does it. */
		async build(duringBuild?: () => void) {
			const tree = await TreeRoot.create(vault!.app, settings);
			duringBuild?.();
			const orchestrator = new Orchestrator(vault!.app, tree, plugin as never);
			listener.attach(orchestrator);
			return { tree, orchestrator };
		},
		changed: (path: string) => handlers.get("cache:changed")!(vault!.files.get(path), "", {}),
		modify: (path: string) => handlers.get("vault:modify")!(vault!.files.get(path)),
		remove: (file: unknown) => handlers.get("vault:delete")!(file),
	};
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("a note edited while Obsidian was closed (the stale cache entry of A4-03)", () => {
	it("is corrected by the changed event Obsidian sends when it re-indexes it, even during the build", async () => {
		const t = start({
			"n.md": { frontmatter: { tags: ["old"] } },
			"other.md": { frontmatter: { tags: ["same"] } },
		});
		// Obsidian's stored entry is from before the edit, the file on disk is current
		t.v.staleCache();
		t.v.frontmatter.set("n.md", { tags: ["new"] });

		// the tree is built from the stale entry; the note is re-indexed while the build runs
		const { tree } = await t.build(() => t.changed("n.md"));
		expect(tree.getAllInstancesOfFile("n", "n.md")).toEqual(["old"]);

		await wait(SYNC_DEBOUNCE_MS);

		expect(tree.getAllInstancesOfFile("n", "n.md")).toEqual(["new"]);
		expect(tree.getAllInstancesOfFile("other", "other.md")).toEqual(["same"]);
	});

	it("is also corrected when the changed event comes after the build", async () => {
		const t = start({ "n.md": { frontmatter: { tags: ["old"] } } });
		t.v.staleCache();
		t.v.frontmatter.set("n.md", { tags: ["new"] });
		const { tree } = await t.build();

		t.changed("n.md");
		await wait(SYNC_DEBOUNCE_MS);

		expect(tree.getAllInstancesOfFile("n", "n.md")).toEqual(["new"]);
	});
});

describe("typing in a note", () => {
	it("a burst of saves updates the tree once, with the final tags, after the quiet period", async () => {
		const t = start({ "n.md": { frontmatter: { tags: ["a"] } } });
		const { tree } = await t.build();
		const version = tree.getTreeVersion();

		for (const tags of [
			["a", "b"],
			["a", "b", "c"],
			["a", "b", "c", "d"],
		]) {
			t.v.frontmatter.set("n.md", { tags });
			t.modify("n.md");
			t.changed("n.md");
			await wait(150);
		}
		// still inside the quiet period of the last save: nothing happened to the tree yet
		expect(tree.getAllInstancesOfFile("n", "n.md")).toEqual(["a"]);
		expect(t.broadcasts()).toBe(0);

		await wait(SYNC_DEBOUNCE_MS);

		expect(tree.getAllInstancesOfFile("n", "n.md").sort()).toEqual(["a", "b", "c", "d"]);
		expect(t.broadcasts()).toBe(1);
		expect(tree.getTreeVersion()).toBe(version + 1);
	});

	it("an external tag edit shows up after the quiet period, not before", async () => {
		const t = start({ "n.md": { frontmatter: { tags: ["a"] } } });
		const { tree } = await t.build();
		t.v.frontmatter.set("n.md", { tags: ["a", "b"] });

		t.modify("n.md");
		await wait(SYNC_DEBOUNCE_MS - 1);
		expect(tree.getNode("b")).toBeNull();

		await wait(1);
		expect(tree.getAllInstancesOfFile("n", "n.md").sort()).toEqual(["a", "b"]);
	});
});

describe("many notes changing together", () => {
	it("one pass over the notes and one update of the views", async () => {
		const notes: Record<string, FakeNote> = {};
		for (let i = 0; i < 25; i++) notes[`n${i}.md`] = { frontmatter: { tags: ["before"] } };
		const t = start(notes);
		const { tree } = await t.build();
		const version = tree.getTreeVersion();

		for (let i = 0; i < 25; i++) {
			t.v.frontmatter.set(`n${i}.md`, { tags: ["after"] });
			t.changed(`n${i}.md`);
		}
		await wait(SYNC_DEBOUNCE_MS);

		expect(tree.getNode("after")!.getFiles().size).toBe(25);
		expect(tree.getNode("before")!.getFiles().size).toBe(0);
		expect(t.broadcasts()).toBe(1);
		expect(tree.getTreeVersion()).toBe(version + 1);
	});
});

describe("the echo of the plugin's own write", () => {
	it("does not change the tree: a pin written by the plugin comes back as a modify of the same tags", async () => {
		const t = start({ "n.md": { frontmatter: { tags: ["work"] } } });
		const { tree, orchestrator } = await t.build();

		await orchestrator.addPinnedToFile("n.md", "work");
		const before = JSON.stringify(tree.getSortedTree(true));
		// Obsidian reports the write we just made
		t.modify("n.md");
		t.changed("n.md");
		await wait(SYNC_DEBOUNCE_MS);

		expect(JSON.stringify(tree.getSortedTree(true))).toBe(before);
		expect(tree.getAllInstancesOfFile("n", "n.md")).toEqual(["work"]);
	});

	it("is still dropped while a plugin operation runs (the replay queue comes in B1)", async () => {
		const t = start({ "n.md": { frontmatter: { tags: ["a"] } } });
		const { tree } = await t.build();
		// an orchestrator whose plugin reports that an operation is running
		const orchestrator = new Orchestrator(t.v.app, tree, {
			getTagExplorerInconsistentStateFlag: () => true,
			setTagExplorerInconsistentStateFlag: () => undefined,
			broadcastTreeUpdate: () => undefined,
		} as never);
		const version = tree.getTreeVersion();
		t.v.frontmatter.set("n.md", { tags: ["b"] });

		await orchestrator.batchTreeUpdates(async () => {
			await orchestrator.syncExternalFileModify(t.v.files.get("n.md")!);
		});

		expect(tree.getAllInstancesOfFile("n", "n.md")).toEqual(["a"]);
		expect(tree.getTreeVersion()).toBe(version);
	});
});

describe("a note that goes away while its change waits", () => {
	it("is removed and not added back by the change that was waiting", async () => {
		const t = start({ "n.md": { frontmatter: { tags: ["a"] } } });
		const { tree } = await t.build();
		const file = t.v.files.get("n.md")!;
		t.modify("n.md");

		// Obsidian removes the note and reports the delete before the quiet period ends
		t.v.files.delete("n.md");
		t.remove(file);
		await wait(SYNC_DEBOUNCE_MS);

		expect(tree.getFilePathMap().has("n.md")).toBe(false);
		expect(tree.getAllInstancesOfFile("n", "n.md")).toEqual([]);
		expect([...tree.getUntaggedFiles()]).toHaveLength(0);
	});
});

describe("unloading", () => {
	it("leaves no timer behind, even with changes waiting", async () => {
		const t = start({ "n.md": { frontmatter: { tags: ["a"] } } });
		await t.build();
		t.modify("n.md");
		expect(vi.getTimerCount()).toBe(1);

		t.listener.dispose();

		expect(vi.getTimerCount()).toBe(0);
	});
});
