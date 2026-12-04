import { afterEach, describe, expect, it, vi } from "vitest";
import { TFile } from "obsidian";
import { Orchestrator } from "../orchestrator";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// Task 1 of the stale-view-rendering-fix spec: bug condition exploration for the model side.
// 1.7 (rebuild failure) and 1.8 (external event dropped during an action).
// These encode expected behavior 2.7 and 2.8. They are meant to FAIL on the unfixed code.

const settings: TagFolderPluginSettings = {
	folderPathsToSkip: "",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

let vault: FakeVault | undefined;
afterEach(() => {
	vault?.dispose();
	vault = undefined;
	vi.restoreAllMocks();
});

function addExternalFile(v: FakeVault, path: string, frontmatter: Record<string, unknown>): TFile {
	const file = new TFile();
	file.path = path;
	file.name = path.slice(path.lastIndexOf("/") + 1);
	file.basename = file.name.replace(/\.md$/, "");
	file.extension = "md";
	file.parent = v.root as never;
	v.files.set(path, file);
	v.frontmatter.set(path, frontmatter);
	return file;
}

/** A plugin stand-in that keeps the flag and records every other call the orchestrator makes. */
function makePlugin() {
	let busy = false;
	const calls: string[] = [];
	const plugin = new Proxy(
		{
			getTagExplorerInconsistentStateFlag: () => busy,
			setTagExplorerInconsistentStateFlag: (v: boolean) => {
				busy = v;
			},
		} as Record<string, unknown>,
		{
			get(target, prop: string) {
				if (prop in target) return target[prop];
				// anything else (broadcastTreeUpdate, a rebuild state call, ...) is a message to the views
				return (...args: unknown[]) => {
					calls.push(`${prop}(${args.map((a) => String(a)).join(",")})`);
				};
			},
		},
	);
	return { plugin, calls };
}

describe("Bug condition exploration: model side (stale-view-rendering-fix, task 1)", () => {
	it("1.7 rebuild failure: the previous tree is kept and the views are told", async () => {
		vault = createFakeVault({
			"a.md": { frontmatter: { tags: ["work"] } },
			"b.md": { frontmatter: { tags: ["home"] } },
		});
		const tree = await TreeRoot.create(vault.app, settings);
		const { plugin, calls } = makePlugin();
		const orchestrator = new Orchestrator(vault.app, tree, plugin as never);

		const before = JSON.stringify(tree.getSortedTree());
		expect(before).toContain("work");

		// the rebuild starts (the tree is cleared) and then fails part-way
		vi.spyOn(
			tree as unknown as { processVaultFolder: () => Promise<void> },
			"processVaultFolder",
		).mockRejectedValue(new Error("read failed"));
		vi.spyOn(console, "error").mockImplementation(() => undefined);

		const result = await orchestrator.recomputeTreeFromSettings(settings);
		expect(result.success).toBe(false);

		// Expected: the previous tree stays. Bug: recomputeTree clears the tree in place first,
		// so a failure leaves it empty.
		// (the serialized copy is dropped first, because a cached copy would hide the real tree)
		tree.invalidateCache();
		expect(JSON.stringify(tree.getSortedTree())).toBe(before);
		// Expected: the views are told about the failure (state change or broadcast).
		// Bug: nothing is sent on failure, and nothing is sent while the rebuild runs.
		expect(calls.length).toBeGreaterThan(0);
	});

	it("1.8 dropped event: a rename that arrives during an action is applied after the action ends", async () => {
		vault = createFakeVault({ "old.md": { frontmatter: { tags: ["work"] } } });
		const tree = await TreeRoot.create(vault.app, settings);
		const { plugin } = makePlugin();
		const orchestrator = new Orchestrator(vault.app, tree, plugin as never);
		expect(tree.getFilePathMap().has("old.md")).toBe(true);

		// a plugin action is running
		orchestrator.setInconsistencyFlag(true);
		// sync renames the note on disk meanwhile
		const renamed = addExternalFile(vault, "renamed.md", { tags: ["work"] });
		vault.files.delete("old.md");
		await orchestrator.syncExternalFileRename(renamed, "old.md");
		// the action ends
		orchestrator.setInconsistencyFlag(false);
		for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));

		// Expected: the tree matches the vault. Bug: the event was dropped, so the tree still
		// has old.md and does not know renamed.md.
		expect(tree.getFilePathMap().has("renamed.md")).toBe(true);
		expect(tree.getFilePathMap().has("old.md")).toBe(false);
	});
});
