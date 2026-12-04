// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync, mount, tick, unmount, type ComponentProps } from "svelte";
import { reactiveProps } from "./helpers/reactiveProps.svelte";
import { makeRng, type Rng } from "./helpers/seededRandom";

// Task 2 of the stale-view-rendering-fix spec: preservation properties for MainView
// (requirements 3.1, 3.2, 3.6). Observed on the UNFIXED code: with reads that finish before the
// next event, no overlapping load, no equal counters and no removed folder (the bug condition is
// false), the view shows the folders and files of the current path with their pin group and
// color, and a legend or pin cycle writes through the controller and is shown. Must pass before
// and after the fix.

vi.mock("obsidian", async (importOriginal) => {
	const original = await importOriginal<Record<string, unknown>>();
	return {
		...original,
		Menu: class {},
		getIcon: () => ({}),
		setIcon: () => undefined,
		setTooltip: () => undefined,
	};
});

import MainView from "../svelte-components/MainView.svelte";

const COLORS = ["", "red", "green", "blue"];

interface Folder {
	path: string;
	files: string[];
	children: string[];
}

/** A random tree. Folder paths are unique; file paths are unique across the tree. */
function randomTree(rng: Rng): Record<string, Folder> {
	const tree: Record<string, Folder> = { "": { path: "", files: [], children: [] } };
	let fileId = 0;
	const add = (parent: string, depth: number) => {
		for (let i = rng.int(0, 3); i > 0; i--) {
			const name = `f${tree[parent].children.length}`;
			const path = parent === "" ? name : `${parent}/${name}`;
			tree[parent].children.push(path);
			tree[path] = { path, files: [], children: [] };
			for (let j = rng.int(0, 3); j > 0; j--) tree[path].files.push(`${path}/n${fileId++}.md`);
			if (depth < 2) add(path, depth + 1);
		}
	};
	add("", 0);
	return tree;
}

function makeFakes(rng: Rng, tree: Record<string, Folder>) {
	const color = new Map<string, string>();
	const filePinned = new Map<string, boolean>();
	const folderPinned = new Map<string, boolean>();
	const calls: string[] = [];
	const base = (p: string) => p.split("/").pop() ?? p;

	const model = {
		getmainViewData: vi.fn((path: string, sortFlag = true) => {
			const entry = tree[path];
			if (!entry) return null;
			const sort = <T extends { name: string }>(items: T[]) =>
				[...items].sort((a, b) => (sortFlag ? 1 : -1) * a.name.localeCompare(b.name));
			return {
				path,
				name: base(path),
				parent: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "",
				parentPath: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "",
				children: sort(
					entry.children.map((c) => ({
						path: c,
						name: base(c),
						parentPath: path,
						children: [],
						files: [],
					})),
				),
				files: sort(
					entry.files.map((f) => ({ path: f, name: base(f).replace(/\.md$/, ""), parentPath: path })),
				),
			};
		}),
	};
	const nextColor = (c: string) => COLORS[(COLORS.indexOf(c) + 1) % COLORS.length];
	const controller = {
		readLegendStatusOfFile: vi.fn(async (f: string) => ({ color: color.get(f) ?? "" })),
		readPinnedStatusOfFile: vi.fn(async (f: string) => ({ pinned: filePinned.get(f) ?? false })),
		readLegendStatusOfFolder: vi.fn((f: string) => ({
			legend: color.get(`dir:${f}`) ?? "",
			locked: false,
		})),
		readPinnedStatusOfFolder: vi.fn((f: string) => ({
			pinned: folderPinned.get(f) ?? false,
			locked: false,
		})),
		cyclePinnedOfFile: vi.fn(async (f: string, parent: string) => {
			calls.push(`pinFile ${f} in ${parent}`);
			filePinned.set(f, !(filePinned.get(f) ?? false));
			return { success: true };
		}),
		cyclePinnedOfFolder: vi.fn(async (f: string) => {
			calls.push(`pinFolder ${f}`);
			folderPinned.set(f, !(folderPinned.get(f) ?? false));
			return { success: true };
		}),
		cycleLegendOfFile: vi.fn(async (f: string, parent: string) => {
			calls.push(`legendFile ${f} in ${parent}`);
			color.set(f, nextColor(color.get(f) ?? ""));
			return { success: true };
		}),
		cycleLegendForFolder: vi.fn(async (f: string) => {
			calls.push(`legendFolder ${f}`);
			color.set(`dir:${f}`, nextColor(color.get(`dir:${f}`) ?? ""));
			return { success: true };
		}),
	};
	return { model, controller, color, filePinned, folderPinned, calls };
}

