import { afterEach, describe, expect, it } from "vitest";
import { TFile } from "obsidian";
import {
	extractAllTagsFromYaml,
	hasFrontMatter,
	readAllFileYaml,
	readSpecificYamlSection,
} from "../fileEditor";
import { FileLeaf } from "../FileLeaf";
import { Orchestrator } from "../orchestrator";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// A4-02: reading a note's properties never writes (no processFrontMatter as a reader), is fresh
// after a write, and costs no file read at startup for notes that have a cache entry.
// The fake metadata cache can be made stale (vault.staleCache()) to stand for the moment right
// after a write, before Obsidian has parsed the note again. That is the owner's concern (point 1).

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

function leaf(v: FakeVault, path: string): FileLeaf {
	return new FileLeaf(path.replace(/\.md$/, ""), path, v.app);
}

describe("FileLeaf readers do not write", () => {
	it("retrieveAllTagPaths and fileMetadata never call processFrontMatter and leave the note as it was", async () => {
		vault = createFakeVault({
			"n.md": { frontmatter: { tags: ["a", "b/c"], title: "T" }, content: "body #x\n" },
		});
		const before = vault.diskText("n.md");
		const l = leaf(vault, "n.md");

		await l.retrieveAllTagPaths();
		await l.retrieveAllTagPaths("cached");
		await l.fileMetadata();
		await l.fileMetadata("cached");

		expect(vault.processFrontMatterCalls).toEqual([]);
		expect(vault.diskText("n.md")).toBe(before);
	});

	it("the fileEditor readers do not call processFrontMatter either", async () => {
		vault = createFakeVault({ "n.md": { frontmatter: { tags: ["a"], title: "T" } } });
		const file = vault.files.get("n.md")!;

		await readAllFileYaml(vault.app, file);
		await readSpecificYamlSection(vault.app, file, "title");
		await extractAllTagsFromYaml(vault.app, file);
		await hasFrontMatter(vault.app, file);

		expect(vault.processFrontMatterCalls).toEqual([]);
	});
});

describe("fresh reads see a write at once, cached reads may not", () => {
	it("fresh sees the new tags while the cache still has the old ones", async () => {
		vault = createFakeVault({ "n.md": { frontmatter: { tags: ["old"] } } });
		const l = leaf(vault, "n.md");
		vault.staleCache();
		vault.frontmatter.set("n.md", { tags: ["new"] });

		expect(await l.retrieveAllTagPaths()).toEqual(["new"]);
		expect(await l.retrieveAllTagPaths("fresh")).toEqual(["new"]);
		// the owner's concern, as a test: the cache is behind
		expect(await l.retrieveAllTagPaths("cached")).toEqual(["old"]);
	});

	it("fileMetadata is fresh by default and cached on request", async () => {
		vault = createFakeVault({ "n.md": { frontmatter: { tags: ["a"], title: "old" } } });
		const l = leaf(vault, "n.md");
		vault.staleCache();
		vault.frontmatter.set("n.md", { tags: ["a"], title: "new" });

		expect((await l.fileMetadata()).title).toBe("new");
		expect((await l.fileMetadata("cached")).title).toBe("old");
	});

	it("a cached read falls back to a fresh read for a note that has no cache entry", async () => {
		vault = createFakeVault({ "n.md": { frontmatter: { tags: ["a"] } } });
		const l = leaf(vault, "n.md");
		vault.uncached.add("n.md");

		expect(await l.retrieveAllTagPaths("cached")).toEqual(["a"]);
		expect(vault.readCalls).toEqual(["n.md"]);
	});

	it("a cached read of a note whose cache entry has no properties is empty, without reading the file", async () => {
		vault = createFakeVault({ "plain.md": {} });
		const l = leaf(vault, "plain.md");

		expect(await l.retrieveAllTagPaths("cached")).toEqual([]);
		expect(await l.fileMetadata("cached")).toEqual({});
		expect(vault.readCalls).toEqual([]);
	});

	it("a note without properties reads as empty, and reading does not add a properties block", async () => {
		vault = createFakeVault({ "plain.md": { content: "just text" } });
		const l = leaf(vault, "plain.md");

		expect(await l.retrieveAllTagPaths()).toEqual([]);
		expect(await l.fileMetadata()).toEqual({});
		expect(vault.diskText("plain.md")).toBe("just text");
	});

	it("reads block YAML as the properties panel writes it", async () => {
		vault = createFakeVault({ "n.md": {} });
		// the note as the user may have typed it, not as the fake would serialize it
		vault.setRawText(
			"n.md",
			"---\ntags:\n  - a/b\n  - c\naliases: [x]\ncreated: 2026-01-02\n---\nbody",
		);
		const l = leaf(vault, "n.md");

		expect(await l.retrieveAllTagPaths()).toEqual(["a/b", "c"]);
		const meta = await l.fileMetadata();
		expect(meta.aliases).toEqual(["x"]);
		expect(meta.tags).toEqual(["a/b", "c"]);
	});

	it("a damaged properties block reads as no tags and no metadata, as before", async () => {
		vault = createFakeVault({ "n.md": {} });
		vault.setRawText("n.md", "---\ntags: [a\n---\nbody");
		const l = leaf(vault, "n.md");

		expect(await l.retrieveAllTagPaths()).toEqual([]);
		expect(await l.fileMetadata()).toEqual({});
	});

	it("changing the object a cached read returned does not change the cache", async () => {
		vault = createFakeVault({ "n.md": { frontmatter: { tags: ["a"] } } });
		const l = leaf(vault, "n.md");

		const meta = await l.fileMetadata("cached");
		(meta.tags as string[]).push("zzz");

		expect(await l.retrieveAllTagPaths("cached")).toEqual(["a"]);
	});
});

