/**
 * Finds the `#tags` written in the body of a note. Pure text work: it reads a string and never
 * touches a file.
 *
 * Only the command "Pull all tags from body into metadata" uses it. The plugin's tree reads tags
 * from the properties only (D-02), so body tags are never used anywhere else.
 *
 * What counts as a tag, kept close to what Obsidian does:
 * - `#` at the start of a line or after whitespace, followed by letters, digits, `_`, `-` or `/`.
 * - Not inside a fenced code block (backticks or tildes) or an inline code span.
 * - Not a heading (`# Title` has a space after the `#`) and not a number (`#123`).
 * - A tag stops at the first other character, so `#tag,` is `tag`.
 *
 * The caller passes the body only (the text after the properties block).
 */

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const INLINE_CODE = /(`+)[\s\S]*?\1/g;
const TAG = /(?:^|\s)#([^\s#]+)/g;
const TAG_CHARS = /^[\p{L}\p{N}_/-]+/u;

/** The tags in the body, without `#`, in order of first appearance and without repeats. */
export function extractBodyTags(body: string): string[] {
	const found = new Set<string>();
	let fence: { char: string; length: number } | null = null;

	for (const line of body.split(/\r?\n/)) {
		const fenceMatch = FENCE.exec(line);
		if (fence) {
			const marker = fenceMatch?.[1];
			if (marker && marker[0] === fence.char && marker.length >= fence.length) fence = null;
			continue;
		}
		if (fenceMatch?.[1]) {
			const marker = fenceMatch[1];
			fence = { char: marker.charAt(0), length: marker.length };
			continue;
		}

		const text = line.replace(INLINE_CODE, " ");
		for (const match of text.matchAll(TAG)) {
			const candidate = TAG_CHARS.exec(match[1] ?? "")?.[0];
			// A tag needs at least one character that is not a digit or a slash (`#123` is not a tag).
			if (candidate && /[^\d/]/.test(candidate)) found.add(candidate);
		}
	}
	return [...found];
}
