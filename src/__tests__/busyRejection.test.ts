import { describe, expect, it, vi } from "vitest";
import { Orchestrator } from "../orchestrator";
import { BUSY_ERROR } from "../types/result";

// While one operation holds the lock flag, another one that is started by the user is refused with
// BUSY_ERROR, and it must not touch the flag. The UI turns BUSY_ERROR into "Another action is still
// running" (see notify.test.ts). B1-02 replaces this flag with a queue and removes these branches.

type Method = (...args: unknown[]) => Promise<unknown>;

const cases: Array<[string, unknown[]]> = [
	["createFileInTagFolder", ["work", "ok"]],
	["createFolderInFolder", ["work", "ok"]],
	["renameFile", ["new", "a.md"]],
	["renameFolder", ["a", "b"]],
	["removeFileFromFolder", ["a", "x.md"]],
	["removeFolderFromFolder", ["a"]],
	["hardDeleteFile", ["x.md"]],
	["moveFileToFolder", ["a", "b", "x.md"]],
	["moveFolderToFolder", ["a", "b", "c"]],
	["copyFileToFolder", ["a", "b", "x.md"]],
	["duplicateFolder", ["a"]],
	["recreateFolder", ["a", "b"]],
	["updateFolderDescription", ["a", { description: "x" }]],
	["cyclePinnedOfFile", ["x.md", "a"]],
	["cyclePinnedOfFolder", ["a"]],
	["cycleLegendOfFile", ["x.md", "a"]],
	["cycleLegendForFolder", ["a"]],
	["addFileToTagpath", ["a", "x.md"]],
];

function makeBusyOrchestrator() {
	const setFlag = vi.fn();
	const plugin = {
		broadcastTreeUpdate: vi.fn(),
		getTagExplorerInconsistentStateFlag: () => true,
		setTagExplorerInconsistentStateFlag: setFlag,
	};
	// no method may reach the tree while the flag is held, so a tree that throws proves it
	const tree = new Proxy(
		{},
		{
			get() {
				throw new Error("the tree must not be touched while another action runs");
			},
		},
	);
	const orchestrator = new Orchestrator({} as never, tree as never, plugin as never);
	return { orchestrator, setFlag, plugin };
}

describe.each(cases)("%s while another action is running", (name, args) => {
	it("is refused with the busy error and leaves the flag and the tree alone", async () => {
		const { orchestrator, setFlag, plugin } = makeBusyOrchestrator();

		const result = await (orchestrator as unknown as Record<string, Method>)[name](...args);

		expect(result).toEqual({ success: false, error: BUSY_ERROR });
		expect(setFlag).not.toHaveBeenCalled();
		expect(plugin.broadcastTreeUpdate).not.toHaveBeenCalled();
	});
});

describe("the busy error", () => {
	it("is the text the old code returned, so nothing that compared it breaks", () => {
		expect(BUSY_ERROR).toBe("Inconsistency flag is true");
	});
});
