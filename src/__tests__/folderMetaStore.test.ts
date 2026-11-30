import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	metadataAddNewProperty,
	metadataAppendToProperty,
	metadataRecomputeName,
	metadataRemoveSpecificProperty,
	metadataRenameFile,
	metadataReplaceExistingProperty,
} from "../fileEditor";
import { FolderMetaStore, type MetaAdapter } from "../io/folderMetaStore";
import type { MetaRecord } from "../types/frontmatter";
import { hashTagPath, hashTagPathAsync } from "../utils/hash";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// A5-01: the new store over an adapter. Most tests use an in-memory adapter. The parity tests
// run the old `fs` functions and the store on the same input and compare the files.

class MemoryAdapter implements MetaAdapter {
	files = new Map<string, string>();
	folders = new Set<string>();
	writes: string[] = [];
	failWrites = false;

	exists(path: string): Promise<boolean> {
		return Promise.resolve(this.files.has(path) || this.folders.has(path));
	}
	read(path: string): Promise<string> {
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
		const prefix = path + "/";
		const files = [...this.files.keys()].filter(
			(f) => f.startsWith(prefix) && !f.slice(prefix.length).includes("/"),
		);
		return Promise.resolve({ files, folders: [] });
	}
}

/** The same adapter shape over a real directory, so the store can be compared with the old code. */
function diskAdapter(base: string): MetaAdapter {
	const abs = (p: string) => join(base, p);
	return {
		exists: (p) => Promise.resolve(existsSync(abs(p))),
		read: (p) => Promise.resolve(readFileSync(abs(p), "utf-8")),
		write: (p, d) => Promise.resolve(writeFileSync(abs(p), d, "utf-8")),
		mkdir: (p) => Promise.resolve(void mkdirSync(abs(p), { recursive: true })),
		rename: (a, b) => Promise.resolve(renameSync(abs(a), abs(b))),
		remove: (p) => Promise.resolve(rmSync(abs(p))),
		list: (p) =>
			Promise.resolve({
				files: readdirSync(abs(p)).map((n) => `${p}/${n}`),
				folders: [],
			}),
	};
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
			expect(await hashTagPathAsync(p)).toBe(hashTagPath(p));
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

// The new store and the old fs functions must leave the same file for the same input.
describe("parity with the old fs functions", () => {
	let vault: FakeVault;
	let base: string;
	let disk: FolderMetaStore;

	beforeEach(() => {
		vault = createFakeVault();
		base = mkdtempSync(join(tmpdir(), "tag-folder-store-"));
		disk = new FolderMetaStore(diskAdapter(base), () => FIXED);
	});
	afterEach(() => {
		vault.dispose();
		rmSync(base, { recursive: true, force: true });
	});

	const TAG = "a/b";
	const initial: Array<[string, Record<string, unknown> | null]> = [
		["no file", null],
		// A file always has its `path` (the store only loads files that do; see the load tests).
		["only path", { path: "a/b" }],
		["with data", { path: "a/b", description: "d", list: ["x"], Pinned: { pinned: true, locked: false } }],
	];
	const payloads: Array<[string, MetaRecord]> = [
		["new key", { fresh: 1 }],
		["existing key", { description: "changed" }],
		["same value", { description: "d" }],
		["list value", { list: "y" }],
		["list into list", { list: ["y", "z"] }],
		["object value", { Pinned: { pinned: false, locked: false } }],
		["modified next to a key", { description: "q", modified: "1990-01-01T00:00:00.000Z" }],
		["empty payload", {}],
	];

	function stored(path: string): Record<string, unknown> | null {
		if (!existsSync(path)) return null;
		const { modified: _m, ...rest } = JSON.parse(readFileSync(path, "utf-8")) as Record<string, unknown>;
		return rest;
	}

	for (const [initName, init] of initial) {
		for (const op of ["add", "replace", "append"] as const) {
			for (const [payloadName, payload] of payloads) {
				it(`${op} / ${initName} / ${payloadName}`, async () => {
					const oldFile = metadataRecomputeName(vault.app, TAG);
					const newFile = join(base, await fileFor(TAG));
					mkdirSync(join(oldFile, ".."), { recursive: true });
					mkdirSync(join(newFile, ".."), { recursive: true });
					if (init) {
						writeFileSync(oldFile, JSON.stringify(init, null, 2));
						writeFileSync(newFile, JSON.stringify(init, null, 2));
						await disk.load();
					}
					const oldCall = { add: metadataAddNewProperty, replace: metadataReplaceExistingProperty, append: metadataAppendToProperty }[op];
					const oldResult = oldCall(vault.app, TAG, payload);
					const newResult = await disk.update(TAG, payload, op);
					expect(newResult).toBe(oldResult);
					expect(stored(newFile)).toEqual(stored(oldFile));
					if (existsSync(oldFile)) {
						// Same decision about writing: modified is set in both or in neither.
						const oldHas = (JSON.parse(readFileSync(oldFile, "utf-8")) as { modified?: string }).modified;
						const newHas = (JSON.parse(readFileSync(newFile, "utf-8")) as { modified?: string }).modified;
						expect(newHas === FIXED).toBe(oldHas !== undefined && oldHas !== (init as { modified?: string } | null)?.modified);
					}
				});
			}
		}
	}

	it("removeProperty and rename give the same files as the old functions", async () => {
		const seed = { path: TAG, name: "b", extra: 1 };
		const oldFile = metadataRecomputeName(vault.app, TAG);
		const newFile = join(base, await fileFor(TAG));
		mkdirSync(join(oldFile, ".."), { recursive: true });
		mkdirSync(join(newFile, ".."), { recursive: true });
		writeFileSync(oldFile, JSON.stringify(seed, null, 2));
		writeFileSync(newFile, JSON.stringify(seed, null, 2));
		await disk.load();

		expect(metadataRemoveSpecificProperty(vault.app, TAG, "extra")).toBe(true);
		expect(await disk.removeProperty(TAG, "extra")).toBe(true);
		expect(stored(newFile)).toEqual(stored(oldFile));

		expect(metadataRenameFile(vault.app, TAG, "a/c")).toBe(true);
		expect(await disk.rename(TAG, "a/c")).toBe(true);
		expect(readdirSync(join(base, ".TagNodeMeta"))).toEqual(
			readdirSync(join(oldFile, "..")),
		);
		// Renaming again fails the same way in both (old file gone).
		expect(metadataRenameFile(vault.app, TAG, "a/c")).toBe(false);
		expect(await disk.rename(TAG, "a/c")).toBe(false);
	});
});
