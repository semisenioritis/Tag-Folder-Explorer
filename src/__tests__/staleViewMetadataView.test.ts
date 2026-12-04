// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync, mount, tick, unmount, type ComponentProps } from "svelte";
import { reactiveProps } from "./helpers/reactiveProps.svelte";

// Task 1 of the stale-view-rendering-fix spec: bug condition exploration for MetadataView (1.4).
// Encodes expected behavior 2.4. Meant to FAIL on the unfixed code.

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

import MetadataView from "../svelte-components/MetadataView.svelte";

let mounted: ReturnType<typeof mount> | null = null;
let target: HTMLElement;

afterEach(() => {
	if (mounted) {
		void unmount(mounted);
		mounted = null;
	}
	target?.remove();
	vi.restoreAllMocks();
});

beforeEach(() => {
	vi.spyOn(console, "error").mockImplementation(() => undefined);
	vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

function shownNames(): string[] {
	return Array.from(target.querySelectorAll(".field-value")).map((e) => e.textContent ?? "");
}

describe("Bug condition exploration: MetadataView (stale-view-rendering-fix, task 1)", () => {
	it("1.4 metadata rename: the panel shows the new name after the item is renamed and the tree changes", async () => {
		const folder = { name: "old-name", path: "old-name", created: 0, modified: 0, legend: {} };
		const model = {
			getrightSidebarData: vi.fn(async () => ({ ...folder })),
		};
		const props = reactiveProps({
			currentPath: "old-name",
			focusedObjectType: "folder",
			focusedObjectPath: "old-name",
			focusedObjectParent: "",
			controller: {},
			model,
			getColorForName: (n: string) => n,
			// The refresh trigger from the design (2.4): the explorer bumps it on every tree update.
			// The unfixed component has no such prop, so nothing it receives changes.
			refreshKey: 0,
		});

		target = document.createElement("div");
		document.body.appendChild(target);
		mounted = mount(MetadataView, {
			target,
			props: props as unknown as ComponentProps<typeof MetadataView>,
		});
		await tick();
		await tick();
		expect(shownNames()).toContain("old-name");

		// The item is renamed in the model, the tree changes, the explorer bumps its counter.
		// The focused path, type and parent props stay the same objects they were.
		// A rename changes the path as well as the name.
		folder.name = "new-name";
		folder.path = "new-name";
		props.refreshKey = 1;
		flushSync();
		await tick();
		await tick();

		// Expected: the new name. Bug: the panel keeps "old-name" until another item is selected.
		expect(shownNames()).toContain("new-name");
		expect(shownNames()).not.toContain("old-name");
		expect(model.getrightSidebarData.mock.calls.length).toBeGreaterThan(1);
	});
});
