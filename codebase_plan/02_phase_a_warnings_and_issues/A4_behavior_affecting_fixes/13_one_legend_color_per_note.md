# A4-13 One legend color per note and tag path

## Goal

A note has at most one legend color for a given tag folder. Setting a color replaces the old one, setting the same color is refused with a clear message, and clearing a color that is not set is refused.

## Owner decision (D-43)

- **Set a color** (`addLegendToFile`): remove the folder's entry from every other color list, then add it to the new color. If the note already has that color for that tag path, stop and report "This note's legend is already <color>". No write.
- **Locked entries:** the lock protocol stays. If the locked entry (`🔒/ <tagPath>`) exists in any color, set is refused (as today: "File already has locked tag path: ...").
- **Cycle** and **update** already remove the old color and add the next. They stay as they are.
- **Clear** (`removeLegendFromFile`): unchanged, refused when locked and when the entry is not found.
- Lock and unlock keep working per color as today.

## Findings

A7-03, scenario "two colors can be set on the same note and tag at once": `addLegendToFile` only checks the color it is given, so `add Red` followed by `add Blue` stores both. The readers (`readLegendStatusOfFile`) then report the first color in the order Red to Purple, so the UI shows a color the user did not just pick, and `cycle` starts from the wrong one.

## Steps

1. Flip the tests first: the scenario "two colors" becomes "adding a second color replaces the first", and a new scenario covers "same color is refused". Add a case for a note that already holds two colors from an older version: the next add or cycle leaves exactly one.
2. In `addLegendToFile`, read every `🏷-Legend-<color>` list of the note once, drop the entry for this tag path from the other lists, and write all changed lists in one `processFrontMatter` call (one write, so a failure cannot leave the note half changed). The current code already has a loop over the six keys in `cycleLegendOfFile` that can be reused.
3. Make the "already that color" case return before any write.
4. Check the callers that copy a legend to another tag path (`moveFileToFolder` about L1487, `copyFileToFolder` about L2272, `duplicateFolder`). They add for a new tag path, so nothing changes for them. Add one test each.

## Acceptance

- After any sequence of add, cycle and update, a note has at most one color per tag path.
- Setting the current color writes nothing and returns the "already" message.
- A note that already holds two colors is repaired by the next set or cycle, not at load time (no startup rewrite of user notes).

## Behavior change

Yes. Adding a legend color to a note that has another one now replaces it. Notes that already hold two colors keep both until the next legend change on that tag path.

## Depends on

A7-03. Followed by B3-03.


## Result (done)
- `addLegendToFile` checks and writes inside one `processFrontMatter` callback (after a pre-check with a fresh read, so a refused call writes nothing). It drops the tag path's entry from every other color list, adds it to the new color, and refuses the same color ("This note's legend is already <color>") and any locked entry under any color ("File already has locked tag path: ...").
- `cycleLegendOfFile` and `updateLegendOfFile` also remove the entry from every other color list when they change a color, so a note an older version left with two colors is repaired by the next set, cycle or update. Nothing rewrites notes at load time.
- Tests: file legend rows of the scenario table, the new `legendOneColor.test.ts` (12 tests, 9 fail on the old code), one reader test in `attributeProtocol.test.ts` adjusted (it relied on setting two colors next to a locked entry).
- Correction to the callers step: `moveFileToFolder` and `copyFileToFolder` do not carry a legend (move only removes it from the source tag, copy does not touch it). The callers that add a legend for a new tag path are `moveFolderToFolder`, `duplicateFolder` and `recreateFolder`; they are tested in `legendOneColor.test.ts` (recreate and move).
- Known leftover: with two colors on one tag path (old data), the reader shows the first color in the order Red to Purple, while cycle and update start from the last. The next change repairs it.