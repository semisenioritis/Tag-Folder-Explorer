# B6-05 `ensureNode` and single-pass build

## Goal

One function creates nodes along a tag path, and the tree is built in one pass over markdown files.

## Duplicates to remove

The loop "split on `/`, filter empty segments, walk from the root, create missing children" appears in:

- `syncExternalFileCreation` (about L125 to 145) and `syncExternalFileModify` (about L290 to 310) in the old orchestrator.
- `TreeRoot.addFileToTagPath`.
- `TreeRoot.createTagNodeHierarchy` (about L1090 to 1150).

All become `treeRoot.ensureNode(path): TagNode` (creates and returns the node; idempotent), plus `addFile(leaf, tagPath)` calling it.

## Single-pass build

Today:
1. `buildFilePathDictionary` creates a `FileLeaf` for every file of every type.
2. `processVaultFolder` walks the vault again, awaiting tags per note.

Target `TreeBuilder.build()`:
1. `const files = vault.getMarkdownFiles()` filtered by excluded folders.
2. For each file: create the `FileLeaf`, read tags (cached read with fresh fallback, A4-02), add to nodes or to untagged.
3. `store.allPaths()`: `ensureNode` for each folder-metadata path (empty tag folders).
4. Return the pure `TreeRoot`.

Decision to verify: does the UI need `FileLeaf`s for non-markdown files (images, PDFs)? Today `buildFilePathDictionary` creates them but `processFile` skips non-`.md`. Check whether any UI path lists non-markdown files (`allFiles` in the serialized tree is built only from tagged and untagged markdown leaves). If nothing shows them, drop them.

## Steps

1. Add `ensureNode` with tests: creates intermediate nodes, idempotent, ignores empty segments, handles a leading `#` or slash.
2. Replace the four loops.
3. Write `TreeBuilder`; compare its output with the old build on the A7 fixtures (golden JSON must match).
4. Measure the startup time before and after on a large synthetic vault (for example 5,000 notes).

## Acceptance

- One implementation of the node walk (`grep` finds one).
- Golden tree output identical to A7-01.
- Startup walks the vault once.

## Depends on

B6-03, A7-01.
