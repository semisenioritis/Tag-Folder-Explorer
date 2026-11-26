# B6-04 Types consolidation

## Goal

Replace the 805-line `interfaces.ts` and scattered view-model types with a small `types/` folder with consistent names.

## Inventory today

- `interfaces.ts`: `IFileLeaf` (L12), `ITagNode` (L171), `ITreeRoot` (L465), `ISerializedTagNode` (L716), `frontendFolder` (L750), `frontendFile` (L769), plus types the Svelte files import: `FileData`, `TagNodeData`, `SerializedTreeData`.
- A1 types: `Frontmatter`, `JsonValue`, `MetaRecord`, `FolderMetadata`, `FileMetadata`, `Result`, `ClipboardPayload`, `NavState`, shims.
- B2 view-models: `MainViewModel`, `FolderRowModel`, `FileRowModel`, `DetailsRow`, `RightPanelModel`.

## Rules

- Keep an interface only if there are two implementations or a test double (for example `NoteEditor`, `FolderMetaStore`, `Journal`, `OperationLock`, `ChangeBus`, `TreeQueries`, `UiApi`). Remove the `I` prefix for new ones (the old `I` prefix interfaces are deleted with their classes).
- View-model names: `FolderViewModel`, `FileViewModel`, `...Model` suffix; no `frontend*`, `*Data`.
- One file per area: `types/frontmatter.ts`, `metadata.ts`, `result.ts`, `viewModels.ts`, `navigation.ts`, `clipboard.ts`, `settings.ts` (the settings type moves with its defaults to `settings.ts` at the root).
- No circular type imports; the types folder imports nothing from other folders (except `obsidian` types where unavoidable: `TFile` in a view-model should be avoided; use paths).

## Steps

1. Map every exported type in `interfaces.ts` to its new home; list the importers (`grep`).
2. Create the new files, update imports, delete `interfaces.ts`.
3. Run `tsc` and `svelte-check` after each group.
4. Rename the Svelte component imports (`FileData` to `FileViewModel`, etc.) in one commit.

## Acceptance

- `interfaces.ts` is gone; no `I`-prefixed interface remains unless justified in a comment.
- The type files are each under about 150 lines.

## Depends on

B2-01, B6-03.
