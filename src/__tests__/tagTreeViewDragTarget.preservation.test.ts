// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync, mount, unmount, type ComponentProps } from "svelte";

vi.mock("obsidian", async (importOriginal) => {
	const original = await importOriginal<Record<string, unknown>>();
	return { ...original, getIcon: () => ({}), setIcon: () => undefined };
});

const { openFileInNewTab, openTagExplorerInNewTab } = vi.hoisted(() => ({
	openFileInNewTab: vi.fn(),
	openTagExplorerInNewTab: vi.fn(),
}));
vi.mock("../windows", () => ({ openFileInNewTab, openTagExplorerInNewTab }));

import type { SerializedTreeData, TagNodeData } from "../interfaces";
import TagTreeView from "../svelte-components/TagTreeView.svelte";

interface DropPayload {
	type: "folder" | "file";
	path: string;
	parentPath: string;
}

function folder(path: string, children: TagNodeData[] = [], files: TagNodeData["files"] = []): TagNodeData {
	return {
		name: path.split("/").at(-1) ?? path,
		path,
		parentPath: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "",
		children,
		files,
		totalFileCount: files.length + children.reduce((sum, child) => sum + child.totalFileCount, 0),
	};
}

function tree(rootTags: TagNodeData[] = []): SerializedTreeData {
	return {
		rootTags,
		untaggedFiles: [{ name: "loose.md", path: "loose.md", tagpath: "" }],
		emptyTagNodes: [folder("empty")],
		allTagNodeFolders: rootTags,
		allFiles: [{ name: "all.md", path: "all.md", tagpath: "" }],
	};
}

const DISTINCT_TREE = tree([
	folder("alpha", [folder("alpha/shared", [], [{ name: "alpha-note.md", path: "notes/same.md" }])]),
	folder("beta", [folder("beta/shared", [], [{ name: "beta-note.md", path: "notes/same.md" }])]),
]);

function event(type: string): Event {
	return new Event(type, { bubbles: true, cancelable: true });
}

function dropEvent(payload: DropPayload | null, externalPath?: string): Event {
	const result = event("drop");
	Object.defineProperty(result, "dataTransfer", {
		value: {
			getData: (format: string) => {
				if (format === "application/json") return payload ? JSON.stringify(payload) : "";
				if (format === "text/uri-list") return externalPath ?? "";
				return "";
			},
			dropEffect: "move",
		},
	});
	Object.defineProperty(result, "ctrlKey", { value: false });
	Object.defineProperty(result, "metaKey", { value: false });
	return result;
}

let host: HTMLElement;
let mounted: ReturnType<typeof mount> | null;
let onItemDrop: ReturnType<typeof vi.fn>;
let onUpdate: ReturnType<typeof vi.fn>;
let onFocusChange: ReturnType<typeof vi.fn>;

function render(options: {
	data?: SerializedTreeData;
	currentPath?: string;
	focusedObjectType?: "folder" | "file";
	focusedObjectPath?: string;
	focusedObjectParent?: string;
	treeView?: "tree" | "untagged" | "emptyfolders" | "allfiles" | "allfolders";
	sort?: boolean;
} = {}): void {
	host = document.createElement("div");
	document.body.appendChild(host);
	onItemDrop = vi.fn();
	onUpdate = vi.fn();
	onFocusChange = vi.fn();
	const data = options.data ?? DISTINCT_TREE;
	const model = { getleftSidebarTree: vi.fn((sort: boolean) => ({ tree: data, sort })) };
	mounted = mount(TagTreeView, {
		target: host,
		props: {
			currentPath: options.currentPath ?? "",
			focusedObjectType: options.focusedObjectType,
			focusedObjectPath: options.focusedObjectPath,
			focusedObjectParent: options.focusedObjectParent,
			onUpdate,
			onFocusChange,
			treeViewSortFlag: options.sort ?? true,
			initialTreeData: data,
			controller: null,
			model,
			onItemDrop,
			treeView: options.treeView ?? "tree",
		} as unknown as ComponentProps<typeof TagTreeView>,
	});
	flushSync();
}

function row(path: string): HTMLElement {
	const result = host.querySelector<HTMLElement>(`.tree-item-self[data-path="${path}"]`);
	if (!result) throw new Error(`Missing row for ${path}`);
	return result;
}

function expand(path: string): void {
	const icon = row(path).querySelector<HTMLElement>(".collapse-icon");
	if (!icon) throw new Error(`Missing expansion control for ${path}`);
	icon.click();
	flushSync();
}

function enter(path: string): void {
	row(path).dispatchEvent(event("dragenter"));
	flushSync();
}

function highlights(): string[] {
	return Array.from(host.querySelectorAll<HTMLElement>(".tag-folder-drop-target")).map(
		(element) => element.dataset.path ?? "",
	);
}

function drop(path: string, payload: DropPayload | null, externalPath?: string): void {
	row(path).dispatchEvent(dropEvent(payload, externalPath));
	flushSync();
}

function visiblePaths(): string[] {
	return Array.from(host.querySelectorAll<HTMLElement>(".tree-item-self[data-path]")).map(
		(element) => element.dataset.path ?? "",
	);
}

beforeEach(() => {
	document.body.innerHTML = "";
	vi.clearAllMocks();
	mounted = null;
});

afterEach(async () => {
	if (mounted) await unmount(mounted);
	host?.remove();
});

