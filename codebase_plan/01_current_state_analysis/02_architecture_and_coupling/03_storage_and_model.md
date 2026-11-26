# Storage and model coupling

## Where Node `fs`, `path`, and `crypto` are used

| File | Lines | Use |
|---|---|---|
| `fileEditor.ts` | 2 to 3 (imports), 1274 (`require('crypto')`), 1276 to 1284 (`hashPath`), 1305, 1399, 1405, 1411, 1438, 1444, 1505, 1511, 1550, 1593, 1637, 1699 | Metadata path building (`metadataRecomputeName`), `existsSync`, `readFileSync`, `writeFileSync`, `renameSync`, `unlinkSync` for `.TagNodeMeta` JSON |
| `TagNode.ts` | 3, 6, 7 (imports); 202 to 234 (`createNewMeta`: existsSync, mkdirSync, writeFileSync); 341 to 358 (`getMetadataFilePath` with a nested `hashPath` and `getBasePath()`); 378 to 383 (`readMeta`); about 487 (`updateMeta`); 596 to 630 (`deleteMeta`: creates `.trash/TagNodeMetadata` and `renameSync`s the JSON into it) | Folder metadata I/O |
| `TreeRoot.ts` | 2 to 3, 7 to 8 (imports); 1001 to 1010 (`readdirSync` in `populateEmptyTagFoldersFromMetadata`); 1062 (`readFileSync`); 1074 (`require('crypto')`, unused variable); 1076 to 1083 (hash validation of file names) | Startup scan of `.TagNodeMeta` |

About 35 `fs` calls in total. Consequences:

- Desktop only (already declared).
- Sync tools and Obsidian's own file watcher do not see these files (dot-folder).
- Rename and delete are synchronous and blocking.
- `getBasePath()` is valid only on the desktop `FileSystemAdapter`; the code reads it three different ways: `(adapter as any).getBasePath()` (`TagNode.ts:348`), `(adapter as FileSystemAdapter).getBasePath()` (`TagNode.ts:609`, `TreeRoot.ts:1001`), and `(app.vault.adapter as any).basePath` (`fileEditor.ts:1268`).

## Duplicated helpers

- `hashPath` (SHA-256 hex of the tag path) is defined four times: `fileEditor.ts:1276`, `TagNode.ts:351`, `TreeRoot.ts:1076`, plus a `require('crypto')` at `fileEditor.ts:1274` and `TreeRoot.ts:1074`.
- Vault base path is obtained in three different ways (above).
- Filename sanitisation: the regex `/[\[\]#^|\\\/:\?]/g` appears at `fileEditor.ts:23` and `fileEditor.ts:108`, and `toSafeFileName` at `orchestrator.ts:6903` (regex at 6906) is a third copy. `toHashtagSafe` (6889) is related.
- Tree insertion by tag path (split on `/`, walk, create missing nodes) appears in `syncExternalFileCreation` (about L125 to 145), `syncExternalFileModify` (about L290 to 310), `TreeRoot.addFileToTagPath`, and `TreeRoot.createTagNodeHierarchy`.

## `fileEditor.ts` has two systems

- Part 1 (lines 13 to 1107): note editing. Frontmatter via `processFrontMatter`; body tags via `metadataCache` offsets and `vault.process`.
- Part 2 (lines 1259 to 1706): the hashed-JSON folder metadata store.
- The `metadataRecomputeName` function name is misleading: it returns an absolute path.
- Commented-out code blocks (for example the `metadataCreateSpecificEmptyFrontmatter` block around L1334 to 1346).
- Fragile functions, each carrying a warning comment (about L235 to 236, 427 to 428, 491 to 492, 644 to 645, 717 to 718, 819 to 820): `extractAllTagsFromFileBody`, `removeTagFromFileBody`, `removeTagFromFile`, `replaceTagInFileBody`, `replaceTagInFile`, `convertBodyTagsToYaml`. `shiftTagsFromBodyToMetadata` (756) is used by the command in `main.ts`.
- Many read helpers use `processFrontMatter` for reading: `readAllFileYaml` (146 to 170), `readSpecificYamlSection` (172), `extractAllTagsFromYaml` (198), `hasFrontMatter` (76 to 90), and `FileLeaf.fileMetadata` (171).
- Possibly unused exports (to verify with `knip` or `ts-prune`): `createTagsFrontMatter` (its only call is commented out at `orchestrator.ts` 435 to 438), `hasFrontMatter`, `readSpecificYamlSection`, `hasTag`, `hasTagAnywhere`, `deleteAllYaml`, `deleteSpecificYaml`, `addNewMetadataSection`, `appendMetadataSection`, `normalizeFrontmatter`, `metadataReadSpecificProperty`, `metadataRemoveAllMetadata`, `metadataRemoveSpecificProperty`, `metadataAppendToProperty`.
- Private API use: `app.metadataTypeManager?.properties` behind `@ts-ignore` at `fileEditor.ts:927` and `983`.
- Return conventions differ: booleans, `{ success, file }`, `null`/`undefined`, and "consider it a success" for a missing file (L1508, L1596).

## `TreeRoot` and `TagNode` issues

- `TreeRoot.create` and `recomputeTree` walk the vault twice (a `FileLeaf` for every file, then again per note). `vault.getMarkdownFiles()` would do it in one pass.
- `excludedFolders` is built from a newline split of the settings text without trimming (`TreeRoot.ts` about L670), so Windows `\r\n` line endings or trailing spaces break the match.
- Changing settings does not trigger `recomputeTree` (no call found from `saveSettings`; unconfirmed).
- `TreeRoot.serializeTree` (1157 to 1214) uses `any[]`, `Set<any>`, `Map<string, any>` and returns `any` from `serializeNode`.
- Useless assignments flagged by lint: `TreeRoot.ts:591, 735, 933, 1122`.
- `TagNode` implements `ITagNode` with the `fs` metadata methods (`createNewMeta`, `readMeta`, `updateMeta`, `deleteMeta`); it imports `TFile`, `TFolder`, and `FileLeaf` unused.
- `delChildNode` (TreeRoot) carries a "very dangerous function" comment: deleting a node in the middle of a tree loses references to its children; only the orchestrator should call it and only from the lowest leaf.
- `FileLeaf.retrieveAllTagPaths` has a comment: only the YAML part is used; the body-tag part is deprecated.
- `FileLeaf.readInitial` has an unused `metadata` variable (L222) and reads with `vault.cachedRead` (correct).

## Rollback register (unfinished feature)

- `Orchestrator.writeToRollbackRegister` (L61 to 86) writes to `.obsidian/plugins/Tag-Folder-Explorer/rollback-register.ndjson`: wrong case compared with the manifest id `tag-folder-explorer`, hard-coded `.obsidian`, the plugin folder is not created, `adapter.append` can interleave under concurrent calls. No caller exists.
- Sample data: `src/sampleRollbackRegister.json` (271 lines) and `.ndjson` (348 lines, pretty-printed, so not valid NDJSON). Neither is imported.
- Design (from the owner): keep a complete track of all actions performed through the tag UI to provide undo and redo, with batches defined by the `owner` concept.
