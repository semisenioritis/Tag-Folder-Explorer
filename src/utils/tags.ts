/** Remove one leading `#` from a tag, if present. */
export function normalizeTag(tag: string): string {
	return tag.startsWith("#") ? tag.slice(1) : tag;
}