describe("TagTreeView observation-first preservation", () => {
	it("Property 2 preserves root and untagged highlights and supported routing", () => {
		/** Validates: Requirements 3.1, 3.2 */
		const cases = [
			{
				destination: "",
				payload: { type: "folder", path: "source/folder", parentPath: "source" } as DropPayload,
				expected: ["folder", "source/folder", "source", "folder", "", "", "internal", false],
			},
			{
				destination: "__untagged__",
				payload: { type: "file", path: "source.md", parentPath: "" } as DropPayload,
				expected: ["file", "source.md", "", "folder", "", "", "internal", false],
			},
		];

		for (const input of cases) {
			render();
			enter(input.destination);
			expect(highlights()).toEqual([input.destination]);
			drop(input.destination, input.payload);
			expect(onItemDrop).toHaveBeenCalledWith(...input.expected);
			void unmount(mounted!);
			mounted = null;
			host.remove();
		}
	});

	it("Property 2 preserves ordinary-folder and containing-file-row callback paths", () => {
		/** Validates: Requirements 3.3, 3.6 */
		const destinations = ["alpha/shared", "beta/shared"];
		for (const destination of destinations) {
			render();
			expand("");
			expand(destination.split("/")[0]);
			expand(destination);
			const payload = { type: "file", path: "incoming.md", parentPath: "inbox" } as const;

			drop(destination, payload);
			expect(onItemDrop).toHaveBeenLastCalledWith(
				"file", "incoming.md", "inbox", "folder", destination, destination.split("/")[0], "internal", false,
			);
			drop("notes/same.md", payload);
			expect(onItemDrop).toHaveBeenLastCalledWith(
				"file", "incoming.md", "inbox", "folder", destination, destination.split("/")[0], "internal", false,
			);
			void unmount(mounted!);
			mounted = null;
			host.remove();
		}
	});

	it("Property 2 preserves generated supported internal and external ordinary drops", () => {
		/** Validates: Requirements 3.3, 3.6 */
		const sources: Array<{ payload: DropPayload | null; external?: string; expected: unknown[] }> = [
			{
				payload: { type: "folder", path: "source/folder", parentPath: "source" },
				expected: ["folder", "source/folder", "source", "folder", "alpha", "", "internal", false],
			},
			{
				payload: { type: "file", path: "source.md", parentPath: "" },
				expected: ["file", "source.md", "", "folder", "alpha", "", "internal", false],
			},
			{
				payload: null,
				external: "obsidian://open?vault=Test&file=external%2Fnote.md",
				expected: ["file", "external/note.md", "", "folder", "alpha", "", "external", false],
			},
		];
		render();
		expand("");
		for (const input of sources) {
			drop("alpha", input.payload, input.external);
			expect(onItemDrop).toHaveBeenLastCalledWith(...input.expected);
		}
		expect(onItemDrop).toHaveBeenCalledTimes(sources.length);
	});

	it("Property 2 preserves invalid root, untagged, malformed, and disabled-view drops as inert", () => {
		/** Validates: Requirements 3.4 */
		const invalid = [
			{ destination: "", payload: { type: "file", path: "note.md", parentPath: "" } as DropPayload },
			{ destination: "__untagged__", payload: { type: "folder", path: "folder", parentPath: "" } as DropPayload },
			{ destination: "alpha", payload: null },
		];
		for (const input of invalid) {
			render();
			if (input.destination === "alpha") expand("");
			drop(input.destination, input.payload);
			expect(highlights()).toEqual([]);
			expect(onItemDrop).not.toHaveBeenCalled();
			void unmount(mounted!);
			mounted = null;
			host.remove();
		}

		render({ treeView: "allfiles" });
		expand("__allfiles__");
		enter("all.md");
		drop("all.md", { type: "file", path: "source.md", parentPath: "" });
		expect(highlights()).toEqual([]);
		expect(onItemDrop).not.toHaveBeenCalled();
	});

	it("Property 2 preserves selection, activation, and expansion without dragging", () => {
		/** Validates: Requirements 3.5, 3.6 */
		render({
			currentPath: "alpha/shared",
			focusedObjectType: "file",
			focusedObjectPath: "notes/same.md",
			focusedObjectParent: "alpha/shared",
		});
		expand("");
		expand("alpha");
		expand("beta");
		expand("alpha/shared");
		expand("beta/shared");

		expect(row("alpha/shared").classList.contains("is-active")).toBe(true);
		expect(row("beta/shared").classList.contains("is-active")).toBe(false);
		const sameFileRows = host.querySelectorAll<HTMLElement>('.tree-item-self[data-path="notes/same.md"]');
		expect(sameFileRows).toHaveLength(2);
		expect(Array.from(sameFileRows).map((item) => item.classList.contains("tag-folder-selected"))).toEqual([true, false]);

		row("beta/shared").querySelector<HTMLElement>(".tree-item-inner")!.click();
		expect(onUpdate).toHaveBeenCalledWith("beta/shared");
		expect(onFocusChange).toHaveBeenCalledWith("folder", "beta/shared", "beta");

		expand("alpha");
		expect(host.querySelector('.tree-item-self[data-path="alpha/shared"]')).toBeNull();
		expect(highlights()).toEqual([]);
	});

	it("Property 2 preserves the observed order and filtered tree supplied by the model", () => {
		/** Validates: Requirements 3.5 */
		const ordered = tree([folder("zeta"), folder("alpha"), folder("middle")]);
		render({ data: ordered, sort: true });
		expand("");
		expect(visiblePaths()).toEqual(["", "zeta", "alpha", "middle", "__untagged__"]);
		void unmount(mounted!);
		mounted = null;
		host.remove();

		const filtered = tree([folder("alpha", [folder("alpha/kept")])]);
		render({ data: filtered, sort: false });
		expand("");
		expand("alpha");
		expect(visiblePaths()).toEqual(["", "alpha", "alpha/kept", "__untagged__"]);
		expect(highlights()).toEqual([]);
	});
});
