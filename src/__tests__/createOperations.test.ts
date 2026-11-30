import { beforeEach, describe, expect, it, vi } from "vitest";

// Creating a note or a tag folder checks the typed name and never changes it. An unsafe name is
// refused before anything happens: no note, no tag, no node, and the lock flag is never taken.

const h = vi.hoisted(() => ({
	createNewFile: vi.fn(),
}));

vi.mock("../fileEditor", async (importOriginal) => ({
	...(await importOriginal<typeof import("../fileEditor")>()),
	createNewFile: h.createNewFile,
}));

import { Orchestrator } from "../orchestrator";
import { InvalidNameError } from "../utils/nameValidation";

function makeOrchestrator(tree: object = {}, busy = false) {
	const plugin = {
		broadcastTreeUpdate: vi.fn(),
		getTagExplorerInconsistentStateFlag: () => busy,
		setTagExplorerInconsistentStateFlag: vi.fn(),
	};
	const orchestrator = new Orchestrator({} as never, tree as never, plugin as never);
	return { orchestrator, plugin };
}

beforeEach(() => {
	h.createNewFile.mockReset();
	// stop right after the name has been used, so these tests do not need a whole tree
	h.createNewFile.mockResolvedValue({ success: false, file: null });
});

const badFileNames = ["a?b", "???", "x/y", "a:b", 'a"b', "a*b", "a<b", "a>b", "a|b", "a#b", "a^b", "a[b", "a]b", "a\\b", "", "   "];
const badFolderNames = ["???", "a/b", "a.b", "é", "日本語", "#a", "a:b", "my folder?", "", "   ", "\t"];

describe("Orchestrator.createFileInTagFolder", () => {
	it.each(badFileNames)("refuses the name %j and creates nothing", async (name) => {
		const { orchestrator, plugin } = makeOrchestrator();

		const result = await orchestrator.createFileInTagFolder("work", name);

		expect(result.success).toBe(false);
		expect(!result.success && result.error).toBeInstanceOf(InvalidNameError);
		expect(h.createNewFile).not.toHaveBeenCalled();
		expect(plugin.setTagExplorerInconsistentStateFlag).not.toHaveBeenCalled();
	});

	it("gives the user the list of characters that are not allowed", async () => {
		const { orchestrator } = makeOrchestrator();

		const result = await orchestrator.createFileInTagFolder("work", "???");

		expect(!result.success && (result.error as Error).message).toBe(
			'These characters are not allowed in names: \\ / : * ? " < > | # ^ [ ]',
		);
	});

	it.each([["Plain", "Plain"], ["Résumé (v2) 日本語", "Résumé (v2) 日本語"], ["  padded  ", "padded"]])(
		"uses %j as the note name: %j",
		async (typed, used) => {
			const { orchestrator } = makeOrchestrator();

			await orchestrator.createFileInTagFolder("work", typed);

			expect(h.createNewFile).toHaveBeenCalledTimes(1);
			expect(h.createNewFile.mock.calls[0][1]).toBe("");
			expect(h.createNewFile.mock.calls[0][2]).toBe(used);
		},
	);

	it("uses 'Untitled' when no name is given", async () => {
		const { orchestrator } = makeOrchestrator();

		await orchestrator.createFileInTagFolder("work");

		expect(h.createNewFile.mock.calls[0][2]).toBe("Untitled");
	});
});

describe("Orchestrator.createFolderInFolder", () => {
	function setup(existing: string[] = []) {
		const children: Record<string, unknown> = Object.fromEntries(existing.map((n) => [n, {}]));
		const parent = {
			getChildren: () => children,
			addChildNode: vi.fn(() => false), // stop right after the name has been used
			updateMeta: () => true,
		};
		const tree = { getNode: vi.fn((path: string) => (path === "work" ? parent : null)) };
		return { ...makeOrchestrator(tree), parent, tree };
	}

	it.each(badFolderNames)("refuses the name %j and creates nothing", async (name) => {
		const { orchestrator, parent, tree, plugin } = setup();

		const result = await orchestrator.createFolderInFolder("work", name);

		expect(result.success).toBe(false);
		expect(!result.success && result.error).toBeInstanceOf(InvalidNameError);
		expect(parent.addChildNode).not.toHaveBeenCalled();
		expect(tree.getNode).not.toHaveBeenCalled();
		expect(plugin.setTagExplorerInconsistentStateFlag).not.toHaveBeenCalled();
	});

	it("names the characters that were typed and are not allowed, but not the spaces", async () => {
		const { orchestrator } = setup();

		const result = await orchestrator.createFolderInFolder("work", "my folder?");

		expect(!result.success && (result.error as Error).message).toBe(
			'These characters are not allowed in names: ?. Folder names can only use the letters A to Z, numbers, "_" and "-". Spaces are turned into "_".',
		);
	});

	it.each([
		["My Folder", "My_Folder"],
		[" padded name ", "padded_name"],
		["a  b", "a_b"],
		["Q1 2026-draft", "Q1_2026-draft"],
	])("turns the spaces of %j into underscores: %j", async (typed, used) => {
		const { orchestrator, parent } = setup();

		await orchestrator.createFolderInFolder("work", typed);

		expect(parent.addChildNode).toHaveBeenCalledWith(used);
	});

	it("numbers the name after the spaces were turned into underscores", async () => {
		const { orchestrator, parent } = setup(["my_folder"]);

		await orchestrator.createFolderInFolder("work", "my folder");

		expect(parent.addChildNode).toHaveBeenCalledWith("my_folder_1");
	});

	it.each([["project", "project"], ["Q1_2026-draft", "Q1_2026-draft"], ["  padded  ", "padded"]])(
		"uses %j as the folder name: %j",
		async (typed, used) => {
			const { orchestrator, parent } = setup();

			await orchestrator.createFolderInFolder("work", typed);

			expect(parent.addChildNode).toHaveBeenCalledWith(used);
		},
	);

	it("adds a number when the name is taken: 'project_1', then 'project_2'", async () => {
		const first = setup(["project"]);
		await first.orchestrator.createFolderInFolder("work", "project");
		expect(first.parent.addChildNode).toHaveBeenCalledWith("project_1");

		const second = setup(["project", "project_1"]);
		await second.orchestrator.createFolderInFolder("work", "project");
		expect(second.parent.addChildNode).toHaveBeenCalledWith("project_2");
	});

	it("uses 'Untitled' when no name is given", async () => {
		const { orchestrator, parent } = setup();

		await orchestrator.createFolderInFolder("work");

		expect(parent.addChildNode).toHaveBeenCalledWith("Untitled");
	});
});
