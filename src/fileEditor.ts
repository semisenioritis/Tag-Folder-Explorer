import { App, TFile, getFrontMatterInfo, normalizePath, parseYaml } from "obsidian";
import { extractBodyTags } from "./utils/bodyTags";
import { readFrontmatterFresh } from "./utils/frontmatter";
import { logger } from "./utils/logger";
import * as path from "path";
import * as fs from "fs";
import { hashTagPath } from "./utils/hash";
import { normalizeTag } from "./utils/tags";
import { checkFileName } from "./utils/nameValidation";
import { getPropertyTypes, getVaultBasePath } from "./utils/obsidianShims";
import {
	asList,
	getTags,
	parseJsonRecord,
	type Frontmatter,
	type JsonValue,
	type MetaRecord,
} from "./types/frontmatter";
import {
	parseFolderMetadata,
	type FileMetadata,
	type FolderMetadata,
	type FolderMetadataValue,
} from "./types/metadata";

/**
 * Create a new file at the specified path with automatic name conflict resolution
 * @param app - Obsidian App instance
 * @param path - Folder path where the file should be created (defaults to vault root)
 * @param fileName - File name with extension (defaults to "Untitled.md")
 * @returns The created TFile object
 */
export async function createNewFile(
	app: App,
	path: string,
	fileName: string = "Untitled",
): Promise<{ success: boolean; file: TFile | null }> {
	try {
		const extension = ".md";
		// Build the full path
		const folderPath = path ? `${path}/` : "";
		// The name is checked, never changed. An unsafe name never reaches Obsidian.
		const check = checkFileName(fileName);
		if (!check.valid) {
			logger.debug("Refused to create a note with an unsafe name:", fileName);
			return { success: false, file: null };
		}
		fileName = check.name;

		// Find a unique file name
		let finalName = fileName + extension;
		let counter = 1;

		while (await app.vault.adapter.exists(normalizePath(`${folderPath}${finalName}`), false)) {
			finalName = `${fileName} ${counter}${extension}`;
			counter++;
		}

		const fullPath = `${folderPath}${finalName}`;
		const file = await app.vault.create(fullPath, "");
		return { success: true, file };
	} catch (error) {
		logger.error("Error creating file:", error);
		return { success: false, file: null };
	}
}

/**
 * Create tags frontmatter property in a file if it doesn't already exist
 * @param app - Obsidian App instance
 * @param file - TFile object to add frontmatter to
 * @returns Object with success status and the file
 */
export async function createTagsFrontMatter(
	app: App,
	file: TFile,
): Promise<{ success: boolean; file: TFile }> {
	try {
		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			// Initialize tags array if it doesn't exist
			if (!frontmatter.tags) {
				logger.debug("Creating frontmatter for file.");
				frontmatter.tags = [];
			} else {
				logger.debug("Frontmatter tags already exists. No changes made.");
			}
		});
		return { success: true, file };
	} catch (error) {
		logger.error("Error creating frontmatter:", error);
		return { success: false, file };
	}
}

/**
 * Check if a file has frontmatter
 * @param app - Obsidian App instance
 * @param file - TFile object to check
 * @returns Object with hasFrontmatter boolean and the file
 */
export async function hasFrontMatter(
	app: App,
	file: TFile,
): Promise<{ hasFrontmatter: boolean; file: TFile }> {
	try {
		// Looks for a properties block in the text. (The old code asked processFrontMatter, whose
		// callback always receives an object, so it answered true for every note.)
		const hasFrontmatter = getFrontMatterInfo(await app.vault.read(file)).exists;

		return { hasFrontmatter, file };
	} catch (error) {
		logger.error("Error checking frontmatter:", error);
		return { hasFrontmatter: false, file };
	}
}

/**
 * Rename a file with automatic name conflict resolution
 * @param app - Obsidian App instance
 * @param file - TFile object to rename
 * @param newName - New file name (without extension)
 * @returns Object with success status and the renamed file
 */
