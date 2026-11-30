import { normalizePath } from "obsidian";
import { hashTagPathAsync } from "../utils/hash";
import { logger } from "../utils/logger";
import { checkIfTagIsValid, normalizeTag } from "../utils/tags";
import { type MetaRecord } from "../types/frontmatter";
import { parseFolderMetadata, type FolderMetadata } from "../types/metadata";
import { isTouch, mergeAdd, mergeAppend, mergeReplace, prepareWrite } from "./folderJson";

/** The part of Obsidian's `DataAdapter` the store uses. It works on hidden folders. */
export interface MetaAdapter {
	exists(path: string): Promise<boolean>;
	read(path: string): Promise<string>;
	write(path: string, data: string): Promise<void>;
	mkdir(path: string): Promise<void>;
	rename(from: string, to: string): Promise<void>;
	remove(path: string): Promise<void>;
	list(path: string): Promise<{ files: string[]; folders: string[] }>;
}

export const META_FOLDER = ".TagNodeMeta";
export const META_TRASH_FOLDER = ".trash/TagNodeMetadata";
/** How many files `load()` reads at the same time. */
const LOAD_CONCURRENCY = 16;

export type UpdateOperation = "add" | "replace" | "append";

/**
 * Owns every read and write of the per-folder JSON files in `<vault>/.TagNodeMeta`.
 *
 * - File names are `sha256(tag path).json`, with one leading `#` removed first. This is the
 *   layout the plugin has always used, so existing files load unchanged.
 * - `load()` reads every file once. After that `has`, `get` and `allPaths` answer from memory,
 *   synchronously. Writes go to the adapter first. The cache changes only after the write
 *   succeeded, so a failed write cannot leave the cache different from the disk.
 * - Writes run one after another (one chain for the whole store), so two read-modify-write
 *   steps can never overlap.
 * - Files edited outside the plugin are picked up when the plugin is reloaded. There is no
 *   watcher.
 */
export class FolderMetaStore {
	private readonly cache = new Map<string, FolderMetadata>();
	private chain: Promise<unknown> = Promise.resolve();

	constructor(
		private readonly adapter: MetaAdapter,
		private readonly now: () => string = () => new Date().toISOString(),
	) {}

	// ---- reads (synchronous, from memory) ----

	has(tagPath: string): boolean {
		return this.cache.has(this.key(tagPath));
	}

	/** A copy of the stored data, or undefined. Changing the copy changes nothing. */
	get(tagPath: string): FolderMetadata | undefined {
		const data = this.cache.get(this.key(tagPath));
		return data ? structuredClone(data) : undefined;
	}

	/** Every tag path that has a metadata file, without a leading `#`. */
	allPaths(): string[] {
		return [...this.cache.keys()];
	}

	// ---- load ----

	/**
	 * Reads every `.json` file of the metadata folder into memory. Does not write anything.
	 * A file is skipped when it is not a JSON object, has no string `path`, or its name is not
	 * the hash of that path (it was renamed or edited by hand).
	 *
	 * Never throws. Returns false when the folder could not be listed or a file could not be
	 * read, so the caller can tell the user. What was read stays available.
	 */
	async load(): Promise<boolean> {
		this.cache.clear();
		try {
			if (!(await this.adapter.exists(META_FOLDER))) return true;
			const listed = await this.adapter.list(META_FOLDER);
			const names = listed.files.filter((file) => file.endsWith(".json"));
			let next = 0;
			let clean = true;
			const worker = async (): Promise<void> => {
				while (next < names.length) {
					const file = names[next++];
					if (!(await this.loadOne(file))) clean = false;
				}
			};
			await Promise.all(
				Array.from({ length: Math.min(LOAD_CONCURRENCY, names.length) }, worker),
			);
			return clean;
		} catch (error) {
			// The folder could not be listed. Go on with what was read, which may be nothing.
			logger.error("Error reading the folder metadata folder:", error);
			return false;
		}
	}

	/** Reads one file into memory. False only when the file could not be read at all. */
	private async loadOne(file: string): Promise<boolean> {
		try {
			const data = parseFolderMetadata(await this.adapter.read(file));
			if (!data || typeof data.path !== "string") return true;
			const tagPath = normalizeTag(data.path);
			if (tagPath.trim() === "") return true;
			const baseName = file.slice(file.lastIndexOf("/") + 1).replace(/\.json$/, "");
			if (baseName !== (await hashTagPathAsync(tagPath))) return true;
			this.cache.set(tagPath, data);
			return true;
		} catch (error) {
			logger.error(`Error reading metadata file ${file}:`, error);
			return false;
		}
	}

