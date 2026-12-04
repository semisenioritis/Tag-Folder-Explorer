/**
 * The wording of the notices the plugin shows, in one place. Sentence case, short, and no jargon.
 *
 * The messages about unsafe names are not here. They sit next to the rules they describe, in
 * `nameValidation.ts`.
 */
export const MESSAGES = {
	/** A command that works on a note was run with no note open. */
	openNoteFirst: "Open a note first.",
	moveTagsFailed: "Could not move tags into properties.",
	openExplorerFailed: "Could not open the tag explorer.",
	/** The folder metadata files (`.TagNodeMeta`) could not be read completely when the tree was built. */
	metadataLoadFailed:
		"Some folder metadata could not be read. Folder descriptions, legends and pins may be missing until you reload the plugin.",
	buildTreeFailed: "Tag folder explorer could not build the tag tree.",
	/** The tag tree could not be rebuilt after the "Folders to skip in tree" setting changed. */
	updateTreeFailed: "Could not update the tag tree after the folder setting changed.",
	/** Entries of "Folders to skip in tree" that are not folders in the vault (at most five are named). */
	skipFoldersMissing: (names: string[]): string => {
		const shown = names.slice(0, 5).join(", ");
		const more = names.length > 5 ? ` and ${names.length - 5} more` : "";
		return `These folders to skip do not exist in the vault: ${shown}${more}.`;
	},
	/** Paste found no tag folder items on the clipboard (it is empty, or holds text from elsewhere). */
	nothingToPaste: "Nothing to paste.",
	/** The clipboard holds the plugin's type, but its content is not a payload the plugin wrote. */
	clipboardNotTagItems: "The clipboard does not contain tag folder items.",
	clipboardUnreadable: "Could not read the clipboard.",
	clipboardTooLarge: (max: number): string =>
		`Too many items to paste. The limit is ${max.toLocaleString("en-US")}.`,
	/** Every item of the payload was skipped. */
	pasteNothingValid: "None of the copied items can be pasted here.",
	/** Some items were skipped and the others were pasted. */
	pasteSkipped: (count: number): string =>
		count === 1
			? "Skipped 1 item that no longer exists or cannot be pasted here."
			: `Skipped ${count} items that no longer exist or cannot be pasted here.`,
	/** Shown inside a view that was opened before the tag tree was built. */
	treeBuilding: "Building tag tree...",

	/** Status line in the view when a rebuild failed and the previous tree is still shown. */
	rebuildFailedStatus: "The tag tree could not be rebuilt. Showing the previous tree.",
	/** Shown inside a view when the tag tree could not be built. */
	treeUnavailable: "The tag tree could not be built. Reload the plugin to try again.",
	/** An action was refused because another one is still running (until B1 adds a queue). */
	busy: "Another action is still running. Try again in a moment.",
	invalidRaindropUrl: "Enter a link that starts with https://app.raindrop.io/",
	saveDescriptionFailed: "Could not save the description.",
	saveRaindropLinkFailed: "Could not save the Raindrop link.",
	saveLegendFailed: "Could not save the legend.",
	/** Any other failure of an action the user started. `reason` is the text of the error. */
	actionFailed: (reason: string): string => `Action failed: ${reason}`,
} as const;