let mounted: ReturnType<typeof mount> | null = null;
let target: HTMLElement | null = null;

function render(props: Record<string, unknown>) {
	target = document.createElement("div");
	document.body.appendChild(target);
	mounted = mount(MainView, {
		target,
		props: props as unknown as ComponentProps<typeof MainView>,
	});
	flushSync();
}

async function settle() {
	for (let i = 0; i < 6; i++) {
		await tick();
		await Promise.resolve();
	}
}

type Group = "pinned" | "unpinned";

function shown() {
	const folders: Array<{ name: string; group: Group }> = [];
	const files: Array<{ path: string; name: string; group: Group; swatch: string }> = [];
	Array.from(target!.querySelectorAll(".file-grid")).forEach((grid, index) => {
		const group: Group = index === 0 ? "pinned" : "unpinned";
		grid.querySelectorAll(".tag-folder-card-folder").forEach((card) => {
			folders.push({ name: card.querySelector(".label-blocks")?.textContent ?? "", group });
		});
		grid.querySelectorAll(".tag-folder-card-note").forEach((card) => {
			const swatch = card.querySelector<HTMLElement>(".legend-button");
			files.push({
				path: card.getAttribute("aria-label") ?? "",
				name: card.querySelector(".label-blocks")?.textContent ?? "",
				group,
				swatch: swatch?.classList.contains("hidden")
					? ""
					: (swatch?.style.getPropertyValue("--tf-swatch") ?? ""),
			});
		});
	});
	return { folders, files };
}

/** What the view must show for `path`, from the fake state. */
function expected(
	path: string,
	tree: Record<string, Folder>,
	fakes: ReturnType<typeof makeFakes>,
	sortFlag: boolean,
) {
	const entry = tree[path];
	const dir = sortFlag ? 1 : -1;
	const name = (p: string) => p.split("/").pop() ?? p;
	const folders = entry.children
		.map((c) => ({
			name: name(c),
			group: (fakes.folderPinned.get(c) ? "pinned" : "unpinned") as Group,
		}))
		.sort((a, b) => dir * a.name.localeCompare(b.name));
	const files =
		path === ""
			? []
			: entry.files
					.map((f) => ({
						path: f,
						name: name(f).replace(/\.md$/, ""),
						group: (fakes.filePinned.get(f) ? "pinned" : "unpinned") as Group,
						swatch: fakes.color.get(f) ?? "",
					}))
					.sort((a, b) => dir * a.name.localeCompare(b.name));
	return { folders, files };
}

function normalize(view: ReturnType<typeof shown>) {
	const byGroup = <T extends { group: Group }>(items: T[]) => [
		...items.filter((i) => i.group === "pinned"),
		...items.filter((i) => i.group === "unpinned"),
	];
	return { folders: byGroup(view.folders), files: byGroup(view.files) };
}

beforeEach(() => {
	vi.spyOn(console, "error").mockImplementation(() => undefined);
	vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
	if (mounted) {
		void unmount(mounted);
		mounted = null;
	}
	target?.remove();
	target = null;
	vi.restoreAllMocks();
});

function setup(seed: number, sortFlag = true) {
	const rng = makeRng(seed);
	const tree = randomTree(rng);
	const fakes = makeFakes(rng, tree);
	// random starting statuses
	for (const entry of Object.values(tree)) {
		if (entry.path !== "") fakes.folderPinned.set(entry.path, rng.bool());
		for (const f of entry.files) {
			fakes.filePinned.set(f, rng.bool());
			fakes.color.set(f, rng.pick(COLORS));
		}
	}
	const props = reactiveProps({
		currentPath: "",
		onUpdate: vi.fn(),
		refreshKey: 0,
		controller: fakes.controller,
		model: fakes.model,
		getColorForName: (n: string) => n,
		onItemDrop: vi.fn(),
		mainViewSortFlag: sortFlag,
		viewForm: "blocks" as const,
	});
	return { rng, tree, fakes, props };
}

