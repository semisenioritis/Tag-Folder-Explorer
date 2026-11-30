import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { createFakeVault, type FakeNote, type FakeVault } from "./helpers/fakeVault";

// A7-01: how a vault with known notes becomes a tag tree. These tests record what the code does
// today, quirks included. A test marked "current behavior" pins something that looks odd on
// purpose: if a later task changes it, decide deliberately and update the test and the plan.

const baseSettings: TagFolderPluginSettings = {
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

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

/** Write a `.TagNodeMeta` file the way the plugin names it: `<sha256(path)>.json`. */
function writeMeta(v: FakeVault, fileBase: string, content: unknown): void {
	const dir = join(v.basePath, ".TagNodeMeta");
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, fileBase), JSON.stringify(content), "utf-8");
}

async function build(
	notes: Record<string, FakeNote>,
	overrides: Partial<TagFolderPluginSettings> = {},
	prepare?: (v: FakeVault) => void,
): Promise<{ tree: TreeRoot; v: FakeVault; settings: TagFolderPluginSettings }> {
	vault = createFakeVault(notes);
	prepare?.(vault);
	const settings = { ...baseSettings, ...overrides };
	const tree = await TreeRoot.create(vault.app, settings);
	return { tree, v: vault, settings };
}

/** Sorted tag paths a note appears under; "" means untagged. */
const where = (tree: TreeRoot, path: string) =>
	tree
		.getAllInstancesOfFile(path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/, ""), path)
		.sort();

describe("tree build: tags and notes", () => {
	it("creates root tags and nested nodes, and lists a note under every tag path it has", async () => {
		const { tree } = await build({
			"n1.md": { frontmatter: { tags: ["a", "a/b"] } },
			"n2.md": { frontmatter: { tags: ["a/b/c", "x"] } },
		});
		expect([...tree.getRootTags()].map((t) => t.getPath()).sort()).toEqual(["a", "x"]);
		expect(tree.getNode("a/b")?.getPath()).toBe("a/b");
		expect(tree.getNode("a/b/c")?.getParent()?.getPath()).toBe("a/b");
		expect(where(tree, "n1.md")).toEqual(["a", "a/b"]);
		expect(where(tree, "n2.md")).toEqual(["a/b/c", "x"]);
	});

	it("accepts tags as a single string and strips one leading #", async () => {
		const { tree } = await build({
			"s.md": { frontmatter: { tags: "a" } },
			"h.md": { frontmatter: { tags: "#a/b/c" } },
			"l.md": { frontmatter: { tags: ["#hash", "plain"] } },
		});
		expect(where(tree, "s.md")).toEqual(["a"]);
		expect(where(tree, "h.md")).toEqual(["a/b/c"]);
		expect(where(tree, "l.md")).toEqual(["hash", "plain"]);
	});

	it("puts notes without usable tags into untaggedFiles", async () => {
		const { tree } = await build({
			"none.md": {},
			"empty-list.md": { frontmatter: { tags: [] } },
			"empty-string.md": { frontmatter: { tags: "" } },
			"other.md": { frontmatter: { title: "x" } },
			"tagged.md": { frontmatter: { tags: ["a"] } },
		});
		const untagged = [...tree.getUntaggedFiles()].map((f) => f.getPath()).sort();
		expect(untagged).toEqual(["empty-list.md", "empty-string.md", "none.md", "other.md"]);
		expect(where(tree, "none.md")).toEqual([""]);
	});

	it("keeps one FileLeaf per note even when it has several tags", async () => {
		const { tree } = await build({ "n.md": { frontmatter: { tags: ["a", "b"] } } });
		const inA = tree.getNode("a")!.getFile("n.md");
		const inB = tree.getNode("b")!.getFile("n.md");
		expect(inA).not.toBeNull();
		expect(inA).toBe(inB);
		expect(inA).toBe(tree.fileLeafRetriever("n.md"));
	});

	it("lists a note once under a tag that is repeated in its frontmatter", async () => {
		const { tree } = await build({ "d.md": { frontmatter: { tags: ["a", "a", "#a"] } } });
		expect(where(tree, "d.md")).toEqual(["a"]);
		expect(tree.getNode("a")!.getFiles().size).toBe(1);
	});

	it("drops non-string members of a tag list and reads the rest", async () => {
		const { tree } = await build({ "m.md": { frontmatter: { tags: ["a", 5, null, "b"] } } });
		expect(where(tree, "m.md")).toEqual(["a", "b"]);
	});

	it("ignores tags that are not in the frontmatter (YAML-only scope)", async () => {
		const { tree } = await build({
			"body.md": { frontmatter: {}, content: "text #inline/tag more" },
		});
		expect(where(tree, "body.md")).toEqual([""]);
		expect(tree.getNode("inline")).toBeNull();
	});

	it("current behavior: a segment with a space in a tag path is not sanitized for the root but is for children, and the note ends up nowhere", async () => {
		// addFileToTagPath creates a root segment as typed ("my tag"), but TagNode.addChildNode
		// rewrites a child name ("sub tag" -> "sub_tag"). The lookup that follows uses the typed
		// name, finds nothing, and the file is never attached. It is not in untaggedFiles either.
		const { tree } = await build({ "sp.md": { frontmatter: { tags: ["my tag/sub tag"] } } });
		expect(tree.getRootTagByName("my tag")).not.toBeNull();
		expect(tree.getNode("my tag")!.getChild("sub_tag")).not.toBeNull();
		expect(where(tree, "sp.md")).toEqual([]);
		expect([...tree.getUntaggedFiles()]).toHaveLength(0);
	});

	it("tag paths with a space in the root only still list the note", async () => {
		const { tree } = await build({ "sp.md": { frontmatter: { tags: ["my tag"] } } });
		expect(where(tree, "sp.md")).toEqual(["my tag"]);
	});
});

