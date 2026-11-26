# A1-03 Metadata types and JSON parsing (RC2)

## Goal

All note and folder metadata flows through named types. This is the largest single source of warnings (about 250 to 300), mostly inside `orchestrator.ts`.

## Cause

- `FileLeaf.fileMetadata()` returns `Promise<Record<string, any>>` (`FileLeaf.ts:168-170`) and parses with an untyped `JSON.parse` (174).
- `fileEditor.metadataReadAllFrontmatter` returns `any | null` (1429) and `metadataReadSpecificProperty` returns `any | undefined` (1466); both collapse to `any` (`no-redundant-type-constituents`).
- `TagNode.readMeta()` returns `Record<string, any>` (373) with an untyped `JSON.parse` (386 to 388).
- Interfaces `interfaces.ts:138, 335, 385` and `TreeRoot.ts:456` declare the same `Record<string, any>`.
- `Record<string, any>` payload parameters: `fileEditor.ts` 921, 978, 1020, 1569, 1612, 1657; `TagNode.updateMeta` (487); `getObsidianMetadataType(value: any)` (1154).
- Downstream: `existingData[key]`, `jsonObject[key]` and spreads at `fileEditor.ts` 1472, 1537 to 1546, 1576 to 1587, 1619 to 1631, 1664 to 1693; destructuring in `orchestrator.ts` 2476 to 2496 and 2828 to 2848; reads of `Pinned.pinned`, `SelfLegend.legend` at 4597 to 5124, 5969, 6485 to 6593.

## Steps

1. `FileLeaf.fileMetadata()` returns `Promise<FileMetadata>`. Parse with `parseJsonRecord` or keep the deep copy, but type the result. The `JSON.parse(JSON.stringify(...))` deep copy stays (it prevents holding Obsidian's internal object).
2. `metadataReadAllFrontmatter` returns `FolderMetadata | null`; `metadataReadSpecificProperty<K extends keyof FolderMetadata>` returns `FolderMetadata[K] | undefined` (or `JsonValue | undefined` for arbitrary keys).
3. `TagNode.readMeta()` returns `FolderMetadata`; `JSON.parse` result goes through `parseJsonRecord` and a shape guard.
4. `Record<string, any>` payloads become `MetaRecord` (or `Partial<FolderMetadata>` for folder updates). Change `ITagNode.updateMeta`, `IFileLeaf.fileMetadata`, `TagNode.updateMeta`, `TreeRoot.updateMeta`.
5. In the `append` and `merge` functions (`fileEditor.ts` 1657 to 1693) read `const cur = existingData[key]` as `JsonValue`, then `Array.isArray(cur) ? cur : [cur]`. The spreads become typed.
6. In `orchestrator.ts`, use `toStringList(fileMetadata[key])` instead of the repeated `Array.isArray` / `typeof === 'string'` branching (3286 to 3290 and about 10 copies). The behavior is identical; the repeated branches only collapse into one call.
7. `getObsidianMetadataType(value: unknown)` narrows with `typeof` and `Array.isArray`.
8. Run `tsc` after each file; fix compile errors by narrowing, not by casting.

## Acceptance

- `@typescript-eslint/no-unsafe-*` count in `orchestrator.ts` drops by more than half; zero in `fileEditor.ts`, `FileLeaf.ts`, `TagNode.ts`, `TreeRoot.ts` for these causes.
- `no-redundant-type-constituents` reports zero.
- `tsc` passes.

## Risks

- A guard that is stricter than the current code could drop data that the code used to tolerate (for example a metadata value of an unexpected type). Mitigation: `parseJsonRecord` returns `{}` only for non-object roots; it does not filter individual values.
- Folder JSON files written by older versions may have shapes not in `FolderMetadata`. Keep the index signature.

## Behavior change

None intended.

## Depends on

A1-01, A1-02.
