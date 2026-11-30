# A7-01 Tree build tests

## Goal

Pin how a vault with known notes becomes a tag tree.

## Fixture

A fake vault (`src/__tests__/helpers/fakeVault.ts`) with:

- Folders: root, `Projects`, `Excluded` (listed in `folderPathsToSkip`).
- Notes (markdown) with frontmatter tags in different forms: `tags: [a, a/b]`, `tags: a`, `tags: "#a/b/c"`, a note with no tags, a note with an empty `tags: []`, a note with a leading `#`, duplicates, an invalid tag.
- Non-markdown files (png, pdf) to confirm they are ignored by tag processing but still enter the file map today (`buildFilePathDictionary` creates a leaf for every file).
- A note in `Excluded`.
- `.TagNodeMeta` JSON files for an empty tag folder (until A5 replaces `fs`, tests need a temp directory or a mock of the store; after A5 use the in-memory store).

## Cases

1. `recomputeTree` creates root tags and nested nodes from tag paths; each note appears under every tag path it has.
2. Untagged notes go to `untaggedFiles`.
3. Notes in an excluded folder are skipped (and `\r\n` or trailing spaces in `folderPathsToSkip` behave as today: record the current behavior).
4. Non-markdown files: `processFile` skips them (returns when `getPath()` does not end with `.md`); record whether the file map contains them.
5. Empty tag folders from `.TagNodeMeta` appear as empty nodes (`populateEmptyTagFoldersFromMetadata`); an invalid hash file name is ignored.
6. `getSortedTree(true)` and `getSortedTree(false)` golden JSON: names, paths, `totalFileCount`, `emptyTagNodes`, `allTagNodeFolders`, `allFiles`, `untaggedFiles`.
7. `treeVersion` increments on `recomputeTree`; the cache is reused until invalidated.
8. `getNode(path)`, `getAllInstancesOfFile`, `fileLeafRetriever`, `fileLeafIndexUpdater` return what the code returns now.

## Steps

1. Build the helper with a plain-object definition of the vault and a fake `App` (`vault.getRoot`, `metadataCache.getFileCache`, `fileManager.processFrontMatter`).
2. Write each case; generate golden files on the first run and review them by hand.
3. Add a comment on each quirk: "current behavior".

## Acceptance

- All cases pass before A4 starts.
- The golden files are committed.

## Depends on

A0-05, A1-05.
