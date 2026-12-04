// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync, mount, tick, unmount, type ComponentProps } from "svelte";
import { reactiveProps } from "./helpers/reactiveProps.svelte";

// Task 1 of the stale-view-rendering-fix spec: bug condition exploration for MainView.
// These tests encode the EXPECTED behavior (requirements 2.1, 2.2, 2.3, 2.6, 2.9). They are meant
// to FAIL on the unfixed code. A failure is a counterexample, not a reason to change the test.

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

import { Notice as ObsidianNotice } from "obsidian";
import MainView from "../svelte-components/MainView.svelte";
import { logger } from "../utils/logger";

// The test mock of "obsidian" (src/__mocks__/obsidian.ts) adds `reset` and `shown`, which the real typings lack.
const Notice = ObsidianNotice as typeof ObsidianNotice & { reset(): void; shown: string[] };

interface Deferred<T> {
	tag: string;
	file: string;
	kind: "legend" | "pinned";
	resolve: (value: T) => void;
	reject: (error: unknown) => void;
}

interface FakeFile {
	path: string;
	name: string;
	parentPath: string;
}

/** Folder contents of the fake tree. A missing key is a folder that does not exist. */
type Tree = Record<string, { files: string[]; children: string[] }>;

function node(path: string, tree: Tree) {
	const entry = tree[path];
	if (!entry) return null;
	const files: FakeFile[] = entry.files.map((f) => ({
		path: f,
		name: f.split("/").pop() ?? f,
		parentPath: path,
	}));
	return {
		path,
		name: path.split("/").pop() ?? path,
		parent: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "",
		parentPath: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "",
		children: entry.children.map((c) => ({
			path: c,
			name: c.split("/").pop() ?? c,
			parentPath: path,
			children: [],
			files: [],
		})),
		files,
	};
}

/** A model and a controller whose async reads only finish when the test says so. */
function makeFakes(tree: Tree) {
	const pending: Deferred<unknown>[] = [];
	const mainViewCalls: string[] = [];
	const state = { tree };

	const model = {
		getmainViewData: vi.fn((path: string) => {
			mainViewCalls.push(path);
			return node(path, state.tree);
		}),
	};

	function deferred<T>(kind: "legend" | "pinned", file: string, tag: string): Promise<T> {
		return new Promise<T>((resolve, reject) => {
			pending.push({ tag, file, kind, resolve: resolve as (v: unknown) => void, reject });
		});
	}

	const controller = {
		readLegendStatusOfFile: vi.fn((file: string, tag: string) =>
			deferred<{ color: string }>("legend", file, tag),
		),
		readPinnedStatusOfFile: vi.fn((file: string, tag: string) =>
			deferred<{ pinned: boolean }>("pinned", file, tag),
		),
		readLegendStatusOfFolder: vi.fn(() => ({ legend: "", locked: false })),
		readPinnedStatusOfFolder: vi.fn(() => ({ pinned: false, locked: false })),
		cyclePinnedOfFolder: vi.fn(async () => ({ success: true })),
		cyclePinnedOfFile: vi.fn(async () => ({ success: true })),
		cycleLegendForFolder: vi.fn(async () => ({ success: true })),
		cycleLegendOfFile: vi.fn(async () => ({ success: true })),
	};

	/**
	 * Finish every read that is pending for `tag`, and the reads those start, until nothing is left.
	 * `answer` gives the result for one file.
	 */
	async function release(
		tag: string,
		answer: (file: string) => { color: string; pinned: boolean },
	): Promise<void> {
		for (let round = 0; round < 6; round++) {
			await tick();
			await Promise.resolve();
			const mine = pending.filter((p) => p.tag === tag);
			if (mine.length === 0) continue;
			for (const p of mine) {
				pending.splice(pending.indexOf(p), 1);
				const a = answer(p.file);
				p.resolve(p.kind === "legend" ? { color: a.color } : { pinned: a.pinned });
			}
		}
		await tick();
	}

	/** Make every read for `tag` reject. */
	async function failAll(tag: string): Promise<void> {
		for (let round = 0; round < 6; round++) {
			await tick();
			await Promise.resolve();
			const mine = pending.filter((p) => p.tag === tag);
			for (const p of mine) {
				pending.splice(pending.indexOf(p), 1);
				p.reject(new Error("bad yaml"));
			}
		}
		await tick();
	}

	return { model, controller, state, mainViewCalls, release, failAll };
}

