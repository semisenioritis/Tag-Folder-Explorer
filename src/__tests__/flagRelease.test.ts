import { TFile } from "obsidian";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A4-10: every operation that takes the shared flag releases it on every way out. A failed
// operation must never leave the plugin locked ("Inconsistency flag is true" for every later
// action). The table covers each error branch of renameFolder and removeFileFromFolder. B1-02
// replaces the flag with a queue that releases in a `finally`; these tests are reused there.

const h = vi.hoisted(() => ({
	removeTagFromFileYaml: vi.fn(),
	addTagToFileYaml: vi.fn(),
	metadataRenameFile: vi.fn(),
	metadataReplaceExistingProperty: vi.fn(),
}));

vi.mock("../fileEditor", async (importOriginal) => ({
	...(await importOriginal<typeof import("../fileEditor")>()),
	removeTagFromFileYaml: h.removeTagFromFileYaml,
	addTagToFileYaml: h.addTagToFileYaml,
	metadataRenameFile: h.metadataRenameFile,
	metadataReplaceExistingProperty: h.metadataReplaceExistingProperty,
}));

import { Orchestrator } from "../orchestrator";

/** The tree stub gets a store whose writes are the mocks above (the orchestrator reads it from the tree). */
function withStore<T extends object>(tree: T) {
	return {
		...tree,
		getStore: () => ({
			rename: h.metadataRenameFile,
			replace: h.metadataReplaceExistingProperty,
			get: () => undefined,
		}),
	};
}
import { BUSY_ERROR } from "../types/result";

/** A plugin whose flag really holds the value, like the real one. */
function makePlugin() {
	const state = { flag: false };
	return {
		state,
		plugin: {
			broadcastTreeUpdate: vi.fn(),
			getTagExplorerInconsistentStateFlag: () => state.flag,
			setTagExplorerInconsistentStateFlag: (value: boolean) => {
				state.flag = value;
			},
		},
	};
}

beforeEach(() => {
	for (const fn of Object.values(h)) fn.mockReset();
	h.removeTagFromFileYaml.mockResolvedValue(true);
	h.addTagToFileYaml.mockResolvedValue(true);
	h.metadataRenameFile.mockReturnValue(true);
	h.metadataReplaceExistingProperty.mockReturnValue(true);
});

describe("renameFolder releases the flag on every way out", () => {
	function setup(overrides: {
		parentUpdate?: boolean;
		targetUpdate?: boolean;
		editPath?: boolean;
	}) {
		const tFile = new TFile();
		tFile.path = "a.md";
		const leaf = { getTFile: () => tFile, getPath: () => "a.md" };
		const children: Record<string, unknown> = {};
		// the parent has a path, so its metadata is updated too
		const parent = {
			getPath: () => "top",
			getChildren: () => children,
			updateMeta: () => Promise.resolve(overrides.parentUpdate ?? true),
		};
		const target = {
			getName: () => "work",
			getParent: () => parent,
			getPath: () => "top/work",
			getFiles: () => [leaf],
			getChildren: () => ({}),
			updateMeta: () => Promise.resolve(overrides.targetUpdate ?? true),
			editPath: vi.fn(() => overrides.editPath ?? true),
		};
		children.work = target;
		const tree = {
			getNode: (path: string) => (path === "top/work" ? target : null),
			invalidateCache: vi.fn(),
		};
		const { state, plugin } = makePlugin();
		const orchestrator = new Orchestrator({} as never, withStore(tree) as never, plugin as never);
		return { orchestrator, state };
	}

	const cases: Array<[string, () => void, Parameters<typeof setup>[0]]> = [
		["removing the old tag fails", () => h.removeTagFromFileYaml.mockResolvedValue(false), {}],
		["adding the new tag fails", () => h.addTagToFileYaml.mockResolvedValue(false), {}],
		["updating the parent's metadata fails", () => {}, { parentUpdate: false }],
		["updating the folder's metadata fails", () => {}, { targetUpdate: false }],
		["renaming the metadata file fails", () => h.metadataRenameFile.mockReturnValue(false), {}],
		[
			"updating the metadata properties fails",
			() => h.metadataReplaceExistingProperty.mockReturnValue(false),
			{},
		],
		["changing the virtual path fails", () => {}, { editPath: false }],
		["a step throws", () => h.removeTagFromFileYaml.mockRejectedValue(new Error("disk")), {}],
	];

	it.each(cases)("%s", async (_name, arrange, overrides) => {
		arrange();
		const { orchestrator, state } = setup(overrides);
		const result = await orchestrator.renameFolder("top/work", "next");
		expect(result.success).toBe(false);
		expect(result.success === false && result.error).not.toBe(BUSY_ERROR);
		expect(state.flag).toBe(false);
	});

	it("the next action runs after a failure", async () => {
		h.removeTagFromFileYaml.mockResolvedValueOnce(false);
		const { orchestrator, state } = setup({});
		await orchestrator.renameFolder("top/work", "next");
		const second = await orchestrator.renameFolder("top/work", "next");
		expect(second.success).toBe(true);
		expect(state.flag).toBe(false);
	});

	it("releases the flag after a success too", async () => {
		const { orchestrator, state } = setup({});
		expect((await orchestrator.renameFolder("top/work", "next")).success).toBe(true);
		expect(state.flag).toBe(false);
	});
});

describe("removeFileFromFolder releases the flag when the note is missing", () => {
	it("a leaf whose TFile is gone", async () => {
		const leaf = { getTFile: () => null };
		const tree = {
			fileLeafRetriever: () => leaf,
			getNode: () => ({}),
		};
		const { state, plugin } = makePlugin();
		const orchestrator = new Orchestrator({} as never, withStore(tree) as never, plugin as never);
		const result = await orchestrator.removeFileFromFolder("work", "x.md");
		expect(result).toEqual({ success: false, error: "TFile not found at path: x.md" });
		expect(state.flag).toBe(false);
	});
});
