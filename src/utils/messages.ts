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
	buildTreeFailed: "Tag folder explorer could not build the tag tree.",
	/** Shown inside a view that was opened before the tag tree was built. */
	treeBuilding: "Building tag tree...",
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
