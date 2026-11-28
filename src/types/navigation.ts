/** Where the user is in the tag tree, and the back and forward history. Saved in the layout. */
export interface NavState {
	currentPath: string;
	backPaths: string[];
	forwardPaths: string[];
}

function isStringList(value: unknown): value is string[] {
	return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/**
 * True for an object whose `currentPath`, `backPaths` and `forwardPaths`, where present, have the
 * right types. Obsidian hands `setState` whatever was saved in the layout file, which may be
 * missing, old or damaged, so the fields are optional here.
 */
export function isNavState(value: unknown): value is Partial<NavState> {
	if (typeof value !== "object" || value === null) return false;
	const state = value as Record<string, unknown>;
	if (state.currentPath !== undefined && typeof state.currentPath !== "string") return false;
	if (state.backPaths !== undefined && !isStringList(state.backPaths)) return false;
	if (state.forwardPaths !== undefined && !isStringList(state.forwardPaths)) return false;
	return true;
}

/** What `TagExplorer.svelte` exposes to the view that mounts it. */
export interface TagExplorerApi {
	updateTreeData(treeData: unknown, version: number): void;
	refreshCurrentNode(): void;
	getNavigationState(): NavState;
}

/**
 * Checks what `mount()` returned for `TagExplorer.svelte`. Svelte types every component export as
 * `any`, so this is the point where they are checked at run time.
 */
export function isTagExplorerApi(value: unknown): value is TagExplorerApi {
	if (typeof value !== "object" || value === null) return false;
	const api = value as Record<string, unknown>;
	return (
		typeof api.updateTreeData === "function" &&
		typeof api.refreshCurrentNode === "function" &&
		typeof api.getNavigationState === "function"
	);
}