let mounted: ReturnType<typeof mount> | null = null;
let target: HTMLElement;

function render(props: Record<string, unknown>) {
	target = document.createElement("div");
	document.body.appendChild(target);
	mounted = mount(MainView, {
		target,
		props: props as unknown as ComponentProps<typeof MainView>,
	});
	flushSync();
}

/** The file cards the view shows: which group they are in and which swatch color they carry. */
function fileCards(): Array<{ path: string; group: "pinned" | "unpinned"; swatch: string }> {
	const grids = Array.from(target.querySelectorAll(".file-grid"));
	const out: Array<{ path: string; group: "pinned" | "unpinned"; swatch: string }> = [];
	grids.forEach((grid, index) => {
		grid.querySelectorAll(".tag-folder-card-note").forEach((card) => {
			const swatch = card.querySelector<HTMLElement>(".legend-button");
			out.push({
				path: card.getAttribute("aria-label") ?? "",
				group: index === 0 ? "pinned" : "unpinned",
				swatch: swatch?.classList.contains("hidden")
					? ""
					: (swatch?.style.getPropertyValue("--tf-swatch") ?? ""),
			});
		});
	});
	return out;
}

function baseProps(fakes: ReturnType<typeof makeFakes>, extra: Record<string, unknown> = {}) {
	return reactiveProps({
		currentPath: "A",
		onUpdate: vi.fn(),
		refreshKey: 0,
		controller: fakes.controller,
		model: fakes.model,
		getColorForName: (name: string) => name,
		onItemDrop: vi.fn(),
		mainViewSortFlag: true,
		viewForm: "blocks" as const,
		...extra,
	});
}

beforeEach(() => {
	Notice.reset();
	vi.spyOn(console, "error").mockImplementation(() => undefined);
	vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
	if (mounted) {
		void unmount(mounted);
		mounted = null;
	}
	target?.remove();
	vi.restoreAllMocks();
});

