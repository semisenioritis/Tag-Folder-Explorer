# File inventory

Line counts were taken with `ReadAllLines`. "Imports" lists project-internal imports only.

## TypeScript

| File | Lines | Responsibility | Key symbols | Imports |
|---|---|---|---|---|
| `main.ts` | 523 | Plugin entry point. Holds the `TagExplorerView` (a Svelte host `ItemView`). Builds the tree on layout-ready. Owns the shared "inconsistent state" flag and the active-view set | `TagExplorerView`; default export `TagFolderPlugin` (`onload`, `initializeTree`, `activateTagExplorerView`, `broadcastTreeUpdate`, `onunload`, `loadSettings`, `saveSettings`, `applyObsMetadataVisibility`); `VIEW_TYPE_TAG_EXPLORER` | TreeRoot, ControllerInterface, ModelInterface, Orchestrator, EventListener, fileEditor (`shiftTagsFromBodyToMetadata`), `TagExplorer.svelte`, settings |
| `orchestrator.ts` | 7,305 | Write coordinator. Each operation: physical file edits, then virtual tree edits, then broadcast. Also external-sync handlers and prompt modals | `Orchestrator`; `writeToRollbackRegister` (61); `syncExternalFileCreation/Rename/Modify/Delete` (94/172/237/332); create/rename/remove/move/copy/duplicate/recreate for files and folders; legend/pinned/bookmark/lock add/remove/cycle for files and folders (about 40 near-identical methods, 3254 to 6626); copy/cut/paste (2961 to 3250); modal prompts (6740 to 7250); `toHashtagSafe` (6889); `toSafeFileName` (6903); `revealFileInNavigation` (7254) | obsidian, TreeRoot, FileLeaf, `* as fileEditor`, interfaces (types), **main** (value import), store, modals |
| `fileEditor.ts` | 1,706 | Stateless helpers. Part 1 (13 to 1107): note frontmatter and body tag editing via `processFrontMatter`, `vault.process`, `metadataCache`. Part 2 (1259 to 1706): a separate system for folder metadata stored as hashed JSON in `<vault>/.TagNodeMeta` using Node `fs` | `createNewFile`, `renameFile`, `addTagToFileYaml`, `removeTagFromFileYaml`, `removeTagFromFile(Body)`, `replaceTagInFile*`, `shiftTagsFromBodyToMetadata` (756), `convertBodyTagsToYaml` (820), `replaceMetadataSection`, `checkIfTagIsValid` (1107), `metadataRecomputeName` (1259), `metadata*` functions (1385 to 1700) | obsidian, node `path`, node `fs` |
| `TreeRoot.ts` | 1,216 | In-memory tree root: root tags, untagged files, file-path to FileLeaf map, version counter, serialization cache | `TreeRoot` (private constructor, `static create` 122, `recomputeTree` 657, `buildFilePathDictionary` about 800, `processVaultFolder`, `populateEmptyTagFoldersFromMetadata` about 1000, `getSortedTree`, `serializeTree`, `delChildNode`, `fileLeafRetriever`, `fileLeafIndexUpdater`) | obsidian, crypto, fs, path, interfaces, TagNode, FileLeaf, settings (type) |
| `controllerInterface.ts` | 966 | Pass-through facade the Svelte UI calls. Almost every method forwards to the matching `Orchestrator` method | `ControllerInterface` (about 60 forwarding methods; `revealFileInNavigation` at 961) | obsidian (TFile), Orchestrator (value import) |
| `interfaces.ts` | 805 | Type contracts | `IFileLeaf` (12), `ITagNode` (171), `ITreeRoot` (465), `ISerializedTagNode` (716), `frontendFolder` (750), `frontendFile` (769); Svelte files also import `FileData`, `TagNodeData`, `SerializedTreeData` | obsidian, settings (type) |
| `TagNode.ts` | 764 | One tag folder: children, files, parent, folder metadata I/O through `fs` | `TagNode` (`readMeta`, `updateMeta`, `getMetadataFilePath` 347, metadata trashing about 600, `serializeTagNode` about 660) | obsidian, crypto, fs, path, interfaces, FileLeaf, fileEditor |
| `FileLeaf.ts` | 245 | One note: reads tags, frontmatter, body preview | `FileLeaf` (`retrieveAllTagPaths`, `fileMetadata` 171, `readInitial` about 221, `fileObsCreateModDate`) | obsidian, interfaces (type) |
| `modelInterface.ts` | 144 | Read-only facade for the UI | `ModelInterface` (`getleftSidebarTree`, `getTreeVersion`, `getrightSidebarData` 49, `getmainViewData`, `getVaultName`, `doesTagPathExist`, `getDetailedViewData` 125) | obsidian, TreeRoot (type), interfaces (type), fileEditor |
| `modals.ts` | 242 | Obsidian modals | `InputModal` (19), `ConfirmationModal` (94), `SingleSelectModal` (168) | obsidian |
| `eventlistener.ts` | 202 | Registers vault create, rename, modify, delete handlers; routes markdown events to Orchestrator | `EventListener.registerListeners` (17); handlers 32 to 100; four dead `*Test` handlers (about 125 to 195) | obsidian, Orchestrator (value import) |
| `settings.ts` | 124 | Settings type, defaults, setting tab | `TagFolderPluginSettings` (4), `DEFAULT_SETTINGS` (11), `TagFolderSettingTab` (17) | obsidian, **main** (value import) |
| `windows.ts` | 107 | Workspace helpers called from Svelte: open file in tab, open tag explorer in tab, open Raindrop link in right sidebar. Module-level `const app = (window as any).app` (line 5) | `openFileInNewTab`, `openTagExplorerInNewTab`, `openRaindropInSidebar` | obsidian |
| `store.ts` | 3 | One Svelte writable | `inconsistencyFlag` | svelte/store |

