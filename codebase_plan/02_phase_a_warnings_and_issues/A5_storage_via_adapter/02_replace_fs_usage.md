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
## Result (done)
- **No `fs`, `path` or `crypto` import is left in `src/`.** The bundle has no `require` of them. The lint config has a `no-restricted-imports` rule for `fs`, `path`, `crypto`, `electron` (and `node:` forms) in `src/`.
- `fileEditor.ts`: the whole JSON metadata part (`metadata*` functions) is deleted, not wrapped. The orchestrator calls the store: `this.store.get`, `add`, `replace`, `rename` (the store is `treeRoot.getStore()`). The synchronous hash `hashTagPath` and `getVaultBasePath` are gone.
- `TreeRoot.create(app, settings, store?)` builds and loads the store from `app.vault.adapter` when none is passed (what `main.ts` does). `TagNode` takes the store instead of `App`. `populateEmptyTagFoldersFromMetadata` reads `store.allPaths()`. `recomputeTree` waits for the background writes before it returns.
- **Constructors and `removeChildNode` cannot wait**, so the store has two staged calls: `createStaged` (entry in memory at once, file written in the background, entry dropped again if the write fails or a file with that name exists) and `removeStaged` (entry gone at once, file moved to `.trash/TagNodeMetadata` in the background). `whenIdle()` waits. Decision D-55 (default).
- `TagNode.updateMeta` is now async (`Promise<boolean>`); the 19 callers in the orchestrator await it. The 29 direct property writes and 2 renames in the orchestrator await the store.
- Behavior difference: a tag node whose path starts with `#` used to write `hash("#a")`; the store drops the `#` in one place (the same file as the readers always used). A tag node never has a `#` in practice.
- Tests: the old-function tests were ported to the store (`folderMetadataFile.test.ts` removed, its cases are in `folderMetaStore.test.ts`; `folderModified.test.ts`, `pathHashParsing.test.ts`, `sharedHelpers.test.ts` use the store). The fake vault's adapter reads and writes its temp directory. A test that edits a folder file by hand must call `store.load()` afterwards, because the store answers from memory.
