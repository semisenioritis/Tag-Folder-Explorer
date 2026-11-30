# A4-03 Startup cache readiness

## Goal

The tag tree is built when it is safe to do so, and views never receive `null` services.

## Findings

- `main.ts` (about L296 to 310): `if (this.app.metadataCache.resolvedLinks) { await this.initializeTree(); } else { ...on('resolved'...) }`. `resolvedLinks` is always an object, so the `else` branch (the `resolved` listener) is dead. The tree can be built before tags are indexed, giving missing tags at startup.
- `plugin.treeRoot`, `plugin.controller`, `plugin.model` are `null` until `initializeTree` ends. A view opened before that (or restored from a saved layout) receives `null`; `TagExplorer.svelte` throws "model is not initialized" (L43 to 45).
- The `resolved` handler registers the listener both through `metadataCache.on` and `registerEvent`, and calls `offref` inside the handler.
- With A4-02 (initial build reads the cache with a fresh fallback for files without a cache entry), the correctness of the initial build no longer depends on cache completeness, but the startup order still matters for performance and for avoiding the fallback for every file.

## Steps

1. Decide the readiness condition. Obsidian's pattern: wait for `workspace.onLayoutReady`, then if the metadata cache is still indexing, wait for the `resolved` event once. A check that works: after layout ready, `this.app.metadataCache.on('resolved', ...)` fires when the initial indexing finishes. To know whether it already finished, there is no public boolean; alternatives: (a) always build once at layout ready using the cache plus fresh fallback (A4-02) and rebuild/refresh on the first `resolved` event; (b) compare `vault.getMarkdownFiles().length` with the number of files that have a cache entry (`getFileCache(file) !== null`) and wait for `resolved` if some are missing. Recommended: (a), simple and correct, because the fallback covers files without a cache entry and the first `resolved` triggers a cheap refresh of changed notes via `changed` events anyway.
1b. **Read mode (decided in A4-02):** only `TreeRoot.create` builds from the metadata cache. Any later build, including the refresh after the first `resolved` event, calls `recomputeTree(settings)`, which reads every note fresh. Do not call `create` again for a refresh.
2. Fix the handler registration: `this.registerEvent(this.app.metadataCache.on('resolved', ...))` once; unregistering inside the handler is unnecessary when a flag guards it.
3. Services availability: until `initializeTree` finishes, views render a loading state ("Building tag tree...") and subscribe to a "ready" signal. Short-term (Phase A): `TagExplorerView.renderView` checks `plugin.treeRoot` and shows a placeholder element if not ready; `initializeTree` ends by calling `broadcast` to all views that then render. Long-term (B1): `createServices` resolves before views mount.
4. Build with `vault.getMarkdownFiles()` for tag processing (one pass), and create `FileLeaf`s only for markdown files, unless some UI feature needs leaves for other file types (verify: `buildFilePathDictionary` creates a leaf for every file; check whether the UI lists non-markdown files; the manual checklist should confirm). If non-markdown files must stay visible, keep leaves for them but skip tag processing.
5. Catch errors in `initializeTree` and show one `Notice` (A3-03).
6. Move `console.log(this.treeRoot)` (removed in A2-05).

## What was done

- **Readiness (decided: plan option (a)).** `onload` calls `workspace.onLayoutReady` and builds the tree once, with `TreeRoot.create` (cache, with a fresh read for notes that have no cache entry, A4-02). It no longer checks `resolvedLinks` and no longer registers a `resolved` listener. Two reasons beyond the dead branch: the build is correct without waiting (a test builds with none, some and all notes indexed and compares the trees), and Obsidian fires `resolved` again after every later edit, so a listener would rebuild the tree on every change.
- **Status.** `TagFolderPlugin.getTreeStatus()` is `building`, then `ready`, or `failed` when the build threw. The failure notice from A3-03 stays.
- **Views.** `TagExplorerView.doRender` mounts only when the tree, controller and model exist. Before that it shows "Building tag tree..." (or "The tag tree could not be built. Reload the plugin to try again." after a failure) using Obsidian's `pane-empty` class, so no CSS was added. When the build ends the plugin calls `renderIfNotMounted()` on every open view. That call runs inside the render queue, so two calls mount one component, and a closed view mounts nothing. A saved layout keeps its navigation state through the placeholder.
- **Not changed, on purpose:**
  - Step 4 (build from `getMarkdownFiles()` and skip leaves for other file types). A7-01 pins that every file enters the file map today, and nothing shows that the UI needs fewer. Revisit in B6.
  - A note whose persisted cache entry is older than the file on disk (edited while Obsidian was closed) is read from that older entry. Obsidian parses such notes again and fires `changed`. A4-04 handles it: the listener is subscribed before the build, so the event is not missed, and the note is synced after the build.
  - `TagExplorer.svelte` still throws "model is not initialized". The view no longer mounts it without a model, so the throw is unreachable.

## Acceptance

- Start Obsidian with a large vault: the tree is complete after startup (compare tag counts with a known set).
- Open the explorer immediately after launch: no exception; a loading state, then the tree.
- Restore a saved layout that contains the view: the view mounts after the tree is ready.

## Behavior change

Corrects a startup race; adds a loading state.

## Depends on

A4-02, A3-03.
