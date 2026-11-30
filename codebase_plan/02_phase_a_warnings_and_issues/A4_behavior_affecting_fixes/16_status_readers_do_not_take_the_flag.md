# A4-16 Status readers do not take the flag

## Status

Decided (D-46, owner confirmed the bug). Scheduled in A4 instead of waiting for the queue in B1-02, because the effect is already visible in the UI.

## Goal

Reading the legend, pin or bookmark status of a note or folder never changes the shared flag, never returns the busy text, and never depends on another read.

## Findings

The orchestrator's readers take an `owner` argument. The bookmark readers default it to `false`. The legend and pinned readers (`readLegendStatusOfFile`, `readPinnedStatusOfFile`, `readLegendStatusOfFolder`, `readPinnedStatusOfFolder`) default it to `true`. The controller calls them without passing it, so every UI read runs as an owner: it checks the flag, sets it, reads, and resets it.

Effects, shown by tests in `attributeProtocol.test.ts`:

1. **Parallel reads fail.** `MainView.svelte` loads all row statuses with `Promise.all` over the files (`loadFileColors`, `loadFilePinnedStatuses`, about L497 and L505). The first read sets the flag and then awaits the note's metadata. Every other read starts while the flag is held and returns the default without looking at its note: no color, not pinned. With three pinned notes only the first one reports pinned. The legend reader returns the text "Inconsistency flag is true" as its `status`.
2. **Reads during a write return blanks.** Any read that runs while an operation holds the flag returns defaults, so a rerender at that moment shows rows without colors or pins until the next refresh.
3. **Every read flips the busy indicator.** Each owner read sets the flag and the status-bar store, which is a flicker and also makes concurrent writes see "busy".
4. **The bookmark readers behave differently** (default `false`: they ignore the flag and do not set it). The same data is read two ways.

The owner's design (point 6) is that reads do not take the lock: they read the in-memory state. That is also the B1-02 target. This task applies it to the readers now, as a small change.

## Steps

1. Tests first: a parallel-read test for notes (pinned, legend, bookmark) and a read-while-busy test for notes and folders, expecting real values. The parallel-read test already exists in `attributeProtocol.test.ts` and pins today's wrong result: flip it.
2. Change the default of `owner` to `false` for the four readers, and drop the `owner` parameter's flag handling in all six readers (no `setInconsistencyFlag`, no `BUSY_ERROR` status). Keep the parameter signature for now so the internal callers that pass `false` compile; B3 removes it.
3. Check the controller and `modelInterface` wrappers: nothing passes `true`.
4. Confirm in a test that a read during a running write returns either the old or the new value, never an error or a blank.

## Acceptance

- Reading statuses for 50 notes at once returns 50 real answers.
- No reader writes to the flag.
- The three busy-flag assertions for readers in `attributeProtocol.test.ts` are replaced by "reads ignore the flag".

## Behavior change

Fix. Legend colors and pins on all rows show after load, not only on the first row. The status bar no longer flickers on reads.

## Depends on

A7-03. Replaced structurally by B1-02 and B2-02 (batched status data).

## Result (done)
- The six readers (`readLegendStatusOfFile`, `readPinnedStatusOfFile`, `readBookmarkStatusOfFile` and the three folder readers) no longer check, set or reset the flag, and no longer return the busy text. The guard and its busy branch are gone. The `owner` parameter stays in the signature as `_owner` (default false, unused) so the internal callers that pass `false` and the controller's bookmark wrappers compile; B3 removes it.
- Checked: nothing passes `true` (controller, `modelInterface`, Svelte files, orchestrator callers).
- Tests (`attributeProtocol.test.ts`): the three busy-flag assertions for readers are replaced by "reads ignore the flag". New: readers started together with `Promise.all` all answer for their own note (pinned, legend colors, a locked entry), 50 notes at once give 50 real answers, a read during a running write gives the old or the new value and never the busy text, and no reader writes the flag with any `owner` value. 8 of these fail on the old code.
- Side effect for the sync handlers and operations that read first: a reader called inside an operation no longer needs `owner = false` to work, and cannot leave the flag set.