describe("tree build: excluded folders", () => {
	const notes: Record<string, FakeNote> = {
		"Projects/p.md": { frontmatter: { tags: ["a"] } },
		"Excluded/e.md": { frontmatter: { tags: ["secret"] } },
		"Excluded/Deep/d.md": { frontmatter: { tags: ["secret"] } },
		"ExcludedToo/t.md": { frontmatter: { tags: ["too"] } },
		"root.md": {},
	};

	it("skips notes in an excluded folder and its subfolders; they are not in the file map either", async () => {
		const { tree } = await build(notes, { folderPathsToSkip: "Excluded" });
		expect(tree.getNode("secret")).toBeNull();
		expect(tree.fileLeafRetriever("Excluded/e.md")).toBeNull();
		expect(tree.fileLeafRetriever("Excluded/Deep/d.md")).toBeNull();
		expect(tree.fileLeafRetriever("Projects/p.md")).not.toBeNull();
		expect(tree.getSkipFolderPath()).toEqual(["Excluded"]);
	});

	it("an excluded path matches whole folders only, so ExcludedToo is not skipped by Excluded (D-53)", async () => {
		const { tree } = await build(notes, { folderPathsToSkip: "Excluded" });
		expect(tree.getNode("secret")).toBeNull();
		expect(tree.getNode("too")).not.toBeNull();
		expect(tree.fileLeafRetriever("ExcludedToo/t.md")).not.toBeNull();
	});

	it("reads one excluded path per line and ignores blank lines", async () => {
		const { tree } = await build(notes, { folderPathsToSkip: "Excluded/Deep\n\nExcludedToo" });
		expect(tree.getSkipFolderPath().sort()).toEqual(["Excluded/Deep", "ExcludedToo"]);
		expect(tree.getNode("secret")).not.toBeNull(); // Excluded/e.md still counts
		expect(tree.fileLeafRetriever("Excluded/Deep/d.md")).toBeNull();
		expect(tree.getNode("too")).toBeNull();
	});

	it("Windows line breaks (CRLF) do not leave a \\r on the path (A4-08)", async () => {
		const { tree } = await build(notes, {
			folderPathsToSkip: "Excluded/Deep\r\nExcludedToo\r\n",
		});
		expect(tree.getSkipFolderPath()).toEqual(["Excluded/Deep", "ExcludedToo"]);
		expect(tree.getNode("too")).toBeNull();
		expect(tree.fileLeafRetriever("Excluded/Deep/d.md")).toBeNull();
	});

	it("spaces around an entry are ignored, so 'Excluded ' excludes 'Excluded' (A4-08)", async () => {
		const { tree } = await build(notes, { folderPathsToSkip: "  Excluded \t" });
		expect(tree.getSkipFolderPath()).toEqual(["Excluded"]);
		expect(tree.getNode("secret")).toBeNull();
	});

	it("recomputeTree applies new exclusions from the settings it is given", async () => {
		const { tree } = await build(notes, { folderPathsToSkip: "Excluded" });
		expect(tree.getNode("secret")).toBeNull();
		await tree.recomputeTree({ ...baseSettings, folderPathsToSkip: "" });
		expect(tree.getNode("secret")).not.toBeNull();
		expect(tree.getSkipFolderPath()).toEqual([]);
	});
});

describe("tree build: non-markdown files", () => {
	it("current behavior: every file enters the file map, but only notes enter the tree", async () => {
		const { tree } = await build({
			"img.png": {},
			"doc.pdf": { frontmatter: { tags: ["a"] } },
			"note.md": { frontmatter: { tags: ["b"] } },
		});
		expect(tree.getFilePathMap().size).toBe(3);
		expect(tree.fileLeafRetriever("img.png")).not.toBeNull();
		expect([...tree.getUntaggedFiles()]).toHaveLength(0);
		expect(tree.getNode("a")).toBeNull();
		expect(where(tree, "img.png")).toEqual([]);
		expect(where(tree, "note.md")).toEqual(["b"]);
	});
});

