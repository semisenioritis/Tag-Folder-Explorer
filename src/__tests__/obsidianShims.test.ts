import { afterEach, describe, expect, it } from "vitest";
import type { App, View } from "obsidian";
import { FileSystemAdapter } from "obsidian";
import { getPropertyTypes, getVaultBasePath, isFileExplorerView } from "../utils/obsidianShims";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

let vault: FakeVault | undefined;

afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

describe("getVaultBasePath", () => {
	it("returns the base path of a desktop adapter", () => {
		vault = createFakeVault();
		expect(getVaultBasePath(vault.app)).toBe(vault.basePath);
	});

	it("returns an empty string for an adapter that is not a FileSystemAdapter", () => {
		const app = { vault: { adapter: { getBasePath: () => "/nope" } } } as unknown as App;
		expect(getVaultBasePath(app)).toBe("");
	});

	it("is an instance check, not a name check", () => {
		const adapter = new FileSystemAdapter();
		adapter.getBasePath = () => "/vault";
		const app = { vault: { adapter } } as unknown as App;
		expect(getVaultBasePath(app)).toBe("/vault");
	});
});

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
