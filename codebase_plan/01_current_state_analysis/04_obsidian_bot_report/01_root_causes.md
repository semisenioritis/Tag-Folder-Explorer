# Root causes of the type-safety warnings

Almost all of the 697 warnings come from a few untyped sources. Estimates are from sampling; the full local run confirmed the per-rule totals.

| # | Root cause | Where | Rules | Est. cleared |
|---|---|---|---|---|
| RC1 | `processFrontMatter` callback parameter is `any` (Obsidian's own typing: `fn: (frontmatter: any) => void`) | `fileEditor.ts` (about 20 blocks), `FileLeaf.ts:142-174`, `orchestrator.ts` (6 callbacks, e.g. 4325 to 4345) | member-access, assignment, call, argument | 90 to 110 |
| RC2 | `Record<string, any>` and `any \| null` returns for note and folder metadata, plus untyped `JSON.parse` | `FileLeaf.fileMetadata()` (168), `fileEditor.metadataReadAllFrontmatter` (1429), `metadataReadSpecificProperty` (1466), `TagNode.readMeta/updateMeta` (373, 487), `interfaces.ts:138,335,385` | all unsafe-*, explicit-any, "any overrides union" (1429, 1466) | 250 to 300, mostly in `orchestrator.ts` |
| RC3 | `error?: any` in every result type | 47 signatures in `orchestrator.ts`, 55 in `controllerInterface.ts` | no-explicit-any | about 105 |
| RC4 | Untyped `serializeTree` (`any[]`, `Set<any>`, `Map<string, any>`, `any` return) | `TreeRoot.ts:1159-1211` | unsafe member-access, call, return | about 25 |
| RC5 | Untyped private Obsidian APIs: adapter `as any`, `window.app`, `metadataTypeManager` (`@ts-ignore` x2), file-explorer `revealInFolder` | `TagNode.ts:348`, `fileEditor.ts:928,984,1268`, `windows.ts:6`, `orchestrator.ts:7291-7295` | unsafe-*, explicit-any | about 15 |
| RC6 | Svelte component imported as `any` (no `*.svelte` module declaration) | `main.ts:129,137-139,220,221` | unsafe-call, member-access | about 8 |
| RC7 | `setState(state: any, result: any)` | `main.ts:146-154` | explicit-any, unsafe-argument | about 8 |
| RC8 | Clipboard payload `JSON.parse` into `let toPaste: any` | `orchestrator.ts:3092-3219` | unsafe-* | about 25 |
| RC9 | `require('crypto')` | `TreeRoot.ts:1074`, `fileEditor.ts:1274` | no-require-imports, unsafe-call | 3 to 10 |
| RC10 | Duplicate attribute methods (legend, pinned, bookmark) | `orchestrator.ts` 3254 to 6626 | amplifies RC1 to RC3 about 40 times | most orchestrator warnings vanish if collapsed |

Typing FileLeaf and fileEditor reads (RC2) and the result envelope (RC3) clears the bulk. The 40-method collapse (RC10) is not needed to silence lint, but it removes the duplication that created the warnings.

## RC1 in detail: `processFrontMatter` callback parameter

- Obsidian types the callback as `(frontmatter: any) => void`. Every member access, assignment, and call on it trips the unsafe-* rules.
- Affected `FileLeaf.ts` lines: 142 to 146 (`frontmatter.tags`, `.map(cleanTag)`, `push(...)`, in `retrieveAllTagPaths` 128 to 152), 174 (`JSON.parse(JSON.stringify(frontmatter))`).
- Affected `fileEditor.ts` lines: 56, 58 (`frontmatter.tags`); 149 to 155 (the `rest` spread and `JSON.parse`); 176 to 181 (`value = frontmatter[key]`); 208 to 212; 389 to 405 (`let tags = frontmatter.tags`, `delete frontmatter.tags`); 551 to 568 (the `.some((t: string)` callback and `.push`); 610 to 623; 783 to 798; 870 to 872 (`Object.keys` and `delete frontmatter[key]`); 900; 921 to 955; 988 to 998; 1020 to 1049 (`existingValue` is `any`); 1075 to 1091 (`let tags = frontmatter.tags`).
- Fix: `type Frontmatter = Record<string, unknown>` in `src/types`; annotate each callback `(fm: Frontmatter) => {...}` (annotating an `any` parameter is allowed). Add one helper `getTags(fm): string[]` using `Array.isArray` and `typeof === 'string'` and reuse it at 208, 389, 551, 610, 783, 1075. Replace `.some((t: string)` and `.map((t: string)` with `.filter((t): t is string => typeof t === 'string')` before mapping.
- Task: [A1-02](../../02_phase_a_warnings_and_issues/A1_shared_types/02_processfrontmatter_callbacks.md).

## RC2 in detail: untyped metadata

- Declarations of `Record<string, any>`: `interfaces.ts:138` (`fileMetadata`), 335 (`readMeta`), 385 (`updateMeta`); `FileLeaf.ts:168` (signature) and 170 (`let metadataData`); `TagNode.ts:373` (`readMeta`), 487 (`updateMeta`); `TreeRoot.ts:456` (`updateMeta: (payload: Record<string, any>) => false`); `fileEditor.ts:149, 151, 176 (Promise<any>), 178 (let value: any), 921, 978, 1020, 1569, 1612, 1657` and 1154 (`getObsidianMetadataType(value: any)`).
- Untyped `JSON.parse` results: `FileLeaf.ts:174`, `TagNode.ts:386` (assignment) and 388 (`return metadata`, unsafe-return), `fileEditor.ts:155` and 1447; line 1448 returns the `any` from `metadataReadAllFrontmatter`.
- Downstream: `existingData[key]` and `jsonObject[key]` at `fileEditor.ts:1546, 1584 to 1587, 1628 to 1631, 1672 to 1693` (unsafe because `metadataReadAllFrontmatter` returns `any | null`); 1676 to 1693 are the unsafe-argument spreads.
- `fileEditor.ts:1429` and `1466` report "`any` overrides all other types in this union" (`): any | null{` and `): any | undefined {`).
- `FileLeaf.fileMetadata()` is the source of about 150 to 180 warnings in `orchestrator.ts` clusters 3287 to 4219. The shape is always `string | string[]`. `metadataReadAllFrontmatter` is the source of about 120 to 150 (folder pinned, bookmark, legend clusters at 2476 to 2496, 4597 to 5124, 6536 to 6593, 5969).
- Fix: `JsonValue`, `MetaRecord`, `FolderMetadata`, `FileMetadata`, `parseJsonRecord(text)`, `toStringList(v)`. Change `metadataReadAllFrontmatter` to return `FolderMetadata | null` and `metadataReadSpecificProperty` to return a typed value.
- Task: [A1-03](../../02_phase_a_warnings_and_issues/A1_shared_types/03_metadata_types_and_json.md).

## RC3 in detail: the result envelope

Counts by exact text in `orchestrator.ts` (115 lines with `any`):

| Text | Count |
|---|---|
| `): Promise<{ success: boolean; error?: any }>` | 47 |
| `{ success; newPath?; error?: any }` and `file?` | 5 + 1 |
| `const updateContent: Record<string, any> = {}` | 26 |
| `const jsonObject: Record<string, any> = {}` | 12 |
| `const fileUpdateContent: Record<string, any> = {}` | 10 |
| `jsonObject: Record<string, any>` parameter (e.g. 62) | 4 |
| `propertiesToCopy: Record<string, any>` (2481 and one more) | 2 |
| Bare `error?: any` | 1 |
| Genuine one-offs | 3 |

The three one-offs: `(mainTagNode as any).parent = ...` at 1669, `let toPaste: any = null` at 3092 (assigned from `JSON.parse` at 3099), `leaves[0].view as any` at 7291.

`controllerInterface.ts` has 57 lines with `any`: 44 are `): Promise<{ success: boolean; error?: any }>`, 5 are `newPath?; error?: any`, 1 is `file?: TFile; error?: any`, 1 is `nodePath?; error?: any`, 4 are `jsonObject: Record<string, any>`, 1 is a bare `error?: any`, 1 is a doc comment. The envelope fix is the sole cause there.

`catch (error)` values are `unknown` under `useUnknownInCatchVariables`; the warnings arise because they are placed into `any`-typed fields.

Fix: one `type Result<T = {}> = ({ success: true } & T) | { success: false; error: unknown }` (or `error?: string` with normalisation in the `catch`).

Task: [A1-04](../../02_phase_a_warnings_and_issues/A1_shared_types/04_result_envelope.md).

## RC4 in detail: `serializeTree`

- Causes at `TreeRoot.ts`: 1159 `emptyTagNodes: any[]`; 1161 `Set<any>`; 1162 `Map<string, any>`; 1164 `serializeNode = (node: ITagNode): any`.
- Effect: `serializedChildren` is `any[]`, so `child.totalFileCount` (1169, in the `reduce`), `a.name.localeCompare` (1175), and the sorts at 1198, 1209 to 1211 are unsafe member-access, call, return.
- Fix: return type `ISerializedTagNode` (check its fields cover `name`, `path`, `children`, `parentPath`, `files`, `totalFileCount`); type `emptyTagNodes: ISerializedTagNode[]`, `allTagNodeFoldersSet: Set<ISerializedTagNode>`, `allFiles: Map<string, { name: string; path: string; tagpath?: string }>`. The function already returns `SerializedTreeData`, so the file entries must match that type.
- Task: [A1-05](../../02_phase_a_warnings_and_issues/A1_shared_types/05_serialize_tree_typing.md).

## RC5 in detail: private APIs

- `TagNode.ts:348`: `(this.app.vault.adapter as any).getBasePath() || ''` is `any` calling `any`; `path.join(vaultPath, ...)` at 358 is an unsafe argument.
- `fileEditor.ts:1268`: `(app.vault.adapter as any).basePath`, flows into `path.join` at 1284.
- `windows.ts:6`: `(window as any).app as App`.
- `fileEditor.ts:928` and `984`: `app.metadataTypeManager?.properties` behind `@ts-ignore` (927, 983); line 944 (`properties[key].widget`) is unsafe because of it. The `properties` variable at 984 is unused.
- `orchestrator.ts:7291 to 7295`: `leaves[0].view as any` then `explorer.revealInFolder(tFile)`.
- Fix: `adapter instanceof FileSystemAdapter ? adapter.getBasePath() : ''`; declare a minimal interface for `metadataTypeManager` (`{ properties?: Record<string, { widget?: string }> }`) and read it via `(app as App & { metadataTypeManager?: MetadataTypeManager })`; pass the `App` into `windows.ts` helpers instead of reading `window.app`; declare `{ revealInFolder?(file: TFile): void }` and guard with `typeof explorer.revealInFolder === 'function'` (alternative: the supported command `file-explorer:reveal-active-file`).
- Task: [A1-06](../../02_phase_a_warnings_and_issues/A1_shared_types/06_private_api_shims.md).

## RC6 and RC7 in detail: Svelte handle and `setState`

- `component: ReturnType<typeof TagExplorer> | undefined` (`main.ts:102`). The ESLint TS parser cannot resolve `.svelte` imports without an ambient declaration; none exists, so calls at `main.ts:129` (`getNavigationState?.()`), 220, 221 are unsafe-call and member-access; `navigationState.currentPath/backPaths` (137 to 139) follow.
- Fix: `src/svelte.d.ts` with `declare module '*.svelte' { import type { Component } from 'svelte'; const c: Component<...>; export default c }`, or define `interface TagExplorerApi { updateTreeData(d: unknown, v: number): void; refreshCurrentNode(): void; getNavigationState(): NavState }`; give `getNavigationState` an explicit return type in the Svelte file.
- `setState(state: any, result: any)` (`main.ts:146`): lines 149 to 151 (`state.currentPath`, `backPaths`, `forwardPaths`) are unsafe member-access; line 154 passes both to `super.setState` (unsafe-argument). Fix: `setState(state: unknown, result: ViewStateResult)` with a type guard `isNavState`.
- Task: [A1-07](../../02_phase_a_warnings_and_issues/A1_shared_types/07_svelte_declaration_and_setstate.md).

## RC8 in detail: clipboard payload

`let toPaste: any = null` (3092), assigned from `JSON.parse` (3099). Everything read from `toPaste.mode/.files/.folders` (3099 to 3219) is unsafe. One `ClipboardPayload` interface and a type guard clear about 20 to 30 warnings and also protect against malformed clipboard content.

Task: [A1-08](../../02_phase_a_warnings_and_issues/A1_shared_types/08_clipboard_payload_typing.md).

## RC9: `require('crypto')`

- `TreeRoot.ts:1074`: `const crypto = require('crypto');` is unused (line 1078 uses the top-level `import { createHash }`). Delete.
- `fileEditor.ts:1274`: `const crypto = require('crypto');` is used at 1277. Replace with an import. Both disappear when hashing moves to Web Crypto in A5.
- Task: [A2-02](../../02_phase_a_warnings_and_issues/A2_mechanical_fixes/02_lint_rule_fixes.md).

## Fix priority by edit count

1. `types.ts` with `Frontmatter` and `MetaRecord`, retype `processFrontMatter` callbacks and `Record<string, any>` signatures (45 to 55 reports in `fileEditor`/`FileLeaf` alone, many more downstream).
2. Type `serializeTree` (about 20).
3. `FileSystemAdapter` guard, `window.app` declaration, `metadataTypeManager` interface (about 7).
4. `setState` and the Svelte module declaration (about 10).
5. Remove `require` calls, unused imports and locals; fix `hasOwnProperty` and regex escapes.
