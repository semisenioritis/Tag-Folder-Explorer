/**
 * SHA-256 hex digest of a tag path, computed with Web Crypto (`crypto.subtle`), which Obsidian's
 * desktop runtime provides without any Node module. It is the file name (without `.json`) of that
 * tag folder's metadata file in `.TagNodeMeta`, so the output must never change.
 *
 * The input is hashed as given. Callers that accept a tag with a leading `#` strip it first with
 * `normalizeTag`.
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
