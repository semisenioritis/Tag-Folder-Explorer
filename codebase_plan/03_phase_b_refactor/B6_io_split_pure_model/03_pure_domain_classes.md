# B6-03 Pure domain classes

## Goal

`TreeRoot`, `TagNode`, and `FileLeaf` are plain TypeScript classes with no `obsidian`, `fs`, or Svelte dependencies, so they can be tested without any mock.

## Today

- `TagNode` constructor: `(name, path, parent, app, filePathToLeafMap)`; methods for metadata I/O (`createNewMeta`, `readMeta`, `updateMeta`, `deleteMeta`), `serializeTagNode`.
- `FileLeaf` constructor: `(name, path, app)`; holds a `TFile`; reads tags with `processFrontMatter`; reads body preview; reads timestamps.
- `TreeRoot`: holds `app`, settings; `static async create(app, settings)`; two-phase construction with `rootTagNode = null as unknown as ITagNode`; walks the vault; scans `.TagNodeMeta`; serializes.

## Target

```ts
// domain/FileLeaf.ts
export class FileLeaf {
	constructor(public name: string, public path: string, readonly stat: { ctime: number; mtime: number });
	tags: string[];                                  // tag paths, filled by the builder
	attributes: FileAttributeSnapshot;               // B2-02
}
// domain/TagNode.ts
export class TagNode {
	constructor(name: string, path: string, parent: TagNode | null);
	children: Map<string, TagNode>; files: Set<FileLeaf>;
	// no metadata I/O, no App
}
// domain/TreeRoot.ts
export class TreeRoot {
	constructor(excludedFolders: Iterable<string>);   // no App; no async create
	ensureNode(path: string): TagNode;                // B6-05
	getNode(path: string): TagNode | null;
	addFile(leaf: FileLeaf, tagPath: string): void;
	removeFile(...); moveSubtree(...); removeSubtree(path): boolean;  // bottom-up
	serialize(sortAscending: boolean): SerializedTreeData;
}
```

- `FileLeaf` keeps `getTFile()` only if some UI code needs the `TFile`; prefer a `path` lookup through `app.vault.getFileByPath(path)` at the edge (`io`). The domain object holds a path and stat, not the `TFile`.
- A separate `TreeBuilder` (in `app/` or `io/`, impure) walks `vault.getMarkdownFiles()`, reads tags through `NoteEditor`, reads folder metadata paths through the store, and feeds the pure `TreeRoot`. This removes `TreeRoot.create(app, settings)` and the nullable `rootTagNode`.
- Interfaces `IFileLeaf`, `ITagNode`, `ITreeRoot` are removed (B6-04) unless a second implementation or test double justifies one.
- `TreeRoot` keeps the file-path map and `fileLeafRetriever`, `fileLeafIndexUpdater`, `getAllInstancesOfFile` (used by the synchronizer), with proper names.
- Serialization cache and `treeVersion` live in `TreeRoot` (pure state); the `ChangeBus` version is separate (the UI uses the bus version).

## Steps

1. Introduce the pure classes beside the old ones (`domain/` folder), with unit tests ported from A7-01.
2. Write `TreeBuilder` and switch `createServices` to it.
3. Move the callers (operations, queries, synchronizer) to the pure classes.
4. Delete the old classes and the file-casing wrappers.
5. Check the name casing: `FileLeaf.ts`, `TagNode.ts`, `TreeRoot.ts` keep capitals (D-13).

## Acceptance

- Domain tests run with no mock of `obsidian` (the alias is not needed for `domain/`).
- `domain/` has no imports outside `types/` and `utils/`.
- Characterization tests (A7) pass unchanged against the new classes through the builder.

## Depends on

B6-01, B6-02, B6-04, B6-05.
