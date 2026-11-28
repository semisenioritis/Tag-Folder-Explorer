import { describe, expect, it, vi } from "vitest";
import type { App } from "obsidian";
import { TFile } from "obsidian";
import { initWorkspaceHelpers, openFileInNewTab, openTagExplorerInNewTab } from "../windows";

// The helpers keep the App given by initWorkspaceHelpers in module state, so these two tests run
// in order in one file: first the guard before any App is set, then the helpers with one.

describe("workspace helpers", () => {
	it("refuse to run before the plugin has initialised them", async () => {
		await expect(openFileInNewTab("a.md")).rejects.toThrow("before the plugin loaded");
	});

	it("open a note in a background tab once initialised", async () => {
		const file = new TFile();
		const openFile = vi.fn().mockResolvedValue(undefined);
		const setViewState = vi.fn().mockResolvedValue(undefined);
		const app = {
			vault: { getAbstractFileByPath: (path: string) => (path === "a.md" ? file : null) },
			workspace: { getLeaf: () => ({ openFile, setViewState }) },
		} as unknown as App;
		initWorkspaceHelpers(app);

		await openFileInNewTab("a.md");
		expect(openFile).toHaveBeenCalledWith(file, { active: false });

		await openFileInNewTab("missing.md");
		expect(openFile).toHaveBeenCalledTimes(1);

		await openTagExplorerInNewTab("#work/plan/");
		expect(setViewState).toHaveBeenCalledWith({
			type: "tag-explorer-view",
			active: false,
			state: { currentPath: "work/plan", backPaths: [], forwardPaths: [] },
		});
	});
});
