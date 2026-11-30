import { logger } from "./logger";

/** Remove one leading `#` from a tag, if present. */
export function normalizeTag(tag: string): string {
	return tag.startsWith("#") ? tag.slice(1) : tag;
}

/**
 * Check if a tag string is valid
 * Valid tags can contain letters, numbers, underscores, hyphens, and forward slashes (for nesting)
 * @param tag - Tag string to validate (with or without '#' prefix)
 * @returns Boolean indicating if the tag is valid
 */
export function checkIfTagIsValid(tag: string): boolean {
	try {
		// Remove '#' prefix if present
		const normalizedTag = normalizeTag(tag);

		// Check if tag is empty
		if (!normalizedTag || normalizedTag.trim() === "") {
			return false;
		}

		// Check for invalid characters (spaces, special characters except / - _)
		// Valid characters: letters, numbers, underscore, hyphen, forward slash
		const validPattern = /^[a-zA-Z0-9_/-]+$/;
		if (!validPattern.test(normalizedTag)) {
			return false;
		}

		// Check for consecutive slashes
		if (normalizedTag.includes("//")) {
			return false;
		}

		// Check if starts or ends with slash
		if (normalizedTag.startsWith("/") || normalizedTag.endsWith("/")) {
			return false;
		}

		// Check if any segment is empty (e.g., "a//b" would have empty segment)
		const segments = normalizedTag.split("/");
		for (const segment of segments) {
			if (segment.trim() === "") {
				return false;
			}
		}

		return true;
	} catch (error) {
		logger.error("Error validating tag:", error);
		return false;
	}
}
