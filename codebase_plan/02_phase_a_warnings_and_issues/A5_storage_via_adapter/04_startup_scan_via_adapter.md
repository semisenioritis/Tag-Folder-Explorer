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
