/**
 * What copy and cut put on the clipboard under the `application/x-obsidian-tag-folder-explorer`
 * type, and what paste reads back.
 */
export interface ClipboardPayload {
	mode: "copy" | "cut";
	/** Paths of the notes. */
	files: string[];
	/** Tag paths of the folders. */
	folders: string[];
	/** The tag path the items were copied or cut from. */
	parent: string;
}

function isStringList(value: unknown): value is string[] {
	return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/**
 * Any application can put data under that clipboard type, so paste must not trust it. Extra
 * fields are allowed, so a payload from a newer version still reads.
 */
export function isClipboardPayload(value: unknown): value is ClipboardPayload {
	if (typeof value !== "object" || value === null) return false;
	const payload = value as Record<string, unknown>;
	return (
		(payload.mode === "copy" || payload.mode === "cut") &&
		isStringList(payload.files) &&
		isStringList(payload.folders) &&
		typeof payload.parent === "string"
	);
}

/** Parses the clipboard text. Gives `null` when it is not valid JSON or not a payload. */
export function parseClipboardPayload(text: string): ClipboardPayload | null {
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		return null;
	}
	return isClipboardPayload(parsed) ? parsed : null;
}
