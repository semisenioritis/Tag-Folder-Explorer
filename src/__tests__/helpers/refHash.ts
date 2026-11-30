import { createHash } from "node:crypto";

/**
 * The SHA-256 hex of a tag path with Node's `crypto`. The plugin no longer imports Node modules,
 * so tests use this as the independent reference for the file names in `.TagNodeMeta`.
 */
export function hashTagPath(tagPath: string): string {
	return createHash("sha256").update(tagPath, "utf8").digest("hex");
}