describe("tree build: empty tag folders from .TagNodeMeta", () => {
	it("adds an empty node, and its parents, for a valid metadata file", async () => {
		const { tree } = await build({}, {}, (v) =>
			writeMeta(v, `${sha("archive/old")}.json`, { path: "archive/old" }),
		);
		expect(tree.getNode("archive")).not.toBeNull();
		expect(tree.getNode("archive/old")).not.toBeNull();
		expect(tree.getNode("archive/old")!.getFiles().size).toBe(0);
		expect(tree.getSortedTree(true)!.emptyTagNodes.map((n) => n.path)).toEqual(["archive/old"]);
	});

	it("accepts a stored path with a leading #", async () => {
		const { tree } = await build({}, {}, (v) =>
			writeMeta(v, `${sha("hashed")}.json`, { path: "#hashed" }),
		);
		expect(tree.getNode("hashed")).not.toBeNull();
	});

	it("ignores a file whose name is not the hash of its path", async () => {
		const { tree } = await build({}, {}, (v) =>
			writeMeta(v, "wrong-name.json", { path: "bad" }),
		);
		expect(tree.getNode("bad")).toBeNull();
	});

	it("ignores a file with no string path, with invalid JSON, or without the .json extension", async () => {
		const { tree } = await build({}, {}, (v) => {
			writeMeta(v, `${sha("1")}.json`, { path: 1 });
			writeMeta(v, `${sha("2")}.json`, { name: "no path" });
			writeMeta(v, `${sha("ext")}.txt`, { path: "ext" });
			const dir = join(v.basePath, ".TagNodeMeta");
			writeFileSync(join(dir, `${sha("broken")}.json`), "{ not json", "utf-8");
		});
		expect([...tree.getRootTags()]).toHaveLength(0);
	});

	it("does not duplicate a node that notes already created", async () => {
		const { tree } = await build({ "n.md": { frontmatter: { tags: ["work"] } } }, {}, (v) =>
			writeMeta(v, `${sha("work")}.json`, { path: "work" }),
		);
		expect([...tree.getRootTags()]).toHaveLength(1);
		expect(tree.getNode("work")!.getFiles().size).toBe(1);
	});

	it("builds without error when the vault has no .TagNodeMeta folder at all", async () => {
		const { tree, v } = await build({ "n.md": { frontmatter: { tags: ["a"] } } });
		// current behavior: building the tree creates the folder, because every TagNode writes its own file
		expect(existsSync(join(v.basePath, ".TagNodeMeta"))).toBe(true);
		expect(tree.getNode("a")).not.toBeNull();
	});

	it("current behavior: building the tree writes one metadata file per tag node, named by hash", async () => {
		const { v } = await build({ "n.md": { frontmatter: { tags: ["a/b"] } } });
		const names = readdirSync(join(v.basePath, ".TagNodeMeta")).sort();
		expect(names).toEqual([`${sha("a")}.json`, `${sha("a/b")}.json`].sort());
	});
});

describe("tree build: sorted tree output", () => {
	const notes: Record<string, FakeNote> = {
		"Projects/plan.md": { frontmatter: { tags: ["work/plan", "Home"] } },
		"Projects/todo.md": { frontmatter: { tags: "work" } },
		"loose.md": {},
		"Excluded/skip.md": { frontmatter: { tags: ["hidden"] } },
		"img.png": {},
	};

	it("matches the golden output, ascending", async () => {
		const { tree } = await build(notes, { folderPathsToSkip: "Excluded" });
		expect(tree.getSortedTree(true)).toMatchSnapshot();
	});

	it("matches the golden output, descending", async () => {
		const { tree } = await build(notes, { folderPathsToSkip: "Excluded" });
		expect(tree.getSortedTree(false)).toMatchSnapshot();
	});

	it("sorts by name with Home before work (case-sensitive upper before lower)", async () => {
		const { tree } = await build(notes, { folderPathsToSkip: "Excluded" });
		expect(tree.getSortedTree(true)!.rootTags.map((t) => t.name)).toEqual(["Home", "work"]);
		expect(tree.getSortedTree(false)!.rootTags.map((t) => t.name)).toEqual(["work", "Home"]);
	});

	it("lists only notes in allFiles, and tags notes with their tag path only when untagged", async () => {
		const { tree } = await build(notes, { folderPathsToSkip: "Excluded" });
		const data = tree.getSortedTree(true)!;
		expect(data.allFiles.map((f) => f.path)).toEqual([
			"loose.md",
			"Projects/plan.md",
			"Projects/todo.md",
		]);
		expect(data.untaggedFiles).toEqual([{ name: "loose", path: "loose.md", tagpath: "" }]);
	});
});

