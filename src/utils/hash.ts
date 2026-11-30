import { createHash } from "crypto";

/**
 * SHA-256 hex digest of a tag path. It is the file name (without `.json`) of that tag folder's
 * metadata file in `.TagNodeMeta`, so the output must never change.
 *
 * The input is hashed as given. Callers that accept a tag with a leading `#` strip it first with
 * `normalizeTag`.
 *
 * A5 replaces the body with Web Crypto and removes the Node `crypto` import.
 */
export function hashTagPath(tagPath: string): string {
	return createHash("sha256").update(tagPath).digest("hex");
}

/**
 * Same digest as `hashTagPath`, computed with Web Crypto (`crypto.subtle`), which Obsidian's
 * desktop runtime provides. It needs no Node module. A5-02 switches every caller to this one
 * and deletes the synchronous version above.
 */
export async function hashTagPathAsync(tagPath: string): Promise<string> {
	const bytes = new TextEncoder().encode(tagPath);
	const digest = await crypto.subtle.digest("SHA-256", bytes);
	let hex = "";
	for (const byte of new Uint8Array(digest)) {
		hex += byte.toString(16).padStart(2, "0");
	}
	return hex;
}
