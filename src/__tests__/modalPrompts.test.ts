import { beforeEach, describe, expect, it, vi } from "vitest";

// A3-04: the Orchestrator opens a modal for rename, create, delete, move, copy and legend. Each
// confirm handler must pass the result of the operation on to the modal (a failed operation makes
// the handler reject, so the modal shows it and stays open). Opening a modal must not refresh the
// tree: nothing has changed yet.

type Config = { onConfirm: (value?: string) => unknown };
const h = vi.hoisted(() => ({ opened: [] as Array<{ kind: string; config: Config }> }));

vi.mock("../modals", () => {
	const make = (kind: string) =>
		class {
			constructor(
				public app: unknown,
				config: Config,
			) {
				h.opened.push({ kind, config });
			}
			open(): void {}
		};
	return {
		InputModal: make("input"),
		ConfirmationModal: make("confirm"),
		SingleSelectModal: make("select"),
	};
});

import { Orchestrator } from "../orchestrator";
import { InvalidNameError } from "../utils/nameValidation";

type Callee = (...args: unknown[]) => Promise<unknown>;

const cases: Array<[string, (o: Orchestrator) => Promise<unknown>, string, string]> = [
	["rename file", (o) => o.triggerRenameModal("file", "dir/a.md", "p"), "input", "renameFile"],
	["rename folder", (o) => o.triggerRenameModal("folder", "a/b", "a"), "input", "renameFolder"],
	["new file", (o) => o.triggerNewFileOrFolderModal("file", "a"), "input", "createFileInTagFolder"],
	["new folder", (o) => o.triggerNewFileOrFolderModal("folder", "a"), "input", "createFolderInFolder"],
	["delete file", (o) => o.triggerDeleteModal("file", "x.md", "a"), "confirm", "removeFileFromFolder"],
	["delete folder", (o) => o.triggerDeleteModal("folder", "a/b", "a"), "confirm", "removeFolderFromFolder"],
	["move file", (o) => o.triggerMoveModal("file", "x.md", "a"), "select", "moveFileToFolder"],
	["move folder", (o) => o.triggerMoveModal("folder", "a/b", "a"), "select", "moveFolderToFolder"],
	["copy file", (o) => o.triggerCopyModal("file", "x.md", "a"), "select", "copyFileToFolder"],
	["copy folder", (o) => o.triggerCopyModal("folder", "a/b", "a"), "select", "recreateFolder"],
	["legend file", (o) => o.triggerLegendModal("file", "x.md", "a"), "select", "updateLegendOfFile"],
	["legend folder", (o) => o.triggerLegendModal("folder", "a/b", "a"), "select", "updateLegendForFolder"],
];

let tree: { getSortedTree: () => unknown; invalidateCache: ReturnType<typeof vi.fn> };
let plugin: { broadcastTreeUpdate: ReturnType<typeof vi.fn> };
let orchestrator: Orchestrator;

beforeEach(() => {
	h.opened.length = 0;
	tree = {
		getSortedTree: () => ({ allTagNodeFolders: [{ path: "a" }] }),
		invalidateCache: vi.fn(),
	};
	plugin = {
		broadcastTreeUpdate: vi.fn(),
		getTagExplorerInconsistentStateFlag: () => false,
		setTagExplorerInconsistentStateFlag: vi.fn(),
	} as never;
	orchestrator = new Orchestrator({} as never, tree as never, plugin as never);
});

function spyOnCallee(name: string) {
	return vi.spyOn(orchestrator as unknown as Record<string, Callee>, name);
}

describe.each(cases)("%s prompt", (_label, trigger, kind, callee) => {
	it("opens the right kind of modal and does not refresh the tree", async () => {
		const result = await trigger(orchestrator);

		expect(result).toEqual({ success: true });
		expect(h.opened).toHaveLength(1);
		expect(h.opened[0].kind).toBe(kind);
		expect(tree.invalidateCache).not.toHaveBeenCalled();
		expect(plugin.broadcastTreeUpdate).not.toHaveBeenCalled();
	});

	it("passes a failed operation on to the modal as a rejection with the reason", async () => {
		const spy = spyOnCallee(callee).mockResolvedValue({ success: false, error: "name exists" });
		await trigger(orchestrator);

		await expect(Promise.resolve(h.opened[0].config.onConfirm("x"))).rejects.toThrow(
			"name exists",
		);
		expect(spy).toHaveBeenCalledTimes(1);
	});

	it("lets the modal close when the operation succeeds", async () => {
		const spy = spyOnCallee(callee).mockResolvedValue({ success: true });
		await trigger(orchestrator);

		await expect(Promise.resolve(h.opened[0].config.onConfirm("x"))).resolves.toBeUndefined();
		expect(spy).toHaveBeenCalledTimes(1);
	});

	it("turns a non-text error into readable text", async () => {
		spyOnCallee(callee).mockResolvedValue({ success: false, error: { code: 7 } });
		await trigger(orchestrator);

		await expect(Promise.resolve(h.opened[0].config.onConfirm("x"))).rejects.toThrow(
			'{"code":7}',
		);
	});
});