describe("3.1 navigation shows the folders and files of the current path", () => {
	it("random open, parent and jump sequences show the right names, groups and colors", async () => {
		for (let seed = 1; seed <= 6; seed++) {
			const { rng, tree, fakes, props } = setup(seed);
			render(props);
			await settle();
			expect(normalize(shown())).toEqual(normalize(expected("", tree, fakes, true)));
			let path = "";
			for (let step = 0; step < 10; step++) {
				const move = rng.int(0, 2);
				if (move === 0 && tree[path].children.length > 0) path = rng.pick(tree[path].children);
				else if (move === 1) path = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
				else path = rng.pick(Object.keys(tree));
				props.currentPath = path;
				flushSync();
				// the reads finish before the next navigation (no overlapping load)
				await settle();
				expect(normalize(shown()), `seed ${seed}, step ${step}, path "${path}"`).toEqual(
					normalize(expected(path, tree, fakes, true)),
				);
			}
			void unmount(mounted!);
			mounted = null;
			target?.remove();
		}
	}, 60000);
});

describe("3.6 sort order changes re-sort the main view", () => {
	it("the folders and files follow the flag after it changes", async () => {
		for (let seed = 30; seed <= 34; seed++) {
			const { tree, fakes, props, rng } = setup(seed);
			const candidates = Object.keys(tree).filter((p) => p !== "");
			if (candidates.length === 0) continue;
			const path = rng.pick(candidates);
			props.currentPath = path;
			render(props);
			await settle();
			for (const flag of [false, true, false]) {
				props.mainViewSortFlag = flag;
				flushSync();
				await settle();
				const view = shown();
				// pinned items come first, so compare each group's order with the flag
				const names = (g: Group) => view.folders.filter((f) => f.group === g).map((f) => f.name);
				for (const g of ["pinned", "unpinned"] as const) {
					expect(names(g)).toEqual(
						[...names(g)].sort((a, b) => (flag ? 1 : -1) * a.localeCompare(b)),
					);
				}
				expect(normalize(view)).toEqual(normalize(expected(path, tree, fakes, flag)));
			}
			void unmount(mounted!);
			mounted = null;
			target?.remove();
		}
	}, 60000);
});

describe("3.2 legend and pin cycles are written and shown", () => {
	it("each cycle writes through the controller once and the view shows the new state", async () => {
		for (let seed = 50; seed <= 55; seed++) {
			const { rng, tree, fakes, props } = setup(seed);
			const candidates = Object.keys(tree).filter((p) => p !== "");
			if (candidates.length === 0) continue;
			const path = rng.pick(candidates);
			props.currentPath = path;
			render(props);
			await settle();

			for (let step = 0; step < 8; step++) {
				const view = shown();
				const targets: Array<() => { expectCall: string; button: HTMLElement | null }> = [];
				const cardOf = (selector: string, matches: (c: Element) => boolean) =>
					Array.from(target!.querySelectorAll(selector)).find(matches) ?? null;
				for (const f of view.files) {
					const card = () =>
						cardOf(".tag-folder-card-note", (c) => c.getAttribute("aria-label") === f.path);
					targets.push(() => ({
						expectCall: `pinFile ${f.path} in ${path}`,
						button: card()?.querySelector<HTMLElement>(".top-left") ?? null,
					}));
					targets.push(() => ({
						expectCall: `legendFile ${f.path} in ${path}`,
						button: card()?.querySelector<HTMLElement>(".legend-button") ?? null,
					}));
				}
				for (const folder of view.folders) {
					const childPath = `${path}/${folder.name}`;
					const card = () =>
						cardOf(
							".tag-folder-card-folder",
							(c) => c.querySelector(".label-blocks")?.textContent === folder.name,
						);
					targets.push(() => ({
						expectCall: `pinFolder ${childPath}`,
						button: card()?.querySelector<HTMLElement>(".top-left") ?? null,
					}));
					targets.push(() => ({
						expectCall: `legendFolder ${childPath}`,
						button: card()?.querySelector<HTMLElement>(".legend-button") ?? null,
					}));
				}
				if (targets.length === 0) break;
				const { expectCall, button } = rng.pick(targets)();
				expect(button, expectCall).not.toBeNull();
				const before = fakes.calls.length;
				button!.click();
				await settle();
				// one write, with the right arguments
				expect(fakes.calls.slice(before)).toEqual([expectCall]);
				// and the view shows what the metadata now says
				expect(normalize(shown()), `seed ${seed}, step ${step}, ${expectCall}`).toEqual(
					normalize(expected(path, tree, fakes, true)),
				);
			}
			void unmount(mounted!);
			mounted = null;
			target?.remove();
		}
	}, 60000);
});
