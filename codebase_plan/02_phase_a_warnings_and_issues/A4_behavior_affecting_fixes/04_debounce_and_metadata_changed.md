# A4-04 Debounce and `metadataCache` changed

## Goal

External tag edits update the tree once per burst of changes, with fresh data, without per-keystroke work.

## Findings

- `EventListener` registers `vault.on('modify')`. `modify` fires on every save. Each event triggers a tag read, a tree patch, `invalidateCache()`, and `broadcastTreeUpdate()`, which re-serializes the whole tree. No debounce.
- `syncExternalFileModify` reads tags through `FileLeaf.retrieveAllTagPaths`, which may happen before the metadata cache re-parsed the edit, so the tag list can be stale.
- The plugin's own writes also trigger `modify` events. Today only the lock flag suppresses them; timing-dependent.

## Design

- Subscribe to `metadataCache.on('changed', (file, data, cache) => ...)` in addition to or instead of `vault.on('modify')`. `changed` fires after the file is re-parsed and carries the fresh `cache`; `cache.frontmatter` is current. Keep `vault.on('create' | 'rename' | 'delete')` for structural events.
- Debounce per file path: collect events for 300 to 500 ms (tunable; named constant) and process each path once. Use `window.setTimeout` and clear on `onunload` through the plugin's `register` helpers (`registerInterval` does not cover timeouts; track timer ids and clear them in `onunload`).
- Batch the broadcast: one `invalidateCache()` and one `broadcastTreeUpdate()` per processed batch.
- Own-write detection: tag each plugin operation with a short-lived "expected change" record (file path plus operation id) and ignore the matching `changed` event for that path once the operation ends. This supersedes the "drop everything while the flag is set" logic. In Phase A, keep the flag check and add the debounce; B1 introduces the replay queue and replaces the own-write detection.

## Steps

1. Add `debounceByKey` utility (`utils/debounce.ts`) with a flush and cancel method; unit-test with fake timers.
2. `EventListener`: register `metadataCache.on('changed')`, route to `Orchestrator.syncExternalFileModify(file, cache)`; keep `modify` registered only if a case needs it (files whose cache is not computed, such as non-markdown; we ignore non-`md` anyway), otherwise remove it to avoid double processing.
3. Use the `cache.frontmatter` argument as the tag source (via `getTags`), avoiding both `processFrontMatter` and a second file read.
4. Characterization test: rapid sequence of three `changed` events for one path triggers one tree update and one broadcast.
5. Keep creation, rename, delete on `vault` events (they need `TFile` and old path).

## What was done (and where it differs from the plan above)

- **`utils/debounce.ts`:** `createBatchDebouncer({ delayMs, maxWaitMs, run })` with `schedule`, `cancel`, `flush` and `dispose`. One quiet-period timer for all notes, so a burst of changed notes becomes one batch. `maxWaitMs` keeps a steady stream of events from delaying a batch forever. Batches never overlap, and an error in one is logged without stopping the next. Timers are `window.setTimeout`. Unit-tested with fake timers.
- **`eventlistener.ts`:** `SYNC_DEBOUNCE_MS = 400` and `SYNC_MAX_WAIT_MS = 2000`. Creation, rename and deletion are handled at once. `vault.modify` and `metadataCache.changed` both feed the debouncer under the note's path, so the two events of one save count once. A delete cancels a waiting change for that note. A rename hands it to the new path. The batch skips a note that no longer exists, so a deleted note is never added back as untagged.
- **`orchestrator.ts`:** `batchTreeUpdates(work)`. The four sync handlers now call `treeChanged()`, which only records the change inside a batch. The outermost batch invalidates the cache and tells the views once, and only if something changed. Outside a batch nothing changed.
- **`main.ts`:** the listener is created and subscribed before the tree is built. It holds what it receives (create, rename, delete and changes) until `attach(orchestrator)`. That closes the gap A4-03 left: a note that Obsidian re-indexes during the build, because it was edited while Obsidian was closed, is synced after the build. The listener is disposed when the build fails and in `onunload`, which clears every pending timer.

Deviations from the steps above, on purpose:

1. **Step 3 (use `cache.frontmatter` from the event) was not done.** The tree is updated from a fresh read of the note, as before. First, the owner decided in A4-02 that the metadata cache is used only for the first build after launch. Second, a debounced event carries a cache that can be 400 ms old. If the plugin writes the note in between, applying that cache would put the old tags back into the tree until the next `changed` arrives. A fresh read at the time of the update cannot do that. It costs one read per changed note per batch, not one per keystroke.
2. **`modify` was kept** next to `changed`. The shared key makes the double event harmless, and the update does not depend on `changed` always arriving. `changed` is what adds the notes edited while Obsidian was closed.
3. **Own-write detection** stays in B1, as the plan says, and so does the flag check. The echo of a plugin write (a `modify` of tags that did not change) is handled like any change: it re-reads the note, finds nothing to do, and still refreshes the views once (pinned in `syncDiff.test.ts`). It is not skipped, because an external edit of a non-tag property must still refresh an open details panel.
4. **One timer for all notes**, not one per path, so that a burst makes one batch.

Known and unchanged: an event that arrives while a plugin operation holds the flag is dropped. The replay queue is B1.

## Acceptance

- Typing in a note does not trigger a tree rebuild per keystroke; saving once updates the tree once.
- External tag edit appears in the tree after the debounce interval.
- `onunload` leaves no pending timers.

## Behavior change

Slight delay (the debounce interval) between a save and the tree update; correctness of data improves.

## Depends on

A4-02.