	// ---- writes (asynchronous, one after another) ----

	/**
	 * Registers a new tag folder in memory at once and writes its file in the background, for
	 * callers that cannot wait (`new TagNode(...)` creates its metadata in the constructor).
	 * Returns false when the folder already has metadata. If the background write fails, or a
	 * file with that name is already on disk (one `load()` skipped), the entry is taken out of
	 * memory again and the problem is logged. `whenIdle()` waits for the write.
	 * `created` and `modified` are the same instant.
	 */
	createStaged(tagPath: string, name: string): boolean {
		const key = this.key(tagPath);
		if (this.cache.has(key)) return false;
		const now = this.now();
		const data: FolderMetadata = {
			path: tagPath,
			name,
			created: now,
			modified: now,
			description: "",
			legend: { Red: "", Orange: "", Yellow: "", Green: "", Blue: "", Purple: "" },
			raindropLink: "",
		};
		this.cache.set(key, data);
		void this.enqueue(async () => {
			try {
				if (await this.adapter.exists(await this.fileOf(key))) {
					this.dropIfSame(key, data);
					return false;
				}
				await this.ensureFolder(META_FOLDER);
				await this.adapter.write(await this.fileOf(key), JSON.stringify(data, null, 2));
				return true;
			} catch (error) {
				this.dropIfSame(key, data);
				throw error;
			}
		});
		return true;
	}

	/** Like `createStaged`, and waits until the file is written. False if it was not created. */
	async create(tagPath: string, name: string): Promise<boolean> {
		if (!this.createStaged(tagPath, name)) return false;
		await this.whenIdle();
		return this.has(tagPath);
	}

	/** Resolves when every write started so far has finished. */
	async whenIdle(): Promise<void> {
		await this.chain;
	}

	/** Removes the cache entry only if it still holds this staged object. */
	private dropIfSame(key: string, data: FolderMetadata): void {
		if (this.cache.get(key) === data) this.cache.delete(key);
	}

	/**
	 * Changes some keys. Same rules as the old `metadataAddNewProperty`,
	 * `metadataReplaceExistingProperty` and `metadataAppendToProperty`:
	 * - `add` stores only keys that are missing, and creates the file when there is none;
	 * - `replace` sets keys, adding missing ones; with no file it does nothing and returns true;
	 * - `append` turns a stored value into a list and adds to it; it also creates the file;
	 * - a write that would store what is already stored is skipped, and `modified` stays;
	 * - a write that changes a value sets `modified` (D-45).
	 */
	update(tagPath: string, payload: MetaRecord, operation: UpdateOperation): Promise<boolean> {
		return this.enqueue(async () => {
			if (!checkIfTagIsValid(tagPath)) return false;
			const key = this.key(tagPath);
			const existing = this.cache.get(key) ?? null;
			if (operation === "replace" && !existing) {
				logger.warn("Metadata file does not exist, nothing to replace");
				return Promise.resolve(true);
			}
			if (!existing && (await this.adapter.exists(await this.fileOf(key)))) {
				// A file with this name is on disk but was not loaded (damaged, a wrong path inside,
				// or the folder could not be read). Writing a new one would replace it.
				logger.error("Not changing a metadata file that was not loaded:", tagPath);
				return false;
			}
			const base = existing ?? {};
			const merged =
				operation === "add"
					? mergeAdd(base, payload)
					: operation === "replace"
						? mergeReplace(base, payload)
						: mergeAppend(base, payload);
			return this.store(key, existing, merged, isTouch(payload));
		});
	}

	/** `update(tagPath, payload, "add")`. */
	add(tagPath: string, payload: MetaRecord): Promise<boolean> {
		return this.update(tagPath, payload, "add");
	}

	/** `update(tagPath, payload, "replace")`. */
	replace(tagPath: string, payload: MetaRecord): Promise<boolean> {
		return this.update(tagPath, payload, "replace");
	}

	/** `update(tagPath, payload, "append")`. */
	append(tagPath: string, payload: MetaRecord): Promise<boolean> {
		return this.update(tagPath, payload, "append");
	}

