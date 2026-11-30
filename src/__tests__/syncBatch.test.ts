import { afterEach, describe, expect, it } from "vitest";
import { TFile } from "obsidian";
import { Orchestrator } from "../orchestrator";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { createFakeVault, type FakeNote, type FakeVault } from "./helpers/fakeVault";

// A4-04: a batch of external changes makes one tree update, not one per note. Inside
// `batchTreeUpdates` the sync handlers only record that the tree changed. When the outermost batch
// ends, the cache is invalidated and the views are told, once.

const settings: TagFolderPluginSettings = {
	folderPathsToSkip: "Excluded",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

let vault: FakeVault | undefined;

afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

function addExternalFile(v: FakeVault, path: string, frontmatter: Record<string, unknown>): TFile {
	const file = new TFile();
	file.path = path;
	file.name = path;
	file.basename = path.replace(/\.md$/, "");
	file.extension = "md";
	file.parent = v.root;
	v.files.set(path, file);
	v.frontmatter.set(path, frontmatter);
	return file;
}

async function setup(notes: Record<string, FakeNote>) {
	vault = createFakeVault(notes);
	const tree = await TreeRoot.create(vault.app, settings);
	let busy = false;
	const seenAtBroadcast: string[][] = [];
	let broadcasts = 0;
	const plugin = {
		getTagExplorerInconsistentStateFlag: () => busy,
		setTagExplorerInconsistentStateFlag: (v: boolean) => {
			busy = v;
		},
		broadcastTreeUpdate: () => {
			broadcasts++;
			// what the tree looks like at the moment the views are told
			seenAtBroadcast.push(
				[...tree.getFilePathMap().keys()].map(
					(p) =>
						`${p}:${tree.getAllInstancesOfFile(p.replace(/\.md$/, ""), p).sort().join("+")}`,
				),
			);
		},
	};
	const orchestrator = new Orchestrator(vault.app, tree, plugin as never);
	return {
		v: vault,
		tree,
		orchestrator,
		broadcasts: () => broadcasts,
		seenAtBroadcast,
		setBusy: (b: boolean) => (busy = b),
	};
}

describe("batchTreeUpdates", () => {
	it("several note changes in one batch invalidate the cache once and tell the views once", async () => {
		const t = await setup({
			"a.md": { frontmatter: { tags: ["x"] } },
			"b.md": { frontmatter: { tags: ["y"] } },
			"c.md": { frontmatter: { tags: ["z"] } },
		});
		for (const p of ["a.md", "b.md", "c.md"]) t.v.frontmatter.set(p, { tags: ["new"] });
		const version = t.tree.getTreeVersion();

		await t.orchestrator.batchTreeUpdates(async () => {
			for (const p of ["a.md", "b.md", "c.md"]) {
				await t.orchestrator.syncExternalFileModify(t.v.files.get(p)!);
			}
		});

		expect(t.broadcasts()).toBe(1);
		expect(t.tree.getTreeVersion()).toBe(version + 1);
		expect(t.tree.getNode("new")!.getFiles().size).toBe(3);
	});

	it("the views are told only after every note of the batch is in the tree", async () => {
		const t = await setup({
			"a.md": { frontmatter: { tags: ["x"] } },
			"b.md": { frontmatter: { tags: ["y"] } },
		});
		t.v.frontmatter.set("a.md", { tags: ["new"] });
		t.v.frontmatter.set("b.md", { tags: ["new"] });

		await t.orchestrator.batchTreeUpdates(async () => {
			await t.orchestrator.syncExternalFileModify(t.v.files.get("a.md")!);
			await t.orchestrator.syncExternalFileModify(t.v.files.get("b.md")!);
		});

		expect(t.seenAtBroadcast).toHaveLength(1);
		expect(t.seenAtBroadcast[0].sort()).toEqual(["a.md:new", "b.md:new"]);
	});

	it("a batch that changes nothing tells nobody and leaves the version alone", async () => {
		const t = await setup({ "a.md": { frontmatter: { tags: ["x"] } } });
		const version = t.tree.getTreeVersion();

		await t.orchestrator.batchTreeUpdates(async () => undefined);
		t.setBusy(true);
		await t.orchestrator.batchTreeUpdates(async () => {
			// refused while a plugin operation runs, so nothing changed
			await t.orchestrator.syncExternalFileModify(t.v.files.get("a.md")!);
		});

		expect(t.broadcasts()).toBe(0);
		expect(t.tree.getTreeVersion()).toBe(version);
	});

	it("all four handlers take part: create, rename, modify and delete", async () => {
		const t = await setup({
			"keep.md": { frontmatter: { tags: ["k"] } },
			"gone.md": { frontmatter: { tags: ["g"] } },
			"old.md": { frontmatter: { tags: ["o"] } },
		});
		const created = addExternalFile(t.v, "new.md", { tags: ["n"] });
		const renamed = addExternalFile(t.v, "renamed.md", { tags: ["o"] });
		t.v.files.delete("old.md");
		t.v.frontmatter.set("keep.md", { tags: ["k", "k2"] });

		await t.orchestrator.batchTreeUpdates(async () => {
			await t.orchestrator.syncExternalFileCreation(created);
			await t.orchestrator.syncExternalFileRename(renamed, "old.md");
			await t.orchestrator.syncExternalFileModify(t.v.files.get("keep.md")!);
			await t.orchestrator.syncExternalFileDelete(t.v.files.get("gone.md")!);
		});

		expect(t.broadcasts()).toBe(1);
		expect(t.tree.getFilePathMap().has("new.md")).toBe(true);
		expect(t.tree.getFilePathMap().has("renamed.md")).toBe(true);
		expect(t.tree.getFilePathMap().has("old.md")).toBe(false);
		expect(t.tree.getFilePathMap().has("gone.md")).toBe(false);
		expect(t.tree.getAllInstancesOfFile("keep", "keep.md").sort()).toEqual(["k", "k2"]);
	});

	it("nested batches tell the views once, when the outermost one ends", async () => {
		const t = await setup({ "a.md": { frontmatter: { tags: ["x"] } } });
		t.v.frontmatter.set("a.md", { tags: ["y"] });

		await t.orchestrator.batchTreeUpdates(async () => {
			await t.orchestrator.batchTreeUpdates(async () => {
				await t.orchestrator.syncExternalFileModify(t.v.files.get("a.md")!);
			});
			expect(t.broadcasts()).toBe(0);
		});

		expect(t.broadcasts()).toBe(1);
	});

	it("an error in the batch still tells the views about what changed, and is passed on", async () => {
		const t = await setup({ "a.md": { frontmatter: { tags: ["x"] } } });
		t.v.frontmatter.set("a.md", { tags: ["y"] });

		await expect(
			t.orchestrator.batchTreeUpdates(async () => {
				await t.orchestrator.syncExternalFileModify(t.v.files.get("a.md")!);
				throw new Error("stop");
			}),
		).rejects.toThrow("stop");

		expect(t.broadcasts()).toBe(1);
		// and the batch is over: the next handler call works as it always did
		await t.orchestrator.syncExternalFileModify(t.v.files.get("a.md")!);
		expect(t.broadcasts()).toBe(2);
	});

	it("outside a batch every handler still tells the views at once", async () => {
		const t = await setup({ "a.md": { frontmatter: { tags: ["x"] } } });
		t.v.frontmatter.set("a.md", { tags: ["y"] });

		await t.orchestrator.syncExternalFileModify(t.v.files.get("a.md")!);
		await t.orchestrator.syncExternalFileModify(t.v.files.get("a.md")!);

		expect(t.broadcasts()).toBe(2);
	});

	it("an event that is handled while a batch runs is folded into the same update", async () => {
		const t = await setup({ "a.md": { frontmatter: { tags: ["x"] } } });
		const created = addExternalFile(t.v, "late.md", { tags: ["l"] });
		t.v.frontmatter.set("a.md", { tags: ["y"] });

		await t.orchestrator.batchTreeUpdates(async () => {
			await t.orchestrator.syncExternalFileModify(t.v.files.get("a.md")!);
			await t.orchestrator.syncExternalFileCreation(created);
		});

		expect(t.broadcasts()).toBe(1);
		expect(t.tree.getFilePathMap().has("late.md")).toBe(true);
	});
});
