# A4-12 Folder legend: set and clear really write, lock and unlock really write

## Goal

A folder's legend color can be set directly (the planned "choose a color" sub-menu), replaced, and cleared, and the lock can be switched on and off, with the lock protecting the color. Today most of these calls report success and write nothing.

## Owner decision (D-42)

- **Set a color** (`addLegendToFolder`): if the folder has a color, remove it and store the new one. Refused while `SelfLegend.locked` is true ("SelfLegend is locked"). If the new color equals the current one, stop and report "This folder's legend is already <color>". No write in that case.
- **Clear the color** (`removeLegendFromFolder`): refused while locked. If there is no color, stop and report "This folder has no legend color to remove". Otherwise store an empty color.
- **Lock** (`addLegendLockToFolder`): a boolean flip. Works only while `locked` is false or the key is missing. When already locked: "SelfLegend is already locked" (as today).
- **Unlock** (`removeLegendLockFromFolder`): the counter of lock. Works only while `locked` is true. When not locked: "SelfLegend is already unlocked" (new text, same style).
- Lock and unlock keep the stored color. They change `locked` only.
- The lock and unlock rules are implemented as a checked state table together with the other lock operations in [A4-17](17_lock_and_unlock_state_machine.md). This task fixes set and clear and the add-only write; do both in one sitting.
- `cycleLegendForFolder` and `updateLegendForFolder` keep working as they do (`update` is the same as the new `add`; keep both ids, B3 decides whether they merge).
- Every successful write refreshes `modified` (see A4-15).

## Findings

Found while writing A7-03 (`attributeScenarios.ts`, `attributeProtocol.test.ts`).

| Method | What the code does | Result |
|---|---|---|
| `addLegendToFolder` | passes the lock check, writes through `metadataAddNewProperty` | The write is skipped when `SelfLegend` exists, because that call only adds missing keys. Returns success. Only the first color on a new folder is ever stored |
| `removeLegendFromFolder` | same | Cannot clear an existing color. Returns success |
| `addLegendLockToFolder` | check `locked !== true`, then the same add-only call | Works only when `SelfLegend` does not exist yet. On a folder that has any color it returns success and does nothing |
| `removeLegendLockFromFolder` | no check at all, same add-only call | Cannot unlock. Returns success. On a folder with no legend it creates `{ legend: <given color>, locked: false }` |

D-35 described the lock methods as overwriting `SelfLegend` without reading it. That was wrong: they never overwrite, because the add-only call skips existing keys. The log entry is corrected.

## Steps

1. Flip the tests first. In `attributeScenarios.ts` replace the "current behavior" folder legend scenarios with the rules above (set replaces, same color refused with its message, clear works, lock then unlock round trip keeps the color, lock refused while locked, unlock refused while unlocked). Run them on the current code and watch them fail.
2. In `orchestrator.ts` change the four methods to read `SelfLegend` first and write with `metadataReplaceExistingProperty` (or `metadataAddNewProperty` only when the key is missing). Keep the lock protocol (`owner`, flag release) as it is.
3. Check the internal callers (`removeFolderFromFolder`, `moveFolderToFolder`, `duplicateFolder`, `recreateFolder`, about L1381, 2451, 2817). They read the status first and then call unlock and clear to reset a folder. After this task those calls take effect. Confirm each is still wanted (D-17: the lock code stays, so do not change what they decide, only confirm what they now cause) and that a refusal such as "no legend color to remove" never aborts the parent operation. Add a test per caller.
4. Update the manual checklist (A7-05) with: set a color on a folder that has one, set the same color, clear, lock, unlock.

## Acceptance

- The folder legend rows of the scenario table pass with the new expectations.
- `lock` on a folder with a color, followed by `unlock`, ends with the same color and `locked: false`.
- No refused call writes to the file or refreshes `modified`.
- The status shown by `readLegendStatusOfFolder` matches the file after every call.

## Behavior change

Bug fix with visible effect: legend writes on folders that have a color now work. Data that is already stored is not rewritten.

## Related

The UI for the color sub-menu, the lock and the unlock is not built. It is a later feature. This task only makes the backend correct for it. The message texts above are what that UI shows through the existing notice (A3-05).

## Depends on

A7-03. Followed by B3-04, which must reproduce this behavior.

## Result (done)
- `addLegendToFolder`, `removeLegendFromFolder`, `addLegendLockToFolder` and `removeLegendLockFromFolder` now read `SelfLegend` first and write through one helper (`writeFolderLegend`: replace when the folder has a metadata file, add otherwise), following D-42: set replaces and refuses the same color ("This folder's legend is already <color>"), clear refuses when there is no color ("This folder has no legend color to remove"), lock keeps the stored color, unlock works only while locked ("SelfLegend is already unlocked"). Refused calls write nothing. `cycle` and `update` are unchanged.
- The folder legend rows of the scenario table were rewritten to these rules (3 of them fail on the old code). The `modified` timestamp table in `attributeProtocol.test.ts` now expects legend add, remove and lock to refresh it (A4-15 rewrites the rest).
- Callers (step 3): `moveFolderToFolder`, `duplicateFolder` and `recreateFolder` reset a folder's color and lock through these calls, and ignore the result. They only call them when the folder has a color, so a refusal never happens. Effect now: recreate and duplicate clear the color and lock of the new copy (the original keeps them); move clears them on the moved folder, as it already did for the pin. `src/__tests__/folderLegendCallers.test.ts` pins this.
