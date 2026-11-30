import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { Notice } from "obsidian";
import { TagNode } from "../TagNode";
import { TreeRoot } from "../TreeRoot";
import { MESSAGES } from "../utils/messages";
import { createFakeVault } from "./helpers/fakeVault";
import { FolderMetaStore, type MetaAdapter } from "../io/folderMetaStore";
import { hashTagPathAsync } from "../utils/hash";
import { hashTagPath as refHash } from "./helpers/refHash";

// A5-01: the new store over an adapter. Most tests use an in-memory adapter. The parity tests
// run the old `fs` functions and the store on the same input and compare the files.

class MemoryAdapter implements MetaAdapter {
	files = new Map<string, string>();
	folders = new Set<string>();
	writes: string[] = [];
	failWrites = false;
	failRenames = false;
	failList = false;
	failReads = new Set<string>();

	exists(path: string): Promise<boolean> {
		return Promise.resolve(this.files.has(path) || this.folders.has(path));
	}
	read(path: string): Promise<string> {
		if (this.failReads.has(path)) return Promise.reject(new Error("read failed " + path));
		const text = this.files.get(path);
		return text === undefined ? Promise.reject(new Error("ENOENT " + path)) : Promise.resolve(text);
	}
	write(path: string, data: string): Promise<void> {
		if (this.failWrites) return Promise.reject(new Error("disk full"));
		this.writes.push(path);
		this.files.set(path, data);
		return Promise.resolve();
	}
	mkdir(path: string): Promise<void> {
		this.folders.add(path);
		return Promise.resolve();
	}
	rename(from: string, to: string): Promise<void> {
		if (this.failRenames) return Promise.reject(new Error("rename failed"));
		const text = this.files.get(from);
		if (text === undefined) return Promise.reject(new Error("ENOENT " + from));
		if (this.files.has(to)) return Promise.reject(new Error("EEXIST " + to));
		this.files.delete(from);
		this.files.set(to, text);
		return Promise.resolve();
	}
	remove(path: string): Promise<void> {
		this.files.delete(path);
		return Promise.resolve();
	}
	list(path: string): Promise<{ files: string[]; folders: string[] }> {
		if (this.failList) return Promise.reject(new Error("list failed"));
		const prefix = path + "/";
		const files = [...this.files.keys()].filter(
			(f) => f.startsWith(prefix) && !f.slice(prefix.length).includes("/"),
		);
		return Promise.resolve({ files, folders: [] });
	}
}

const FIXED = "2030-01-01T00:00:00.000Z";
const fileFor = async (tag: string) => `.TagNodeMeta/${await hashTagPathAsync(tag)}.json`;

function seedText(tag: string, extra: Record<string, unknown> = {}): string {
	return JSON.stringify({ path: tag, name: tag.split("/").pop(), modified: "2020-01-01T00:00:00.000Z", ...extra }, null, 2);
}

let adapter: MemoryAdapter;
let store: FolderMetaStore;

beforeEach(() => {
	adapter = new MemoryAdapter();
	store = new FolderMetaStore(adapter, () => FIXED);
});

describe("hashTagPathAsync", () => {
	it("gives the same digest as the Node hash used for existing file names", async () => {
		for (const p of ["a", "a/b", "subject/math/algebra", "x_y-z", "Ünï/çode"]) {
			expect(await hashTagPathAsync(p)).toBe(refHash(p));
		}
	});
	it("matches the known SHA-256 vector for 'abc'", async () => {
		expect(await hashTagPathAsync("abc")).toBe(
			"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
		);
	});
});

