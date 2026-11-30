/** Any value that survives a JSON round trip. */
export type JsonValue =
	string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object whose values are not yet narrowed. */
export type MetaRecord = Record<string, JsonValue>;

/**
 * Parameter type for `fileManager.processFrontMatter` callbacks. Obsidian types that parameter
 * as `any`. Annotating it with this type is the intended way to get type safety back, and it
 * forces every read to narrow the value first.
 */
export type Frontmatter = Record<string, unknown>;

function isString(value: unknown): value is string {
	return typeof value === "string";
}

function stripLeadingHash(tag: string): string {
	return tag.replace(/^#/, "");
}

/**
 * Reads the `tags` property of a note's frontmatter as a list of tag paths without a leading `#`.
 *
 * Matches the readers it replaces (`FileLeaf.retrieveAllTagPaths`, `extractAllTagsFromYaml`):
 * `tags` may be a list or a single string, and a missing or empty `tags` gives `[]`. Members of
 * the list that are not strings are dropped. The old code threw on them, which was caught and
 * made the whole note read as untagged. A string is taken as one tag, not split on commas.
 */
export function getTags(fm: Frontmatter | null | undefined): string[] {
	if (!fm) return [];
	const raw = fm.tags;
	if (Array.isArray(raw)) {
		const items: unknown[] = raw;
		return items.filter(isString).map(stripLeadingHash);
	}
	if (isString(raw) && raw !== "") return [stripLeadingHash(raw)];
	return [];
}

/**
 * Returns the value as a list. An array is returned as the same array (so the caller can edit
 * it in place); anything else is wrapped in a new one-element array. Members are not checked,
 * which keeps odd values a note already contains instead of losing them on a rewrite.
 */
export function asList(value: unknown): unknown[] {
	return Array.isArray(value) ? (value as unknown[]) : [value];
}

/**
 * Reads a property that holds either one string or a list of strings (for example the
 * `🏷-Pinned` entries) as a list. Anything else, and the empty string, gives `[]`.
 */
export function toStringList(value: unknown): string[] {
	if (Array.isArray(value)) {
		const items: unknown[] = value;
		return items.filter(isString);
	}
	if (isString(value) && value !== "") return [value];
	return [];
}

/**
 * Parses JSON text into an object. Returns `null` when the text is not valid JSON or when the
 * root is not an object (an array, a number, a string, or null). Individual values are not
 * filtered, so unknown keys written by older versions are kept.
 *
 * Use this where a bad file must be left alone. Falling back to `{}` there would let a later
 * write replace a file the user may have edited by hand.
 */
export function tryParseJsonRecord(text: string): MetaRecord | null {
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		return null;
	}
	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
	return parsed as MetaRecord;
}

/** Like `tryParseJsonRecord`, but gives `{}` instead of `null`. */
export function parseJsonRecord(text: string): MetaRecord {
	return tryParseJsonRecord(text) ?? {};
}
