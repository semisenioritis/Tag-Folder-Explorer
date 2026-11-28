import { describe, expect, it } from "vitest";
import { isNavState, isTagExplorerApi } from "../types/navigation";

describe("isNavState", () => {
	it("accepts a complete state", () => {
		expect(isNavState({ currentPath: "a/b", backPaths: ["a"], forwardPaths: [] })).toBe(true);
	});

	it("accepts a state with missing fields, as saved by older versions", () => {
		expect(isNavState({})).toBe(true);
		expect(isNavState({ currentPath: "a" })).toBe(true);
	});

	it("accepts extra fields, such as the ones Obsidian adds to a view state", () => {
		expect(isNavState({ currentPath: "a", other: 1 })).toBe(true);
	});

	it("rejects fields of the wrong type", () => {
		expect(isNavState({ currentPath: 5 })).toBe(false);
		expect(isNavState({ backPaths: "a" })).toBe(false);
		expect(isNavState({ backPaths: ["a", 1] })).toBe(false);
		expect(isNavState({ forwardPaths: [null] })).toBe(false);
	});

	it("rejects values that are not objects", () => {
		expect(isNavState(null)).toBe(false);
		expect(isNavState(undefined)).toBe(false);
		expect(isNavState("a")).toBe(false);
	});
});

describe("isTagExplorerApi", () => {
	const fn = () => undefined;

	it("accepts an object with the three exports", () => {
		expect(
			isTagExplorerApi({
				updateTreeData: fn,
				refreshCurrentNode: fn,
				getNavigationState: fn,
			}),
		).toBe(true);
	});

	it("rejects an object missing an export, or with one that is not a function", () => {
		expect(isTagExplorerApi({ updateTreeData: fn, refreshCurrentNode: fn })).toBe(false);
		expect(
			isTagExplorerApi({ updateTreeData: fn, refreshCurrentNode: fn, getNavigationState: 1 }),
		).toBe(false);
		expect(isTagExplorerApi(null)).toBe(false);
		expect(isTagExplorerApi(undefined)).toBe(false);
	});
});
