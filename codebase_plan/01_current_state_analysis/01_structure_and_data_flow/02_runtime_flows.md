# Runtime flows (as-is)

## Startup

1. `onload` (`main.ts`) loads settings, applies the body CSS class that hides Obsidian metadata, registers the view and the ribbon icon, adds the settings tab and two commands, and calls `workspace.onLayoutReady`.
2. In the `onLayoutReady` callback the plugin checks `metadataCache.resolvedLinks`. This object is always truthy, so the `resolved` listener branch is dead. It calls `initializeTree()` straight away.
3. `initializeTree()` runs `TreeRoot.create`, which is a full vault walk:
   - `buildFilePathDictionary` creates a `FileLeaf` for every file of every type (not only markdown).
   - `processVaultFolder` walks the vault again and awaits `FileLeaf.retrieveAllTagPaths` per note, which calls `fileManager.processFrontMatter` (serial, one async file operation per note).
   - `populateEmptyTagFoldersFromMetadata` scans `<vault>/.TagNodeMeta` with `fs.readdirSync` and re-validates the hash of each file name.
4. It then creates `new Orchestrator(app, treeRoot, plugin)`, `ControllerInterface`, `ModelInterface`, and `EventListener`, and calls `eventListener.registerListeners()`. `console.log(this.treeRoot)` prints the whole tree.
5. `plugin.treeRoot`, `plugin.controller`, `plugin.model` are public nullable fields, set only at this point. A view opened earlier receives `null`.

## View mounting

- `TagExplorerView` (`main.ts` about line 100) imports `mount` and `unmount` from `svelte`.
- `onOpen()` registers the view with the plugin, listens for `active-leaf-change`, and calls `renderView()`.
- `renderView()` empties `contentEl`, unmounts any existing component, reads `plugin.treeRoot?.getSortedTree()` and the tree version, and calls `mount(TagExplorer, { target, props: { settings, controller, model, initialTreeData, initialVersion, initialCurrentPath, initialBackPaths, initialForwardPaths, onNavigationChange } })`. `onNavigationChange` calls `workspace.requestSaveLayout()`.
- `onClose()` removes the view instance from the plugin and unmounts.
- `setState()` stores the restored navigation state and, if a component is already mounted, unmounts and re-renders (a full remount instead of a prop update). `getState()` merges the navigation state into the saved state.
- `unmount()` returns a Promise in Svelte 5. It is not awaited in `setState`, `renderView`, or `onClose`.
- `windows.ts` is not view hosting. It holds helpers: `openFileInNewTab`, `openTagExplorerInNewTab`, `openRaindropInSidebar`. It uses the global `window.app` captured at import time and redefines `VIEW_TYPE_TAG_EXPLORER` (line 44; also defined in `main.ts` line 38).

## Read path

- Svelte components call `ModelInterface` (`getleftSidebarTree`, `getmainViewData`, `getrightSidebarData`, `getDetailedViewData`, `getVaultName`, `doesTagPathExist`), which calls `TreeRoot`, `TagNode`, and `FileLeaf`.
- Status reads (`readLegendStatusOfFile`, `readPinnedStatusOfFile`, `readBookmarkStatusOfFile`, folder variants) go through `ControllerInterface` to `Orchestrator`. They default `owner = true` and take the global lock to read, returning empty data if the lock is held.
- `MainView.svelte` calls `model.getDetailedViewData(...)` once per row inside `{#await}` blocks (about lines 1256, 1311, 1374), which is N async calls per render.
- `FileLeaf` reads through `fileManager.processFrontMatter` and `vault.cachedRead`.
- `getrightSidebarData` and `getDetailedViewData` are near-duplicates. `getrightSidebarData`'s fall-through returns the entire `TreeRoot` object (line 77), which looks accidental.

## Write path

User action goes: Svelte → `ControllerInterface` → `Orchestrator` → `fileEditor` (physical edit) → `TreeRoot`/`TagNode` (virtual edit) → `plugin.broadcastTreeUpdate()` → views.

Each orchestrator method repeats this pattern (about 60 times):
```
if ((!this.getInconsistencyFlag() && owner) || !owner) {
    if (owner) { this.setInconsistencyFlag(true) }
    ... work, with "if (owner) { this.setInconsistencyFlag(false) }" before every return ...
} else {
    return { success: false, error: "Inconsistency flag is true" }
}
```
`setInconsistencyFlag` sets a plugin boolean and, through `queueMicrotask`, a Svelte store (`inconsistencyFlag.set(value)`), to avoid Svelte's `state_unsafe_mutation` during render.

## Folder metadata

- Each virtual folder's description, legend, pinned, bookmark, and Raindrop data lives in `<vault>/.TagNodeMeta/<sha256(tagPath)>.json`, read and written with Node `fs` from `TagNode`, `TreeRoot`, and `fileEditor`.
- `TagNode.createNewMeta` builds the initial object (`path`, `name`, `created`, `modified`, `description`, `legend` with six colors, `raindropLink`).
- Deleting a folder moves its JSON to `<vault>/.trash/TagNodeMetadata/` with `fs.renameSync` (the "easy undo" design).
- `populateEmptyTagFoldersFromMetadata` restores empty tag folders at startup from these files.

## External changes

- `EventListener` registers `vault.on` for create, rename, modify, and delete through `plugin.registerEvent`. Each handler returns early for folders and for non-`md` files and routes to `Orchestrator.syncExternal*`.
- Each `syncExternal*` returns early if the inconsistency flag is set (the plugin's own edits are ignored; so are real external edits that happen during the operation).
- `syncExternalFileModify` (237 to 326) diffs old and new tag paths and patches the tree. Rename updates the leaf's name and path and the path index only. Delete removes the leaf from nodes and from the path map.
- Calls to `syncExternalFileCreation/Delete` inside Rename and Modify are not awaited (lines 203, 207, 265, 269).
- `modify` fires on every save. Each event triggers a tag read, a tree patch, `invalidateCache()`, and `broadcastTreeUpdate()`, which serializes the whole tree. There is no debounce.
- Broadcast: `plugin.broadcastTreeUpdate()` pushes the serialized tree to every visible view (`containerEl.isShown()`). Hidden views refresh lazily on `active-leaf-change` by comparing the tree version.

## Clipboard

- `copyFilesAndFolders` and `cutFilesAndFolders` (orchestrator about 2983 to 3054) write a JSON payload with `navigator.clipboard.write` and three MIME types: `application/x-obsidian-tag-folder-explorer`, `application/json`, and `text/plain` (newline-joined file paths and tag paths).
- `pasteFilesAndFolders` (about 3090) reads with `navigator.clipboard.read()`, looks for the custom MIME type, and parses it into `let toPaste: any`. The parsed `files`, `folders`, `parent`, and `mode` are used without validation; the loop at about 3112 throws if `files` is undefined.

## Reveal in navigation

`revealFileInNavigation` (orchestrator about 7254 to 7300): finds the leaf's `TFile`, expands the left split if collapsed and waits 200 ms with `setTimeout`, gets file-explorer leaves (or calls `ensureSideLeaf`), then calls `explorer.revealInFolder(tFile)` through `leaves[0].view as any`. `revealInFolder` is an undocumented API.
