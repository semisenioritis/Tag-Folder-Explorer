import { FileSystemAdapter, type App, type TFile, type View } from "obsidian";

// Typed access to Obsidian APIs that are missing from its typings or only exist on desktop.
// Every use of such an API goes through one function here, with a runtime guard, so the rest of
// the code stays free of `any` and `@ts-ignore`.

/**
 * The absolute path of the vault folder on disk. Only the desktop adapter has one, so this gives
 * an empty string anywhere else. The plugin is desktop only.
 */
export function getVaultBasePath(app: App): string {
	const adapter = app.vault.adapter;
	return adapter instanceof FileSystemAdapter ? adapter.getBasePath() : "";
}

/** What the plugin reads from Obsidian's internal `app.metadataTypeManager`. */
interface MetadataTypeManager {
	properties?: Record<string, { widget?: string }>;
}

/**
 * The property types Obsidian knows (property name to widget such as `text` or `multitext`).
 * `app.metadataTypeManager` is not in the public typings. Gives `{}` when it is missing.
 */
export function getPropertyTypes(app: App): Record<string, { widget?: string }> {
	const manager = (app as App & { metadataTypeManager?: MetadataTypeManager })
		.metadataTypeManager;
	return manager?.properties ?? {};
}

/**
 * The file explorer view. `revealInFolder` is not in the public typings and may change in any
 * Obsidian update, so check with `isFileExplorerView` before calling it.
 */
export interface FileExplorerView extends View {
	revealInFolder(file: TFile): void | Promise<void>;
}

export function isFileExplorerView(view: View): view is FileExplorerView {
	return typeof (view as Partial<FileExplorerView>).revealInFolder === "function";
}
