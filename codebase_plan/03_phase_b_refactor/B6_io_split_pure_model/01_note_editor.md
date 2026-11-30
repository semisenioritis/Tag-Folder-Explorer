# B6-01 `noteEditor`

## Goal

One module owns every read and write of a note's YAML properties, behind an interface so the domain and operations can be tested with a fake.

## Interface (`io/noteEditor.ts`)

```ts
export interface NoteEditor {
	readTagsFresh(file: TFile): Promise<string[]>;             // vault.read + getFrontMatterInfo + parseYaml
	readTagsCached(file: TFile): string[] | null;               // metadataCache
	readFrontmatterFresh(file: TFile): Promise<Frontmatter>;
	addTag(ctx, file: TFile, tag: string): Promise<Result>;
	removeTag(ctx, file: TFile, tag: string): Promise<Result>;
	replaceTag(ctx, file: TFile, oldTag: string, newTag: string): Promise<Result>;
	updateProperties(ctx, file: TFile, mutate: (fm: Frontmatter) => void): Promise<Result>;   // the one processFrontMatter entry point, journal aware
	createNote(ctx, folderPath: string, name: string): Promise<Result<{ file: TFile }>>;
	renameNote(ctx, file: TFile, newName: string): Promise<Result<{ newPath: string }>>;
	trashNote(ctx, file: TFile): Promise<Result>;               // fileManager.trashFile
}
```

## What moves from `fileEditor.ts` (part 1)

`createNewFile`, `renameFile`, `addTagToFileYaml`, `removeTagFromFileYaml`, `replaceTagInFileYaml`, `readAllFileYaml`, `readSpecificYamlSection`, `extractAllTagsFromYaml`, `readAllTagsFromFile`, `hasTag`, `deleteAllYaml`, `deleteSpecificYaml`, `addNewMetadataSection`, `replaceMetadataSection`, `appendMetadataSection`, `normalizeFrontmatter`, `getObsidianMetadataType`, `areMetadataTypesCompatible`, `checkIfTagIsValid` (to `utils/tags.ts`), `shiftTagsFromBodyToMetadata` (per A4-09 decision). Verify usage first (`knip`); delete unused exports instead of moving them.

## What does not move

The body-tag slicing functions (deleted in A4-09). `checkIfTagIsValid` moves to `utils/tags.ts` (pure).

## Behavior kept

- Reads after writes are fresh (A4-02).
- `processFrontMatter` for writes; the write callbacks typed (A1-02).
- Type compatibility check against existing property types (`metadataTypeManager` shim, A1-06) in `addNewMetadataSection` (the code returns `false` from inside the callback when the types mismatch; the function still returns `true`: a latent bug: `return false` inside a `processFrontMatter` callback does not stop the write loop or change the function's result. Add a test, decide with the owner whether to fix).
- `journal.record` for each write with `before` and `after` values (optional detail; the no-op journal ignores it).

## Steps

1. Create the module with the interface and implementation; port function by function with tests using the fake `fileManager` and `vault`.
2. Replace the calls in operations and the attribute engine.
3. Delete the ported functions from `fileEditor.ts`.

## Acceptance

- Tests for tag add, remove, replace, fresh read versus cached read, create and rename note, trash.
- `fileEditor.ts` part 1 is gone.

## Depends on

A4-02, A4-09, B1-03.