export async function renameFile(
	app: App,
	file: TFile,
	newName: string,
): Promise<{ success: boolean; file: TFile }> {
	try {
		// The name is checked here as a last line of defence, never changed. An unsafe name never
		// reaches Obsidian. A "/" in it, for example, would move the note into another folder.
		const check = checkFileName(newName);
		if (!check.valid) {
			logger.debug("Refused to rename a note to an unsafe name:", newName);
			return { success: false, file };
		}
		const name = check.name;

		const extension = file.extension;
		// Obsidian gives the vault root the path "/" and every other folder a path with no trailing
		// slash (for example "test" or "a/b"), so a slash is needed between the folder and the name.
		const parentPath = file.parent?.path ?? "";
		const folderPath = parentPath === "" || parentPath === "/" ? "" : `${parentPath}/`;

		// Find a unique file name
		let finalName = `${name}.${extension}`;
		let counter = 1;

		while (true) {
			const existingFile = app.vault.getAbstractFileByPath(`${folderPath}${finalName}`);
			if (!existingFile || existingFile === file) {
				break;
			}
			finalName = `${name} ${counter}.${extension}`;
			counter++;
		}

		await app.fileManager.renameFile(file, `${folderPath}${finalName}`);

		return { success: true, file };
	} catch (error) {
		logger.error("Error renaming file:", error);
		return { success: false, file };
	}
}

/**
 * Read all YAML frontmatter from a file
 * @param app - Obsidian App instance
 * @param file - TFile object to read from
 * @returns Object containing the frontmatter data
 */
export async function readAllFileYaml(app: App, file: TFile): Promise<FileMetadata> {
	try {
		return parseJsonRecord(JSON.stringify(await readFrontmatterFresh(app, file)));
	} catch (error) {
		logger.error("Error reading frontmatter:", error);
		return {};
	}
}

/**
 * Read a specific key from YAML frontmatter
 * @param app - Obsidian App instance
 * @param file - TFile object to read from
 * @param key - The key to read from frontmatter
 * @returns The value of the specified key, or undefined if not found
 */
export async function readSpecificYamlSection(
	app: App,
	file: TFile,
	key: string,
): Promise<unknown> {
	try {
		const frontmatter = await readFrontmatterFresh(app, file);
		return Object.hasOwn(frontmatter, key) ? frontmatter[key] : undefined;
	} catch (error) {
		logger.error("Error reading specific frontmatter key:", error);
		return undefined;
	}
}

/**
 * Extract all tags from YAML frontmatter (not from file body)
 * @param app - Obsidian App instance
 * @param file - TFile object to extract tags from
 * @returns Array of tag strings from frontmatter
 */
export async function extractAllTagsFromYaml(app: App, file: TFile): Promise<string[]> {
	try {
		return getTags(await readFrontmatterFresh(app, file));
	} catch (error) {
		logger.error("Error extracting tags from frontmatter:", error);
		return [];
	}
}

/**
 * Remove a specific tag from the YAML frontmatter tags list
 * @param app - Obsidian App instance
 * @param file - TFile object to modify
 * @param tag - Tag to remove (with or without '#' prefix)
 * @returns Boolean indicating if the operation was successful
 */
export async function removeTagFromFileYaml(app: App, file: TFile, tag: string): Promise<boolean> {
	try {
		// Check if the tag is valid

		if (tag === "") {
			return true;
		}
		if (!checkIfTagIsValid(tag)) {
			return false;
		}

		// Normalize the tag (remove '#' if present)
		const normalizedTag = normalizeTag(tag);

		// Process frontmatter to update tags
		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			if (frontmatter && frontmatter.tags) {
				// Filter out the tag to remove (normalize each tag for comparison)
				const remaining = asList(frontmatter.tags).filter((t) => {
					const cleanTag = typeof t === "string" && t.startsWith("#") ? t.slice(1) : t;
					return cleanTag !== normalizedTag;
				});

				// Optional cleanup if tags array is empty
				if (remaining.length === 0) {
					delete frontmatter.tags;
				} else {
					frontmatter.tags = remaining;
				}
			}
		});

		return true;
	} catch (error) {
		logger.error("Error removing tag from frontmatter:", error);
		return false;
	}
}

/**
 * Add a tag to the YAML frontmatter tags list if it doesn't already exist
 * @param app - Obsidian App instance
 * @param file - TFile object to modify
 * @param tag - Tag to add (with or without '#' prefix)
 * @returns Boolean indicating if the operation was successful
 */