## Svelte components

| File | Lines | Role |
|---|---|---|
| `MainView.svelte` | 1,889 (about 80 KB; script lines 2 to 883, style from 1497) | Folder and file listing, pin and legend actions, drag and drop, context menus (imports `Menu`), three view modes (blocks, list, details) |
| `TagExplorer.svelte` | 1,153 (about 42 KB) | Layout shell: two resizable sidebars, navigation history, header toolbar, legend color map (lines 275 to 282), drag-drop dispatch (`onItemDrop`, about 315 to 370) |
| `TagTreeView.svelte` | 789 (about 29 KB) | Left tree; reuses Obsidian native classes (`tree-item`, `nav-folder-title`) |
| `MetadataView.svelte` | 787 (about 25 KB) | Right panel: description, legend, Raindrop link |
| `BottomStatusBar.svelte` | 38 | Reads the lock store; shows state by color and an unlabeled icon |

## Other files in the repository

| File | Notes |
|---|---|
| `mainold.ts.txt` (180 lines) | Obsidian sample plugin template with `MyPlugin`, `SampleModal`, and an import of the nonexistent `./svelte-components/counter.svelte`. Tracked in git |
| `src/sampleRollbackRegister.json` (271 lines), `.ndjson` (348 lines) | Sample data for the unfinished rollback register. Not imported by any code. The `.ndjson` sample is pretty-printed multi-line JSON, not valid NDJSON |
| `dist/manifest.json`, `dist/styles.css` | Tracked, stale copies (version 1.0.0). `dist/main.js` is not tracked |
| `styles.css` (58 lines) | Global rules: hides `.metadata-property[data-property-key^="🏷-"]` under `body.tag-folder-hide-metadata`; modal and settings classes. Contains the template boilerplate comment and two commented-out debug rules. Class names are not prefixed |
| `AGENTS.md` | Project rules (Obsidian plugin conventions) |
| `esbuild.config.mjs`, `svelte.config.js`, `tsconfig.json`, `version-bump.mjs`, `.editorconfig` (tabs, size 4, LF), `.npmrc` (`tag-version-prefix=""`), `.gitignore` | Build and tooling config |
| `.eslintrc`, `.eslintignore` | Legacy lint config; now dead |

Test files, CI config, and a `.github` folder do not exist. `main.js` at the repository root does not currently exist (it is a build output and git-ignored).
