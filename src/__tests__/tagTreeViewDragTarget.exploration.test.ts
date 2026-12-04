// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync, mount, unmount, type ComponentProps } from "svelte";

vi.mock("obsidian", async (importOriginal) => {
	const original = await importOriginal<Record<string, unknown>>();
	return {
		...original,
		getIcon: () => ({}),
		setIcon: () => undefined,
	};
});

import type { SerializedTreeData, TagNodeData } from "../interfaces";
import TagTreeView from "../svelte-components/TagTreeView.svelte";

// Task 1 of the multiple-drop-target-highlights-fix spec: bug-condition exploration.
// These assertions encode the expected behavior and intentionally fail on the unfixed component.

interface CollisionCase {
	leftRoot: string;
	rightRoot: string;
	leftDestination: string;
	rightDestination: string;
}

const COLLISION_CASES: CollisionCase[] = [
	{
		leftRoot: "projects",
		rightRoot: "archive",
		leftDestination: "projects/client",
		rightDestination: "archive/2024",
	},
	{
		leftRoot: "work",
		rightRoot: "personal",
		leftDestination: "work/shared",
		rightDestination: "personal/shared",
	},
];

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

function collisionTree(input: CollisionCase): SerializedTreeData {
	return {
		rootTags: [
			folder(input.leftRoot, [
				folder(input.leftDestination, [], [{ name: "left-note.md", path: "notes/left-note.md" }]),
			]),
			folder(input.rightRoot, [
				folder(input.rightDestination, [], [{ name: "right-note.md", path: "notes/right-note.md" }]),
			]),
		],
		untaggedFiles: [{ name: "loose.md", path: "loose.md", tagpath: "" }],
		emptyTagNodes: [],
		allTagNodeFolders: [],
		allFiles: [],
	};
}

function dragEvent(type: string, relatedTarget: EventTarget | null = null): Event {
	const event = new Event(type, { bubbles: true, cancelable: true });
	Object.defineProperty(event, "relatedTarget", { value: relatedTarget });
	return event;
}

function dropEvent(payload: { type: "folder" | "file"; path: string; parentPath: string }): Event {
	const event = dragEvent("drop");
	Object.defineProperty(event, "dataTransfer", {
		value: {
			getData: (format: string) => (format === "application/json" ? JSON.stringify(payload) : ""),
			dropEffect: "move",
		},
	});
	Object.defineProperty(event, "ctrlKey", { value: false });
	Object.defineProperty(event, "metaKey", { value: false });
	return event;
}

let target: HTMLElement;
let mounted: ReturnType<typeof mount> | null = null;
let onItemDrop: ReturnType<typeof vi.fn>;

function row(path: string): HTMLElement {
	const result = target.querySelector<HTMLElement>(`.tree-item-self[data-path="${path}"]`);
	if (!result) throw new Error(`Missing row for ${path}`);
	return result;
}

function highlightedPaths(): string[] {
	return Array.from(target.querySelectorAll<HTMLElement>(".tag-folder-drop-target"))
		.map((element) => element.dataset.path ?? "")
		.sort();
}

function expand(path: string): void {
	const icon = row(path).querySelector<HTMLElement>(".collapse-icon");
	if (!icon) throw new Error(`Missing expansion control for ${path}`);
	icon.click();
	flushSync();
}

function render(input: CollisionCase): void {
	target = document.createElement("div");
	document.body.appendChild(target);
	onItemDrop = vi.fn();
	const tree = collisionTree(input);
	const model = { getleftSidebarTree: vi.fn(() => ({ tree })) };
	mounted = mount(TagTreeView, {
		target,
		props: {
			currentPath: "",
			onUpdate: vi.fn(),
			treeViewSortFlag: true,
			initialTreeData: tree,
			controller: null,
			model,
			onItemDrop,
			treeView: "tree",
		} as unknown as ComponentProps<typeof TagTreeView>,
	});
	flushSync();
	expand("");
	expand(input.leftRoot);
	expand(input.rightRoot);
}

function enter(path: string): void {
	row(path).dispatchEvent(dragEvent("dragenter"));
	flushSync();
}