describe("the initial tree build", () => {
	it("reads no note from disk when every note has a cache entry, and never calls processFrontMatter", async () => {
		vault = createFakeVault({
			"a.md": { frontmatter: { tags: ["x"] } },
			"b.md": { frontmatter: { tags: ["y/z"] } },
			"c.md": {},
		});

		const tree = await TreeRoot.create(vault.app, settings);

		expect(vault.readCalls).toEqual([]);
		expect(vault.processFrontMatterCalls).toEqual([]);
		expect(tree.getNode("y/z")).not.toBeNull();
		expect([...tree.getUntaggedFiles()].map((f) => f.getPath())).toEqual(["c.md"]);
	});

	it("reads from disk only the notes that have no cache entry yet", async () => {
		vault = createFakeVault({
			"a.md": { frontmatter: { tags: ["x"] } },
			"b.md": { frontmatter: { tags: ["y"] } },
		});
		vault.uncached.add("b.md");

		const tree = await TreeRoot.create(vault.app, settings);

		expect(vault.readCalls).toEqual(["b.md"]);
		expect(tree.getNode("x")).not.toBeNull();
		expect(tree.getNode("y")).not.toBeNull();
	});
});

describe("a launch build while Obsidian is still indexing (A4-03)", () => {
	const notes = {
		"a.md": { frontmatter: { tags: ["x", "x/y"] } },
		"b.md": { frontmatter: { tags: ["z"] } },
		"c.md": {},
		"d.md": { frontmatter: { tags: ["x"] } },
	};

	it("gives the same tree as a build after indexing, because notes without a cache entry are read from disk", async () => {
		vault = createFakeVault(notes);
		const complete = (await TreeRoot.create(vault.app, settings)).getSortedTree(true);
		vault.dispose();

		vault = createFakeVault(notes);
		vault.uncached.add("a.md");
		vault.uncached.add("c.md");
		vault.uncached.add("d.md");
		const indexing = (await TreeRoot.create(vault.app, settings)).getSortedTree(true);

		expect(indexing).toEqual(complete);
		expect([...vault.readCalls].sort()).toEqual(["a.md", "c.md", "d.md"]);
	});

	it("gives the same tree when no note is indexed yet", async () => {
		vault = createFakeVault(notes);
		const complete = (await TreeRoot.create(vault.app, settings)).getSortedTree(true);
		vault.dispose();

		vault = createFakeVault(notes);
		for (const path of Object.keys(notes)) vault.uncached.add(path);
		const none = (await TreeRoot.create(vault.app, settings)).getSortedTree(true);

		expect(none).toEqual(complete);
	});
});