describe("FolderMetaStore.load", () => {
	it("is empty and writes nothing when the folder does not exist", async () => {
		await store.load();
		expect(store.allPaths()).toEqual([]);
		expect(adapter.writes).toEqual([]);
	});

	it("reads every valid file and answers from memory", async () => {
		adapter.folders.add(".TagNodeMeta");
		adapter.files.set(await fileFor("a/b"), seedText("a/b", { description: "hi" }));
		adapter.files.set(await fileFor("c"), seedText("c"));
		await store.load();
		expect(store.allPaths().sort()).toEqual(["a/b", "c"]);
		expect(store.has("a/b")).toBe(true);
		expect(store.has("#a/b")).toBe(true);
		expect(store.get("a/b")?.description).toBe("hi");
		expect(store.has("nope")).toBe(false);
	});

	it("skips files with a wrong name, damaged JSON, no path, a non-object root, or another extension", async () => {
		adapter.folders.add(".TagNodeMeta");
		adapter.files.set(await fileFor("good"), seedText("good"));
		adapter.files.set(".TagNodeMeta/not-the-hash.json", seedText("other"));
		adapter.files.set(await fileFor("bad-json"), "{oops");
		adapter.files.set(await fileFor("array"), "[1]");
		adapter.files.set(await fileFor("nopath"), JSON.stringify({ name: "x" }));
		adapter.files.set(".TagNodeMeta/readme.txt", "hello");
		await store.load();
		expect(store.allPaths()).toEqual(["good"]);
	});

	it("strips a leading # from the stored path before checking the name", async () => {
		adapter.folders.add(".TagNodeMeta");
		adapter.files.set(await fileFor("a/b"), seedText("#a/b"));
		await store.load();
		expect(store.allPaths()).toEqual(["a/b"]);
	});

	it("never writes while loading, and loads 100 files", async () => {
		adapter.folders.add(".TagNodeMeta");
		for (let i = 0; i < 100; i++) adapter.files.set(await fileFor(`t/${i}`), seedText(`t/${i}`));
		const before = new Map(adapter.files);
		await store.load();
		expect(store.allPaths()).toHaveLength(100);
		expect(adapter.writes).toEqual([]);
		expect(adapter.files).toEqual(before);
	});
});

describe("FolderMetaStore.create", () => {
	it("writes the initial object, two-space JSON, created equal to modified", async () => {
		expect(await store.create("a/b", "b")).toBe(true);
		const text = adapter.files.get(await fileFor("a/b"))!;
		expect(text).toBe(
			JSON.stringify(
				{
					path: "a/b",
					name: "b",
					created: FIXED,
					modified: FIXED,
					description: "",
					legend: { Red: "", Orange: "", Yellow: "", Green: "", Blue: "", Purple: "" },
					raindropLink: "",
				},
				null,
				2,
			),
		);
		expect(Object.keys(JSON.parse(text) as object)).toEqual([
			"path", "name", "created", "modified", "description", "legend", "raindropLink",
		]);
		expect(adapter.folders.has(".TagNodeMeta")).toBe(true);
		expect(store.has("a/b")).toBe(true);
	});

	it("returns false and writes nothing when the file exists", async () => {
		await store.create("a", "a");
		adapter.writes.length = 0;
		expect(await store.create("a", "a")).toBe(false);
		expect(adapter.writes).toEqual([]);
	});

	it("returns false when a file with that name is on disk but not loaded", async () => {
		adapter.files.set(await fileFor("a"), "{}");
		expect(await store.create("a", "a")).toBe(false);
	});
});

