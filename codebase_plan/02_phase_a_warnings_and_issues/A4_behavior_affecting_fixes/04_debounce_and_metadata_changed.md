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

## Acceptance

- Typing in a note does not trigger a tree rebuild per keystroke; saving once updates the tree once.
- External tag edit appears in the tree after the debounce interval.
- `onunload` leaves no pending timers.

## Behavior change

Slight delay (the debounce interval) between a save and the tree update; correctness of data improves.

## Depends on

A4-02.
