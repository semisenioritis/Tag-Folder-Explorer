import type { Workspace } from "obsidian";

/**
 * The document of every open window: the main window and each popout window.
 *
 * A popout window has its own document, and its `body` is not the main window's. Anything that
 * must reach every window (a class on `body`, a style) has to be applied to each of these.
 * `activeDocument` is only the window that has the focus, which is not enough.
 */
export function openDocuments(
	workspace: Pick<Workspace, "containerEl" | "iterateAllLeaves">,
): Set<Document> {
	const documents = new Set<Document>([workspace.containerEl.ownerDocument]);
	workspace.iterateAllLeaves((leaf) => {
		documents.add(leaf.view.containerEl.ownerDocument);
	});
	return documents;
}
