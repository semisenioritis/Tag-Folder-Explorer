import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TFile } from "obsidian";
import { EventListener, SYNC_DEBOUNCE_MS } from "../eventlistener";
import { Orchestrator } from "../orchestrator";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { BUSY_ERROR } from "../types/result";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";
import { makeRng, type Rng } from "./helpers/seededRandom";

// Task 2 of the stale-view-rendering-fix spec: preservation properties for the model side.
// Each test was observed on the UNFIXED code first and must pass there. Inputs are random but
// seeded, so a failure repeats. They cover requirements 3.3, 3.4, 3.5, 3.6 and 3.8, where the bug
// condition is false (no plugin action runs while an event arrives, no load is superseded, ...).

const settings: TagFolderPluginSettings = {
	folderPathsToSkip: "",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

const TAGS = ["work", "home", "work/plan", "work/plan/deep", "hobby", "a/b", "zeta", "Alpha"];
const RUNS = 25;

let vault: FakeVault | undefined;

afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

/** A random set of notes with random tags (some without tags). */
function randomNotes(rng: Rng): Record<string, { frontmatter?: Record<string, unknown> }> {
	const notes: Record<string, { frontmatter?: Record<string, unknown> }> = {};
	const count = rng.int(1, 8);
	for (let i = 0; i < count; i++) {
		const folder = rng.pick(["", "Dir/", "Other/"]);
		const tags = rng.sample(TAGS, rng.int(0, 3));
		notes[`${folder}note${i}.md`] = tags.length > 0 ? { frontmatter: { tags } } : {};
	}
	return notes;
}

function addExternalFile(
	v: FakeVault,
	path: string,
	frontmatter: Record<string, unknown>,
): TFile {
	const file = new TFile();
	file.path = path;
	file.name = path.slice(path.lastIndexOf("/") + 1);
	file.basename = file.name.replace(/\.md$/, "");
	file.extension = "md";
	const parent = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
	file.parent = (parent === "" ? v.root : { path: parent }) as never;
	v.files.set(path, file);
	v.frontmatter.set(path, frontmatter);
	return file;
}

function makeOrchestrator(v: FakeVault, tree: TreeRoot) {
	let busy = false;
	const broadcasts: number[] = [];
	const plugin = {
		getTagExplorerInconsistentStateFlag: () => busy,
		setTagExplorerInconsistentStateFlag: (value: boolean) => {
			busy = value;
		},
		broadcastTreeUpdate: () => {
			broadcasts.push(tree.getTreeVersion());
		},
	};
	return { orchestrator: new Orchestrator(v.app, tree, plugin as never), broadcasts };
}

/** Names of every tag node in a serialized tree, with the order of each children list. */
function childOrders(data: unknown): string[][] {
	const orders: string[][] = [];
	const visit = (nodes: Array<{ name: string; children?: unknown[] }>) => {
		orders.push(nodes.map((n) => n.name));
		for (const n of nodes) if (n.children?.length) visit(n.children as never);
	};
	visit((data as { rootTags: Array<{ name: string; children?: unknown[] }> }).rootTags);
	return orders;
}

describe("3.3 serialized tree cache reuse", () => {
	it("an unchanged tree returns the cached object, for either sort order", async () => {
		const rng = makeRng(101);
		for (let run = 0; run < RUNS; run++) {
			vault?.dispose();
			vault = createFakeVault(randomNotes(rng));
			const tree = await TreeRoot.create(vault.app, settings);
			const flag = rng.bool();
			const first = tree.getSortedTree(flag);
			// any number of reads in between, in any order, still return the same object
			for (let i = rng.int(1, 4); i > 0; i--) tree.getSortedTree(rng.bool());
			expect(tree.getSortedTree(flag)).toBe(first);
			// the two sort orders are cached apart from each other
			expect(tree.getSortedTree(!flag)).not.toBe(first);
			// the version does not move while nothing changes
			const version = tree.getTreeVersion();
			tree.getSortedTree(flag);
			expect(tree.getTreeVersion()).toBe(version);
			// after an invalidation a new, equal object is built
			tree.invalidateCache();
			const rebuilt = tree.getSortedTree(flag);
			expect(rebuilt).not.toBe(first);
			expect(rebuilt).toEqual(first);
			expect(tree.getSortedTree(flag)).toBe(rebuilt);
		}
	});
});

describe("3.6 sort order", () => {
	it("each children list is in ascending order for the ascending flag and descending for the other", async () => {
		const rng = makeRng(202);
		for (let run = 0; run < RUNS; run++) {
			vault?.dispose();
			vault = createFakeVault(randomNotes(rng));
			const tree = await TreeRoot.create(vault.app, settings);
			const asc = tree.getSortedTree(true);
			const desc = tree.getSortedTree(false);
			for (const names of childOrders(asc)) {
				expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
			}
			for (const names of childOrders(desc)) {
				expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a)));
			}
			// the same nodes in both
			expect([...childOrders(asc).flat()].sort()).toEqual([...childOrders(desc).flat()].sort());
		}
	});
});

