# A4-10 Release the lock flag on every failure
## Goal
Every operation that takes the shared lock flag releases it on every way out. A failed operation must never leave the plugin locked.
## Findings
Found while checking the rename flow (A3-04 follow-up). Each operation sets the flag at the start and has to reset it before each `return`. A scan of `orchestrator.ts` (error returns in methods that take the flag, no reset in the three lines before the return) found 284 error returns and these misses:
| Location | Method | What fails | Reset missing |
|---|---|---|---|
| `orchestrator.ts` about L704 | `renameFolder` | `removeTagFromFileYaml` returns false for a note ("Failed to remove old tag from file") | yes. The other 10 error returns in `renameFolder` reset it |
| `orchestrator.ts` about L892 | `removeFileFromFolder` | "TFile not found at path" | yes |
The scan is a heuristic. Two other hits were not leaks: the new name checks in `createFileInTagFolder` and `createFolderInFolder` return before the flag is taken, and the `cyclePinnedOfFile` hit is a commented-out line. Run the scan again when the task starts, because line numbers move.
## Effect
After one of these failures the flag stays true. Every later action is rejected with "Inconsistency flag is true", and external changes are ignored (the sync handlers return early while the flag is set), until the plugin is reloaded. The status bar shows the plugin as busy.
## Steps
1. Write the tests first, and run them on the current code to see them fail. A table test over `renameFolder`'s error branches (`removeTagFromFileYaml` false, `addTagToFileYaml` false, metadata update false, metadata file rename false, `editPath` false, and a thrown error): after each, the flag is false and the next operation runs. Do the same for `removeFileFromFolder` with a leaf whose `TFile` is missing. This is the table that A7-03 case 5 describes.
2. Add `if (owner){this.setInconsistencyFlag(false)}` before the two returns.
3. Re-run the scan over the whole file. Fix any other real leak in the same change, each with a test. Record the final count in this file.
4. Keep the change small. B1-02 replaces the flag with a queue that releases in a `finally`, which removes this whole class of bug. The tests from this task are reused there as the release-on-failure tests.
## Acceptance
- Every error return in a method that takes the flag releases it.
- After a failed folder rename or file removal, the next action works without reloading.
- The scan reports no real leak.
## Related risk (not part of this task)
`renameFolder` removes the old tag from a note and then adds the new one. If adding fails, that note and the notes before it have lost the tag, and nothing restores them. The name check from D-38 removes the most likely cause (a name the tag writer rejects), but a disk or processing error can still cause it. Undoing a half-done operation belongs with the rollback design (`docs/rollback-design/`, B1-03), not here.
## Behavior change
Bug fix. A failure no longer locks the plugin.
## Depends on
A7-03 (the lock-protocol table test). Replaced structurally by B1-02.

## Result (done)
- Two real leaks fixed in `orchestrator.ts`: `renameFolder` (failed removal of the old tag) and `removeFileFromFolder` (missing TFile). Each now resets the flag before returning.
- Scan re-run over the 53 methods that take the flag (54 catch blocks, all reset). The other hits were not leaks: the two name checks in `createFileInTagFolder` and `createFolderInFolder` return before the flag is taken, and `recomputeTreeFromSettings` resets in a `finally`. The scan is a heuristic, so `flagRelease.test.ts` checks the behavior.
- Tests: `src/__tests__/flagRelease.test.ts` (11 tests: each error branch of `renameFolder`, the missing-TFile branch of `removeFileFromFolder`, a retry after a failure). 3 failed on the old code. The old characterization test in `attributeProtocol.test.ts` that pinned the leak now expects the flag released.
