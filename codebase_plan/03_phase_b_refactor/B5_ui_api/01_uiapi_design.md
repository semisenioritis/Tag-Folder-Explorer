# B5-01 `UiApi` design

## Goal

Define the UI-facing surface from what the components actually call.

## Step 1: inventory the calls

Grep `controller` in the Svelte files and list each distinct call (observed so far):

| Component | Calls |
|---|---|
| `TagExplorer.svelte` | `addFileToTagpath`, `removeFileFromFolder`, `moveFileToFolder`, `copyFileToFolder`, `recreateFolder`, `moveFolderToFolder` (drag and drop); `triggerRenameModal`, `triggerNewFileOrFolderModal` (twice), `triggerDeleteModal` |
| `MainView.svelte` | `cyclePinnedOfFile`, `cyclePinnedOfFolder`, `cycleLegendOfFile`, `cycleLegendForFolder`, `triggerCopyModal`, `triggerMoveModal`, `triggerRenameModal`, `triggerDeleteModal`, `recreateFolder`, `revealFileInNavigation`, `readLegendStatusOfFile/Folder`, `readPinnedStatusOfFile/Folder` (reads go to queries), plus `triggerLegendModal` (commented out) |
| `MetadataView.svelte` | `updateFolderDescription`, `updateFileDescription`, `updateFolderRaindropioLink`, `updateFolderLegend` |
| `TagTreeView.svelte` | (check) context menu actions and drag sources |

The inventory is the source of truth; add anything the grep finds.

## Step 2: shape

```ts
export interface UiApi {
	files: {
		create(folderTagPath: string, name?: string): Promise<Result<{ file: TFile }>>;
		rename(newName: string, filePath: string): Promise<Result<{ newPath: string }>>;
		removeFromFolder(folderTagPath: string, filePath: string): Promise<Result>;
		hardDelete(filePath: string): Promise<Result>;
		move(srcFolder: string, dstFolder: string, filePath: string): Promise<Result>;
		copy(srcFolder: string, dstFolder: string, filePath: string): Promise<Result>;
		addToTagPath(tagPath: string, filePath: string): Promise<Result>;      // external drop
		updateDescription(folderTagPath: string, filePath: string, description: string): Promise<Result>;
	};
	folders: {
		create(parentTagPath: string, name?: string): Promise<Result<{ nodePath: string }>>;
		rename(tagPath: string, newName: string): Promise<Result<{ newPath: string }>>;
		remove(tagPath: string): Promise<Result>;
		move(srcParent: string, dstParent: string, tagPath: string): Promise<Result<{ newPath: string }>>;
		duplicate(tagPath: string): Promise<Result<{ newPath: string }>>;
		recreate(tagPath: string, destination: string): Promise<Result<{ newPath: string }>>;
		updateDescription(tagPath: string, description: string): Promise<Result>;
		updateRaindropLink(tagPath: string, url: string): Promise<Result>;
		updateLegendColors(tagPath: string, legend: Record<string, string>): Promise<Result>;
	};
	attributes: {
		legend: AttributeApi;      // each: cycle(target), add(target, arg), remove(target), lock(target), unlock(target)
		pinned: AttributeApi;
		bookmark: AttributeApi;
	};
	clipboard: { copy(items): Promise<Result>; cut(items): Promise<Result>; paste(destination: string): Promise<Result<{ invalid: string[] }>> };
}
```

- The modal prompts are **not** in `UiApi`; they are `ui/modals/prompts.ts` functions that call `UiApi` (B4-05).
- `cycle*` returns the new value (`Result<{ value: string }>`), fixing the mismatch where the UI reads a color from a method typed as `{ success, error }`.
- Every method wraps `orchestrator.run(...)`; validation of arguments (empty names, invalid tag paths, `checkIfTagIsValid`) happens here once, returning `fail("...")` with a user-readable message.
- Naming is camelCase and consistent (`Raindrop` without `io`).

## Step 3: errors

`UiApi` never throws; it returns `Result`. The UI shows `Notice` for failures through `notifyError` (A3-05).

## Acceptance

- The interface file is reviewed with the owner before the migration.
- Each existing UI call maps to exactly one `UiApi` method; no `UiApi` method has no caller.

## Depends on

B4.