describe("FolderMetaStore.update", () => {
	beforeEach(async () => {
		await store.create("a", "a");
		adapter.writes.length = 0;
	});

	it("add stores only missing keys and ignores keys that exist", async () => {
		expect(await store.update("a", { description: "new", Bookmarked: true }, "add")).toBe(true);
		expect(store.get("a")?.description).toBe("");
		expect(store.get("a")?.Bookmarked).toBe(true);
	});

	it("replace sets keys and adds missing ones", async () => {
		await store.update("a", { description: "x", Pinned: { pinned: true, locked: false } }, "replace");
		expect(store.get("a")?.description).toBe("x");
		expect(store.get("a")?.Pinned).toEqual({ pinned: true, locked: false });
	});

	it("append turns a value into a list and adds to it", async () => {
		await store.update("a", { tags: "one" }, "append");
		await store.update("a", { tags: "two" }, "append");
		await store.update("a", { tags: ["three", "four"] }, "append");
		expect(store.get("a")?.tags).toEqual(["one", "two", "three", "four"]);
		await store.update("a", { description: "x" }, "append");
		expect(store.get("a")?.description).toEqual(["", "x"]);
	});

	it("replace with no file does nothing and succeeds; add and append create the file", async () => {
		expect(await store.update("zz", { description: "x" }, "replace")).toBe(true);
		expect(store.has("zz")).toBe(false);
		expect(await store.update("zz", { description: "x" }, "add")).toBe(true);
		expect(store.has("zz")).toBe(true);
		expect(await store.update("yy", { n: 1 }, "append")).toBe(true);
		expect(store.has("yy")).toBe(true);
	});

	it("refuses an invalid tag path", async () => {
		expect(await store.update("not valid!", { a: 1 }, "replace")).toBe(false);
		expect(adapter.writes).toEqual([]);
	});

	it("sets modified when a value changes, and keeps created", async () => {
		const store2 = new FolderMetaStore(adapter, () => "2031-05-05T00:00:00.000Z");
		await store2.load();
		await store2.update("a", { description: "changed" }, "replace");
		const data = store2.get("a")!;
		expect(data.modified).toBe("2031-05-05T00:00:00.000Z");
		expect(data.created).toBe(FIXED);
	});

	it("does not write when nothing changes, and modified stays", async () => {
		await store.update("a", { description: "" }, "replace");
		await store.update("a", { description: "other" }, "add");
		expect(adapter.writes).toEqual([]);
		expect(store.get("a")?.modified).toBe(FIXED);
	});

	it("ignores a modified value next to other keys, and a lone modified refreshes it", async () => {
		const later = new FolderMetaStore(adapter, () => "2040-01-01T00:00:00.000Z");
		await later.load();
		await later.update("a", { description: "d", modified: "1999-01-01T00:00:00.000Z" }, "replace");
		expect(later.get("a")?.modified).toBe("2040-01-01T00:00:00.000Z");
		const latest = new FolderMetaStore(adapter, () => "2050-01-01T00:00:00.000Z");
		await latest.load();
		await latest.update("a", { modified: "x" }, "replace");
		expect(latest.get("a")?.modified).toBe("2050-01-01T00:00:00.000Z");
		expect(latest.get("a")?.description).toBe("d");
	});

	it("handles a # prefix as the same folder", async () => {
		await store.update("#a", { description: "via hash" }, "replace");
		expect(store.get("a")?.description).toBe("via hash");
	});
});

describe("FolderMetaStore.removeProperty", () => {
	it("removes a key, sets modified, and treats a missing key or file as success", async () => {
		await store.create("a", "a");
		await store.update("a", { extra: 1 }, "add");
		expect(await store.removeProperty("a", "extra")).toBe(true);
		expect(store.get("a")).not.toHaveProperty("extra");
		adapter.writes.length = 0;
		expect(await store.removeProperty("a", "extra")).toBe(true);
		expect(await store.removeProperty("missing", "x")).toBe(true);
		expect(adapter.writes).toEqual([]);
		expect(await store.removeProperty("bad path!", "x")).toBe(false);
	});
});

describe("FolderMetaStore.rename", () => {
	it("moves the file to the new name and keeps its content", async () => {
		await store.create("a", "a");
		expect(await store.rename("a", "b")).toBe(true);
		expect(store.has("a")).toBe(false);
		expect(store.get("b")?.path).toBe("a");
		expect(adapter.files.has(await fileFor("a"))).toBe(false);
		expect(adapter.files.has(await fileFor("b"))).toBe(true);
	});

	it("fails when the old file is missing, the new name is taken, or a path is invalid", async () => {
		await store.create("a", "a");
		await store.create("b", "b");
		expect(await store.rename("nope", "c")).toBe(false);
		expect(await store.rename("a", "b")).toBe(false);
		expect(await store.rename("a", "bad path!")).toBe(false);
		expect(store.has("a")).toBe(true);
	});
});

describe("FolderMetaStore.remove", () => {
	it("moves the file to .trash/TagNodeMetadata under the same name, and keeps it restorable", async () => {
		await store.create("a", "a");
		const name = (await fileFor("a")).split("/").pop()!;
		expect(await store.remove("a")).toBe(true);
		expect(store.has("a")).toBe(false);
		expect(adapter.files.has(await fileFor("a"))).toBe(false);
		expect(adapter.files.get(`.trash/TagNodeMetadata/${name}`)).toContain('"path": "a"');
	});

	it("returns false when there is no file", async () => {
		expect(await store.remove("nope")).toBe(false);
	});

	it("replaces a file with the same name already in the trash (same as before, see D-31)", async () => {
		await store.create("a", "first");
		await store.remove("a");
		await store.create("a", "second");
		expect(await store.remove("a")).toBe(true);
		const name = (await fileFor("a")).split("/").pop()!;
		expect(adapter.files.get(`.trash/TagNodeMetadata/${name}`)).toContain('"name": "second"');
	});

	it("a deleted folder can be restored by moving the file back and loading", async () => {
		await store.create("a", "a");
		await store.remove("a");
		const name = (await fileFor("a")).split("/").pop()!;
		await adapter.rename(`.trash/TagNodeMetadata/${name}`, `.TagNodeMeta/${name}`);
		const fresh = new FolderMetaStore(adapter, () => FIXED);
		await fresh.load();
		expect(fresh.has("a")).toBe(true);
	});
});

