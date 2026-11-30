import { afterEach, describe, expect, it } from "vitest";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { Orchestrator } from "../orchestrator";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// A4-01: hardDeleteFile trashes the note through `fileManager.trashFile`, which follows the user's
// "Deleted files" setting, instead of `vault.trash(file, true)`, which always used the system
// trash. The fake vault has no `vault.trash`, so code that still calls it fails these tests.

const settings: TagFolderPluginSettings = {
	folderPathsToSkip: "",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

let vault: FakeVault | undefined;

afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

async function setup() {
	vault = createFakeVault({
		"n.md": { frontmatter: { tags: ["a", "b/c"] } },
		"other.md": { frontmatter: { tags: ["a"] } },
		"plain.md": {},
	});
	const tree = await TreeRoot.create(vault.app, settings);
	let flag = false;
	const writes: boolean[] = [];
	let broadcasts = 0;
	const plugin = {
		getTagExplorerInconsistentStateFlag: () => flag,
		setTagExplorerInconsistentStateFlag: (v: boolean) => {
			flag = v;
			writes.push(v);
		},
		broadcastTreeUpdate: () => {
			broadcasts++;
		},
	};
	const orchestrator = new Orchestrator(vault.app, tree, plugin as never);
	return { v: vault, tree, orchestrator, writes, broadcasts: () => broadcasts, flag: () => flag };
}

describe("hardDeleteFile", () => {
	it("sends the note to fileManager.trashFile", async () => {
		const t = await setup();

		const result = await t.orchestrator.hardDeleteFile("a", "n", "n.md");

		expect(result).toEqual({ success: true });
		expect(t.v.trashed).toEqual(["n.md"]);
	});

	it("removes the note from the file map and from every tag folder, and broadcasts once", async () => {
		const t = await setup();

		await t.orchestrator.hardDeleteFile("a", "n", "n.md");

		expect(t.tree.getFilePathMap().has("n.md")).toBe(false);
		expect(t.tree.getAllInstancesOfFile("n", "n.md")).toEqual([]);
		expect(t.tree.getNode("a")!.getFiles().size).toBe(1); // other.md is still there
		expect(t.broadcasts()).toBe(1);
	});

	it("current behavior: an untagged note is trashed, but the call fails halfway and the tree is not refreshed", async () => {
		// An untagged note has the tag path "". getNode("") is the root proxy, and updateMeta on it
		// fails, so the loop returns "Failed to update folder metadata" after the file is already
		// trashed and removed from the file map and the untagged set. The cache is not invalidated
		// and nothing is broadcast, so a view shows the note until its next refresh. Nothing in the
		// UI calls hardDeleteFile today. Recorded here, not changed.
		const t = await setup();
		const version = t.tree.getTreeVersion();

		const result = await t.orchestrator.hardDeleteFile("", "plain", "plain.md");

		expect(result).toEqual({ success: false, error: "Failed to update folder metadata" });
		expect(t.v.trashed).toEqual(["plain.md"]);
		expect(t.tree.getFilePathMap().has("plain.md")).toBe(false);
		expect([...t.tree.getUntaggedFiles()]).toHaveLength(0);
		expect(t.tree.getTreeVersion()).toBe(version);
		expect(t.broadcasts()).toBe(0);
		expect(t.flag()).toBe(false);
	});

	it("takes the flag and releases it", async () => {
		const t = await setup();

		await t.orchestrator.hardDeleteFile("a", "n", "n.md");

		expect(t.writes).toEqual([true, false]);
		expect(t.flag()).toBe(false);
	});

	it("leaves the tree alone and releases the flag when trashing fails", async () => {
		const t = await setup();
		t.v.failTrashWith = new Error("disk is full");

		const result = await t.orchestrator.hardDeleteFile("a", "n", "n.md");

		expect(result.success).toBe(false);
		expect(t.v.trashed).toEqual([]);
		expect(t.tree.getFilePathMap().has("n.md")).toBe(true);
		expect(t.tree.getAllInstancesOfFile("n", "n.md").sort()).toEqual(["a", "b/c"]);
		expect(t.broadcasts()).toBe(0);
		expect(t.flag()).toBe(false);
	});

	it("reports an unknown note without trashing anything", async () => {
		const t = await setup();

		const result = await t.orchestrator.hardDeleteFile("a", "x", "missing.md");

		expect(result).toEqual({
			success: false,
			error: "FileLeaf not found for path: missing.md",
		});
		expect(t.v.trashed).toEqual([]);
		expect(t.flag()).toBe(false);
	});
});