describe("3.5 external events when no plugin action runs", () => {
	it("create, rename and delete are applied at once, with one broadcast each", async () => {
		const rng = makeRng(303);
		for (let run = 0; run < RUNS; run++) {
			vault?.dispose();
			vault = createFakeVault({ "base.md": { frontmatter: { tags: ["work"] } } });
			const tree = await TreeRoot.create(vault.app, settings);
			const { orchestrator, broadcasts } = makeOrchestrator(vault, tree);

			// a random sequence of events on random fresh paths, applied one at a time
			const known = new Set<string>(["base.md"]);
			let next = 0;
			for (let step = rng.int(1, 8); step > 0; step--) {
				const kind = known.size > 0 ? rng.pick(["create", "rename", "delete"]) : "create";
				const before = broadcasts.length;
				if (kind === "create") {
					const path = `${rng.pick(["", "Dir/"])}new${next++}.md`;
					const file = addExternalFile(vault, path, { tags: rng.sample(TAGS, rng.int(1, 2)) });
					await orchestrator.syncExternalFileCreation(file);
					known.add(path);
					expect(tree.getFilePathMap().has(path)).toBe(true);
				} else if (kind === "rename") {
					const oldPath = rng.pick([...known]);
					const path = `${rng.pick(["", "Dir/"])}renamed${next++}.md`;
					const fm = vault.frontmatter.get(oldPath) ?? { tags: ["work"] };
					const file = addExternalFile(vault, path, fm);
					vault.files.delete(oldPath);
					await orchestrator.syncExternalFileRename(file, oldPath);
					known.delete(oldPath);
					known.add(path);
					expect(tree.getFilePathMap().has(oldPath)).toBe(false);
					expect(tree.getFilePathMap().has(path)).toBe(true);
				} else {
					const path = rng.pick([...known]);
					const file = vault.files.get(path)!;
					vault.files.delete(path);
					await orchestrator.syncExternalFileDelete(file);
					known.delete(path);
					expect(tree.getFilePathMap().has(path)).toBe(false);
				}
				// the handler broadcast before it returned, and nothing is left running
				expect(broadcasts.length).toBeGreaterThan(before);
			}
			// the tree holds exactly the notes that are known
			expect([...tree.getFilePathMap().keys()].sort()).toEqual([...known].sort());
		}
	});
});

