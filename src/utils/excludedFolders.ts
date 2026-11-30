import { normalizePath } from "obsidian";

/**
 * Reads the "Folders to skip in tree" setting: one folder path per line.
 *
 * It is forgiving about how people type it. Any line break works (Windows ends lines with two
 * characters, and the old code left one of them on the path), spaces around an entry are ignored,
 * and so are slashes at either end and backslashes (`normalizePath`). Blank lines are dropped and
 * a repeated entry is listed once. An entry that is only slashes is dropped as well: it would mean
 * the vault root, and the tree would skip everything.
 *
 * Case matters, as it does for folder names in the vault. What an entry matches is decided by
 * `TreeRoot.isExcludedFolder`.
 */
export function parseExcludedFolders(setting: string): string[] {
	const entries = new Set<string>();
	for (const line of setting.split(/\r\n|\n|\r/)) {
		const trimmed = line.trim();
		if (trimmed === "") continue;
		const entry = normalizePath(trimmed);
		// normalizePath gives "/" for a path that is only slashes
		if (entry === "" || entry === "/") continue;
		entries.add(entry);
	}
	return [...entries];
}

/** Whether two lists hold the same entries, in any order. */
export function sameFolderList(a: readonly string[], b: readonly string[]): boolean {
	if (a.length !== b.length) return false;
	const other = new Set(b);
	return a.every((entry) => other.has(entry));
}
