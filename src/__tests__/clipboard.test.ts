import { describe, expect, it } from "vitest";
import {
	isClipboardPayload,
	parseClipboardPayload,
	type ClipboardPayload,
} from "../types/clipboard";

const valid: ClipboardPayload = {
	mode: "copy",
	files: ["a.md", "Projects/b.md"],
	folders: ["work/plan"],
	parent: "work",
};

describe("isClipboardPayload", () => {
	it("accepts a payload as copy and cut write it", () => {
		expect(isClipboardPayload(valid)).toBe(true);
		expect(isClipboardPayload({ ...valid, mode: "cut" })).toBe(true);
	});

	it("accepts empty lists and the root as parent", () => {
		expect(isClipboardPayload({ ...valid, files: [], folders: [], parent: "" })).toBe(true);
	});

	it("accepts extra fields", () => {
		expect(isClipboardPayload({ ...valid, version: 2 })).toBe(true);
	});

	it("rejects a payload with a missing field", () => {
		for (const key of ["mode", "files", "folders", "parent"] as const) {
			const { [key]: _removed, ...rest } = valid;
			expect(isClipboardPayload(rest)).toBe(false);
		}
	});

	it("rejects fields of the wrong type", () => {
		expect(isClipboardPayload({ ...valid, mode: "move" })).toBe(false);
		expect(isClipboardPayload({ ...valid, files: "a.md" })).toBe(false);
		expect(isClipboardPayload({ ...valid, files: ["a.md", 3] })).toBe(false);
		expect(isClipboardPayload({ ...valid, folders: null })).toBe(false);
		expect(isClipboardPayload({ ...valid, parent: 5 })).toBe(false);
	});

	it("rejects values that are not objects", () => {
		expect(isClipboardPayload(null)).toBe(false);
		expect(isClipboardPayload(undefined)).toBe(false);
		expect(isClipboardPayload("copy")).toBe(false);
		expect(isClipboardPayload([valid])).toBe(false);
	});
});

describe("parseClipboardPayload", () => {
	it("parses what copy writes", () => {
		expect(parseClipboardPayload(JSON.stringify(valid))).toEqual(valid);
	});

	it("gives null for text that is not JSON", () => {
		expect(parseClipboardPayload("a.md\nb.md")).toBeNull();
		expect(parseClipboardPayload("")).toBeNull();
	});

	it("gives null for JSON that is not a payload", () => {
		expect(parseClipboardPayload("[]")).toBeNull();
		expect(parseClipboardPayload('{"files":["a.md"]}')).toBeNull();
		expect(parseClipboardPayload("null")).toBeNull();
	});
});
