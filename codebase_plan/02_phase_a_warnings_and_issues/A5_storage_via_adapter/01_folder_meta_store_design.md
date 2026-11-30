# A5-01 FolderMetaStore design

## Goal

A single class owns all reads and writes of the `.TagNodeMeta` JSON files.

## Interface

```ts
export interface FolderMetaStore {
	load(): Promise<void>;                                    // scan folder, fill the cache
	has(tagPath: string): boolean;                            // sync, from cache
	get(tagPath: string): FolderMetadata | undefined;         // sync, from cache (a copy or readonly)
	allPaths(): string[];                                     // for populateEmptyTagFoldersFromMetadata
	create(tagPath: string, name: string): Promise<boolean>;  // TagNode.createNewMeta behavior
	update(tagPath: string, patch: Partial<FolderMetadata>, op: 'add' | 'replace' | 'append'): Promise<boolean>;
	remove(tagPath: string): Promise<boolean>;                // move file to .trash/TagNodeMetadata
}
```

## Facts to preserve (read from the code)

- Folder: `<vault>/.TagNodeMeta/` (hidden dot-folder at the vault root).
- File name: `<sha256 hex of the tag path>.json`. In `metadataRecomputeName` a leading `#` is stripped before hashing; in `TagNode.getMetadataFilePath` the node's own path is hashed directly (never starts with `#`). Keep both inputs producing the same name by normalizing in one place.
- Initial content (`TagNode.createNewMeta`): `{ path, name, created, modified, description: "", legend: { Red: "", Orange: "", Yellow: "", Green: "", Blue: "", Purple: "" }, raindropLink: "" }`, written with `JSON.stringify(obj, null, 2)`.
- Operations (`fileEditor.ts` part 2): `metadataAddNewProperty` (add keys that do not exist), `metadataReplaceExistingProperty` (set keys), `metadataAppendToProperty` (append, converting to array), `metadataRemoveSpecificProperty`, `metadataRemoveAllMetadata` (delete file), `metadataReadAllFrontmatter`, `metadataReadSpecificProperty`, `checkIfMetadataFileExists`. Keep the exact semantics, including "missing file counts as success" in the two remove functions (L1508, L1596), unless tests show a reason to change.
- Delete: move to `<vault>/.trash/TagNodeMetadata/<same file name>` (create folders as needed).
- Startup: `TreeRoot.populateEmptyTagFoldersFromMetadata` lists `.json` files, reads each, requires the file name to equal the hash of its `path` property (integrity check), and creates empty tag nodes for tag paths not already in the tree.

## Hash

`hashTagPath(path: string): Promise<string>` using `crypto.subtle.digest('SHA-256', new TextEncoder().encode(path))` and hex encoding. In Electron/Chromium `crypto.subtle` is available in the renderer. Because `TagNode.getMetadataFilePath` is synchronous today and is called from many places, the store keeps a cache of `tagPath -> hash` and computes hashes in `load()` and `create()`/`rename` (async paths). Alternative if async hashing ripples too far: a small pure-JS SHA-256 implementation (about 60 lines, no dependency) with a unit test against known vectors and against Node's `createHash`. Decide in this task; the pure-JS option keeps the signature synchronous and avoids the async ripple, at the cost of owning a hash implementation. Recommended: the cache plus Web Crypto, because only writes and the startup scan need the hash, and reads use the cache keyed by tag path.

## Concurrency

- All writes for one tag path are serialized (a per-path promise chain), since read-modify-write on a JSON file can race.
- `adapter.write` of the whole file (not append).
- Writes go through the orchestrator's lock anyway (B1 replaces the flag with a queue).

## Cache invalidation

Folder JSON files can be edited outside the plugin (the folder is hidden but reachable). The installed typings (obsidian 1.10.3) have no event for changes inside hidden folders (a `'raw'` vault event is not declared; do not rely on it, and the `no-unsupported-api` rule would flag it). Decision: the cache is authoritative for the session; external edits to `.TagNodeMeta` files are picked up on plugin reload. Document this in the README (A6-03). If live refresh is wanted later, add a manual "Reload folder metadata" command that calls `store.load()` again.

## Steps

1. Write `FolderMetaStore` over an `adapter`-like interface (`exists`, `read`, `write`, `mkdir`, `rename`, `remove`, `list`) so tests can inject an in-memory adapter.
2. Unit tests: hash equals a known file name; create then get; update add/replace/append semantics against the old functions' outputs (write a test that runs old `fs` implementation and new store on the same inputs, before the old one is deleted); remove moves to trash; load integrity check.

## Acceptance

- The store passes the tests with an in-memory adapter.
- A real vault's file names match the hashes computed by the store (manual check with a few files).

## Depends on

A7-04, A1-03.
## Result (done)
- `src/io/folderMetaStore.ts` (class, adapter interface `MetaAdapter`) and `src/io/folderJson.ts` (the pure merge rules: add, replace, append, `modified` per D-45). Created in `io/` straight away, so B6-02 does not have to move it.
- Hash: Web Crypto (`hashTagPathAsync`) plus the cache, as the plan recommended (owner confirmed). Cache entries change only after the adapter write succeeded. One write chain for the whole store (stricter than one chain per path).
- Added to the plan's interface: `rename` (the old `metadataRenameFile`), `removeProperty` (`metadataRemoveSpecificProperty`), `add`, `replace`, `append` and `whenIdle`.
- `checkIfTagIsValid` moved to `utils/tags.ts` (fileEditor re-exports it) so the store does not import `fileEditor`.
- Known difference: `load()` keeps only files whose name is the hash of their own `path`. The old code could read such a file by computing the name from the tag path.
- Tests: `folderMetaStore.test.ts`, including a parity run against the old `fs` functions (removed in A5-02 together with them).
