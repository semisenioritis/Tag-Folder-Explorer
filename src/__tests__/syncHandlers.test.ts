import { afterEach, describe, expect, it } from "vitest";
import { TFile } from "obsidian";
import { Orchestrator } from "../orchestrator";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// A3-01: the Rename and Modify handlers delegate to the Creation and Delete handlers. They must
// await that work before they invalidate the cache and broadcast. Each test records what the
// tree looks like AT THE MOMENT broadcastTreeUpdate() is called, so a broadcast that fires before
// the tree changed is caught. The tests were first run against the code before the fix.

const settings: TagFolderPluginSettings = {
	folderPathsToSkip: "Excluded",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

interface Where {
	inMap: boolean;
	tags: string[];
}

let vault: FakeVault | undefined;
afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

/** Add a note to the fake vault after the tree was built, as an external edit would. */
function addExternalFile(
	v: FakeVault,
	path: string,
	frontmatter: Record<string, unknown>,
	parentPath: string,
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

async function setup(notes: Parameters<typeof createFakeVault>[0] = {}) {
	vault = createFakeVault(notes);
	const tree = await TreeRoot.create(vault.app, settings);
	let busy = false;
	const snapshots: Where[][] = [];
	const watched: { name: string; path: string }[] = [];

	const where = (name: string, path: string): Where => ({
		inMap: tree.getFilePathMap().has(path),
		tags: tree.getAllInstancesOfFile(name, path).sort(),
	});
	const plugin = {
		getTagExplorerInconsistentStateFlag: () => busy,
		setTagExplorerInconsistentStateFlag: (v: boolean) => {
			busy = v;
		},
		// Snapshot the watched files at the moment of the broadcast.
		broadcastTreeUpdate: () => {
			snapshots.push(watched.map((w) => where(w.name, w.path)));
		},
	};
	const orchestrator = new Orchestrator(vault.app, tree, plugin as never);
	return {
		v: vault,
		tree,
		orchestrator,
		snapshots,
		watch: (name: string, path: string) => watched.push({ name, path }),
		where,
		setBusy: (b: boolean) => (busy = b),
	};
}

describe("syncExternalFileRename", () => {
	it("an unknown old path is handled as a creation, and the tree is updated before the broadcast", async () => {
		const t = await setup({ "keep.md": { frontmatter: { tags: ["work"] } } });
		const file = addExternalFile(t.v, "new.md", { tags: ["work/plan"] }, "");
		t.watch("new", "new.md");

		await t.orchestrator.syncExternalFileRename(file, "gone.md");

		expect(t.where("new", "new.md")).toEqual({ inMap: true, tags: ["work/plan"] });
		// ordering: every broadcast already saw the finished tree
		expect(t.snapshots.length).toBeGreaterThan(0);
		for (const s of t.snapshots) expect(s[0]).toEqual({ inMap: true, tags: ["work/plan"] });
		// the creation handler broadcasts itself, so the caller must not broadcast a second time
		expect(t.snapshots).toHaveLength(1);
	});

	it("renaming a known file updates its name, path and index and broadcasts once", async () => {
		const t = await setup({ "old.md": { frontmatter: { tags: ["work"] } } });
		const file = addExternalFile(t.v, "renamed.md", { tags: ["work"] }, "");
		t.watch("renamed", "renamed.md");

		await t.orchestrator.syncExternalFileRename(file, "old.md");

		expect(t.tree.getFilePathMap().has("old.md")).toBe(false);
		expect(t.tree.getFilePathMap().has("renamed.md")).toBe(true);
		expect(t.snapshots).toHaveLength(1);
	});

	it("renaming into an excluded folder delegates to the deletion handler (current behavior, see note)", async () => {
		const t = await setup({ "keep.md": { frontmatter: { tags: ["work"] } } });
		const file = addExternalFile(t.v, "Excluded/keep.md", { tags: ["work"] }, "Excluded");
		t.watch("keep", "keep.md");

		await t.orchestrator.syncExternalFileRename(file, "keep.md");

		// Current behavior, recorded as a finding: the delete handler looks the leaf up by the NEW
		// path ("Excluded/keep.md"), but the path map still has it under the OLD path, so nothing
		// is removed and the note stays in the tree. See the A3-01 report.
		expect(t.where("keep", "keep.md")).toEqual({ inMap: true, tags: ["work"] });
		expect(t.snapshots).toHaveLength(1);
	});
});

describe("syncExternalFileModify", () => {
	it("an unknown file is handled as a creation, and the tree is updated before the broadcast", async () => {
		const t = await setup({ "keep.md": { frontmatter: { tags: ["work"] } } });
		const file = addExternalFile(t.v, "fresh.md", { tags: ["a/b"] }, "");
		t.watch("fresh", "fresh.md");

		await t.orchestrator.syncExternalFileModify(file);

		expect(t.where("fresh", "fresh.md")).toEqual({ inMap: true, tags: ["a/b"] });
		expect(t.snapshots.length).toBeGreaterThan(0);
		for (const s of t.snapshots) expect(s[0]).toEqual({ inMap: true, tags: ["a/b"] });
		expect(t.snapshots).toHaveLength(1);
	});

	it("a known file that is now inside an excluded folder is handled as a deletion, before the broadcast", async () => {
		const t = await setup({ "hidden.md": { frontmatter: { tags: ["work"] } } });
		const file = t.v.files.get("hidden.md")!;
		t.watch("hidden", "hidden.md");
		expect(t.where("hidden", "hidden.md")).toEqual({ inMap: true, tags: ["work"] });
		// the note now lives in an excluded folder; its path key is unchanged
		file.parent = { path: "Excluded" } as never;

		await t.orchestrator.syncExternalFileModify(file);

		expect(t.where("hidden", "hidden.md")).toEqual({ inMap: false, tags: [] });
		expect(t.snapshots).toHaveLength(1);
		expect(t.snapshots[0][0]).toEqual({ inMap: false, tags: [] });
	});

	it("a known file has its tag membership diffed, and broadcasts once", async () => {
		const t = await setup({ "note.md": { frontmatter: { tags: ["a", "b"] } } });
		t.watch("note", "note.md");
		t.v.frontmatter.set("note.md", { tags: ["b", "c"] });

		await t.orchestrator.syncExternalFileModify(t.v.files.get("note.md")!);

		expect(t.where("note", "note.md").tags).toEqual(["b", "c"]);
		expect(t.snapshots).toHaveLength(1);
		expect(t.snapshots[0][0].tags).toEqual(["b", "c"]);
	});
});

describe("flag set (a plugin operation is running)", () => {
	it("Rename and Modify do nothing and do not broadcast", async () => {
		const t = await setup({ "note.md": { frontmatter: { tags: ["a"] } } });
		const file = addExternalFile(t.v, "x.md", { tags: ["z"] }, "");
		t.watch("x", "x.md");
		t.setBusy(true);

		await t.orchestrator.syncExternalFileRename(file, "unknown.md");
		await t.orchestrator.syncExternalFileModify(file);

		expect(t.where("x", "x.md")).toEqual({ inMap: false, tags: [] });
		expect(t.snapshots).toHaveLength(0);
	});
});
