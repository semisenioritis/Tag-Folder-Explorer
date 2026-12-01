# C7-04 Wording inventory

## Goal

One list of every user-facing string Phase C changes, so wording is reviewed once. Strings inside notices live in `utils/messages.ts` and change only for typos.

## Rules

Sentence case. Actions are verbs. No trailing "!". Keep meaning: where "file" and "note" differ in the code, this plan does not decide for the owner (D-65, decided: keep "file"; "note" is not used).

## Inventory (from the code today; the proposed text is a default)

| Where | Today | Proposed |
|---|---|---|
| View title | Tag Explorer | Tag explorer |
| Left panel title | Tag Tree | Tag tree |
| Right panel title | Metadata | Metadata |
| Tree view button | Change Tree | Change tree view |
| Tree sort button | Sort Order: Tree View | Change sort order |
| Main sort button | Sort Order: Main View | Change sort order |
| Row label | Options: | (removed) |
| Rename button | Rename File/Folder! | Rename |
| New file button | New File | New file |
| New folder button | New Folder | New folder |
| View button | Change View | Change view |
| Delete button | Delete Selected | Delete |
| Go back, forward | Go back, Go forward (aria-label only) | Back, Forward (tooltip and label) |
| Home, refresh, parent | (no label) | Home, Refresh, Go to parent folder |
| Tree roots | Tags, Untagged Files | Tags, Untagged files |
| Menu | Toggle Pin | Pin or Unpin |
| Menu | Copy File To..., Move File To... | Copy to..., Move to... |
| Menu | Copy Folder To..., Move Folder To... | Copy to..., Move to... |
| Menu | Dulpicate Folder | Duplicate |
| Menu | Reveal File | Reveal in file explorer |
| Menu | Rename File, Rename Folder | Rename |
| Menu | Remove File, Delete Folder | Remove file, Delete folder |
| Table headers | Created Time, Last Mod Time | Created time, Modified time |
| Metadata sections | General Info, File Description, File Metadata, Obsidian Information, File Content, Raindrop.io Folder | General info, Description, File metadata, Obsidian info, File content, Raindrop.io folder |
| Metadata labels | Name:, Path:, Created:, Modified: | Name, Path, Created, Modified |
| Placeholders | Folder Desc..., File Desc..., Legend Label | Add a description, Add a description, Label |
| Status | (icon only) | Ready, Working |
| Dialog title (`orchestrator.ts` 6275 to 6700) | Rename File, Rename Folder, Create File, Create Folder, Move File, Move Folder, Copy File, Copy Folder, Add Legend | Rename file, Rename folder, Create file, Create folder, Move file, Move folder, Copy file, Copy folder, Add legend |
| Delete dialog titles | "⚠️ Remove File From Current Folder?", "⚠️ Delete Folder?" | Remove file from this folder?, Delete folder? (the emoji goes; the warning-styled confirm button carries the warning) |
| Delete dialog buttons | Remove, Delete | Remove, Delete |

## Steps

1. Walk the inventory with the owner if any row is unclear. Every row uses "file", never "note".
2. Apply in the task that owns the surface (the rows above are applied by C3, C5, C6, and C7-02; this file is the single source).
3. Search the code for any string not in the list.

## Acceptance

- Every changed string appears here with a decision.
- No test that asserts a user-facing string fails (strings in `utils/messages.ts` are not changed except typos).

## Depends on

C0-03.