describe("FolderMetaStore consistency", () => {
	it("get returns a copy", async () => {
		await store.create("a", "a");
		const copy = store.get("a")!;
		copy.description = "changed locally";
		expect(store.get("a")?.description).toBe("");
	});

	it("runs overlapping updates one after another without losing one", async () => {
		await store.create("a", "a");
		const results = await Promise.all([
			store.update("a", { tags: "1" }, "append"),
			store.update("a", { tags: "2" }, "append"),
			store.update("a", { tags: "3" }, "append"),
		]);
		expect(results).toEqual([true, true, true]);
		expect(store.get("a")?.tags).toEqual(["1", "2", "3"]);
	});

	it("a failed write answers false, leaves the cache as it was, and the next write works", async () => {
		await store.create("a", "a");
		adapter.failWrites = true;
		expect(await store.update("a", { description: "lost" }, "replace")).toBe(false);
		expect(store.get("a")?.description).toBe("");
		expect(await store.create("b", "b")).toBe(false);
		expect(store.has("b")).toBe(false);
		adapter.failWrites = false;
		expect(await store.update("a", { description: "kept" }, "replace")).toBe(true);
		expect(store.get("a")?.description).toBe("kept");
	});
});

describe("what is written to the file", () => {
	it("is two-space JSON without a trailing newline, keys in the order they were added", async () => {
		await store.create("a", "a");
		await store.update("a", { b: 2 }, "add");
		const text = adapter.files.get(await fileFor("a"))!;
		expect(text).toBe(JSON.stringify(JSON.parse(text), null, 2));
		// `b` was added after the fields of the initial object, `modified` keeps its place.
		const keys = Object.keys(JSON.parse(text) as object);
		expect(keys.indexOf("b")).toBe(keys.length - 1);
	});
});

describe("damaged files", () => {
	it("a damaged file is not loaded, and replace and removeProperty leave it alone", async () => {
		adapter.folders.add(".TagNodeMeta");
		const file = await fileFor("a/b");
		adapter.files.set(file, "{not json");
		await store.load();
		expect(await store.update("a/b", { description: "x" }, "replace")).toBe(true);
		expect(await store.removeProperty("a/b", "x")).toBe(true);
		expect(adapter.files.get(file)).toBe("{not json");
		expect(adapter.writes).toEqual([]);
	});
});

describe("staged create and remove", () => {
	it("createStaged is visible at once and written by whenIdle", async () => {
		expect(store.createStaged("a/b", "b")).toBe(true);
		expect(store.has("a/b")).toBe(true);
		expect(adapter.files.has(await fileFor("a/b"))).toBe(false);
		await store.whenIdle();
		expect(adapter.files.has(await fileFor("a/b"))).toBe(true);
		expect(store.createStaged("a/b", "b")).toBe(false);
	});

	it("a staged create is dropped again when the write fails", async () => {
		adapter.failWrites = true;
		expect(store.createStaged("a", "a")).toBe(true);
		await store.whenIdle();
		expect(store.has("a")).toBe(false);
	});

	it("a staged create is dropped when a file with that name is already on disk", async () => {
		adapter.files.set(await fileFor("a"), "{}");
		expect(store.createStaged("a", "a")).toBe(true);
		await store.whenIdle();
		expect(store.has("a")).toBe(false);
		expect(adapter.files.get(await fileFor("a"))).toBe("{}");
	});

	it("an update queued after a staged create sees the created data", async () => {
		store.createStaged("a", "a");
		await store.update("a", { description: "later" }, "replace");
		expect(store.get("a")?.description).toBe("later");
		expect(JSON.parse(adapter.files.get(await fileFor("a"))!)).toMatchObject({ name: "a", description: "later" });
	});

	it("removeStaged takes the entry out at once and moves the file when idle", async () => {
		await store.create("a", "a");
		expect(store.removeStaged("a")).toBe(true);
		expect(store.has("a")).toBe(false);
		await store.whenIdle();
		const name = (await fileFor("a")).split("/").pop()!;
		expect(adapter.files.has(".trash/TagNodeMetadata/" + name)).toBe(true);
		expect(store.removeStaged("a")).toBe(false);
	});
});

