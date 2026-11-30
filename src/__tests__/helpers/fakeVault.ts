import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { App, FileSystemAdapter, TFile, TFolder } from "obsidian";
import { stringify } from "yaml";
import { diskAdapter } from "./diskAdapter";

/**
 * A fake vault for unit tests. Describe the files as a plain object, keyed by vault path:
 *
 *   createFakeVault({
 *       "Projects/plan.md": { frontmatter: { tags: ["work/plan"] }, content: "# Plan" },
 *       "readme.md": {},
 *   })
 *
 * The returned `app` implements only what the plugin code calls on `App` so far. Extend it as
 * later tests need more.
 */
export interface FakeNote {
	frontmatter?: Record<string, unknown>;
	content?: string;
}

export interface FakeVault {
	app: App;
	root: TFolder;
	/** Live frontmatter per path. Tests may change it to simulate edits. */
	frontmatter: Map<string, Record<string, unknown>>;
	files: Map<string, TFile>;
	/** Paths passed to `fileManager.trashFile`, in order. */
	trashed: string[];
	/** Paths passed to `vault.read`, in order (reads that go to disk). */
	readCalls: string[];
	/** Paths passed to `fileManager.processFrontMatter`, in order. */
	processFrontMatterCalls: string[];
	/** Notes the metadata cache has no entry for (it answers null for them). */
	uncached: Set<string>;
	/** From now on the metadata cache answers with the properties as they are at this moment. */
	staleCache(): void;
	/** The cache follows the notes again and every note has an entry. */
	refreshCache(): void;
	/** The whole note as it is on disk. */
	diskText(path: string): string;
	/** Replaces what is on disk with exactly this text (for hand-written or damaged YAML). */
	setRawText(path: string, text: string): void;
	/** Set to make the next `trashFile` call reject with this error. */
	failTrashWith?: Error;
	/** The temp directory used as the vault base path. */
	basePath: string;
	/** Removes the temp directory used as the vault base path. */
	dispose(): void;
}

function makeFolder(path: string, name: string, parent: TFolder | null): TFolder {
	const folder = new TFolder();
	folder.path = path;
	folder.name = name;
	folder.parent = parent;
	return folder;
}

export function createFakeVault(notes: Record<string, FakeNote> = {}): FakeVault {
	// Until A5 moves folder metadata to the vault adapter, the plugin writes `.TagNodeMeta`
	// with Node fs under the vault base path. Give every fake vault its own temp directory so
	// tests never write into the repository. Call `dispose()` when the test is done.
	const basePath = mkdtempSync(join(tmpdir(), "tag-folder-explorer-test-"));

	const root = makeFolder("/", "", null);
	const folders = new Map<string, TFolder>([["/", root]]);
	const files = new Map<string, TFile>();
	const frontmatter = new Map<string, Record<string, unknown>>();
	const trashed: string[] = [];
	const readCalls: string[] = [];
	const processFrontMatterCalls: string[] = [];
	const uncached = new Set<string>();
	let cacheSnapshot: Map<string, Record<string, unknown>> | null = null;
	const contents = new Map<string, string>();
	// The note as it is on disk: the properties block (if there are any) and then the body.
	const rawText = new Map<string, string>();
	const diskText = (path: string): string => {
		const raw = rawText.get(path);
		if (raw !== undefined) return raw;
		const fm = frontmatter.get(path);
		const body = contents.get(path) ?? "";
		return fm && Object.keys(fm).length > 0 ? `---\n${stringify(fm)}---\n${body}` : body;
	};

	const ensureFolder = (path: string): TFolder => {
		const existing = folders.get(path);
		if (existing) return existing;
		const index = path.lastIndexOf("/");
		const parent = index === -1 ? root : ensureFolder(path.slice(0, index));
		const folder = makeFolder(path, path.slice(index + 1), parent);
		parent.children.push(folder);
		folders.set(path, folder);
		return folder;
	};

	for (const [path, note] of Object.entries(notes)) {
		const index = path.lastIndexOf("/");
		const parent = index === -1 ? root : ensureFolder(path.slice(0, index));
		const file = new TFile();
		file.path = path;
		file.name = path.slice(index + 1);
		const dot = file.name.lastIndexOf(".");
		file.extension = dot === -1 ? "" : file.name.slice(dot + 1);
		file.basename = dot === -1 ? file.name : file.name.slice(0, dot);
		file.parent = parent;
		parent.children.push(file);
		files.set(path, file);
		frontmatter.set(path, structuredClone(note.frontmatter ?? {}));
		contents.set(path, note.content ?? "");
	}

	// An instance of the mock FileSystemAdapter, because the plugin checks with `instanceof`
	// before asking for the base path.
	// It also carries the file methods the folder metadata store calls, over the temp directory.
	const adapter = Object.assign(new FileSystemAdapter(), diskAdapter(basePath));
	adapter.getBasePath = () => basePath;

	const app = {
		vault: {
			getRoot: () => root,
			getAbstractFileByPath: (path: string) => files.get(path) ?? folders.get(path) ?? null,
			getMarkdownFiles: () => [...files.values()].filter((f) => f.extension === "md"),
			// Both return the whole file as it is on disk, frontmatter block included.
			cachedRead: (file: TFile) => Promise.resolve(diskText(file.path)),
			read: (file: TFile) => {
				readCalls.push(file.path);
				return Promise.resolve(diskText(file.path));
			},
			getFolderByPath: (path: string) => folders.get(path) ?? null,
			adapter,
		},
		metadataCache: {
			// Like Obsidian: null when the note has no cache entry yet, and `frontmatter` is
			// undefined for a note without properties. While the cache is stale it answers
			// from the snapshot, not from "disk".
			getFileCache: (file: TFile) => {
				if (uncached.has(file.path)) return null;
				const fm = cacheSnapshot
					? cacheSnapshot.get(file.path)
					: frontmatter.get(file.path);
				return { frontmatter: fm && Object.keys(fm).length > 0 ? fm : undefined };
			},
		},
		fileManager: {
			// Same contract as Obsidian: the callback may mutate the frontmatter in place.
			processFrontMatter: (file: TFile, fn: (fm: Record<string, unknown>) => void) => {
				processFrontMatterCalls.push(file.path);
				const fm = frontmatter.get(file.path) ?? {};
				frontmatter.set(file.path, fm);
				fn(fm);
				return Promise.resolve();
			},
			// Records the call and removes the note, like a real trash. The vault's own trash method is
			// deliberately absent: code that calls it instead of this fails.
			trashFile: (file: TFile) => {
				if (handle.failTrashWith) return Promise.reject(handle.failTrashWith);
				trashed.push(file.path);
				files.delete(file.path);
				return Promise.resolve();
			},
		},
	} as unknown as App;

	const handle: FakeVault = {
		app,
		root,
		frontmatter,
		files,
		trashed,
		readCalls,
		processFrontMatterCalls,
		uncached,
		staleCache: () => {
			cacheSnapshot = new Map([...frontmatter].map(([p, fm]) => [p, structuredClone(fm)]));
		},
		refreshCache: () => {
			cacheSnapshot = null;
			uncached.clear();
		},
		diskText,
		setRawText: (path, text) => {
			rawText.set(path, text);
		},
		basePath,
		dispose: () => rmSync(basePath, { recursive: true, force: true }),
	};
	return handle;
}
