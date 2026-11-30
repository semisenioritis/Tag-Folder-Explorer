/**
 * Returns the longest part of a tag path that satisfies `exists`, walking up one segment at a
 * time, or `""` (the root) when none does. Surrounding whitespace and slashes are ignored, and a
 * missing path counts as empty.
 *
 * Used to restore the open folder after a reload, when the saved folder may have been deleted.
 */
export function getNearestExistingPath(
	path: string,
	exists: (candidate: string) => boolean,
): string {
	let candidate = (path ?? "").trim().replace(/^\/+|\/+$/g, "");
	while (candidate.length > 0) {
		if (exists(candidate)) {
			return candidate;
		}
		const lastSlash = candidate.lastIndexOf("/");
		candidate = lastSlash === -1 ? "" : candidate.slice(0, lastSlash);
	}
	return "";
}