describe("3.4 and 3.5 modifications are grouped by debounce", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.stubGlobal("window", globalThis);
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it("a burst of modifies inside the quiet period makes one batch with every note once", async () => {
		const rng = makeRng(404);
		for (let run = 0; run < RUNS; run++) {
			const files = new Map<string, TFile>();
			const handlers = new Map<string, (...a: unknown[]) => unknown>();
			const app = {
				vault: {
					on: (name: string, cb: (...a: unknown[]) => unknown) => {
						handlers.set(name, cb);
						return {};
					},
					getAbstractFileByPath: (p: string) => files.get(p) ?? null,
				},
				metadataCache: {
					on: (name: string, cb: (...a: unknown[]) => unknown) => {
						handlers.set(`cache:${name}`, cb);
						return {};
					},
				},
			};
			const batches: string[][] = [];
			let current: string[] = [];
			const orchestrator = {
				syncExternalFileModify: vi.fn(async (f: TFile) => {
					current.push(f.path);
				}),
				batchTreeUpdates: vi.fn(async (work: () => Promise<void>) => {
					current = [];
					await work();
					batches.push(current);
				}),
			};
			const listener = new EventListener({ app, registerEvent: () => undefined } as never);
			listener.registerListeners();
			listener.attach(orchestrator as never);

			const paths = Array.from({ length: rng.int(1, 6) }, (_, i) => `n${i}.md`);
			for (const p of paths) {
				const f = new TFile();
				f.path = p;
				f.name = p;
				f.extension = "md";
				f.basename = p.replace(/\.md$/, "");
				files.set(p, f);
			}
			// random events, each less than the quiet period after the one before, and the whole
			// burst shorter than the longest wait (at most 18 events, up to 100 ms apart)
			const touched = new Set<string>();
			for (let i = rng.int(paths.length, paths.length * 3); i > 0; i--) {
				const p = rng.pick(paths);
				touched.add(p);
				const f = files.get(p)!;
				if (rng.bool()) handlers.get("modify")!(f);
				else handlers.get("cache:changed")!(f, "", {});
				await vi.advanceTimersByTimeAsync(rng.int(0, 100));
			}
			expect(batches).toEqual([]);
			await vi.advanceTimersByTimeAsync(SYNC_DEBOUNCE_MS);
			expect(batches).toHaveLength(1);
			expect([...batches[0]].sort()).toEqual([...touched].sort());
			listener.dispose();
		}
	});
});

describe("3.8 a second action while one runs is refused", () => {
	const methods: Array<[string, (rng: Rng) => unknown[]]> = [
		["createFileInTagFolder", (r) => [r.pick(TAGS), r.pick(["x", "y z"])]],
		["renameFile", (r) => [r.pick(["new", "other"]), `${r.pick(TAGS)}.md`]],
		["renameFolder", (r) => [r.pick(TAGS), r.pick(TAGS)]],
		["hardDeleteFile", (r) => [`${r.pick(TAGS)}.md`]],
		["moveFileToFolder", (r) => [r.pick(TAGS), r.pick(TAGS), `${r.pick(TAGS)}.md`]],
		["cyclePinnedOfFile", (r) => [`${r.pick(TAGS)}.md`, r.pick(TAGS)]],
		["cycleLegendForFolder", (r) => [r.pick(TAGS)]],
		["addFileToTagpath", (r) => [r.pick(TAGS), `${r.pick(TAGS)}.md`]],
	];

	it("returns the busy error and touches neither the tree, the flag nor the views", async () => {
		const rng = makeRng(505);
		for (let run = 0; run < RUNS; run++) {
			const setFlag = vi.fn();
			const broadcast = vi.fn();
			const plugin = {
				broadcastTreeUpdate: broadcast,
				getTagExplorerInconsistentStateFlag: () => true,
				setTagExplorerInconsistentStateFlag: setFlag,
			};
			const tree = new Proxy(
				{},
				{
					get() {
						throw new Error("the tree must not be touched while another action runs");
					},
				},
			);
			const orchestrator = new Orchestrator({} as never, tree as never, plugin as never);
			const [name, args] = rng.pick(methods);
			const result = await (
				orchestrator as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>
			)[name](...args(rng));
			expect(result).toEqual({ success: false, error: BUSY_ERROR });
			expect(setFlag).not.toHaveBeenCalled();
			expect(broadcast).not.toHaveBeenCalled();
		}
	});
});