function expectOnly(path: string): void {
	expect(highlightedPaths()).toEqual([path]);
}

beforeEach(() => {
	document.body.innerHTML = "";
});

afterEach(async () => {
	if (mounted) await unmount(mounted);
	mounted = null;
	target?.remove();
});

describe("TagTreeView drag-target bug condition", () => {
	it("uses one authoritative destination across ordinary, root, and untagged targets", () => {
		/** Validates: Requirements 2.2, 2.3 */
		const input = COLLISION_CASES[0];
		render(input);

		enter("");
		expectOnly("");
		enter("__untagged__");
		expectOnly("__untagged__");
		enter(input.leftRoot);
		expectOnly(input.leftRoot);
	});

	it("Property 1 highlights exactly one branch-unique ordinary folder for deterministic path collisions", () => {
		/** Validates: Requirements 1.1, 2.1, 2.2 */
		for (const input of COLLISION_CASES) {
			render(input);
			enter(input.leftDestination);

			const result = highlightedPaths();
			const isBugCondition =
				result.includes(input.leftDestination) && result.includes(input.rightDestination);
			expect(isBugCondition, `counterexample ${JSON.stringify(input)} highlighted ${JSON.stringify(result)}`).toBe(false);
			expectOnly(input.leftDestination);

			void unmount(mounted!);
			mounted = null;
			target.remove();
		}
	});

	it("Property 1 resolves a file row to its containing folder path", () => {
		/** Validates: Requirements 1.2, 2.1, 2.2 */
		const input = COLLISION_CASES[0];
		render(input);
		expand(input.leftDestination);

		enter("notes/left-note.md");

		expectOnly(input.leftDestination);
	});

	it("Property 3 atomically replaces destinations and ignores a delayed leave from the old row", () => {
		/** Validates: Requirements 1.3, 2.2, 2.3 */
		const input = COLLISION_CASES[0];
		render(input);
		const oldRow = row(input.leftDestination);
		const newRow = row(input.rightDestination);

		enter(input.leftDestination);
		enter(input.rightDestination);
		oldRow.dispatchEvent(dragEvent("dragleave", newRow));
		flushSync();

		expectOnly(input.rightDestination);
	});

	it("Property 3 clears the active destination on leave to a non-destination", () => {
		/** Validates: Requirements 1.3, 2.3 */
		const input = COLLISION_CASES[0];
		render(input);
		const destination = row(input.leftDestination);
		enter(input.leftDestination);

		destination.dispatchEvent(dragEvent("dragleave", document.body));
		flushSync();

		expect(highlightedPaths()).toEqual([]);
	});

	it.each([
		["ordinary", (input: CollisionCase) => input.leftDestination],
		["root", () => ""],
		["untagged", () => "__untagged__"],
	] as const)("Property 3 clears highlights after a %s drop without changing drop arguments", (_kind, getPath) => {
		/** Validates: Requirements 1.3, 2.3 */
		const input = COLLISION_CASES[0];
		render(input);
		const destinationPath = getPath(input);
		enter(destinationPath);
		row(destinationPath).dispatchEvent(
			dropEvent({
				type: destinationPath === "__untagged__" ? "file" : "folder",
				path: destinationPath === "__untagged__" ? "source.md" : "source/folder",
				parentPath: "source",
			}),
		);
		flushSync();

		expect(highlightedPaths()).toEqual([]);
		expect(onItemDrop).toHaveBeenCalledTimes(1);
		const args = onItemDrop.mock.calls[0];
		expect(args.slice(3, 6)).toEqual([
			"folder",
			destinationPath === "__untagged__" ? "" : destinationPath,
			destinationPath.includes("/") ? destinationPath.slice(0, destinationPath.lastIndexOf("/")) : "",
		]);
	});

	it.each(["dragend", "dragcancel"])("Property 3 clears stale highlights after %s termination", (eventType) => {
		/** Validates: Requirements 1.3, 2.3 */
		const input = COLLISION_CASES[0];
		render(input);
		enter(input.leftDestination);

		row(input.leftDestination).dispatchEvent(dragEvent(eventType));
		flushSync();

		expect(highlightedPaths()).toEqual([]);
	});
});