	/** Removes one key. Nothing to remove (no file, or no such key) counts as success. */
	removeProperty(tagPath: string, property: string): Promise<boolean> {
		return this.enqueue(() => {
			if (!checkIfTagIsValid(tagPath)) return Promise.resolve(false);
			const key = this.key(tagPath);
			const existing = this.cache.get(key);
			if (!existing || !(property in existing)) return Promise.resolve(true);
			const updated = { ...existing };
			delete updated[property];
			return this.store(key, existing, updated, false);
		});
	}

	/**
	 * Moves the file to the new tag path's name. Only the file moves: the `path` and `name`
	 * inside it are changed by the caller with `update(..., "replace")`. Returns false when the
	 * old file is missing or the new name is taken.
	 */
	rename(tagPath: string, newTagPath: string): Promise<boolean> {
		return this.enqueue(async () => {
			if (!checkIfTagIsValid(tagPath) || !checkIfTagIsValid(newTagPath)) return false;
			const oldKey = this.key(tagPath);
			const newKey = this.key(newTagPath);
			const data = this.cache.get(oldKey);
			if (!data) {
				logger.error("Old metadata file does not exist:", tagPath);
				return false;
			}
			if (this.cache.has(newKey)) {
				logger.error("New metadata file already exists:", newTagPath);
				return false;
			}
			const newFile = await this.fileOf(newKey);
			if (await this.adapter.exists(newFile)) {
				logger.error("New metadata file already exists:", newTagPath);
				return false;
			}
			await this.adapter.rename(await this.fileOf(oldKey), newFile);
			this.cache.delete(oldKey);
			this.cache.set(newKey, data);
			return true;
		});
	}

	/**
	 * Deletes a tag folder's metadata by moving its file to `.trash/TagNodeMetadata`, so it can
	 * be restored by moving it back. Returns false when there is no file.
	 * A file with the same name already in the trash is replaced (D-31): the trash keeps the
	 * newest version of each folder's metadata.
	 */
	removeStaged(tagPath: string): boolean {
		const key = this.key(tagPath);
		if (!this.cache.has(key)) return false;
		this.cache.delete(key);
		void this.enqueue(async () => {
			const file = await this.fileOf(key);
			if (!(await this.adapter.exists(file))) return false;
			await this.ensureFolder(".trash");
			await this.ensureFolder(META_TRASH_FOLDER);
			const target = normalizePath(`${META_TRASH_FOLDER}/${file.slice(file.lastIndexOf("/") + 1)}`);
			if (await this.adapter.exists(target)) {
				// Same name already in the trash (D-31, option 1): the newer file replaces the older
				// one. Write over it, then delete the source. If the write fails, nothing is lost,
				// because the older copy was not removed first.
				await this.adapter.write(target, await this.adapter.read(file));
				await this.adapter.remove(file);
			} else {
				await this.adapter.rename(file, target);
			}
			return true;
		});
		return true;
	}

	/** Like `removeStaged`, and waits until the file is moved. */
	async remove(tagPath: string): Promise<boolean> {
		const removed = this.removeStaged(tagPath);
		await this.whenIdle();
		return removed;
	}

	// ---- internals ----

	private key(tagPath: string): string {
		return normalizeTag(tagPath);
	}

	private async fileOf(key: string): Promise<string> {
		return normalizePath(`${META_FOLDER}/${await hashTagPathAsync(key)}.json`);
	}

	private async store(
		key: string,
		existing: FolderMetadata | null,
		merged: FolderMetadata,
		touch: boolean,
	): Promise<boolean> {
		const toWrite = prepareWrite(existing, merged, touch, this.now());
		if (toWrite) await this.writeFile(key, toWrite);
		return true;
	}

	private async writeFile(key: string, data: FolderMetadata): Promise<void> {
		await this.ensureFolder(META_FOLDER);
		await this.adapter.write(await this.fileOf(key), JSON.stringify(data, null, 2));
		this.cache.set(key, data);
	}

	private async ensureFolder(folder: string): Promise<void> {
		if (!(await this.adapter.exists(folder))) await this.adapter.mkdir(folder);
	}

	/**
	 * Runs `work` after every earlier write has finished. An adapter error is logged and the call
	 * answers false, like the old `fs` functions did.
	 */
	private enqueue(work: () => Promise<boolean>): Promise<boolean> {
		const run = this.chain.then(work).catch((error: unknown) => {
			logger.error("Error writing folder metadata:", error);
			return false;
		});
		this.chain = run;
		return run;
	}
}
