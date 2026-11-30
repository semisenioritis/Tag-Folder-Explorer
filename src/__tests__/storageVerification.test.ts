import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ModelInterface } from "../modelInterface";
import { createAttrEnv, type AttrEnv } from "./helpers/attributeHarness";
import { hashTagPath } from "./helpers/refHash";
import { runStorageScenario } from "./helpers/storageScenario";

// A5-05: the checks of the storage change as tests. The manual part is in the checklist.

let env: AttrEnv | undefined;
afterEach(() => {
	env?.dispose();
	env = undefined;
});

const fileName = (tag: string) => `${hashTagPath(tag)}.json`;

/** A metadata file the way the plugin wrote it before A5. */
function oldFormat(path: string, extra: Record<string, unknown> = {}): string {
	return JSON.stringify(
		{
			path,
			name: path.split("/").pop(),
			created: "2025-01-01T10:00:00.000Z",
			modified: "2025-02-02T10:00:00.000Z",
			description: "from an old vault",
			legend: { Red: "", Orange: "", Yellow: "", Green: "", Blue: "", Purple: "" },
			raindropLink: "",
			...extra,
		},
		null,
		2,
	);
}

describe("the files are the same as before A5", () => {
	// The golden file was produced by the code from before A5 (Node fs). It holds every file of
	// `.TagNodeMeta` and of the trash after a fixed series of folder operations, so the names,
	// content, key order, indentation and trailing newline (none) are all compared.
	it("a series of folder operations leaves exactly the files the old code left", async () => {
		const golden = readFileSync(
			join(__dirname, "golden", "folderMetadataScenario.txt"),
			"utf-8",
		).replace(/\r\n/g, "\n");
		expect(await runStorageScenario()).toBe(golden);
	});
});

describe("loading and read-only use do not write", () => {
	const seedFiles = (v: { basePath: string }) => {
		const dir = join(v.basePath, ".TagNodeMeta");
		mkdirSync(dir, { recursive: true });
		const tags: Array<[string, Record<string, unknown>]> = [
			["a", { Pinned: { pinned: true, locked: false } }],
			["a/b", { SelfLegend: { legend: "Blue", locked: false }, Bookmarked: true }],
			["c", {}],
			["empty/folder", { description: "no notes" }],
		];
		for (const [tag, extra] of tags) writeFileSync(join(dir, fileName(tag)), oldFormat(tag, extra));
	};

	const snapshot = (base: string) => {
		const dir = join(base, ".TagNodeMeta");
		return Object.fromEntries(readdirSync(dir).map((n) => [n, readFileSync(join(dir, n), "utf-8")]));
	};

	it("building the tree, reading and rebuilding leave every file byte for byte as it was", async () => {
		env = await createAttrEnv(
			{
				"n1.md": { frontmatter: { tags: ["a", "a/b"] } },
				"n2.md": { frontmatter: { tags: ["c"] } },
				"n3.md": {},
			},
			seedFiles,
		);
		const base = env.vault.basePath;
		const before = snapshot(base);

		// Spy on every adapter call that changes something, from now on.
		const adapter = env.vault.app.vault.adapter as unknown as Record<string, (...a: unknown[]) => unknown>;
		const changes: string[] = [];
		for (const name of ["write", "rename", "remove", "mkdir"]) {
			const original = adapter[name].bind(adapter);
			adapter[name] = (...args: unknown[]) => {
				changes.push(`${name} ${String(args[0])}`);
				return original(...args);
			};
		}

		// Reads through the tree, the model interface and the orchestrator.
		env.tree.getSortedTree(true);
		env.tree.getSortedTree(false);
		const model = new ModelInterface(env.tree, env.vault.app);
		model.getleftSidebarTree(true);
		model.getmainViewData("a", true);
		await model.getrightSidebarData("a", "folder", "a/b");
		env.tree.getNode("empty/folder")?.readMeta();
		env.orchestrator.readLegendStatusOfFolder("a/b");
		env.orchestrator.readPinnedStatusOfFolder("a");
		env.orchestrator.readBookmarkStatusOfFolder("a/b");
		await env.orchestrator.readLegendStatusOfFile("n1.md", "a");
		// A full rebuild reads every note again and recreates every node.
		await env.tree.recomputeTree({
			folderPathsToSkip: "",
			showObsMetaData: false,
			fieldsToSkip: "",
			debugLogging: false,
		});
		await env.tree.getStore().whenIdle();

		expect(changes).toEqual([]);
		expect(snapshot(base)).toEqual(before);
		expect(existsSync(join(base, ".trash"))).toBe(false);

		// The spy sees real writes: a change through the orchestrator is recorded.
		await env.orchestrator.updateFolderDescription("a", { description: "changed" });
		expect(changes.length).toBeGreaterThan(0);
	});

	it("an empty tag folder that exists only as a file comes back with its metadata", async () => {
		env = await createAttrEnv({ "n.md": {} }, seedFiles);
		expect(env.tree.getNode("empty/folder")?.readMeta().description).toBe("no notes");
		expect(env.tree.getNode("a/b")?.readMeta().Bookmarked).toBe(true);
	});

	it("a vault without a .TagNodeMeta folder starts, and the folder is created when one is needed", async () => {
		env = await createAttrEnv({ "n.md": { frontmatter: { tags: ["x"] } } });
		await env.tree.getStore().whenIdle();
		expect(readdirSync(join(env.vault.basePath, ".TagNodeMeta"))).toEqual([fileName("x")]);
	});
});

describe("delete and restore", () => {
	it("a deleted folder's file is in the trash, and moving it back brings the metadata back", async () => {
		env = await createAttrEnv({ "n.md": { frontmatter: { tags: ["keep"] } } });
		const o = env.orchestrator;
		expect((await o.createFolderInFolder("", "gone")).success).toBe(true);
		expect((await o.updateFolderDescription("gone", { description: "restore me" })).success).toBe(true);
		expect((await o.cyclePinnedOfFolder("gone")).success).toBe(true);
		await env.store.whenIdle();
		const original = readFileSync(join(env.vault.basePath, ".TagNodeMeta", fileName("gone")), "utf-8");

		expect((await o.removeFolderFromFolder("gone")).success).toBe(true);
		await env.store.whenIdle();
		const meta = join(env.vault.basePath, ".TagNodeMeta", fileName("gone"));
		const trashed = join(env.vault.basePath, ".trash", "TagNodeMetadata", fileName("gone"));
		expect(existsSync(meta)).toBe(false);
		expect(readFileSync(trashed, "utf-8")).toBe(original);

		// What a user does: move the file back, then reload the plugin (a new tree and store).
		renameSync(trashed, meta);
		await env.store.load();
		await env.tree.recomputeTree({
			folderPathsToSkip: "",
			showObsMetaData: false,
			fieldsToSkip: "",
			debugLogging: false,
		});
		const node = env.tree.getNode("gone");
		expect(node?.readMeta().description).toBe("restore me");
		expect(node?.readMeta().Pinned).toEqual({ pinned: true, locked: false });
		expect(readFileSync(meta, "utf-8")).toBe(original);
	});
});
