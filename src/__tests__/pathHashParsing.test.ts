import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkIfTagIsValid } from "../utils/tags";
import { FolderMetaStore } from "../io/folderMetaStore";
import type { TagFolderPluginSettings } from "../settings";
import { TagNode } from "../TagNode";
import { TreeRoot } from "../TreeRoot";
import { hashTagPath } from "./helpers/refHash";
import { getNearestExistingPath } from "../utils/paths";
import { normalizeTag } from "../utils/tags";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// A7-04: the small functions whose output is stored on disk or shown to the user. The file name
// of a folder's metadata is the SHA-256 of its tag path, so those values must never change
// (A5 replaces Node crypto with Web Crypto and has to produce the same names). The checked-in
// hashes below were computed once with Node and are the reference.
//
// Already covered elsewhere and not repeated here: getTags, toStringList, parseJsonRecord,
// tryParseJsonRecord and parseFolderMetadata (frontmatter.test.ts), isClipboardPayload
// (clipboard.test.ts), checkFileName and checkFolderName (nameValidation.test.ts).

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

const KNOWN: [string, string][] = [
	["a", "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb"],
	["a/b", "c14cddc033f64b9dea80ea675cf280a015e672516090a5626781153dc68fea11"],
	["work/plan", "a3eee28e73cc5d75a2fac47a3c1035f8c5479937cbdee5f5af2b4a683b700c6a"],
	["Work_2026-q1/Sub-Topic", "8483db4bab0da480f8fabba39abcf06c88ee3cf20b59dc442b4e73792becd346"],
	["#a", "302d59c4f9e75750166105ea1d8b36730ed611cbb4312c01aee763d25ee39231"],
	["", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
];

describe("hashTagPath", () => {
	it.each(KNOWN)("%j hashes to the recorded SHA-256", (input, expected) => {
		expect(hashTagPath(input)).toBe(expected);
	});

	it("is lower-case hex, 64 characters, and differs for different paths", () => {
		const names = KNOWN.map(([input]) => hashTagPath(input));
		for (const n of names) expect(n).toMatch(/^[0-9a-f]{64}$/);
		expect(new Set(names).size).toBe(names.length);
	});

	it("hashes the text as given: case, a leading # and a trailing slash all change the result", () => {
		expect(hashTagPath("A")).not.toBe(hashTagPath("a"));
		expect(hashTagPath("#a")).not.toBe(hashTagPath("a"));
		expect(hashTagPath("a/")).not.toBe(hashTagPath("a"));
	});

	it("hashes non-ASCII text as UTF-8 (the same bytes as Node's createHash)", () => {
		for (const s of ["é", "日本語", "😀/a"]) {
			expect(hashTagPath(s)).toBe(createHash("sha256").update(s, "utf8").digest("hex"));
		}
	});
});

describe("normalizeTag", () => {
	it.each([
		["#a/b", "a/b"],
		["a/b", "a/b"],
		["#", ""],
		["", ""],
		["##a", "#a"],
		[" #a", " #a"],
		["a#b", "a#b"],
	])("%j -> %j (removes one leading # only)", (input, expected) => {
		expect(normalizeTag(input)).toBe(expected);
	});
});

describe("checkIfTagIsValid (cases beyond lintRuleFixes.test.ts)", () => {
	const cases: [string, boolean][] = [
		["A", true],
		["0", true],
		["_", true],
		["-", true],
		["a/-/b", true],
		["#A_1/b-2", true],
		["a/b/c/d/e/f/g/h", true],
		[" a", false],
		["a ", false],
		["a\tb", false],
		["a\nb", false],
		["#a b", false],
		["#a/ b", false],
		["a/#b", false],
		["a@b", false],
		["a+b", false],
		["a,b", false],
		["a;b", false],
		["😀", false],
	];
	it.each(cases)("%j -> %s", (tag, expected) => {
		expect(checkIfTagIsValid(tag)).toBe(expected);
	});
});

describe("the metadata file name", () => {
	it("the store writes <vault>/.TagNodeMeta/<sha256>.json", async () => {
		vault = createFakeVault();
		const store = new FolderMetaStore(vault.app.vault.adapter);
		await store.create("a/b", "b");
		expect(readdirSync(join(vault.basePath, ".TagNodeMeta"))).toEqual([`${KNOWN[1][1]}.json`]);
	});

	it("a leading # is dropped before hashing, so #a/b and a/b share a file", async () => {
		vault = createFakeVault();
		const store = new FolderMetaStore(vault.app.vault.adapter);
		expect(await store.create("#a/b", "b")).toBe(true);
		expect(await store.create("a/b", "b")).toBe(false);
		expect(readdirSync(join(vault.basePath, ".TagNodeMeta"))).toEqual([`${KNOWN[1][1]}.json`]);
	});

	it("update gives false for an invalid tag path and writes nothing", async () => {
		vault = createFakeVault();
		const store = new FolderMetaStore(vault.app.vault.adapter);
		for (const bad of ["", "#", "a b", "a//b", "/a", "a/"]) {
			expect(await store.update(bad, { x: 1 }, "add")).toBe(false);
		}
		expect(existsSync(join(vault.basePath, ".TagNodeMeta"))).toBe(false);
	});

	it("TagNode writes its file under the hash of its own path", async () => {
		vault = createFakeVault();
		const store = new FolderMetaStore(vault.app.vault.adapter);
		new TagNode("b", "a/b", null, store, new Map());
		await store.whenIdle();
		expect(readdirSync(join(vault.basePath, ".TagNodeMeta"))).toEqual([`${KNOWN[1][1]}.json`]);
	});

	it("TagNode with a leading # in its path uses the same file as the path without it (changed in A5-02)", async () => {
		// Before A5-02 the node hashed "#a" and the readers hashed "a", so they disagreed. The
		// store drops the # in one place. A tag node never has a # in practice.
		vault = createFakeVault();
		const store = new FolderMetaStore(vault.app.vault.adapter);
		new TagNode("#a", "#a", null, store, new Map());
		await store.whenIdle();
		expect(readdirSync(join(vault.basePath, ".TagNodeMeta"))).toEqual([`${hashTagPath("a")}.json`]);
	});
});

describe("reading a tag path back from a metadata file (TreeRoot build)", () => {
	function writeMeta(v: FakeVault, fileBase: string, text: string): void {
		const dir = join(v.basePath, ".TagNodeMeta");
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, fileBase), text, "utf-8");
	}
	async function build(files: Record<string, string>): Promise<TreeRoot> {
		vault = createFakeVault();
		for (const [name, text] of Object.entries(files)) writeMeta(vault, name, text);
		return TreeRoot.create(vault.app, settings);
	}
	const json = (path: unknown) => JSON.stringify({ path });

	it("accepts a file whose name is the hash of its path", async () => {
		const tree = await build({ [`${hashTagPath("a/b")}.json`]: json("a/b") });
		expect(tree.getNode("a/b")).not.toBeNull();
	});

	it("strips one leading # from the stored path before comparing and before using it", async () => {
		const tree = await build({ [`${hashTagPath("a")}.json`]: json("#a") });
		expect(tree.getNode("a")).not.toBeNull();
		expect(tree.getNode("#a")).toBeNull();
	});

	it("rejects a file whose name does not match the hash, including an upper-case hash", async () => {
		const tree = await build({
			"wrong.json": json("x"),
			[`${hashTagPath("y").toUpperCase()}.json`]: json("y"),
			[`${hashTagPath("other")}.json`]: json("z"),
		});
		expect([...tree.getRootTags()]).toHaveLength(0);
	});

	it("rejects a file with no path, a path that is not a string, or JSON that is not an object", async () => {
		const tree = await build({
			[`${hashTagPath("n")}.json`]: JSON.stringify({ name: "n" }),
			[`${hashTagPath("1")}.json`]: json(1),
			[`${hashTagPath("null")}.json`]: "null",
			[`${hashTagPath("arr")}.json`]: "[]",
			[`${hashTagPath("str")}.json`]: '"str"',
			[`${hashTagPath("bad")}.json`]: "{ nope",
		});
		expect([...tree.getRootTags()]).toHaveLength(0);
	});

	it("ignores a file with an empty or blank path", async () => {
		const tree = await build({
			[`${hashTagPath("")}.json`]: json(""),
			[`${hashTagPath("   ")}.json`]: json("   "),
		});
		expect([...tree.getRootTags()]).toHaveLength(0);
	});

	it("current behavior: the stored path is not checked with checkIfTagIsValid, so a folder with a trailing slash is read back as its parent name", async () => {
		const tree = await build({ [`${hashTagPath("a/")}.json`]: json("a/") });
		expect(tree.getNode("a")).not.toBeNull();
	});

	it("current behavior: a path with two # is accepted when the file is named for the path with one # removed", async () => {
		const tree = await build({ [`${hashTagPath("#a")}.json`]: json("##a") });
		expect([...tree.getRootTags()].map((t) => t.getPath())).toEqual(["#a"]);
	});
});