describe("tree build: version and cache", () => {
	const notes: Record<string, FakeNote> = { "n.md": { frontmatter: { tags: ["a"] } } };

	it("starts at version 1 after create and increments on every recomputeTree", async () => {
		const { tree, settings } = await build(notes);
		expect(tree.getTreeVersion()).toBe(1);
		await tree.recomputeTree(settings);
		expect(tree.getTreeVersion()).toBe(2);
	});

	it("returns the same serialized object until the cache is invalidated", async () => {
		const { tree } = await build(notes);
		const first = tree.getSortedTree(true);
		expect(tree.getSortedTree(true)).toBe(first);
		expect(tree.getSortedTree(false)).not.toBe(first);
		tree.invalidateCache();
		expect(tree.getSortedTree(true)).not.toBe(first);
	});

	it("invalidateCache also increments the version", async () => {
		const { tree } = await build(notes);
		const before = tree.getTreeVersion();
		tree.invalidateCache();
		expect(tree.getTreeVersion()).toBe(before + 1);
	});

	it("recomputeTree picks up a tag change made in the vault", async () => {
		const { tree, v, settings } = await build(notes);
		v.frontmatter.set("n.md", { tags: ["b"] });
		await tree.recomputeTree(settings);
		expect(where(tree, "n.md")).toEqual(["b"]);
		// current behavior: "a" stays as an empty folder, because the metadata file written
		// when "a" was first built is still in .TagNodeMeta and is read back as an empty tag folder
		expect(tree.getNode("a")?.getFiles().size).toBe(0);
	});
});

describe("tree build: lookups", () => {
	const notes: Record<string, FakeNote> = {
		"n.md": { frontmatter: { tags: ["a/b"] } },
		"u.md": {},
	};

	it("getNode returns the root node for an empty path and null for an unknown one", async () => {
		const { tree } = await build(notes);
		expect(tree.getNode("")).toBe(tree.getRootNode());
		expect(tree.getNode("   ")).toBe(tree.getRootNode());
		expect(tree.getNode("/")).toBe(tree.getRootNode());
		expect(tree.getNode("a/b")?.getName()).toBe("b");
		expect(tree.getNode("a/zzz")).toBeNull();
		expect(tree.getNode("zzz")).toBeNull();
	});

	it("getFile finds a file in a tag node, and in the untagged set for an empty tag path", async () => {
		const { tree } = await build(notes);
		expect(tree.getFile("n", "n.md", "a/b")?.getPath()).toBe("n.md");
		expect(tree.getFile("n", "n.md", "a")).toBeNull();
		expect(tree.getFile("n", "n.md", "nope")).toBeNull();
		expect(tree.getFile("u", "u.md", "")?.getPath()).toBe("u.md");
	});

	it("getAllInstancesOfFile needs the matching name and path", async () => {
		const { tree } = await build(notes);
		expect(tree.getAllInstancesOfFile("n", "n.md")).toEqual(["a/b"]);
		expect(tree.getAllInstancesOfFile("other", "n.md")).toEqual([]);
		expect(tree.getAllInstancesOfFile("u", "u.md")).toEqual([""]);
	});

	it("fileLeafRetriever returns null for blank or unknown paths", async () => {
		const { tree } = await build(notes);
		expect(tree.fileLeafRetriever("")).toBeNull();
		expect(tree.fileLeafRetriever("   ")).toBeNull();
		expect(tree.fileLeafRetriever("missing.md")).toBeNull();
		expect(tree.fileLeafRetriever("n.md")?.getName()).toBe("n");
	});

	it("fileLeafIndexUpdater moves the map key and keeps the same leaf", async () => {
		const { tree } = await build(notes);
		const leaf = tree.fileLeafRetriever("n.md");
		expect(tree.fileLeafIndexUpdater("n.md", "renamed.md")).toBe(true);
		expect(tree.fileLeafRetriever("n.md")).toBeNull();
		expect(tree.fileLeafRetriever("renamed.md")).toBe(leaf);
	});

	it("fileLeafIndexUpdater refuses blank input, an unknown old path and an existing new path", async () => {
		const { tree } = await build(notes);
		expect(tree.fileLeafIndexUpdater("", "x.md")).toBe(false);
		expect(tree.fileLeafIndexUpdater("n.md", " ")).toBe(false);
		expect(tree.fileLeafIndexUpdater("missing.md", "x.md")).toBe(false);
		expect(tree.fileLeafIndexUpdater("n.md", "u.md")).toBe(false);
		expect(tree.fileLeafRetriever("n.md")).not.toBeNull();
	});
});