export async function addTagToFileYaml(app: App, file: TFile, tag: string): Promise<boolean> {
	try {
		// Check if the tag is valid
		if (!checkIfTagIsValid(tag)) {
			return false;
		}

		// Normalize the tag (remove '#' if present)
		const normalizedTag = normalizeTag(tag);

		// Process frontmatter to add the tag
		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			// Initialize tags array if it doesn't exist
			if (!frontmatter.tags) {
				frontmatter.tags = [];
			}

			// Ensure tags is an array
			const tags = asList(frontmatter.tags);
			frontmatter.tags = tags;

			// Check if tag already exists (normalize for comparison)
			const tagExists = tags.some((t) => {
				const cleanTag = typeof t === "string" && t.startsWith("#") ? t.slice(1) : t;
				return cleanTag === normalizedTag;
			});

			// Add tag if it doesn't exist
			if (!tagExists) {
				tags.push(normalizedTag);
			}
		});

		return true;
	} catch (error) {
		logger.error("Error adding tag to frontmatter:", error);
		return false;
	}
}

/**
 * Replace an old tag with a new tag in the YAML frontmatter tags list
 * @param app - Obsidian App instance
 * @param file - TFile object to modify
 * @param oldTag - Tag to replace (with or without '#' prefix)
 * @param newTag - New tag to add (with or without '#' prefix)
 * @returns Boolean indicating if the operation was successful
 */
export async function replaceTagInFileYaml(
	app: App,
	file: TFile,
	oldTag: string,
	newTag: string,
): Promise<boolean> {
	try {
		// Check if the tag is valid
		if (!checkIfTagIsValid(oldTag)) {
			return false;
		}

		// Check if the tag is valid
		if (!checkIfTagIsValid(newTag)) {
			return false;
		}

		// Normalize both tags (remove '#' if present)
		const normalizedOldTag = normalizeTag(oldTag);
		const normalizedNewTag = normalizeTag(newTag);

		// Process frontmatter to replace the tag
		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			if (!frontmatter.tags) {
				return;
			}

			// Find and replace the old tag with the new tag (a scalar tags value becomes a list)
			frontmatter.tags = asList(frontmatter.tags).map((t) => {
				const cleanTag = typeof t === "string" && t.startsWith("#") ? t.slice(1) : t;
				return cleanTag === normalizedOldTag ? normalizedNewTag : t;
			});
		});

		return true;
	} catch (error) {
		logger.error("Error replacing tag in frontmatter:", error);
		return false;
	}
}

/**
 * Copy the tags written in the note body into the `tags` property. The body is never written:
 * the note is read once, and only `processFrontMatter` writes, so the text after the properties
 * block is not touched. Tags that are already in `tags` are not added again, and when there is
 * nothing to add the note is not written at all. Tags the plugin cannot use are skipped.
 * @returns false when the note could not be read or written
 */
export async function shiftTagsFromBodyToMetadata(app: App, file: TFile): Promise<boolean> {
	try {
		const content = await app.vault.read(file);
		const info = getFrontMatterInfo(content);
		const bodyTags = extractBodyTags(content.slice(info.contentStart)).filter(
			checkIfTagIsValid,
		);

		const parsed: unknown = info.exists ? parseYaml(info.frontmatter) : null;
		const existing = new Set(getTags(isFrontmatter(parsed) ? parsed : null));
		const missing = bodyTags.filter((tag) => !existing.has(tag));
		if (missing.length === 0) return true;

		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			const tags = frontmatter.tags === undefined ? [] : asList(frontmatter.tags);
			const present = new Set(getTags({ tags }));
			frontmatter.tags = [...tags, ...missing.filter((tag) => !present.has(tag))];
		});
		return true;
	} catch (error) {
		logger.error("Error pulling tags from the body into the properties:", error);
		return false;
	}
}

function isFrontmatter(value: unknown): value is Frontmatter {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Delete all YAML frontmatter from a file
 * @param app - Obsidian App instance
 * @param file - TFile object to modify
 * @returns Boolean indicating if the operation was successful
 */
export async function deleteAllYaml(app: App, file: TFile): Promise<boolean> {
	try {
		// Process frontmatter to delete all keys
		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			if (frontmatter) {
				// Get all keys and delete them
				const keys = Object.keys(frontmatter);
				for (const key of keys) {
					delete frontmatter[key];
				}
			}
		});

		return true;
	} catch (error) {
		logger.error("Error deleting all YAML:", error);
		return false;
	}
}