// A5-03: deleting a tag folder moves its file to .trash/TagNodeMetadata (D-31: the newest file
// with a name replaces an older one).
describe("trash move", () => {
	const trashName = async (tag: string) => (await fileFor(tag)).split("/").pop()!;

	it("creates .trash and .trash/TagNodeMetadata when they are missing", async () => {
		await store.create("a", "a");
		expect(adapter.folders.has(".trash")).toBe(false);
		await store.remove("a");
		expect(adapter.folders.has(".trash")).toBe(true);
		expect(adapter.folders.has(".trash/TagNodeMetadata")).toBe(true);
	});

	it("leaves an existing .trash folder alone", async () => {
		adapter.folders.add(".trash");
		await store.create("a", "a");
		await store.remove("a");
		expect([...adapter.folders].filter((x) => x === ".trash")).toHaveLength(1);
	});

	it("a second deletion with the same name replaces the first (D-31, option 1)", async () => {
		await store.create("a", "first");
		await store.remove("a");
		await store.create("a", "second");
		await store.remove("a");
		const trashed = [...adapter.files.keys()].filter((k) => k.startsWith(".trash/"));
		expect(trashed).toEqual([".trash/TagNodeMetadata/" + (await trashName("a"))]);
		expect(adapter.files.get(trashed[0])).toContain('"name": "second"');
		expect(adapter.files.has(await fileFor("a"))).toBe(false);
	});

	it("keeps the older trashed copy when replacing it fails", async () => {
		await store.create("a", "first");
		await store.remove("a");
		await store.create("a", "second");
		adapter.failWrites = true;
		await store.remove("a");
		adapter.failWrites = false;
		const trashed = adapter.files.get(".trash/TagNodeMetadata/" + (await trashName("a")));
		expect(trashed).toContain('"name": "first"');
		// The file that could not be moved is still in the metadata folder.
		expect(adapter.files.get(await fileFor("a"))).toContain('"name": "second"');
	});

	it("keeps the file in .TagNodeMeta when the move itself fails", async () => {
		await store.create("a", "a");
		adapter.failRenames = true;
		await store.remove("a");
		adapter.failRenames = false;
		expect(adapter.files.has(await fileFor("a"))).toBe(true);
		expect([...adapter.files.keys()].some((k) => k.startsWith(".trash/"))).toBe(false);
	});

	it("restoring is moving the file back and loading: the data returns unchanged", async () => {
		await store.create("a/b", "b");
		await store.update("a/b", { description: "keep me", Pinned: { pinned: true, locked: false } }, "replace");
		const before = store.get("a/b");
		await store.remove("a/b");
		expect(store.has("a/b")).toBe(false);
		const name = await trashName("a/b");
		await adapter.rename(".trash/TagNodeMetadata/" + name, ".TagNodeMeta/" + name);
		await store.load();
		expect(store.get("a/b")).toEqual(before);
	});
});

describe("trash move on a real directory (TagNode.deleteMeta)", () => {
	it("moves the file to .trash/TagNodeMetadata under the same name", async () => {
		const vault = createFakeVault();
		try {
			const real = new FolderMetaStore(vault.app.vault.adapter);
			const node = new TagNode("b", "a/b", null, real, new Map());
			await real.whenIdle();
			const name = `${refHash("a/b")}.json`;
			expect(readdirSync(join(vault.basePath, ".TagNodeMeta"))).toEqual([name]);
			expect(node.deleteMeta()).toBe(true);
			await real.whenIdle();
			expect(readdirSync(join(vault.basePath, ".TagNodeMeta"))).toEqual([]);
			expect(readdirSync(join(vault.basePath, ".trash", "TagNodeMetadata"))).toEqual([name]);
			expect(node.deleteMeta()).toBe(false);
		} finally {
			vault.dispose();
		}
	});
});

