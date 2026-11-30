/** View type id of the Tag Explorer view. It is stored in users' saved layouts, so never change it. */
export const VIEW_TYPE_TAG_EXPLORER = "tag-explorer-view";

/**
 * How long the "Folders to skip in tree" text must stay unchanged before the tree is rebuilt.
 * The text area saves on every keystroke, and a rebuild reads every note.
 */
export const EXCLUSION_UPDATE_DELAY_MS = 800;

/** The longest a change of that setting waits while the user keeps typing. */
export const EXCLUSION_UPDATE_MAX_WAIT_MS = 30_000;