describe("getNearestExistingPath", () => {
	const existing = new Set(["a", "a/b", "x/y"]);
	const exists = (p: string) => existing.has(p);

	it("returns the path itself when it exists", () => {
		expect(getNearestExistingPath("a/b", exists)).toBe("a/b");
	});

	it("walks up to the nearest parent that exists", () => {
		expect(getNearestExistingPath("a/b/c/d", exists)).toBe("a/b");
		expect(getNearestExistingPath("a/zzz", exists)).toBe("a");
	});

	it("returns the root when nothing on the way up exists", () => {
		expect(getNearestExistingPath("q/r/s", exists)).toBe("");
		expect(getNearestExistingPath("x", exists)).toBe("");
	});

	it("trims spaces and surrounding slashes first", () => {
		expect(getNearestExistingPath("  /a/b/  ", exists)).toBe("a/b");
		expect(getNearestExistingPath("//a//", exists)).toBe("a");
	});

	it("treats an empty, blank or missing path as the root without asking", () => {
		const asked: string[] = [];
		const spy = (p: string) => (asked.push(p), true);
		expect(getNearestExistingPath("", spy)).toBe("");
		expect(getNearestExistingPath("   ", spy)).toBe("");
		expect(getNearestExistingPath(undefined as unknown as string, spy)).toBe("");
		expect(asked).toEqual([]);
	});

	it("asks from the longest candidate to the shortest, once each", () => {
		const asked: string[] = [];
		getNearestExistingPath("a/b/c", (p) => (asked.push(p), false));
		expect(asked).toEqual(["a/b/c", "a/b", "a"]);
	});

	it("current behavior: an inner empty segment is kept, so a//b is tried as written, then as a", () => {
		const asked: string[] = [];
		getNearestExistingPath("a//b", (p) => (asked.push(p), false));
		expect(asked).toEqual(["a//b", "a/", "a"]);
	});
});