describe("rename prompts check the entered name instead of changing it", () => {
	const badFileNames = ["a?b", "???", "", "   ", "x/y", "a:b", 'a"b', "a*b", "a<b", "a>b", "a|b", "a#b", "a^b", "a[b", "a]b", "a\\b"];
	const badFolderNames = ["???", "", "   ", "\t", "a/b", "a.b", "é", "日本語", "#a", "a:b", "my folder?"];

	it.each(badFileNames)("a file name of %j is refused, and nothing is renamed", async (name) => {
		const spy = spyOnCallee("renameFile").mockResolvedValue({ success: true });
		await orchestrator.triggerRenameModal("file", "dir/a.md", "p");

		await expect(Promise.resolve(h.opened[0].config.onConfirm(name))).rejects.toBeInstanceOf(
			InvalidNameError,
		);
		expect(spy).not.toHaveBeenCalled();
		expect(plugin.broadcastTreeUpdate).not.toHaveBeenCalled();
	});

	it.each(badFolderNames)("a folder name of %j is refused, and nothing is renamed", async (name) => {
		const spy = spyOnCallee("renameFolder").mockResolvedValue({ success: true });
		await orchestrator.triggerRenameModal("folder", "a/b", "a");

		await expect(Promise.resolve(h.opened[0].config.onConfirm(name))).rejects.toBeInstanceOf(
			InvalidNameError,
		);
		expect(spy).not.toHaveBeenCalled();
	});

	it("the message for an unsafe file name lists the characters that are not allowed", async () => {
		spyOnCallee("renameFile");
		await orchestrator.triggerRenameModal("file", "dir/a.md", "p");

		await expect(Promise.resolve(h.opened[0].config.onConfirm("???"))).rejects.toThrow(
			'These characters are not allowed in names: \\ / : * ? " < > | # ^ [ ]',
		);
	});

	it("a safe file name is passed on exactly as typed, with only the outer spaces trimmed", async () => {
		const spy = spyOnCallee("renameFile").mockResolvedValue({ success: true });
		await orchestrator.triggerRenameModal("file", "dir/a.md", "p");

		await h.opened[0].config.onConfirm("  Résumé (v2) 日本語  ");

		expect(spy).toHaveBeenCalledWith("Résumé (v2) 日本語", "dir/a.md");
	});

	it.each([
		["my folder", "my_folder"],
		["  my folder  ", "my_folder"],
		["a  b", "a_b"],
		["Project 2026-Q1", "Project_2026-Q1"],
	])("a folder name of %j is renamed to %j: spaces become underscores", async (typed, used) => {
		const spy = spyOnCallee("renameFolder").mockResolvedValue({ success: true });
		await orchestrator.triggerRenameModal("folder", "a/b", "a");

		await h.opened[0].config.onConfirm(typed);

		expect(spy).toHaveBeenCalledWith("a/b", used);
	});

	it("a folder name of only spaces is refused as empty, not turned into underscores", async () => {
		const spy = spyOnCallee("renameFolder").mockResolvedValue({ success: true });
		await orchestrator.triggerRenameModal("folder", "a/b", "a");

		await expect(Promise.resolve(h.opened[0].config.onConfirm("     "))).rejects.toThrow(
			"The name cannot be empty.",
		);
		expect(spy).not.toHaveBeenCalled();
	});

	it("a file name keeps its spaces", async () => {
		const spy = spyOnCallee("renameFile").mockResolvedValue({ success: true });
		await orchestrator.triggerRenameModal("file", "dir/a.md", "p");

		await h.opened[0].config.onConfirm("My new note");

		expect(spy).toHaveBeenCalledWith("My new note", "dir/a.md");
	});

	it("a safe folder name is passed on exactly as typed, with no character replaced", async () => {
		const spy = spyOnCallee("renameFolder").mockResolvedValue({ success: true });
		await orchestrator.triggerRenameModal("folder", "a/b", "a");

		await h.opened[0].config.onConfirm(" Project_2026-Q1 ");

		expect(spy).toHaveBeenCalledWith("a/b", "Project_2026-Q1");
	});

	it("an operation that fails after a safe name was accepted still reaches the modal as a plain failure", async () => {
		spyOnCallee("renameFile").mockResolvedValue({ success: false, error: "disk is busy" });
		await orchestrator.triggerRenameModal("file", "dir/a.md", "p");

		const failure = Promise.resolve(h.opened[0].config.onConfirm("fine"));
		await expect(failure).rejects.toThrow("disk is busy");
		await expect(failure).rejects.not.toBeInstanceOf(InvalidNameError);
	});
});

describe.each([
	["new file", "file", "createFileInTagFolder"],
	["new folder", "folder", "createFolderInFolder"],
] as const)("%s prompt", (_label, type, callee) => {
	it.each(["", "   ", "\t"])("a blank name (%j) still means 'use the default name'", async (blank) => {
		const spy = spyOnCallee(callee).mockResolvedValue({ success: true });
		await orchestrator.triggerNewFileOrFolderModal(type, "a");

		await h.opened[0].config.onConfirm(blank);

		expect(spy).toHaveBeenCalledWith("a", undefined);
	});

	it("passes a typed name on exactly as typed, for the operation to check", async () => {
		const spy = spyOnCallee(callee).mockResolvedValue({ success: true });
		await orchestrator.triggerNewFileOrFolderModal(type, "a");

		await h.opened[0].config.onConfirm(" Typed_name ");

		expect(spy).toHaveBeenCalledWith("a", " Typed_name ");
	});

	it("keeps the dialog open with the notice text when the operation refuses the name", async () => {
		const message = "These characters are not allowed in names: ?";
		spyOnCallee(callee).mockResolvedValue({ success: false, error: new InvalidNameError(message) });
		await orchestrator.triggerNewFileOrFolderModal(type, "a");

		const outcome = Promise.resolve(h.opened[0].config.onConfirm("???"));

		await expect(outcome).rejects.toBeInstanceOf(InvalidNameError);
		await expect(outcome).rejects.toThrow(message);
	});
});