/**
 * Delete a specific key from YAML frontmatter
 * @param app - Obsidian App instance
 * @param file - TFile object to modify
 * @param key - The key to delete from frontmatter
 * @returns Boolean indicating if the operation was successful
 */
export async function deleteSpecificYaml(app: App, file: TFile, key: string): Promise<boolean> {
	try {
		// Process frontmatter to delete the specific key
		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			if (frontmatter) {
				delete frontmatter[key];
			}
		});

		return true;
	} catch (error) {
		logger.error("Error deleting specific YAML key:", error);
		return false;
	}
}

/**
 * Add new metadata sections to YAML frontmatter (only if keys don't already exist)
 * @param app - Obsidian App instance
 * @param file - TFile object to modify
 * @param content - Object containing key-value pairs to add
 * @returns Boolean indicating if the operation was successful
 */
export async function addNewMetadataSection(
	app: App,
	file: TFile,
	content: MetaRecord,
): Promise<boolean> {
	try {
		// Process frontmatter to add new keys

		// Retrive the fields and their types
		const properties = getPropertyTypes(app);

		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			// Iterate through each key in the content object
			for (const key in content) {
				// Only add if the key doesn't already exist
				if (!(key in frontmatter)) {
					// check if the field already exists in the types.json
					if (key in properties) {
						// if it does then check if the type matches
						// calculate key type
						let keyType = getObsidianMetadataType(key);
						// calculate my content type
						// if key exists then extract widget else return null
						const widget = properties[key]?.widget;
						let actualType = widget ? widget : "text";

						// check if they match
						// if they do match
						if (areMetadataTypesCompatible(actualType, keyType)) {
							frontmatter[key] = content[key];
						} else {
							return false;
						}
					} else {
						// if it doesnt exist just create it.
						frontmatter[key] = content[key];
					}
				}
			}
		});
		return true;
	} catch (error) {
		logger.error("Error adding new metadata section:", error);
		return false;
	}
}

/**
 * Replace or add metadata sections in YAML frontmatter
 * Updates existing keys or creates them if they don't exist
 * @param app - Obsidian App instance
 * @param file - TFile object to modify
 * @param content - Object containing key-value pairs to update/add
 * @returns Boolean indicating if the operation was successful
 */
export async function replaceMetadataSection(
	app: App,
	file: TFile,
	content: MetaRecord,
): Promise<boolean> {
	try {
		// Process frontmatter to update/add keys

		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			// Iterate through each key in the content object
			for (const key in content) {
				// only check if the key already exists. only if exists get its widget. else if it is new then just create it
				// Update if exists, create if doesn't exist
				frontmatter[key] = content[key];
			}
		});

		return true;
	} catch (error) {
		logger.error("Error replacing metadata section:", error);
		return false;
	}
}

/**
 * Append content to metadata sections in YAML frontmatter
 * Appends to existing keys (converts to array if needed) or creates them if they don't exist
 * @param app - Obsidian App instance
 * @param file - TFile object to modify
 * @param content - Object containing key-value pairs to append/add
 * @returns Boolean indicating if the operation was successful
 */
export async function appendMetadataSection(
	app: App,
	file: TFile,
	content: MetaRecord,
): Promise<boolean> {
	try {
		// Process frontmatter to append/add keys
		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			// Iterate through each key in the content object
			for (const key in content) {
				if (key in frontmatter) {
					// Key exists - append to it
					const existingValue = frontmatter[key];
					const newValue = content[key];

					if (Array.isArray(existingValue)) {
						const existingList: unknown[] = existingValue;
						// If existing is array, append new value(s)
						if (Array.isArray(newValue)) {
							frontmatter[key] = [...existingList, ...newValue];
						} else {
							frontmatter[key] = [...existingList, newValue];
						}
					} else {
						// If existing is not array, convert to array with both values
						if (Array.isArray(newValue)) {
							frontmatter[key] = [existingValue, ...newValue];
						} else {
							frontmatter[key] = [existingValue, newValue];
						}
					}
				} else {
					// Key doesn't exist - create it
					frontmatter[key] = content[key];
				}
			}
		});

		return true;
	} catch (error) {
		logger.error("Error appending metadata section:", error);
		return false;
	}
}

