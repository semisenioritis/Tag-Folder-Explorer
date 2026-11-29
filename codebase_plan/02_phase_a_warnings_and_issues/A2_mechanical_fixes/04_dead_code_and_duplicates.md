# A2-04 Dead code and duplicates

## Goal

Delete code that nothing uses and collapse the three trivial duplicated helpers, without moving files.

## Delete

| Item | Location | Evidence |
|---|---|---|
| `writeToRollbackRegister` | `orchestrator.ts:61-86` | Zero callers (grep over `src` and `svelte-components`); wrong-case path; `.obsidian` hard-coded. The sample register files were moved to `docs/rollback-design/` in A0-04 and the design is documented in A6-06 |
| `handleCreateTest`, `handleRenameTest`, `handleModifyTest`, `handleDeleteTest` | `eventlistener.ts` about 125 to 195 | Unused debug handlers; also remove the roughly 25 blank lines before them |
| Commented-out code blocks | `main.ts` (`ExplorerView` L50 to 110, `activateView` about L345, the block in `getTreeVersion` L395 to 405, stray comment at L14 to 18); `fileEditor.ts` (L1312 to 1376: three commented-out functions with their doc comments; L991 to 994); `TagNode.ts` and `TreeRoot.ts` (commented `FileLeaf` construction at TagNode L165, TreeRoot L403 and L876); `windows.ts` L9 to 16; `settings.ts` L47, L97; `modelInterface.ts` L55 to 81; `orchestrator.ts` (commented `createTagsFrontMatter` call at 435 to 438, pseudocode blocks in the sync handlers about L110 to 130, 180 to 200, 245 to 262); Svelte files (commented `console.log` blocks, `// let currentPath = writable("")`) | Never revived; git history keeps them. The pseudocode blocks in the sync handlers describe the algorithm; keep a short summary in the function doc comment (and test it in A7) before deleting |
| Redefined view-type constant | `windows.ts:44` (and `main.ts:38`) | Export one constant from a `constants.ts` and import it in both |
| Stray debug strings | `orchestrator.ts:5882, 6640`, `TagTreeView.svelte:215` | Removed with the logging task (A2-05) |
| `TagNode.ts` and `TreeRoot.ts` duplicate `obsidian` import lines | `TagNode.ts:1-2`, `TreeRoot.ts:1-2` | Merge |
| Unused Svelte imports | `TagExplorer.svelte:2` (`writable`), `TagTreeView.svelte:4, 7` (duplicate imports from `../windows`) | Remove or merge |

## Collapse (single copy each)

| Duplicate | Locations | New home |
|---|---|---|
| `hashPath` (SHA-256 hex of a tag path) | `fileEditor.ts:1276`, `TagNode.ts:350`, `TreeRoot.ts:1076` (and `require('crypto')` at 1274 and 1074; the one at 1074 is deleted in A2-01 E8) | `utils/hash.ts` exporting one `hashTagPath(path)`; temporarily still synchronous with `createHash` from `crypto`. A5 replaces the body with Web Crypto and makes the function async (or keeps a sync fallback: see A5-01) |
| Vault base path | `TagNode.ts:348, 609`, `TreeRoot.ts:1001`, `fileEditor.ts:1268` (the last one reads the `.basePath` property, the others call `getBasePath()`) | `getVaultBasePath(app)` from the A1-06 shim |
| Filename sanitiser | `fileEditor.ts:23, 108`, `orchestrator.ts:6903` (`toSafeFileName`) | `utils/fileNames.ts`, `sanitizeFileName`. `toHashtagSafe` (6889) moves to the same module without behavior change |
| Tag path normalization (strip leading `#`) | many places (`tag.startsWith('#') ? tag.slice(1) : tag`) | `normalizeTag(tag)` in `utils/tags.ts` |

## Steps

1. Delete in the order above; build and lint after each group.
2. For each commented block, check it does not hold the only description of an algorithm; move such a description into the doc comment of the function.
3. Add the helper modules with unit tests (path hash equals the hash of the existing files; the sanitiser removes the same set of characters).
4. Replace the duplicates with calls to the helpers.

## Acceptance

- `grep` finds one `hashPath`, one sanitiser, one base-path expression.
- The hash of a sample tag path equals the file name of an existing `.TagNodeMeta/<hash>.json` in a test vault (proves existing data still loads).
- `npm run build` passes and the plugin loads.

## Risks

- Deleting a "dead" function that the Svelte side calls by name. Mitigation: search `src/svelte-components` and `src/*.ts` for each name before deleting.

## Depends on

A1-06, A2-01.

## Later change
`sanitizeFileName` and `toHashtagSafe` were collapsed here and removed again in the A3-04 follow-up: names are now checked, never cleaned (D-38, D-39). `utils/fileNames.ts` no longer exists. The hash, tag and constant helpers stay.
