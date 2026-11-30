import { afterEach, describe, expect, it } from "vitest";
import { TFile } from "obsidian";
import { Orchestrator } from "../orchestrator";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { createFakeVault, type FakeNote, type FakeVault } from "./helpers/fakeVault";

// A7-02: what the four external-sync handlers do to the tree. syncHandlers.test.ts (A3-01) already
// pins the ordering of Rename and Modify against the broadcast, so this file covers the rest:
// creation, deletion, and the tag diff in modify. A test marked "current behavior" records
// something that looks odd on purpose.

const settings: TagFolderPluginSettings = {
	folderPathsToSkip: "Excluded",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

let vault: FakeVault | undefined;

afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

/** Add a note to the fake vault after the tree was built, as an external create would. */
function addExternalFile(
	v: FakeVault,
	path: string,
	frontmatter: Record<string, unknown>,
	parentPath = "",
): TFile {
	const file = new TFile();
	file.path = path;
	file.name = path.slice(path.lastIndexOf("/") + 1);
	file.basename = file.name.replace(/\.md$/, "");
	file.extension = "md";
	file.parent = (parentPath === "" ? v.root : { path: parentPath }) as never;
	v.files.set(path, file);
	v.frontmatter.set(path, frontmatter);
	return file;
}

async function setup(notes: Record<string, FakeNote> = {}) {
	vault = createFakeVault(notes);
	const tree = await TreeRoot.create(vault.app, settings);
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
	const orchestrator = new Orchestrator(vault.app, tree, plugin as never);
	const tagsOf = (path: string) =>
		tree.getAllInstancesOfFile(path.replace(/^.*\//, "").replace(/\.md$/, ""), path).sort();
	return {
		v: vault,
		tree,
		orchestrator,
		tagsOf,
		broadcasts: () => broadcasts,
		setBusy: (b: boolean) => (busy = b),
	};
}

describe("syncExternalFileCreation", () => {
	it("adds a tagged note to the file map and to every one of its tag nodes, creating nodes as needed", async () => {
		const t = await setup({ "keep.md": { frontmatter: { tags: ["work"] } } });
		const file = addExternalFile(t.v, "new.md", { tags: ["work/plan", "home"] });
		const versionBefore = t.tree.getTreeVersion();

		await t.orchestrator.syncExternalFileCreation(file);

		expect(t.tree.getFilePathMap().has("new.md")).toBe(true);
		expect(t.tagsOf("new.md")).toEqual(["home", "work/plan"]);
		expect(t.tree.getNode("work/plan")).not.toBeNull();
		expect(t.tree.getNode("home")).not.toBeNull();
		expect(t.tree.getTreeVersion()).toBe(versionBefore + 1);
		expect(t.broadcasts()).toBe(1);
	});

	it("adds an untagged note to the untagged files", async () => {
		const t = await setup();
		const file = addExternalFile(t.v, "plain.md", {});

		await t.orchestrator.syncExternalFileCreation(file);

		expect(t.tree.getFilePathMap().has("plain.md")).toBe(true);
		expect(t.tagsOf("plain.md")).toEqual([""]);
		expect(t.broadcasts()).toBe(1);
	});

	it("ignores a note created in an excluded folder: no map entry, no broadcast", async () => {
		const t = await setup();
		const file = addExternalFile(t.v, "Excluded/x.md", { tags: ["secret"] }, "Excluded");
		const versionBefore = t.tree.getTreeVersion();

		await t.orchestrator.syncExternalFileCreation(file);

		expect(t.tree.getFilePathMap().has("Excluded/x.md")).toBe(false);
		expect(t.tree.getNode("secret")).toBeNull();
		expect(t.tree.getTreeVersion()).toBe(versionBefore);
		expect(t.broadcasts()).toBe(0);
	});

	it("does nothing while a plugin operation is running (current behavior; B1 replays these events)", async () => {
		const t = await setup();
		const file = addExternalFile(t.v, "busy.md", { tags: ["a"] });
		t.setBusy(true);
		const versionBefore = t.tree.getTreeVersion();

		await t.orchestrator.syncExternalFileCreation(file);

		expect(t.tree.getFilePathMap().has("busy.md")).toBe(false);
		expect(t.tree.getTreeVersion()).toBe(versionBefore);
		expect(t.broadcasts()).toBe(0);
		// the event is lost: after the flag clears nothing retries it
		t.setBusy(false);
		expect(t.tagsOf("busy.md")).toEqual([]);
	});

	it("reuses the leaf that is already in the file map", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a"] } } });
		const leaf = t.tree.fileLeafRetriever("n.md");
		t.v.frontmatter.set("n.md", { tags: ["a", "b"] });

		await t.orchestrator.syncExternalFileCreation(t.v.files.get("n.md")!);

		expect(t.tree.fileLeafRetriever("n.md")).toBe(leaf);
		expect(t.tagsOf("n.md")).toEqual(["a", "b"]);
	});

	it("is idempotent: handling the same creation twice leaves one entry per tag", async () => {
		const t = await setup();
		const file = addExternalFile(t.v, "twice.md", { tags: ["a/b"] });

		await t.orchestrator.syncExternalFileCreation(file);
		await t.orchestrator.syncExternalFileCreation(file);

		expect(t.tagsOf("twice.md")).toEqual(["a/b"]);
		expect(t.tree.getNode("a/b")!.getFiles().size).toBe(1);
	});

	it("current behavior: a space in a tag segment misfiles the note as untagged and creates an empty my_tag node", async () => {
		// addChildNode rewrites "my tag" to "my_tag", but the handler then looks the child up by
		// the typed name, finds nothing, and attaches the leaf to the node it is standing on:
		// the root, which holds the untagged files. The initial build (treeBuild.test.ts) loses
		// the same note entirely, so the two paths disagree.
		const t = await setup();
		const file = addExternalFile(t.v, "sp.md", { tags: ["my tag"] });

		await t.orchestrator.syncExternalFileCreation(file);

		expect(t.tagsOf("sp.md")).toEqual([""]);
		expect(t.tree.getNode("my_tag")).not.toBeNull();
		expect(t.tree.getNode("my_tag")!.getFiles().size).toBe(0);
		expect(t.tree.getNode("my tag")).toBeNull();
	});
});

describe("syncExternalFileRename (tag handling)", () => {
	it("current behavior: tag membership is not re-read, so tags changed together with the rename are missed", async () => {
		const t = await setup({ "old.md": { frontmatter: { tags: ["a"] } } });
		const file = addExternalFile(t.v, "renamed.md", { tags: ["b"] });

		await t.orchestrator.syncExternalFileRename(file, "old.md");

		expect(t.tagsOf("renamed.md")).toEqual(["a"]);
		expect(t.tree.getNode("b")).toBeNull();
	});

	it("keeps the same leaf and updates its name, path and TFile", async () => {
		const t = await setup({ "old.md": { frontmatter: { tags: ["a"] } } });
		const leaf = t.tree.fileLeafRetriever("old.md")!;
		const file = addExternalFile(t.v, "Sub/renamed.md", { tags: ["a"] }, "Sub");

		await t.orchestrator.syncExternalFileRename(file, "old.md");

		expect(t.tree.fileLeafRetriever("Sub/renamed.md")).toBe(leaf);
		expect(leaf.getName()).toBe("renamed");
		expect(leaf.getPath()).toBe("Sub/renamed.md");
		expect(leaf.getTFile()).toBe(file);
	});
});

describe("syncExternalFileModify (tag diff)", () => {
	it("adds the leaf under a tag that was added", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a"] } } });
		t.v.frontmatter.set("n.md", { tags: ["a", "b/c"] });

		await t.orchestrator.syncExternalFileModify(t.v.files.get("n.md")!);

		expect(t.tagsOf("n.md")).toEqual(["a", "b/c"]);
		expect(t.broadcasts()).toBe(1);
	});

	it("removes the leaf from a tag that was removed, and keeps the emptied node", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a", "b"] } } });
		t.v.frontmatter.set("n.md", { tags: ["a"] });

		await t.orchestrator.syncExternalFileModify(t.v.files.get("n.md")!);

		expect(t.tagsOf("n.md")).toEqual(["a"]);
		expect(t.tree.getNode("b")).not.toBeNull();
		expect(t.tree.getNode("b")!.getFiles().size).toBe(0);
	});

	it("does a combined add and remove in one pass", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a", "b"] } } });
		t.v.frontmatter.set("n.md", { tags: ["b", "c"] });

		await t.orchestrator.syncExternalFileModify(t.v.files.get("n.md")!);

		expect(t.tagsOf("n.md")).toEqual(["b", "c"]);
		expect(t.tree.getNode("a")!.getFiles().size).toBe(0);
	});

	it("removing every tag leaves the note out of the tag nodes", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a"] } } });
		t.v.frontmatter.set("n.md", {});

		await t.orchestrator.syncExternalFileModify(t.v.files.get("n.md")!);

		// current behavior, recorded as found: the diff adds the untagged marker "" as an
		// added path and walks no segments, so the leaf is added to the ROOT node's file set
		// (addFileLeaftoFiles on the root proxy), which is where untagged files live.
		expect(t.tagsOf("n.md")).toEqual([""]);
		expect([...t.tree.getUntaggedFiles()].map((f) => f.getPath())).toEqual(["n.md"]);
		expect(t.tree.getNode("a")!.getFiles().size).toBe(0);
	});

	it("tagging a previously untagged note moves it out of the untagged files", async () => {
		const t = await setup({ "n.md": {} });
		expect([...t.tree.getUntaggedFiles()]).toHaveLength(1);
		t.v.frontmatter.set("n.md", { tags: ["a"] });

		await t.orchestrator.syncExternalFileModify(t.v.files.get("n.md")!);

		expect(t.tagsOf("n.md")).toEqual(["a"]);
		expect([...t.tree.getUntaggedFiles()]).toHaveLength(0);
	});

	it("is a no-op for the tree when the tags did not change, but still invalidates and broadcasts", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a"] } } });
		const versionBefore = t.tree.getTreeVersion();

		await t.orchestrator.syncExternalFileModify(t.v.files.get("n.md")!);

		expect(t.tagsOf("n.md")).toEqual(["a"]);
		expect(t.tree.getTreeVersion()).toBe(versionBefore + 1);
		expect(t.broadcasts()).toBe(1);
	});

	it("is idempotent: a second modify with the same tags changes nothing", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a"] } } });
		t.v.frontmatter.set("n.md", { tags: ["a", "b"] });
		const file = t.v.files.get("n.md")!;

		await t.orchestrator.syncExternalFileModify(file);
		await t.orchestrator.syncExternalFileModify(file);

		expect(t.tagsOf("n.md")).toEqual(["a", "b"]);
		expect(t.tree.getNode("b")!.getFiles().size).toBe(1);
	});

	it("does nothing while a plugin operation is running (current behavior)", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a"] } } });
		t.v.frontmatter.set("n.md", { tags: ["z"] });
		t.setBusy(true);

		await t.orchestrator.syncExternalFileModify(t.v.files.get("n.md")!);

		expect(t.tagsOf("n.md")).toEqual(["a"]);
		expect(t.broadcasts()).toBe(0);
	});
});

