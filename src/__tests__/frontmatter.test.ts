import { describe, expect, it } from "vitest";
import {
	asList,
	getTags,
	parseJsonRecord,
	toStringList,
	tryParseJsonRecord,
} from "../types/frontmatter";
import { parseFolderMetadata, type FolderMetadata } from "../types/metadata";

describe("getTags", () => {
	it("reads a list of tags", () => {
		expect(getTags({ tags: ["a", "b/c"] })).toEqual(["a", "b/c"]);
	});

	it("reads a single string as one tag", () => {
		expect(getTags({ tags: "a/b" })).toEqual(["a/b"]);
	});

	it("does not split a string on commas or spaces (current behavior)", () => {
		expect(getTags({ tags: "a, b" })).toEqual(["a, b"]);
	});

	it("strips one leading #", () => {
		expect(getTags({ tags: ["#a", "##b", "c#d"] })).toEqual(["a", "#b", "c#d"]);
		expect(getTags({ tags: "#a/b" })).toEqual(["a/b"]);
	});

	it("drops members that are not strings", () => {
		expect(getTags({ tags: ["a", 5, null, { x: 1 }, ["b"], "c"] })).toEqual(["a", "c"]);
	});

	it("keeps empty strings inside a list (current behavior)", () => {
		expect(getTags({ tags: ["", "a"] })).toEqual(["", "a"]);
	});

	it("gives an empty list when tags is missing, empty or of another type", () => {
		expect(getTags({})).toEqual([]);
		expect(getTags({ tags: "" })).toEqual([]);
		expect(getTags({ tags: [] })).toEqual([]);
		expect(getTags({ tags: null })).toEqual([]);
		expect(getTags({ tags: 5 })).toEqual([]);
		expect(getTags({ tags: { a: 1 } })).toEqual([]);
	});

	it("accepts a missing frontmatter", () => {
		expect(getTags(null)).toEqual([]);
		expect(getTags(undefined)).toEqual([]);
	});
});

describe("asList", () => {
	it("returns the very same array so callers can edit it in place", () => {
		const list = ["a"];
		expect(asList(list)).toBe(list);
	});

	it("wraps anything else in a one-element list, keeping the value as it is", () => {
		expect(asList("a")).toEqual(["a"]);
		expect(asList(5)).toEqual([5]);
		expect(asList(null)).toEqual([null]);
	});
});

describe("toStringList", () => {
	it("wraps a string", () => {
		expect(toStringList("x")).toEqual(["x"]);
	});

	it("returns the strings of a list and drops other members", () => {
		expect(toStringList(["x", "y"])).toEqual(["x", "y"]);
		expect(toStringList(["x", 1, null, "y"])).toEqual(["x", "y"]);
	});

	it("gives an empty list for undefined, empty string and other types", () => {
		expect(toStringList(undefined)).toEqual([]);
		expect(toStringList(null)).toEqual([]);
		expect(toStringList("")).toEqual([]);
		expect(toStringList(5)).toEqual([]);
		expect(toStringList({ a: "b" })).toEqual([]);
	});
});

describe("FolderMetadata", () => {
	// A real `.TagNodeMeta` file written by the plugin. Assigning it to FolderMetadata is a
	// compile-time check that the type accepts what the plugin really stores.
	const sample: FolderMetadata = {
		path: "a",
		name: "a",
		created: "2026-11-20T13:08:59.944Z",
		modified: "2026-11-27T20:32:42.956Z",
		description: "this is folder a",
		legend: {
			Red: "",
			Orange: "this is a test",
			Yellow: "test",
			Green: "",
			Blue: "",
			Purple: "",
		},
		raindropLink: "",
	};

	it("round-trips a real folder metadata file through parseJsonRecord", () => {
		expect(parseJsonRecord(JSON.stringify(sample, null, 2))).toEqual(sample);
	});

	it("accepts the keys added later by the attribute methods", () => {
		const withAttributes: FolderMetadata = {
			...sample,
			SelfLegend: { legend: "Red", locked: false },
			Pinned: { pinned: true, locked: false },
			Bookmarked: true,
		};
		expect(withAttributes.Pinned?.pinned).toBe(true);
	});
});

describe("tryParseJsonRecord", () => {
	it("parses an object", () => {
		expect(tryParseJsonRecord('{"a":1}')).toEqual({ a: 1 });
		expect(tryParseJsonRecord("{}")).toEqual({});
	});

	it("gives null, not {}, for invalid JSON and for a root that is not an object", () => {
		expect(tryParseJsonRecord("{not json")).toBeNull();
		expect(tryParseJsonRecord("")).toBeNull();
		expect(tryParseJsonRecord("[1]")).toBeNull();
		expect(tryParseJsonRecord("7")).toBeNull();
		expect(tryParseJsonRecord("null")).toBeNull();
	});
});

describe("parseFolderMetadata", () => {
	it("parses a folder metadata file and keeps unknown keys", () => {
		expect(parseFolderMetadata('{"path":"a","custom":[1]}')).toEqual({
			path: "a",
			custom: [1],
		});
	});

	it("gives null for a damaged file", () => {
		expect(parseFolderMetadata("{not json")).toBeNull();
		expect(parseFolderMetadata("[]")).toBeNull();
	});
});

describe("parseJsonRecord", () => {
	it("parses an object and keeps unknown keys and nested values", () => {
		expect(parseJsonRecord('{"path":"a/b","extra":{"n":[1,2]},"flag":true}')).toEqual({
			path: "a/b",
			extra: { n: [1, 2] },
			flag: true,
		});
	});

	it("gives {} for invalid JSON", () => {
		expect(parseJsonRecord("{not json")).toEqual({});
		expect(parseJsonRecord("")).toEqual({});
	});

	it("gives {} when the root is not an object", () => {
		expect(parseJsonRecord("[1,2]")).toEqual({});
		expect(parseJsonRecord("42")).toEqual({});
		expect(parseJsonRecord('"text"')).toEqual({});
		expect(parseJsonRecord("null")).toEqual({});
	});
});
