# A5-02 Replace `fs` usage per file

## Goal

Every `fs`, `path`, and `crypto` call in `src/` goes through `FolderMetaStore` and the adapter.

## Inventory and replacement

| File | Uses | Replacement |
|---|---|---|
| `fileEditor.ts` part 2 (L1259 to 1706) | `metadataRecomputeName`, `checkIfMetadataFileExists` (`existsSync`), `metadataReadAllFrontmatter` (`readFileSync`), `metadataReadSpecificProperty`, `metadataRemoveAllMetadata` (`unlinkSync`), `metadataRemoveSpecificProperty`, `metadataAddNewProperty`, `metadataReplaceExistingProperty`, `metadataAppendToProperty` (`writeFileSync`), `metadataRecomputeName` | Thin wrappers over `FolderMetaStore` for now (same names, so callers do not change in A5); B6 removes the wrappers and callers use the store directly |
| `TagNode.ts` | `getMetadataFilePath`, `createNewMeta`, `readMeta`, `updateMeta`, `deleteMeta` | `TagNode` receives a `FolderMetaStore` (constructor parameter instead of `App`) and delegates; `getMetadataFilePath` is removed (private) |
| `TreeRoot.ts` | `populateEmptyTagFoldersFromMetadata`, `extractTagPathFromFilename`, `createHash`, `require('crypto')`, `path.join`, `path.parse` | Uses `store.allPaths()`; the integrity check moves into `store.load()` |
| `esbuild.config.mjs` external list | `builtinModules` | Stays (harmless); the plugin no longer imports them |

## Steps

1. Implement the store (A5-01), constructed in `initializeTree` and passed to `TreeRoot.create`, `TagNode` constructor chain, and the orchestrator (through `fileEditor` wrappers for now).
2. Replace in this order, building and running tests after each step: (1) `fileEditor` metadata functions, (2) `TagNode`, (3) `TreeRoot`.
3. `TagNode` is constructed in several places (`TreeRoot.createTagNodeHierarchy`, `addFileToTagPath`, `addChildNode`, and the orchestrator). The constructor takes `(name, path, parent, app, filePathToLeafMap)` today; add the store as an argument and thread it from `TreeRoot` (which holds it). Keep the parameter order stable to limit edits; B6 reshapes it.
4. Remove imports of `fs`, `path`, `crypto`, `FileSystemAdapter` (where only used for `getBasePath`).
5. Add a lint check: `no-restricted-imports` for `fs`, `path`, `crypto`, `node:*` in `src/` (outside tests), in `eslint.config.mjs`.
6. Run the characterization tests (A7) and fix any difference.

## Acceptance

- `grep -R "from 'fs'\|from 'path'\|from 'crypto'\|require(" src` returns nothing.
- All A7 tests pass with the in-memory adapter.
- The plugin works in a test vault with existing metadata.

## Risks

- The synchronous callers: `TagNode.readMeta()` is called synchronously today. With the cache, `get()` stays synchronous. `updateMeta` and `createNewMeta` and `deleteMeta` become async; their callers (the orchestrator) are already async; update call sites and `await` them (a ripple documented in A5-05).

## Depends on

A5-01.