describe("syncExternalFileDelete", () => {
	it("removes a tagged note from every node and from the file map", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a", "b/c"] } } });

		await t.orchestrator.syncExternalFileDelete(t.v.files.get("n.md")!);

		expect(t.tree.getFilePathMap().has("n.md")).toBe(false);
		expect(t.tagsOf("n.md")).toEqual([]);
		expect(t.broadcasts()).toBe(1);
	});

	it("leaves the emptied tag nodes in the tree", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a/b"] } } });

		await t.orchestrator.syncExternalFileDelete(t.v.files.get("n.md")!);

		expect(t.tree.getNode("a/b")).not.toBeNull();
		expect(t.tree.getNode("a/b")!.getFiles().size).toBe(0);
	});

	it("removes an untagged note from the untagged files and from the file map", async () => {
		const t = await setup({ "u.md": {} });

		await t.orchestrator.syncExternalFileDelete(t.v.files.get("u.md")!);

		expect([...t.tree.getUntaggedFiles()]).toHaveLength(0);
		expect(t.tree.getFilePathMap().has("u.md")).toBe(false);
		expect(t.broadcasts()).toBe(1);
	});

	it("does not touch other notes", async () => {
		const t = await setup({
			"n.md": { frontmatter: { tags: ["a"] } },
			"m.md": { frontmatter: { tags: ["a"] } },
		});

		await t.orchestrator.syncExternalFileDelete(t.v.files.get("n.md")!);

		expect(t.tagsOf("m.md")).toEqual(["a"]);
		expect(t.tree.getNode("a")!.getFiles().size).toBe(1);
	});

	it("an unknown note changes nothing, but still invalidates the cache and broadcasts", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a"] } } });
		const ghost = addExternalFile(t.v, "ghost.md", {});
		const versionBefore = t.tree.getTreeVersion();

		await t.orchestrator.syncExternalFileDelete(ghost);

		expect(t.tagsOf("n.md")).toEqual(["a"]);
		expect(t.tree.getTreeVersion()).toBe(versionBefore + 1);
		expect(t.broadcasts()).toBe(1);
	});

	it("is idempotent: deleting twice is safe", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a"] } } });
		const file = t.v.files.get("n.md")!;

		await t.orchestrator.syncExternalFileDelete(file);
		await t.orchestrator.syncExternalFileDelete(file);

		expect(t.tagsOf("n.md")).toEqual([]);
	});

	it("does nothing while a plugin operation is running (current behavior)", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["a"] } } });
		t.setBusy(true);

		await t.orchestrator.syncExternalFileDelete(t.v.files.get("n.md")!);

		expect(t.tagsOf("n.md")).toEqual(["a"]);
		expect(t.tree.getFilePathMap().has("n.md")).toBe(true);
		expect(t.broadcasts()).toBe(0);
	});
});
