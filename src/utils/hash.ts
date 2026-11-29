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
