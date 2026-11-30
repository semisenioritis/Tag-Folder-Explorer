import { tryParseJsonRecord, type JsonValue, type MetaRecord } from "./frontmatter";

// SelfLegend and PinnedState are type aliases, not interfaces, on purpose: an alias of an object
// type is assignable to a JSON object type, so they can be put straight into a `MetaRecord`
// payload. An interface would not be.

/** `SelfLegend` in a folder's JSON: the folder's own legend color and whether it is locked. */
export type SelfLegend = {
	legend: string;
	locked: boolean;
};

/** `Pinned` in a folder's JSON. */
export type PinnedState = {
	pinned: boolean;
	locked: boolean;
};

/** Any value a key of a folder's JSON can hold. */
export type FolderMetadataValue = JsonValue | SelfLegend | PinnedState;

/**
 * The JSON stored per tag folder in `.TagNodeMeta/<sha256 of tag path>.json`.
 *
 * Fields come from `TagNode.createNewMeta` and from the attribute methods in the orchestrator.
 * The index signature stays on purpose: files written by older versions, or edited by hand,
 * may carry other keys, and reading them must not fail. It is tightened in B6.
 */
export interface FolderMetadata {
	path?: string;
	name?: string;
	/** ISO timestamp. */
	created?: string;
	/** ISO timestamp, refreshed on every write. */
	modified?: string;
	description?: string;
	/** Color name (Red, Orange, Yellow, Green, Blue, Purple) to its label. */
	legend?: Record<string, string>;
	raindropLink?: string;
	SelfLegend?: SelfLegend;
	Pinned?: PinnedState;
	Bookmarked?: boolean;
	[key: string]: FolderMetadataValue | undefined;
}

/**
 * Parses the text of a folder metadata file. Returns `null` when it is not valid JSON or not a
 * JSON object, so callers can leave a damaged file alone.
 *
 * Only the root is checked. Individual fields are not validated, because files may legitimately
 * hold extra keys, and a hand-edited value of the wrong type should not make the file unreadable.
 */
export function parseFolderMetadata(text: string): FolderMetadata | null {
	return tryParseJsonRecord(text);
}

/**
 * A note's frontmatter as returned by `FileLeaf.fileMetadata()`. It is the whole frontmatter,
 * so values can be any JSON. For the plugin's own keys (`🏷-Legend-<color>`, `🏷-Pinned`,
 * `🏷-Bookmarked`) the value is a string or a list of strings: read it with `toStringList`.
 */
export type FileMetadata = MetaRecord;
