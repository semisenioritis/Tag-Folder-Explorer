import { getFrontMatterInfo, parseYaml, type App, type TFile } from "obsidian";
import type { Frontmatter } from "../types/frontmatter";

/**
 * How to read a note's properties.
 *
 * - `fresh`: read the file and parse its properties block. Always current, so use it after the
 *   plugin has written a note, and in sync handlers. It never writes.
 * - `cached`: ask Obsidian's metadata cache. Free, but it can be behind for a moment after a write
 *   (the cache is updated when Obsidian parses the note again). Only for the first build of the
 *   tree, where a note without a cache entry falls back to a fresh read.
 *
 * Writes keep using `fileManager.processFrontMatter`. It is a read-modify-write API, so it is not
 * used to read: it can reformat the user's YAML and it fires modify events.
 */
export type ReadMode = "cached" | "fresh";

function isRecord(value: unknown): value is Frontmatter {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The properties from the metadata cache, or `null` when the cache has no entry for the note yet.
 * A note without properties gives `{}`. The result is a copy, so changing it does not change the
 * cache's own object.
 */
export function readFrontmatterCached(app: App, file: TFile): Frontmatter | null {
	const cache = app.metadataCache.getFileCache(file);
	if (!cache) return null;
	return cache.frontmatter ? { ...cache.frontmatter } : {};
}

/**
 * The properties as they are on disk right now. A note without a properties block, or with an
 * empty one, gives `{}`. A block that is not valid YAML throws (the parser's error), like
 * `processFrontMatter` did, so callers keep deciding how to treat a damaged note.
 */
export async function readFrontmatterFresh(app: App, file: TFile): Promise<Frontmatter> {
	const content = await app.vault.read(file);
	const info = getFrontMatterInfo(content);
	if (!info.exists) return {};
	const parsed: unknown = parseYaml(info.frontmatter);
	return isRecord(parsed) ? parsed : {};
}

/** Reads the properties in the given mode. `cached` falls back to `fresh` when there is no cache entry. */
export async function readFrontmatter(
	app: App,
	file: TFile,
	mode: ReadMode = "fresh",
): Promise<Frontmatter> {
	if (mode === "cached") {
		const cached = readFrontmatterCached(app, file);
		if (cached) return cached;
	}
	return readFrontmatterFresh(app, file);
}
