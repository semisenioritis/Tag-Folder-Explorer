# B4-02 File operations

## Goal

Move the file-level operations into `operations/fileOps.ts` with tests.

## Operations and origin

| New function | Old method (orchestrator start line) | Physical edits | Virtual edits |
|---|---|---|---|
| `createFileInTagFolder` | 403 | create note in vault root (`createNewFile`), add tag property in YAML (`addTagToFileYaml`), create `FileLeaf` and map entry | add leaf to the tag node |
| `renameFile` | 629 | rename the vault file (`renameFile` helper), keep tags | update leaf name, path, index; every node showing the file |
| `removeFileFromFolder` | 944 | remove the tag (YAML) for that folder path; nested tag handling for children | remove leaf from the node; move to untagged if no tags remain; clear legend, pinned, and bookmark entries for that tag path through `AttributeService` |
| `hardDeleteFile` | 1282 | `fileManager.trashFile` (A4-01); remove tags | remove leaf from every node, untagged, and the map |
| `moveFileToFolder` | 1724 | replace the tag path in YAML (`replaceTagInFileYaml`), carry attributes (legend, pinned, bookmark owned and locked entries) | move leaf between nodes |
| `copyFileToFolder` | 1893 | add the destination tag in YAML | add leaf to the destination node |
| `updateFileDescription` | 2189 | write the description property (check its key) | none |
| `addFileToTagPath` (external drop) | see the old call from `TagExplorer.onItemDrop` | add tag in YAML | add leaf |

## Facts to carry

- `createFileInTagFolder` first creates the note at the vault root (`createNewFile(app, "", fileName)`) with `toSafeFileName`, then adds the tag. Keep, unless the owner wants new notes created inside a real folder.
- Names are checked with `checkFileName` (D-38, D-39), never cleaned. The check already sits in `createFileInTagFolder` and the rename prompt; keep it when the operations move.
- `createNewFile` uses `adapter.exists` in a loop to find a free name; replace with `vault.getAbstractFileByPath(normalizePath(...))` (cheaper, case-aware; part of this task).
- The three-phase order: if the physical edit fails, return `fail(...)` and leave the tree unchanged.
- Tag path handling: `checkIfTagIsValid`, leading `#` normalization via `normalizeTag`.
- Nested tags: removing a tag from a file may need to consider child tag paths (`removeFileFromFolder` has about 130 lines; read before moving).
- Lock quirk (D-17, kept by owner decision): carry the unused `prefixedSourcePath`/`lockedSourcePath` strings in `moveFileToFolder` into the new code unchanged. They are the start of a backend lock feature the UI will use later. Enforcing locking on move is a separate future change, added in one place here.
- Return values keep `newPath`, `file`.

## Steps

1. For each operation: read the old method fully, write the new function with the three phases, port the A7 tests or add them (fake notes and store).
2. Replace the manual lock and `try/catch` with `run`.
3. Replace each attribute call with `attributes.*` (B3).
4. Delete the old method when its callers (temporary adapter methods in `Orchestrator`) are redirected.

## Acceptance

- Operation tests pass: create, rename (updates every node), remove (clears attributes), hard delete (trashFile called), move (attributes carried), copy.
- Manual checklist file operations section passes.

## Depends on

B4-01.
