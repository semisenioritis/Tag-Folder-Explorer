import type { JsonValue, MetaRecord } from "../types/frontmatter";
import type { FolderMetadata } from "../types/metadata";

// Pure rules for changing a tag folder's JSON. They are the rules of the old `metadata*`
// functions in `fileEditor.ts` (D-45 for `modified`), without any file access, so the store
// and its tests can use them directly.

/** Compares two JSON values, whatever the order of the keys. */
export function sameJson(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	const left = a as Record<string, unknown>;
	const right = b as Record<string, unknown>;
	const keys = Object.keys(left);
	if (keys.length !== Object.keys(right).length) return false;
	return keys.every((key) => key in right && sameJson(left[key], right[key]));
}

/** A payload that holds only `modified` asks to refresh it, without changing any other value. */
export function isTouch(payload: MetaRecord): boolean {
	const keys = Object.keys(payload);
	return keys.length === 1 && keys[0] === "modified";
}

function withoutModified(data: FolderMetadata): FolderMetadata {
	const copy = { ...data };
	delete copy.modified;
	return copy;
}

/**
 * Decides what to store. Returns the data to write (with `modified` set to `now`), or null when
 * nothing should be written:
 * - a write that would store what is already stored is skipped, and `modified` stays;
 * - a payload that only touches `modified` is always written;
 * - an empty result for a folder that has no file yet is not written.
 * `created` is never touched here.
 */
export function prepareWrite(
	existing: FolderMetadata | null,
	updated: FolderMetadata,
	touch: boolean,
	now: string,
): FolderMetadata | null {
	if (!touch && sameJson(withoutModified(existing ?? {}), withoutModified(updated))) {
		if (existing || Object.keys(withoutModified(updated)).length === 0) return null;
	}
	return { ...updated, modified: now };
}

/** Add only the keys that are not stored yet. A `modified` next to other keys is ignored. */
export function mergeAdd(existing: FolderMetadata, payload: MetaRecord): FolderMetadata {
	const touch = isTouch(payload);
	const updated: FolderMetadata = { ...existing };
	for (const key of Object.keys(payload)) {
		if (key === "modified" && !touch) continue;
		if (!(key in existing)) updated[key] = payload[key];
	}
	return updated;
}

/** Set the given keys, adding the ones that are not stored yet. */
export function mergeReplace(existing: FolderMetadata, payload: MetaRecord): FolderMetadata {
	const touch = isTouch(payload);
	const updated: FolderMetadata = { ...existing };
	for (const key of Object.keys(payload)) {
		if (key === "modified" && !touch) continue;
		updated[key] = payload[key];
	}
	return updated;
}

/**
 * Append to the keys that are stored (a stored value that is not a list becomes one), and add
 * the keys that are not stored yet.
 */
export function mergeAppend(existing: FolderMetadata, payload: MetaRecord): FolderMetadata {
	const touch = isTouch(payload);
	const updated: FolderMetadata = { ...existing };
	for (const key of Object.keys(payload)) {
		if (key === "modified" && !touch) continue;
		if (key in existing) {
			const current = existing[key] as JsonValue;
			const incoming = payload[key];
			const currentList = Array.isArray(current) ? current : [current];
			updated[key] = Array.isArray(incoming)
				? [...currentList, ...incoming]
				: [...currentList, incoming];
		} else {
			updated[key] = payload[key];
		}
	}
	return updated;
}
