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

/** The clipboard type copy and cut write, and the only type paste reads. */
export const CLIPBOARD_TYPE = "application/x-obsidian-tag-folder-explorer";

/**
 * The most items (notes and folders together) one paste accepts. A bigger payload is refused
 * instead of freezing the view.
 */
export const MAX_CLIPBOARD_ITEMS = 10_000;

/** What paste found on the clipboard. */
export type ClipboardRead =
	| { status: "ok"; payload: ClipboardPayload }
	/** No item of the plugin's type, or a payload that holds no items. */
	| { status: "none" }
	/** An item of the plugin's type whose content is not a payload. */
	| { status: "invalid" }
	| { status: "too-large"; count: number };

/**
 * Looks for the plugin's payload among the clipboard items and checks it. Only the plugin's own
 * type is read, never the plain text. Nothing here throws: an item that cannot be read counts as
 * invalid.
 */
export async function readClipboardPayload(
	items: readonly ClipboardItem[],
): Promise<ClipboardRead> {
	const item = items.find((candidate) => candidate.types.includes(CLIPBOARD_TYPE));
	if (!item) return { status: "none" };
	let payload: ClipboardPayload | null;
	try {
		payload = parseClipboardPayload(await (await item.getType(CLIPBOARD_TYPE)).text());
	} catch {
		return { status: "invalid" };
	}
	if (!payload) return { status: "invalid" };
	const count = payload.files.length + payload.folders.length;
	if (count > MAX_CLIPBOARD_ITEMS) return { status: "too-large", count };
	if (count === 0) return { status: "none" };
	return { status: "ok", payload };
}
