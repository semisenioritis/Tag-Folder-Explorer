import { describe, expect, it } from "vitest";
import type { App, View } from "obsidian";
import { getPropertyTypes, isFileExplorerView } from "../utils/obsidianShims";

describe("getPropertyTypes", () => {
	it("returns the property types Obsidian knows", () => {
		const app = {
			metadataTypeManager: { properties: { status: { widget: "text" } } },
		} as unknown as App;
		expect(getPropertyTypes(app)).toEqual({ status: { widget: "text" } });
	});

	it("returns an empty object when the type manager or its properties are missing", () => {
		expect(getPropertyTypes({} as unknown as App)).toEqual({});
		expect(getPropertyTypes({ metadataTypeManager: {} } as unknown as App)).toEqual({});
	});
});

describe("isFileExplorerView", () => {
	it("accepts a view that can reveal a file", () => {
		const view = { revealInFolder: () => undefined } as unknown as View;
		expect(isFileExplorerView(view)).toBe(true);
	});

	it("rejects a view without revealInFolder, or where it is not a function", () => {
		expect(isFileExplorerView({} as View)).toBe(false);
		expect(isFileExplorerView({ revealInFolder: "yes" } as unknown as View)).toBe(false);
	});
});