/**
 * Normalize frontmatter by removing duplicate tags
 * Extracts tags from frontmatter, converts to set (removes duplicates), and updates
 * @param app - Obsidian App instance
 * @param file - TFile object to modify
 * @returns Boolean indicating if the operation was successful
 */
export async function normalizeFrontmatter(app: App, file: TFile): Promise<boolean> {
	try {
		// Update frontmatter with normalized tags
		await app.fileManager.processFrontMatter(file, (frontmatter: Frontmatter) => {
			if (!frontmatter || !frontmatter.tags) {
				return; // No tags to normalize
			}

			// Extract and deduplicate tags
			const tags = asList(frontmatter.tags);

			// Convert to set and back to array to remove duplicates
			// Also normalize by removing '#' prefix if present
			const normalizedTags: unknown[] = Array.from(
				new Set(
					tags.map((tag) => {
						return typeof tag === "string" && tag.startsWith("#") ? tag.slice(1) : tag;
					}),
				),
			);

			frontmatter.tags = normalizedTags;
		});

		return true;
	} catch (error) {
		logger.error("Error normalizing frontmatter:", error);
		return false;
	}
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

/**
 * Determine the Obsidian metadata type for a given key-value pair
 * @param value - The metadata value to type-check
 * @returns The Obsidian metadata type: 'multitext', 'date', 'datetime', 'number', 'checkbox', or 'text'
 */
function getObsidianMetadataType(value: unknown): string {
	// Check for multitext (array of strings)
	if (Array.isArray(value)) {
		if (value.every((item) => typeof item === "string")) {
			return "multitext";
		}
	}

	// Check for checkbox (boolean)
	if (typeof value === "boolean") {
		return "checkbox";
	}

	// Check for number
	if (typeof value === "number") {
		return "number";
	}

	// Check for string-based types (date, datetime, text)
	if (typeof value === "string") {
		// Check for datetime format: YYYY-MM-DDTHH:mm (more specific, check first)
		// Examples: 2026-02-04T18:05, 2024-12-31T23:59
		const datetimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
		if (datetimePattern.test(value)) {
			return "datetime";
		}

		// Check for date format: YYYY-MM-DD
		// Examples: 2026-02-04, 2024-12-31
		const datePattern = /^\d{4}-\d{2}-\d{2}$/;
		if (datePattern.test(value)) {
			return "date";
		}

		// Default to text for any other string
		return "text";
	}

	// Default fallback for any other type
	return "text";
}

/**
 * Check if two Obsidian metadata types are compatible
 * @param targetType - The expected/target metadata type
 * @param sourceType - The actual/source metadata type to check compatibility
 * @returns Boolean indicating if sourceType is compatible with targetType
 */
function areMetadataTypesCompatible(sourceType: string, targetType: string): boolean {
	// Exact match is always compatible
	if (targetType === sourceType) {
		return true;
	}

	// Type-specific compatibility rules
	switch (sourceType) {
		case "multitext":
			// multitext only accepts multitext
			return targetType === "multitext";

		case "date":
			// date accepts date or datetime
			return targetType === "date" || targetType === "datetime";

		case "datetime":
			// datetime accepts date or datetime
			return targetType === "date" || targetType === "datetime";

		case "number":
			// number only accepts number
			return targetType === "number";

		case "checkbox":
			// checkbox only accepts checkbox
			return targetType === "checkbox";

		case "text":
			// text accepts anything (most permissive)
			return true;

		case "tags":
			// tags only accepts multitext
			return targetType === "multitext";

		case "aliases":
			// aliases only accepts multitext
			return targetType === "multitext";

		default:
			// Unknown target type, default to false
			return false;
	}
}

// ==================== JSON METADATA FILE FUNCTIONS ====================
// These functions work with JSON metadata files outside the vault using fs

/**
 * Compute the metadata filename for a nested tag path using base64 encoding
 * @param tagPath - The nested tag path (e.g., "folder/subfolder/tag")
 * @returns The base64-encoded filename string or false if the tagpath is invalid
 */
export function metadataRecomputeName(app: App, tagPath: string): string {
	// Validate the tag path
	if (!checkIfTagIsValid(tagPath)) {
		logger.error("Invalid tag path:", tagPath);
		return "";
	}

	// Get the vault's base path from the app
	const vaultPath = getVaultBasePath(app);

	// Normalize the tag path by removing leading '#' if present
	const normalizedPath = normalizeTag(tagPath);

	const filename = `${hashTagPath(normalizedPath)}.json`;

	// Return absolute path
	return path.join(vaultPath, ".TagNodeMeta", filename);
}

/**
 * Check if a metadata JSON file exists for a given tag path
 * @param app - Obsidian App instance
 * @param tagPath - The nested tag path (used to compute the actual filename)
 * @returns Boolean indicating if the metadata file exists
 */
export function checkIfMetadataFileExists(app: App, tagPath: string): boolean {
	try {
		// Validate the tag path
		if (!checkIfTagIsValid(tagPath)) return false;

		// Compute the actual filename from the tag path
		const computedFilename = metadataRecomputeName(app, tagPath);

		// Use file system to check if the file exists (for hidden folders)
		return fs.existsSync(computedFilename);
	} catch (error) {
		logger.error("Error checking if metadata file exists:", error);
		return false;
	}
}

/**
 * Rename a metadata JSON file by computing new filename from new tag path
 * @param app - Obsidian App instance
 * @param tagPath - The current nested tag path (used to compute the current filename)
 * @param newTagPath - The new nested tag path (used to compute the new filename)
 * @returns Boolean indicating if the operation was successful
 */
export function metadataRenameFile(app: App, tagPath: string, newTagPath: string): boolean {
	try {
		// Validate both tag paths
		if (!checkIfTagIsValid(tagPath) || !checkIfTagIsValid(newTagPath)) return false;

		// Compute the actual filenames from the tag paths
		const oldFilename = metadataRecomputeName(app, tagPath);
		const newFilename = metadataRecomputeName(app, newTagPath);

		// Check if the old file exists
		if (!fs.existsSync(oldFilename)) {
			logger.error("Old metadata file does not exist:", oldFilename);
			return false;
		}

		// Check if the new filename already exists
		if (fs.existsSync(newFilename)) {
			logger.error("New metadata file already exists:", newFilename);
			return false;
		}

		// Rename the file using filesystem
		fs.renameSync(oldFilename, newFilename);

		return true;
	} catch (error) {
		logger.error("Error renaming metadata file:", error);
		return false;
	}
}

/**
 * Read all frontmatter data from a metadata JSON file
 * @param app - Obsidian App instance
 * @param tagPath - The nested tag path (used to compute the actual filename)
 * @returns JSON object containing all metadata, or null if file doesn't exist or error occurs
 */
export function metadataReadAllFrontmatter(app: App, tagPath: string): FolderMetadata | null {
	try {
		// Validate the tag path
		if (!checkIfTagIsValid(tagPath)) return null;

		// Compute the actual filename from the tag path
		const computedFilename = metadataRecomputeName(app, tagPath);

		// Check if file exists
		if (!fs.existsSync(computedFilename)) {
			logger.warn("Metadata file does not exist:", computedFilename);
			return null;
		}

		// Read the file content
		const fileContent = fs.readFileSync(computedFilename, "utf-8");

		// Parse and return the JSON object. A damaged file reads as null, as an invalid JSON
		// file always did, so callers leave it alone instead of overwriting it.
		const jsonData = parseFolderMetadata(fileContent);
		if (!jsonData) {
			logger.error("Metadata file is not a JSON object:", computedFilename);
		}
		return jsonData;
	} catch (error) {
		logger.error("Error reading metadata frontmatter:", error);
		return null;
	}
}

/**
 * Read a specific property from a metadata JSON file
 * @param app - Obsidian App instance
 * @param tagPath - The nested tag path (used to compute the actual filename)
 * @param frontmatterName - The name of the specific property to extract
 * @returns The value of the specified property, or undefined if not found
 */
export function metadataReadSpecificProperty(
	app: App,
	tagPath: string,
	frontmatterName: string,
): FolderMetadataValue | undefined {
	try {
		// Validate the tag path
		if (!checkIfTagIsValid(tagPath)) return undefined;

		// Read all frontmatter from the file
		const allMetadata = metadataReadAllFrontmatter(app, tagPath);

		// Return undefined if file doesn't exist or is empty
		if (!allMetadata) {
			return undefined;
		}

		// Extract and return the specific property
		return allMetadata[frontmatterName];
	} catch (error) {
		logger.error("Error reading specific metadata property:", error);
		return undefined;
	}
}

/**
 * Remove all metadata by deleting the entire metadata JSON file
 * @param app - Obsidian App instance
 * @param tagPath - The nested tag path (used to compute the actual filename)
 * @returns Boolean indicating if the operation was successful
 */
export function metadataRemoveAllMetadata(app: App, tagPath: string): boolean {
	try {
		// Validate the tag path
		if (!checkIfTagIsValid(tagPath)) return false;

		// Compute the actual filename from the tag path
		const computedFilename = metadataRecomputeName(app, tagPath);

		// Check if file exists
		if (!fs.existsSync(computedFilename)) {
			logger.warn("Metadata file does not exist:", computedFilename);
			return true; // File doesn't exist, consider it a success
		}

		// Delete the file
		fs.unlinkSync(computedFilename);

		return true;
	} catch (error) {
		logger.error("Error removing metadata file:", error);
		return false;
	}
}

/** Compares two JSON values, whatever the order of the keys. */
function sameJson(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	const left = a as Record<string, unknown>;
	const right = b as Record<string, unknown>;
	const keys = Object.keys(left);
	if (keys.length !== Object.keys(right).length) return false;
	return keys.every((key) => key in right && sameJson(left[key], right[key]));
}

/** A payload that holds only `modified` asks to refresh it, without changing any other value. */
function isTouch(payload: MetaRecord): boolean {
	const keys = Object.keys(payload);
	return keys.length === 1 && keys[0] === "modified";
}

/** The folder data without `modified`. */
function withoutModified(data: FolderMetadata): FolderMetadata {
	const copy = { ...data };
	delete copy.modified;
	return copy;
}

/**
 * The one place that writes a folder's JSON (D-45). `modified` means "the last time this folder's
 * data changed", so:
 * - a write that changes a value also sets `modified` to now, inside the same write;
 * - a write that would store what is already stored is not done, and `modified` stays;
 * - a `modified` value that a caller passes next to other keys is ignored;
 * - `created` is never touched.
 * @param existing - What is stored now, or null when there is no file yet
 * @param updated - What should be stored (its `modified` is replaced here)
 * @param touch - The caller asked only to refresh `modified`
 */
function writeFolderJson(
	app: App,
	tagPath: string,
	existing: FolderMetadata | null,
	updated: FolderMetadata,
	touch: boolean,
): void {
	if (!touch && sameJson(withoutModified(existing ?? {}), withoutModified(updated))) {
		if (existing || Object.keys(withoutModified(updated)).length === 0) return;
	}
	updated.modified = new Date().toISOString();
	fs.writeFileSync(
		metadataRecomputeName(app, tagPath),
		JSON.stringify(updated, null, 2),
		"utf-8",
	);
}

/**
 * Remove a specific property from a metadata JSON file
 * @param app - Obsidian App instance
 * @param tagPath - The nested tag path (used to compute the actual filename)
 * @param frontmatterName - The name of the property to remove
 * @returns Boolean indicating if the operation was successful
 */
export function metadataRemoveSpecificProperty(
	app: App,
	tagPath: string,
	frontmatterName: string,
): boolean {
	try {
		// Validate the tag path
		if (!checkIfTagIsValid(tagPath)) return false;

		// Read all metadata from the file
		const jsonData = metadataReadAllFrontmatter(app, tagPath);

		// If file doesn't exist or is empty, nothing to remove
		if (!jsonData) {
			logger.warn("Metadata file does not exist or is empty");
			return true;
		}

		// Nothing to remove: nothing is written
		if (!(frontmatterName in jsonData)) return true;

		// Delete the specific property
		const updatedData = { ...jsonData };
		delete updatedData[frontmatterName];
		writeFolderJson(app, tagPath, jsonData, updatedData, false);

		return true;
	} catch (error) {
		logger.error("Error removing specific metadata property:", error);
		return false;
	}
}

/**
 * Add new properties to a metadata JSON file (only if they don't already exist)
 * @param app - Obsidian App instance
 * @param tagPath - The nested tag path (used to compute the actual filename)
 * @param jsonObject - Object containing new properties to add
 * @returns Boolean indicating if the operation was successful
 */
export function metadataAddNewProperty(app: App, tagPath: string, jsonObject: MetaRecord): boolean {
	try {
		// Validate the tag path
		if (!checkIfTagIsValid(tagPath)) return false;

		// Read existing metadata from the file
		let existingData = metadataReadAllFrontmatter(app, tagPath);

		// If file doesn't exist, start with empty object
		if (!existingData) {
			existingData = {};
		}

		// Add only new keys that don't already exist
		const touch = isTouch(jsonObject);
		const updatedData = { ...existingData };
		for (const key in jsonObject) {
			if (key === "modified" && !touch) continue;
			if (!(key in existingData)) {
				updatedData[key] = jsonObject[key];
			}
		}

		writeFolderJson(app, tagPath, metadataReadAllFrontmatter(app, tagPath), updatedData, touch);

		return true;
	} catch (error) {
		logger.error("Error adding new metadata properties:", error);
		return false;
	}
}

/**
 * Replace existing properties in a metadata JSON file (adds them if they dont already exist)
 * @param app - Obsidian App instance
 * @param tagPath - The nested tag path (used to compute the actual filename)
 * @param jsonObject - Object containing properties to replace
 * @returns Boolean indicating if the operation was successful
 */
export function metadataReplaceExistingProperty(
	app: App,
	tagPath: string,
	jsonObject: MetaRecord,
): boolean {
	try {
		// Validate the tag path
		if (!checkIfTagIsValid(tagPath)) return false;

		// Read existing metadata from the file
		const existingData = metadataReadAllFrontmatter(app, tagPath);

		// If file doesn't exist, nothing to replace
		if (!existingData) {
			logger.warn("Metadata file does not exist, nothing to replace");
			return true;
		}

		// Replace the given keys (a key that is not there yet is added)
		const touch = isTouch(jsonObject);
		const updatedData = { ...existingData };
		for (const key in jsonObject) {
			if (key === "modified" && !touch) continue;
			updatedData[key] = jsonObject[key];
		}

		writeFolderJson(app, tagPath, existingData, updatedData, touch);

		return true;
	} catch (error) {
		logger.error("Error replacing existing metadata properties:", error);
		return false;
	}
}

/**
 * Append to existing properties or add new ones in a metadata JSON file
 * If property exists and is an array, appends to it. Otherwise creates/replaces the property.
 * @param app - Obsidian App instance
 * @param tagPath - The nested tag path (used to compute the actual filename)
 * @param jsonObject - Object containing properties to append or add
 * @returns Boolean indicating if the operation was successful
 */
export function metadataAppendToProperty(
	app: App,
	tagPath: string,
	jsonObject: MetaRecord,
): boolean {
	try {
		// Validate the tag path
		if (!checkIfTagIsValid(tagPath)) return false;

		// Read existing metadata from the file
		let existingData = metadataReadAllFrontmatter(app, tagPath);

		// If file doesn't exist, start with empty object
		if (!existingData) {
			existingData = {};
		}

		// Process each key in the jsonObject
		const stored = metadataReadAllFrontmatter(app, tagPath);
		const touch = isTouch(jsonObject);
		const updatedData = { ...existingData };
		for (const key in jsonObject) {
			if (key === "modified" && !touch) continue;
			if (key in existingData) {
				const current = existingData[key] as JsonValue;
				const incoming = jsonObject[key] as JsonValue;
				// Key exists - append if it's an array, otherwise replace
				if (Array.isArray(current)) {
					// Append to existing array
					updatedData[key] = Array.isArray(incoming)
						? [...current, ...incoming]
						: [...current, incoming];
				} else {
					// Not an array - convert to array and append
					updatedData[key] = Array.isArray(incoming)
						? [current, ...incoming]
						: [current, incoming];
				}
			} else {
				// Key doesn't exist - create new field
				updatedData[key] = jsonObject[key];
			}
		}

		writeFolderJson(app, tagPath, stored, updatedData, touch);

		return true;
	} catch (error) {
		logger.error("Error appending to metadata properties:", error);
		return false;
	}
}
