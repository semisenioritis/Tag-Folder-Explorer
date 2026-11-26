# A1-05 `serializeTree` typing (RC4)

## Goal

Type the tree serializer so the recursive `serializeNode`, the sorts, and the aggregate collections are checked. Clears about 25 findings (`TreeRoot.ts` 1159 to 1211).

## Cause

`TreeRoot.ts:1157` onward: `emptyTagNodes: any[]` (1159), `allTagNodeFoldersSet: Set<any>` (1161), `allFiles: Map<string, any>` (1162), `serializeNode = (node: ITagNode): any` (1164). `serializedChildren` becomes `any[]`, so `child.totalFileCount` (1169, in a `reduce`), `a.name.localeCompare` (1175) and the sorts at 1198, 1209, 1210, 1211 are unsafe.

## Steps

1. Read `ISerializedTagNode` and `SerializedTreeData` in `interfaces.ts` (716 and the `SerializedTreeData` definition). The serializer returns objects with `name`, `path`, `children`, `parentPath`, `files` (`{ name, path }`), `totalFileCount`. `ISerializedTagNode` (716) has `name, path, parent, children, files` and is used by `TagNode.serializeTagNode`; it does not have `totalFileCount` or `parentPath` in the same shape. Define a dedicated `SerializedTagFolder` view-model (or extend the existing type) to match what `serializeNode` returns, and use it.
2. Type: `emptyTagNodes: SerializedTagFolder[]`, `allTagNodeFoldersSet: Set<SerializedTagFolder>`, `allFiles: Map<string, SerializedFile>`, `serializeNode = (node: ITagNode): SerializedTagFolder`.
3. The comparator is repeated six times (`sortFlag ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)`). Add a typed helper `byName(sortFlag)`; this is a small deduplication that does not change behavior.
4. The function must still return `SerializedTreeData`; make `tsc` verify that.

## Acceptance

- Zero lint findings in `TreeRoot.ts` 1157 to 1214.
- A characterization test in A7 compares the serialized output of a sample tree before and after (golden JSON).

## Risks

- Changing property optionality (for example `tagpath` exists only on untagged file entries). Keep the optional field.

## Behavior change

None.

## Depends on

A1-01.
