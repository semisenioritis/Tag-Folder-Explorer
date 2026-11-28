import { App, TFile, WorkspaceLeaf } from "obsidian";

let currentApp: App | null = null;

/**
 * Gives these helpers the `App` they work on. The plugin calls this once when it loads. The
 * helpers are imported straight into the Svelte components, so they cannot take `app` as a
 * parameter yet. B7 replaces this with an `app` passed through the view context.
 */
export function initWorkspaceHelpers(app: App): void {
	currentApp = app;
}

function getApp(): App {
	if (!currentApp) {
		throw new Error("Workspace helpers used before the plugin loaded");
	}
	return currentApp;
}

export async function openFileInNewTab(pathToFile: string) {
	const app = getApp();
	// Get the file from the vault using the path
	const file = app.vault.getAbstractFileByPath(pathToFile);

	// Check if the file exists and is a TFile (not a folder)
	if (file instanceof TFile) {
		// Open the file in a new tab without focusing it (background)
		await app.workspace.getLeaf("tab").openFile(file, { active: false });
		// await app.workspace.getLeaf('tab').openFile(file, { active: true });
	}
}

const VIEW_TYPE_TAG_EXPLORER = "tag-explorer-view";

export async function openTagExplorerInNewTab(tagPath: string) {
	const app = getApp();
	const normalizedPath = (tagPath ?? "")
		.trim()
		.replace(/^#/, "")
		.replace(/^\/+|\/+$/g, "");

	const leaf = app.workspace.getLeaf("tab");
	await leaf.setViewState({
		type: VIEW_TYPE_TAG_EXPLORER,
		active: false,
		state: {
			currentPath: normalizedPath,
			backPaths: [],
			forwardPaths: [],
		},
	});
}

export async function openRaindropInSidebar(raindropUrl: string) {
	const app = getApp();
	const rightSplit = app.workspace.rightSplit;
	if (rightSplit && rightSplit.collapsed) {
		await rightSplit.expand();
	}

	const leaves = app.workspace.getLeavesOfType("webviewer");

	let targetLeaf: WorkspaceLeaf | null = null;

	for (const leaf of leaves) {
		const state = leaf.getViewState();

		const currentUrl = state?.state?.url;

		if (
			leaf.getRoot() === app.workspace.rightSplit &&
			typeof currentUrl === "string" &&
			currentUrl.includes("raindrop.io")
		) {
			targetLeaf = leaf;
			break;
		}
	}

	if (targetLeaf) {
		await targetLeaf.setViewState({
			type: "webviewer",
			state: { url: raindropUrl },
		});

		app.workspace.setActiveLeaf(targetLeaf, { focus: true });
		return;
	} else {
		const newLeaf = app.workspace.getRightLeaf(false);

		if (newLeaf) {
			await newLeaf.setViewState({
				type: "webviewer",
				state: { url: raindropUrl },
			});

			app.workspace.setActiveLeaf(newLeaf, { focus: true });
		}
	}
}
