import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	metadataAddNewProperty,
	metadataAppendToProperty,
	metadataReadAllFrontmatter,
	metadataReadSpecificProperty,
	metadataRecomputeName,
	metadataRemoveSpecificProperty,
	metadataReplaceExistingProperty,
} from "../fileEditor";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// Characterization tests for the folder metadata JSON functions (`.TagNodeMeta/<hash>.json`).
// They were first run against the code before A1-03 typed it, so they prove typing changed
// nothing observable. Each test gets its own throwaway vault directory.

let vault: FakeVault;
const TAG = "a/b";

function file(): string {
	return metadataRecomputeName(vault.app, TAG);
}

function seed(content: string): void {
	mkdirSync(file().replace(/[^\\/]+$/, ""), { recursive: true });
	writeFileSync(file(), content, "utf-8");
}

// A4-15: a write that changes a value also sets `modified` (D-45). This helper leaves it out,
// because folderModified.test.ts tests that rule.
function stored(): unknown {
	const { modified: _modified, ...rest } = JSON.parse(readFileSync(file(), "utf-8")) as Record<
		string,
		unknown
	>;
	return rest;
}

beforeEach(() => {
	vault = createFakeVault();
});

afterEach(() => {
	vault.dispose();
});

describe("metadataReadAllFrontmatter", () => {
	it("returns null when the file does not exist", () => {
		expect(metadataReadAllFrontmatter(vault.app, TAG)).toBeNull();
	});

	it("returns the stored object", () => {
		seed('{"path":"a/b","description":"hi","Pinned":{"pinned":true,"locked":false}}');
		expect(metadataReadAllFrontmatter(vault.app, TAG)).toEqual({
			path: "a/b",
			description: "hi",
			Pinned: { pinned: true, locked: false },
		});
	});

	it("returns null for invalid JSON", () => {
		seed("{not json");
		expect(metadataReadAllFrontmatter(vault.app, TAG)).toBeNull();
	});

	// Behavior change in A1-03: a file whose JSON root is not an object (for example an array)
	// used to be returned as it was. It now reads as null, like an invalid file, so it is left alone.
	it("returns null when the JSON root is not an object", () => {
		seed("[1,2]");
		expect(metadataReadAllFrontmatter(vault.app, TAG)).toBeNull();
		seed('"text"');
		expect(metadataReadAllFrontmatter(vault.app, TAG)).toBeNull();
	});

	it("returns null for an invalid tag path", () => {
		expect(metadataReadAllFrontmatter(vault.app, "not valid!")).toBeNull();
	});
});

describe("metadataReadSpecificProperty", () => {
	it("returns the property, or undefined when missing", () => {
		seed('{"description":"hi"}');
		expect(metadataReadSpecificProperty(vault.app, TAG, "description")).toBe("hi");
		expect(metadataReadSpecificProperty(vault.app, TAG, "nope")).toBeUndefined();
	});

	it("returns undefined when the file does not exist", () => {
		expect(metadataReadSpecificProperty(vault.app, TAG, "description")).toBeUndefined();
	});
});

describe("metadataAddNewProperty", () => {
	it("adds only keys that do not exist yet", () => {
		seed('{"description":"keep","Bookmarked":false}');
		const ok = metadataAddNewProperty(vault.app, TAG, {
			description: "ignored",
			Pinned: { pinned: true, locked: false },
		});
		expect(ok).toBe(true);
		expect(stored()).toEqual({
			description: "keep",
			Bookmarked: false,
			Pinned: { pinned: true, locked: false },
		});
	});

	it("creates the content when the file does not exist", () => {
		mkdirSync(file().replace(/[^\\/]+$/, ""), { recursive: true });
		expect(metadataAddNewProperty(vault.app, TAG, { description: "new" })).toBe(true);
		expect(stored()).toEqual({ description: "new" });
	});

	it("writes two space indented JSON", () => {
		seed('{"a":1}');
		metadataAddNewProperty(vault.app, TAG, { b: 2 });
		const text = readFileSync(file(), "utf-8");
		expect(text).toBe(JSON.stringify(JSON.parse(text), null, 2));
		expect(Object.keys(JSON.parse(text) as object)).toEqual(["a", "b", "modified"]);
	});
});

describe("metadataReplaceExistingProperty", () => {
	it("sets the given keys, adding any that are missing", () => {
		seed('{"description":"old","Bookmarked":false}');
		expect(
			metadataReplaceExistingProperty(vault.app, TAG, { description: "new", extra: 1 }),
		).toBe(true);
		expect(stored()).toEqual({ description: "new", Bookmarked: false, extra: 1 });
	});

	it("does nothing and reports success when the file does not exist", () => {
		expect(metadataReplaceExistingProperty(vault.app, TAG, { description: "x" })).toBe(true);
		expect(metadataReadAllFrontmatter(vault.app, TAG)).toBeNull();
	});

	it("leaves a damaged file untouched", () => {
		seed("{not json");
		expect(metadataReplaceExistingProperty(vault.app, TAG, { description: "x" })).toBe(true);
		expect(readFileSync(file(), "utf-8")).toBe("{not json");
	});
});

describe("metadataAppendToProperty", () => {
	it("appends to an existing list", () => {
		seed('{"list":["a"]}');
		metadataAppendToProperty(vault.app, TAG, { list: "b" });
		expect(stored()).toEqual({ list: ["a", "b"] });
	});

	it("appends a list to a list", () => {
		seed('{"list":["a"]}');
		metadataAppendToProperty(vault.app, TAG, { list: ["b", "c"] });
		expect(stored()).toEqual({ list: ["a", "b", "c"] });
	});

	it("turns an existing scalar into a list", () => {
		seed('{"x":"a"}');
		metadataAppendToProperty(vault.app, TAG, { x: "b" });
		expect(stored()).toEqual({ x: ["a", "b"] });
	});

	it("adds a key that does not exist yet", () => {
		seed("{}");
		metadataAppendToProperty(vault.app, TAG, { x: "b" });
		expect(stored()).toEqual({ x: "b" });
	});
});

describe("metadataRemoveSpecificProperty", () => {
	it("removes one key and keeps the rest", () => {
		seed('{"a":1,"b":2}');
		expect(metadataRemoveSpecificProperty(vault.app, TAG, "a")).toBe(true);
		expect(stored()).toEqual({ b: 2 });
	});

	it("reports success without writing when the file does not exist", () => {
		expect(metadataRemoveSpecificProperty(vault.app, TAG, "a")).toBe(true);
		expect(metadataReadAllFrontmatter(vault.app, TAG)).toBeNull();
	});

	it("leaves a damaged file untouched", () => {
		seed("{not json");
		expect(metadataRemoveSpecificProperty(vault.app, TAG, "a")).toBe(true);
		expect(readFileSync(file(), "utf-8")).toBe("{not json");
	});
});
