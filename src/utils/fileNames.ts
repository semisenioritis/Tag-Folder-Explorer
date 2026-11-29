/**
 * Remove the characters that are not allowed in a note's file name and trim the ends:
 * `[ ] # ^ | \ / : ?`
 */
export function sanitizeFileName(name: string): string {
	return name.replace(/[[\]#^|\\/:?]/g, "").trim();
}

/**
 * Turn free text into something usable as a tag segment: spaces become underscores, and anything
 * other than letters, numbers, `_`, `-` and emoji is removed.
 */
export function toHashtagSafe(text: string): string {
	return text.replace(/\s+/g, "_").replace(/[^\p{L}\p{N}_\-\p{Extended_Pictographic}]/gu, "");
}
