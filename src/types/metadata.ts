import type { JsonValue, MetaRecord } from "./frontmatter";

/** `SelfLegend` in a folder's JSON: the folder's own legend color and whether it is locked. */
export interface SelfLegend {
	legend: string;
	locked: boolean;
}

/** `Pinned` in a folder's JSON. */
export interface PinnedState {
	pinned: boolean;
	locked: boolean;
}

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
	[key: string]: JsonValue | SelfLegend | PinnedState | undefined;
}

/**
 * A note's frontmatter as returned by `FileLeaf.fileMetadata()`. It is the whole frontmatter,
 * so values can be any JSON. For the plugin's own keys (`🏷-Legend-<color>`, `🏷-Pinned`,
 * `🏷-Bookmarked`) the value is a string or a list of strings: read it with `toStringList`.
 */
export type FileMetadata = MetaRecord;
