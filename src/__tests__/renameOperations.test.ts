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
		const orchestrator = new Orchestrator({} as never, withStore(tree) as never, makePlugin() as never);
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
			updateMeta: () => Promise.resolve(true),
		};
		const target = {
			getName: () => "work",
			getParent: () => parent,
			getPath: () => "work",
			getFiles: () => [],
			getChildren: () => ({}),
			updateMeta: () => Promise.resolve(true),
			editPath: vi.fn(() => true),
		};
		children.work = target;
		const tree = {
			getNode: (path: string) => (path === "work" ? target : null),
			invalidateCache: vi.fn(),
		};
		const orchestrator = new Orchestrator({} as never, withStore(tree) as never, makePlugin() as never);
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

// A4-10 follow-up (A4-11): confirming the rename dialog with the name the folder already has does
// nothing. It used to rename the folder to `name_1`, because the folder's own name counted as taken.
describe("Orchestrator.renameFolder to the folder's own name", () => {
	function setup() {
		const tFile = new TFile();
		tFile.path = "a.md";
		const leaf = { getTFile: () => tFile, getPath: () => "a.md" };
		const children: Record<string, unknown> = {};
		const parent = {
			getPath: () => "top",
			getChildren: () => children,
			updateMeta: vi.fn(() => true),
		};
		const target = {
			getName: () => "work",
			getParent: () => parent,
			getPath: () => "top/work",
			getFiles: () => [leaf],
			getChildren: () => ({}),
			updateMeta: vi.fn(() => true),
			editPath: vi.fn(() => true),
		};
		children.work = target;
		const tree = {
			getNode: (path: string) => (path === "top/work" ? target : null),
			invalidateCache: vi.fn(),
		};
		const plugin = makePlugin();
		const orchestrator = new Orchestrator({} as never, withStore(tree) as never, plugin as never);
		return { orchestrator, target, parent, children, plugin };
	}

	it("succeeds with the path unchanged and touches nothing", async () => {
		const { orchestrator, target, parent, children, plugin } = setup();
		const result = await orchestrator.renameFolder("top/work", "work");
		expect(result).toEqual({ success: true, newPath: "top/work" });
		expect(h.removeTagFromFileYaml).not.toHaveBeenCalled();
		expect(h.addTagToFileYaml).not.toHaveBeenCalled();
		expect(h.metadataRenameFile).not.toHaveBeenCalled();
		expect(h.metadataReplaceExistingProperty).not.toHaveBeenCalled();
		expect(target.editPath).not.toHaveBeenCalled();
		expect(target.updateMeta).not.toHaveBeenCalled();
		expect(parent.updateMeta).not.toHaveBeenCalled();
		expect(plugin.broadcastTreeUpdate).not.toHaveBeenCalled();
		expect(Object.keys(children)).toEqual(["work"]);
	});

	it("leaves the flag released", async () => {
		const flag = { value: false };
		const { orchestrator } = setup();
		const plugin = {
			broadcastTreeUpdate: vi.fn(),
			getTagExplorerInconsistentStateFlag: () => flag.value,
			setTagExplorerInconsistentStateFlag: (v: boolean) => {
				flag.value = v;
			},
		};
		(orchestrator as unknown as { plugin: unknown }).plugin = plugin;
		await orchestrator.renameFolder("top/work", "work");
		expect(flag.value).toBe(false);
	});

	it("still numbers a name that a sibling folder has", async () => {
		const { orchestrator, children } = setup();
		children.other = {};
		const result = await orchestrator.renameFolder("top/work", "other");
		expect(result).toEqual({ success: true, newPath: "top/other_1" });
	});

	it("treats a case-only change as a new name (tag paths are case-sensitive)", async () => {
		const { orchestrator, target } = setup();
		const result = await orchestrator.renameFolder("top/work", "Work");
		expect(result).toEqual({ success: true, newPath: "top/Work" });
		expect(target.editPath).toHaveBeenCalledWith("top/Work");
	});
});

// moveFolderToFolder renames the folder first only when the destination already has that name,
// and then to a name that differs from the current one, so the no-op above never applies to it.
describe("Orchestrator.moveFolderToFolder and renameFolder", () => {
	function setup(destinationChildren: Record<string, unknown>) {
		const node = (name: string, path: string, children: Record<string, unknown> = {}) => ({
			getName: () => name,
			getPath: () => path,
			getChildren: () => children,
		});
		const nodes: Record<string, unknown> = {
			"src/work": node("work", "src/work"),
			dst: node("dst", "dst", destinationChildren),
			src: node("src", "src"),
		};
		const tree = { getNode: (path: string) => nodes[path] ?? null };
		const orchestrator = new Orchestrator({} as never, withStore(tree) as never, makePlugin() as never);
		const rename = vi
			.spyOn(orchestrator, "renameFolder")
			.mockResolvedValue({ success: false, error: "stop here" });
		return { orchestrator, rename };
	}

	it("does not rename when the destination has no folder with that name", async () => {
		const { orchestrator, rename } = setup({});
		await orchestrator.moveFolderToFolder("src", "dst", "src/work");
		expect(rename).not.toHaveBeenCalled();
	});

	it("renames to a different, numbered name when the destination has the name", async () => {
		const { orchestrator, rename } = setup({ work: {} });
		await orchestrator.moveFolderToFolder("src", "dst", "src/work");
		expect(rename).toHaveBeenCalledTimes(1);
		expect(rename.mock.calls[0][0]).toBe("src/work");
		expect(rename.mock.calls[0][1]).toBe("work_1");
	});
});
