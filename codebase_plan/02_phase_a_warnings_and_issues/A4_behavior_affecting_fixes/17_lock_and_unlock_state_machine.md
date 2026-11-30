# A4-17 Lock and unlock as safe state transitions

## Goal

Every lock and unlock operation (note legend, note pinned, folder legend, folder pinned) is a transition in a small, fixed state table. A transition is checked and applied in one step. An operation that does not fit the current state is refused with a message and writes nothing. No sequence of calls can reach a state that cannot be left.

## Owner decision (D-48)

The lock must work, and lock and unlock must use safe state mechanisms. Locking and unlocking are not exposed in the UI yet. They are planned features and must behave correctly when they are exposed (D-17: the lock code stays, it is fixed, not removed).

## Findings (A7-03)

1. **Folder legend lock and unlock never write once `SelfLegend` exists** (add-only write, see A4-12).
2. **Folder pinned lock writes on the refused path.** `addPinnedLockToFolder` on a folder that is already locked writes `{ pinned: true, locked: true }` again and then returns "Folder is already locked". A refused call must not write.
3. **Folder pinned unlock on a folder that was never pinned pins it.** `removePinnedLockFromFolder` with no `Pinned` value writes `{ pinned: true, locked: false }`.
4. **Note legend lock can leave two entries for one tag path.** `addLegendLockToFile(color, ...)` adds `🔒/ <tag>` under the given color and only removes the owned entry from that same color's list. If the note holds `🏠/<tag>` under Red and the call is for Blue, Red keeps the owned entry and Blue gets the locked one.
5. **Check and write are separated by an await.** The note methods read the list with `fileMetadata()` (one `processFrontMatter` call) and write with `replaceMetadataSection` (a second call). A change that lands between the two is overwritten. `cyclePinnedOfFile` and `cycleBookmarkOfFile` already do check and write inside one callback.

## State tables

A **state** describes one tag path on one note, or one folder. A **transition** is one operation. Every cell not listed is refused and writes nothing.

### Note, per tag path (legend, pinned)

| State | `lock` | `unlock` | set / add | clear / remove | cycle or update |
|---|---|---|---|---|---|
| none | → locked (keeps given color for legend) | refused "Legend doesn't exist" / "Pinned doesn't exist" | → owned | refused (not found) | per A4-13 |
| owned(c) | → locked(c) | refused "already unlocked" | per A4-13 (replace, or same color refused) | → none | allowed |
| locked(c) | refused "already has locked tag path" | → owned(c) | refused (locked) | refused (locked) | refused (locked), message names the tag path (A4-14) |

Invariants: a tag path has at most one entry across all colors, never an owned and a locked entry at once, and lock and unlock act on the color the entry already has (the color argument is only used when the state is none). Check and write happen in one `processFrontMatter` callback.

### Folder legend (`SelfLegend`)

| State | `lock` | `unlock` | set | clear | cycle or update |
|---|---|---|---|---|---|
| none | → locked(given color, or "") | refused "already unlocked" | → unlocked(c) | refused (no legend) | allowed |
| unlocked(c) | → locked(c) | refused "already unlocked" | → unlocked(new), or refused when same color | → unlocked("") | allowed |
| locked(c) | refused "already locked" | → unlocked(c) | refused "SelfLegend is locked" | refused "SelfLegend is locked" | refused "SelfLegend is locked" |

### Folder pinned (`Pinned`)

| State | `lock` | `unlock` | add | remove | cycle |
|---|---|---|---|---|---|
| none or unpinned | → locked (pinned true) | refused "already unlocked" | → pinned | refused or no-op as today | → pinned |
| pinned | → locked | refused "already unlocked" | refused "already pinned" | → unpinned | → unpinned |
| locked | refused "already locked" | → pinned (stays pinned) | refused | refused "Folder pin is locked" | refused "Cannot toggle, folder is locked" |

Whether the existing messages of the two lock tables are reused or reworded is part of this task. They are kept where they exist.

## Steps

1. **Tests first.** Add `lockStateMachine.test.ts`: for each of the four tables, build every state, apply every operation, and assert the new state, the outcome and the error text from the table. Add the invariant checks (at most one entry per tag path, never owned plus locked, a refused call leaves the file byte-identical and does not touch `modified`). Run on the current code and watch the cells that this task fixes fail.
2. **Concurrency test.** For notes: start `lock` and a second change to the same note without awaiting between them (the fake `processFrontMatter` runs in order), and assert that neither overwrites the other's list.
3. **Implement.** Compute the next state from the current one inside the same step as the write: one `processFrontMatter` callback for notes, one read-check-write for folders (the folder store is synchronous, so no change can land in between). Do not add new files. This stays inside the current methods. B3 turns the tables into data for the engine.
4. Re-run the scenario table. The "current behavior" lock scenarios flip to the table above.

## Acceptance

- Every table cell has a test. Every refused cell leaves the stored data unchanged.
- After any sequence of operations the invariants hold (one randomized sequence test with a fixed seed).
- Lock then unlock returns a note or folder to its previous state, color included.

## Behavior change

Yes, for lock features that the UI does not expose yet. The one visible effect is no change for users until the lock UI exists.

## Depends on

A7-03. Do it with A4-12 and A4-13, which touch the same methods. A4-12 covers set and clear for folders, A4-13 covers set for notes, this task covers every lock and unlock.

## Result (done)
- Note legend and note pinned (`addLegendLockToFile`, `removeLegendLockFromFile`, `addPinnedLockToFile`, `removePinnedLockFromFile`) all use one private method, `transitionNoteLock` in `orchestrator.ts`. It decides the transition from the state table, checks the current properties first (a refused call writes nothing), then repeats the decision inside the single `processFrontMatter` call that makes the change. Lock acts on the color the entry already has (the color argument is only used when the tag path has no entry), unlock gives the entry back to the color that held the lock, a tag path never ends up owned and locked at once, and an entry an older version left under two colors ends up in one. Entries of other tag paths in the same lists are kept.
- Folder pinned lock and unlock (`addPinnedLockToFolder`, `removePinnedLockFromFolder`) follow the table: lock on a locked folder is refused and writes nothing (it used to write the same value and then report "already locked"); unlock only works while locked and keeps the folder pinned, and unlock on a folder that was never pinned is refused with "Folder is already unlocked" (it used to pin it). Both write through `writeFolderPinned`.
- The folder legend rows of the table were already met by A4-12 and are tested here again.
- Existing messages are kept. The new refusal reached by this task is the unlock-on-owned text for the legend when a different color is passed ("Legend is already unlocked" instead of "Legend doesn't exist").
- Tests: `lockStateMachine.test.ts` (56 tests: every lock and unlock row of the four tables with a refused call checked to write nothing, lock then unlock round trips for every color, entries of other tag paths, two changes to one list started together, and four 300-step random sequences with fixed seeds checking the invariants). 11 fail on the old code. One scenario in `attributeScenarios.ts` that pinned the folder pin quirk now expects the refusal.
- Not in this task: `cycle` and `update` were not rewritten; they keep refusing on a locked entry as before.