// A5-04: the startup scan. load() never throws, says whether it read everything, and a file that
// was not loaded is never overwritten by a later write.
describe("load failures", () => {
	it("returns true for a clean folder and for a missing one", async () => {
		expect(await store.load()).toBe(true);
		adapter.folders.add(".TagNodeMeta");
		adapter.files.set(await fileFor("a"), seedText("a"));
		expect(await store.load()).toBe(true);
	});

	it("returns false and does not throw when the folder cannot be listed", async () => {
		adapter.folders.add(".TagNodeMeta");
		adapter.files.set(await fileFor("a"), seedText("a"));
		adapter.failList = true;
		expect(await store.load()).toBe(false);
		expect(store.allPaths()).toEqual([]);
	});

	it("returns false when one file cannot be read, and still loads the others", async () => {
		adapter.folders.add(".TagNodeMeta");
		adapter.files.set(await fileFor("a"), seedText("a"));
		adapter.files.set(await fileFor("b"), seedText("b"));
		adapter.failReads.add(await fileFor("a"));
		expect(await store.load()).toBe(false);
		expect(store.allPaths()).toEqual(["b"]);
	});

	it("a skipped file (wrong name, damaged JSON) is not a failure", async () => {
		adapter.folders.add(".TagNodeMeta");
		adapter.files.set(".TagNodeMeta/not-the-hash.json", seedText("x"));
		adapter.files.set(await fileFor("bad"), "{oops");
		expect(await store.load()).toBe(true);
	});
});

describe("a file that was not loaded is never overwritten", () => {
	it("add and append refuse and leave the file as it is", async () => {
		adapter.folders.add(".TagNodeMeta");
		const file = await fileFor("a/b");
		adapter.files.set(file, "{not json");
		await store.load();
		expect(await store.update("a/b", { x: 1 }, "add")).toBe(false);
		expect(await store.update("a/b", { x: 1 }, "append")).toBe(false);
		expect(adapter.files.get(file)).toBe("{not json");
		expect(adapter.writes).toEqual([]);
	});

	it("after a failed load a staged create does not replace the real file", async () => {
		adapter.folders.add(".TagNodeMeta");
		const file = await fileFor("a");
		adapter.files.set(file, seedText("a", { description: "precious" }));
		adapter.failList = true;
		await store.load();
		adapter.failList = false;
		expect(store.createStaged("a", "a")).toBe(true);
		await store.whenIdle();
		expect(store.has("a")).toBe(false);
		expect(adapter.files.get(file)).toContain("precious");
		expect(adapter.writes).toEqual([]);
	});
});

describe("TreeRoot.create when the metadata folder cannot be read", () => {
	const settings = { folderPathsToSkip: "", showObsMetaData: false, fieldsToSkip: "", debugLogging: false };

	it("builds the tree, shows one notice, and keeps the files that exist", async () => {
		const vault = createFakeVault({ "n.md": { frontmatter: { tags: ["a"] } } });
		try {
			const dir = join(vault.basePath, ".TagNodeMeta");
			const store0 = new FolderMetaStore(vault.app.vault.adapter);
			await store0.create("a", "a");
			await store0.update("a", { description: "precious" }, "replace");
			const before = readdirSync(dir);
			(vault.app.vault.adapter as { list: unknown }).list = () => Promise.reject(new Error("list failed"));
			(Notice as unknown as { reset(): void }).reset();
			const tree = await TreeRoot.create(vault.app, settings);
			expect([...tree.getRootTags()].map((t) => t.getName())).toEqual(["a"]);
			expect((Notice as unknown as { shown: string[] }).shown).toEqual([MESSAGES.metadataLoadFailed]);
			expect(readdirSync(dir)).toEqual(before);
			expect(readFileSync(join(dir, before[0]), "utf-8")).toContain("precious");
		} finally {
			vault.dispose();
		}
	});

	it("shows no notice when everything is read", async () => {
		const vault = createFakeVault({ "n.md": { frontmatter: { tags: ["a"] } } });
		try {
			(Notice as unknown as { reset(): void }).reset();
			await TreeRoot.create(vault.app, settings);
			expect((Notice as unknown as { shown: string[] }).shown).toEqual([]);
		} finally {
			vault.dispose();
		}
	});
});
