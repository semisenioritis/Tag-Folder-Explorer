import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { VIEW_TYPE_TAG_EXPLORER } from "../constants";
import { metadataRecomputeName } from "../fileEditor";
import { hashTagPath } from "../utils/hash";
import { normalizeTag } from "../utils/tags";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// A2-04: the duplicated helpers were collapsed into one copy each. These tests compare every new
// helper with a verbatim copy of the implementation it replaced, so unifying them is proven neutral.

/** Verbatim copy of the old `hashPath` (it existed three times). */
function legacyHashPath(path: string): string {
	return createHash("sha256").update(path).digest("hex");
}
// `sanitizeFileName` and `toHashtagSafe` were collapsed here in A2-04 and removed later: names are now
// checked, never cleaned (D-38 renaming, D-39 creating). See nameValidation.test.ts.

describe("constants", () => {
	it("keeps the view type id that is stored in users' saved layouts", () => {
		expect(VIEW_TYPE_TAG_EXPLORER).toBe("tag-explorer-view");
	});
});

describe("hashTagPath", () => {
	// Literal SHA-256 hex digests, computed independently with Node. These are the file names of
	// real `.TagNodeMeta/<hash>.json` files, so they must never change.
	const vectors: [string, string][] = [
		["abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
		["a/b", "c14cddc033f64b9dea80ea675cf280a015e672516090a5626781153dc68fea11"],
		["Projects/Work", "5ad3177a250689fd25e4c912664121cdac37331d4258ac4fd21c292573a55167"],
		["", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
	];
	it.each(vectors)("%j -> known digest", (input, digest) => {
		expect(hashTagPath(input)).toBe(digest);
	});

	it("matches the old hashPath for assorted inputs, including unicode", () => {
		for (const s of ["x", "a/b/c", "日本語/タグ", "emoji/🏠", "with space", "#a"]) {
			expect(hashTagPath(s)).toBe(legacyHashPath(s));
		}
	});

	it("hashes its input as given: no hidden removal of a leading '#'", () => {
		expect(hashTagPath("#a/b")).not.toBe(hashTagPath("a/b"));
	});
});

describe("normalizeTag", () => {
	const cases: [string, string][] = [
		["#a", "a"],
		["a", "a"],
		["#a/b", "a/b"],
		["##a", "#a"], // removes one '#' only, as the inline expressions did
		["", ""],
		["#", ""],
		["a#b", "a#b"],
	];
	it.each(cases)("%j -> %j", (input, expected) => {
		expect(normalizeTag(input)).toBe(expected);
		// the inline expression this helper replaced
		expect(normalizeTag(input)).toBe(input.startsWith("#") ? input.slice(1) : input);
	});
});

describe("metadata file name still equals the hash (existing data keeps loading)", () => {
	let vault: FakeVault | undefined;
	afterEach(() => {
		vault?.dispose();
		vault = undefined;
	});

	it("metadataRecomputeName uses sha256(tagPath).json and drops a leading '#' first", () => {
		vault = createFakeVault();
		// make the folder exist so the function can run against a real directory
		const withHash = metadataRecomputeName(vault.app, "a/b");
		mkdirSync(withHash.replace(/[^\\/]+$/, ""), { recursive: true });
		writeFileSync(withHash, "{}");
		expect(withHash.endsWith(`.TagNodeMeta${withHash.includes("\\") ? "\\" : "/"}${hashTagPath("a/b")}.json`)).toBe(true);
		expect(metadataRecomputeName(vault.app, "#a/b")).toBe(withHash);
	});
});