describe("Bug condition exploration: MainView (stale-view-rendering-fix, task 1)", () => {
	it("1.2 overlapping loads: the result of an older load must not overwrite the newer one", async () => {
		const tree: Tree = {
			A: { files: ["A/a1.md"], children: [] },
			B: { files: ["B/b1.md"], children: [] },
		};
		const fakes = makeFakes(tree);
		const props = baseProps(fakes);
		render(props);
		await tick();

		// Navigate A -> B while A's reads are still pending
		props.currentPath = "B";
		flushSync();
		await tick();

		// B's reads finish first, then A's
		await fakes.release("B", () => ({ color: "red", pinned: true }));
		await fakes.release("A", () => ({ color: "blue", pinned: false }));

		// Expected: B's statuses stay. Bug: A's late result replaces both maps, so b1.md has none.
		expect(fileCards()).toEqual([{ path: "B/b1.md", group: "pinned", swatch: "red" }]);
	});

	it("1.1 pending load: no status of the previous folder is shown, and every file is in a group", async () => {
		// shared.md is in both folders, so a stale status for it is visible in folder B
		const tree: Tree = {
			A: { files: ["shared.md"], children: [] },
			B: { files: ["shared.md", "other.md"], children: [] },
		};
		const fakes = makeFakes(tree);
		const props = baseProps(fakes);
		render(props);
		await fakes.release("A", () => ({ color: "blue", pinned: true }));
		expect(fileCards()).toEqual([{ path: "shared.md", group: "pinned", swatch: "blue" }]);

		// Move to B. B's reads stay pending.
		props.currentPath = "B";
		flushSync();
		await tick();

		const cards = fileCards();
		// Expected: nothing of A's statuses, and both files placed (unpinned until known).
		// Bug: shared.md still shows A's blue + pinned, and other.md is in neither group.
		expect(cards.map((c) => c.swatch)).not.toContain("blue");
		expect(cards.map((c) => c.path).sort()).toEqual(["other.md", "shared.md"]);
		expect(cards.every((c) => c.group === "unpinned")).toBe(true);
	});

	it("1.3 equal counters: an explorer refresh equal to the local counter must re-read the folder", async () => {
		const tree: Tree = {
			A: { files: [], children: ["A/child"] },
			"A/child": { files: [], children: [] },
		};
		const fakes = makeFakes(tree);
		const props = baseProps(fakes);
		render(props);
		await tick();

		// A pin action on a folder runs recomputeMainView(): the local `refreshKey++` (0 -> 1)
		const pinButton = target.querySelector<HTMLButtonElement>(
			".tag-folder-card-folder .top-left",
		);
		expect(pinButton).not.toBeNull();
		pinButton!.click();
		await tick();
		await tick();
		const callsAfterLocal = fakes.model.getmainViewData.mock.calls.length;
		expect(callsAfterLocal).toBeGreaterThan(1); // the local bump did re-read once

		// The explorer now asks for a refresh by setting the same number
		props.refreshKey = 1;
		flushSync();
		await tick();

		// Expected: the explorer's request re-reads the folder. Bug (hypothesis 1.3): no re-read.
		expect(fakes.model.getmainViewData.mock.calls.length).toBeGreaterThan(callsAfterLocal);
	});

	it("1.6 read failure: neutral state is shown and the failure is logged or shown as a notice", async () => {
		const tree: Tree = { A: { files: ["A/bad.md"], children: [] } };
		const fakes = makeFakes(tree);
		const errorSpy = vi.spyOn(logger, "error");
		const warnSpy = vi.spyOn(logger, "warn");
		const props = baseProps(fakes);
		render(props);
		await fakes.failAll("A");

		// neutral state: no color, not pinned
		expect(fileCards()).toEqual([{ path: "A/bad.md", group: "unpinned", swatch: "" }]);
		// Expected: the failure is reported. Bug: both catch blocks return silently.
		const reported = errorSpy.mock.calls.length + warnSpy.mock.calls.length + Notice.shown.length;
		expect(reported).toBeGreaterThan(0);
	});

	it("1.9 removed folder: no effect throws and the view moves to the nearest existing parent", async () => {
		const tree: Tree = {
			A: { files: [], children: ["A/gone"] },
			"A/gone": { files: [], children: [] },
		};
		const fakes = makeFakes(tree);
		const props = baseProps(fakes, { currentPath: "A/gone" });
		render(props);
		await tick();

		// The shown folder is deleted from the model, then the explorer asks for a refresh
		delete fakes.state.tree["A/gone"];
		fakes.state.tree["A"].children = [];

		const errors: unknown[] = [];
		const onError = (e: ErrorEvent) => {
			errors.push(e.error ?? e.message);
			e.preventDefault();
		};
		window.addEventListener("error", onError);
		const onRejection = (e: PromiseRejectionEvent) => {
			errors.push(e.reason);
			e.preventDefault();
		};
		window.addEventListener("unhandledrejection", onRejection);
		try {
			props.refreshKey = 1;
			flushSync();
			await tick();
			await tick();
		} catch (e) {
			errors.push(e);
		} finally {
			window.removeEventListener("error", onError);
			window.removeEventListener("unhandledrejection", onRejection);
		}

		// Bug (hypothesis 1.9): `mainViewData!.files` throws a TypeError in the effect
		expect(errors).toEqual([]);
		// Expected: MainView asks to move to the nearest existing folder
		expect(props.onUpdate).toHaveBeenCalledWith("A");
	});
});
