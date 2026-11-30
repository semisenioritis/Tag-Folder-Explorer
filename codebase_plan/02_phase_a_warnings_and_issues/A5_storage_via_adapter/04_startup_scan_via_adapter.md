# A5-04 Startup scan via adapter

## Goal

At startup, empty tag folders are restored from the metadata folder without `fs.readdirSync`, and the cache is filled once.

## Current behavior (`TreeRoot.populateEmptyTagFoldersFromMetadata`, about L994 to 1040, and `extractTagPathFromFilename`, about L1042 to 1090)

1. Build `<vault>/.TagNodeMeta` from `getBasePath()`.
2. If missing, return.
3. `readdirSync`; for each `.json` file: read it, parse it, take its `path` property (strip a leading `#`), compute the sha256 of that path, and accept it only if the file name (without extension) equals the hash. Otherwise treat as invalid and skip.
4. If the path has no node in the tree, create the node hierarchy (`createTagNodeHierarchy`).
5. Any error is caught and logged.

## Replacement

`FolderMetaStore.load()`:

1. `adapter.exists('.TagNodeMeta')`; if false, empty cache, done.
2. `const listed = await adapter.list('.TagNodeMeta')`; `listed.files` holds vault-relative paths.
3. For each `.json` path: `adapter.read(path)`, `parseJsonRecord`, derive `path` property, compute the hash (Web Crypto), compare with the file name, store `(tagPath, metadata)` in the cache. Run reads in parallel with a small concurrency limit (for example 16) to avoid flooding the adapter.
4. `TreeRoot.populateEmptyTagFoldersFromMetadata` becomes synchronous over `store.allPaths()`: for each path not in the tree, `createTagNodeHierarchy`.

## Where it runs

In `initializeTree` before `TreeRoot.create` (or inside `create` before the file pass), so the cache exists when the first `TagNode` asks for metadata. `load()` failure: log, continue with an empty cache, `Notice` once.

## Acceptance

- Vault with 100 metadata files: all load; invalid file names are skipped (test with a renamed file).
- Startup time does not regress noticeably with 1,000 notes and 100 folders (record the timing before and after).

## Behavior change

None intended.

## Depends on

A5-01.
## Result (done)
- The scan itself (`FolderMetaStore.load()`: exists, list, parallel reads with a limit of 16, hash check of each file name) was built in A5-01 and runs before the first tree build since A5-02 (`TreeRoot.create`). `populateEmptyTagFoldersFromMetadata` is synchronous over `store.allPaths()`.
- **Failure handling added here.** `load()` never throws. It returns false when the folder cannot be listed or a file cannot be read, and what was read stays available. `TreeRoot.create` then shows one notice (`MESSAGES.metadataLoadFailed`) and builds the tree without that metadata. A file that is skipped on purpose (wrong name, damaged JSON, no `path`) is not a failure.
- **Safety added with it.** `update` (add, append) refuses to write when a file with that name is on disk but was not loaded, so a failed or partial load can never replace a real file with a new one. A staged create already skipped existing files (A5-02). Both are tested, including a tree build on an adapter whose `list` fails.
- **Timing** (a vault of 1,000 notes and 100 tag folders, median of 7 runs, the fake vault over Node `fs`, so only a relative comparison):

| | Before A5 (`fs`, commit 2204dc0) | After A5-04 (adapter) |
|---|---|---|
| First build, 100 metadata files created | 121 ms | 63 ms |
| Second build, 100 metadata files read | 76 ms | 72 ms |

  The real Obsidian adapter adds its own cost per call, so check the start time on a large vault once (A5-05).
- Tests: `folderMetaStore.test.ts` (load results, never overwrite a file that was not loaded, `TreeRoot.create` with a failing adapter and the notice).