describe("recomputeTree after launch", () => {
	it("reads every note from disk by default, so a stale cache does not matter", async () => {
		vault = createFakeVault({
			"a.md": { frontmatter: { tags: ["old"] } },
			"b.md": { frontmatter: { tags: ["keep"] } },
		});
		const tree = await TreeRoot.create(vault.app, settings);
		vault.staleCache();
		vault.frontmatter.set("a.md", { tags: ["new"] });
		vault.readCalls.length = 0;

		await tree.recomputeTree(settings);

		expect(tree.getAllInstancesOfFile("a", "a.md")).toEqual(["new"]);
		expect(tree.getAllInstancesOfFile("b", "b.md")).toEqual(["keep"]);
		expect([...vault.readCalls].sort()).toEqual(["a.md", "b.md"]);
	});

	it("uses the cache only when asked to, and then sees the old tags while the cache is behind", async () => {
		vault = createFakeVault({ "a.md": { frontmatter: { tags: ["old"] } } });
		const tree = await TreeRoot.create(vault.app, settings);
		vault.staleCache();
		vault.frontmatter.set("a.md", { tags: ["new"] });
		vault.readCalls.length = 0;

		await tree.recomputeTree(settings, "cached");

		expect(tree.getAllInstancesOfFile("a", "a.md")).toEqual(["old"]);
		expect(vault.readCalls).toEqual([]);
	});

	it("never calls processFrontMatter", async () => {
		vault = createFakeVault({ "a.md": { frontmatter: { tags: ["x"] } } });
		const tree = await TreeRoot.create(vault.app, settings);

		await tree.recomputeTree(settings);

		expect(vault.processFrontMatterCalls).toEqual([]);
	});
});

describe("sync handlers read fresh", () => {
	function addExternalFile(
		v: FakeVault,
		path: string,
		frontmatter: Record<string, unknown>,
	): TFile {
		const file = new TFile();
		file.path = path;
		file.name = path;
		file.basename = path.replace(/\.md$/, "");
		file.extension = "md";
		file.parent = v.root;
		v.files.set(path, file);
		v.frontmatter.set(path, frontmatter);
		return file;
	}

	async function setup(notes: Parameters<typeof createFakeVault>[0]) {
		vault = createFakeVault(notes);
		const tree = await TreeRoot.create(vault.app, settings);
		const plugin = {
			getTagExplorerInconsistentStateFlag: () => false,
			setTagExplorerInconsistentStateFlag: () => {},
			broadcastTreeUpdate: () => {},
		};
		return { v: vault, tree, orchestrator: new Orchestrator(vault.app, tree, plugin as never) };
	}

	it("modify uses the tags on disk even when the cache is behind", async () => {
		const t = await setup({ "n.md": { frontmatter: { tags: ["old"] } } });
		t.v.staleCache();
		t.v.frontmatter.set("n.md", { tags: ["new"] });

		await t.orchestrator.syncExternalFileModify(t.v.files.get("n.md")!);

		expect(t.tree.getAllInstancesOfFile("n", "n.md")).toEqual(["new"]);
	});

	it("creation uses the tags on disk for a note whose cache entry is stale or missing", async () => {
		const t = await setup({});
		const file = addExternalFile(t.v, "fresh.md", { tags: ["a/b"] });
		t.v.uncached.add("fresh.md");

		await t.orchestrator.syncExternalFileCreation(file);

		expect(t.tree.getAllInstancesOfFile("fresh", "fresh.md")).toEqual(["a/b"]);
		expect(t.v.processFrontMatterCalls).toEqual([]);
	});
});

describe("a read right after a plugin write", () => {
	it("sees the pin that was just written while the cache is still stale", async () => {
		vault = createFakeVault({ "n.md": { frontmatter: { tags: ["work"] } } });
		const tree = await TreeRoot.create(vault.app, settings);
		const plugin = {
			getTagExplorerInconsistentStateFlag: () => false,
			setTagExplorerInconsistentStateFlag: () => {},
			broadcastTreeUpdate: () => {},
		};
		const orchestrator = new Orchestrator(vault.app, tree, plugin as never);
		vault.staleCache();

		await orchestrator.addPinnedToFile("n.md", "work");
		const status = await orchestrator.readPinnedStatusOfFile("n.md", "work");

		expect(status).toEqual({ pinned: true, status: "notlocked" });
	});
});

describe("hasFrontMatter", () => {
	it("tells a note with a properties block from one without", async () => {
		vault = createFakeVault({
			"with.md": { frontmatter: { tags: ["a"] } },
			"without.md": { content: "text" },
		});

		expect((await hasFrontMatter(vault.app, vault.files.get("with.md")!)).hasFrontmatter).toBe(
			true,
		);
		// current code answers true for every readable note, because the callback always gets an object
		expect(
			(await hasFrontMatter(vault.app, vault.files.get("without.md")!)).hasFrontmatter,
		).toBe(false);
	});
});
