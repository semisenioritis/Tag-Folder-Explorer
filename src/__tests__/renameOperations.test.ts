import { TFile } from "obsidian";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The rename operations no longer change the name they are given. The name is checked where the user
// types it (see modalPrompts.test.ts). These tests prove the operations pass it on exactly as given.

const h = vi.hoisted(() => ({
	renameFile: vi.fn(),
	removeTagFromFileYaml: vi.fn(),
	addTagToFileYaml: vi.fn(),
	metadataRenameFile: vi.fn(),
	metadataReplaceExistingProperty: vi.fn(),
}));

vi.mock("../fileEditor", async (importOriginal) => ({
	...(await importOriginal<typeof import("../fileEditor")>()),
	renameFile: h.renameFile,
	removeTagFromFileYaml: h.removeTagFromFileYaml,
	addTagToFileYaml: h.addTagToFileYaml,
	metadataRenameFile: h.metadataRenameFile,
	metadataReplaceExistingProperty: h.metadataReplaceExistingProperty,
}));

import { Orchestrator } from "../orchestrator";

function makePlugin() {
	return {
		broadcastTreeUpdate: vi.fn(),
		getTagExplorerInconsistentStateFlag: () => false,
		setTagExplorerInconsistentStateFlag: vi.fn(),
	};
}

beforeEach(() => {
	for (const fn of Object.values(h)) fn.mockReset();
	h.removeTagFromFileYaml.mockResolvedValue(true);
	h.addTagToFileYaml.mockResolvedValue(true);
	h.metadataRenameFile.mockReturnValue(true);
	h.metadataReplaceExistingProperty.mockReturnValue(true);
});

describe("Orchestrator.renameFile", () => {
	function setup() {
		const tFile = new TFile();
		tFile.path = "dir/old.md";
		tFile.name = "new.md";
		const leaf = { getTFile: () => tFile, editFileName: vi.fn(), editPath: vi.fn() };
		const tree = {
			fileLeafRetriever: () => leaf,
			getFilePathMap: () => new Map(),
			invalidateCache: vi.fn(),
		};
		const orchestrator = new Orchestrator({} as never, tree as never, makePlugin() as never);
		h.renameFile.mockResolvedValue({ success: true, file: tFile });
		return { orchestrator };
	}

	it.each(["Plain name", "Name with [brackets] and #hash", "What? Really: yes", "  spaced  "])(
		"hands %j to the file editor exactly as given",
		async (name) => {
			const { orchestrator } = setup();
			const result = await orchestrator.renameFile(name, "dir/old.md");
			expect(result.success).toBe(true);
			expect(h.renameFile).toHaveBeenCalledTimes(1);
			expect(h.renameFile.mock.calls[0][2]).toBe(name);
		},
	);
});

describe("Orchestrator.renameFolder", () => {
	function setup() {
		const children: Record<string, unknown> = {};
		const parent = {
			getPath: () => "",
			getChildren: () => children,
			updateMeta: () => true,
		};
		const target = {
			getName: () => "work",
			getParent: () => parent,
			getPath: () => "work",
			getFiles: () => [],
			getChildren: () => ({}),
			updateMeta: () => true,
			editPath: vi.fn(() => true),
		};
		children.work = target;
		const tree = {
			getNode: (path: string) => (path === "work" ? target : null),
			invalidateCache: vi.fn(),
		};
		const orchestrator = new Orchestrator({} as never, tree as never, makePlugin() as never);
		return { orchestrator, target, children };
	}

	it.each(["Plain", "My Folder", "What?", "a.b", "é"])(
		"uses %j as the new name, exactly as given",
		async (name) => {
			const { orchestrator, target, children } = setup();
			const result = await orchestrator.renameFolder("work", name);

			expect(result).toEqual({ success: true, newPath: name });
			expect(target.editPath).toHaveBeenCalledWith(name);
			expect(children[name]).toBe(target);
		},
	);

	it("still picks the next free name when the name is taken", async () => {
		const { orchestrator, children } = setup();
		children.other = {};

		const result = await orchestrator.renameFolder("work", "other");

		expect(result).toEqual({ success: true, newPath: "other_1" });
	});
});
