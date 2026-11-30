# 01 Current state analysis: overview

This phase records what the code base is today. It changes nothing. Every later task refers back to a finding here.

## Sub-phases

| Folder | Content |
|---|---|
| [01_structure_and_data_flow](01_structure_and_data_flow/00_overview.md) | Layers, per-file inventory with line counts, startup, read, write, and sync flows |
| [02_architecture_and_coupling](02_architecture_and_coupling/00_overview.md) | Layering problems, import cycles, lock and state duplication, storage and model coupling |
| [03_refactor_hotspots](03_refactor_hotspots/00_overview.md) | 13 locations that need streamlining, with the target seam for each |
| [04_obsidian_bot_report](04_obsidian_bot_report/00_overview.md) | The 697-warning review bot report: root causes, validation, local reproduction, and findings the bot did not list |
| [05_svelte_build_and_release](05_svelte_build_and_release/00_overview.md) | Svelte layer, build tooling, dependencies, manifest and release readiness |

## State in one page

- A working Obsidian desktop plugin: Svelte 5 UI mounted in one `ItemView`, a TypeScript backend with an in-memory tag tree.
- `tsc --noEmit` passes with zero errors. The lint run shows 784 findings (697 in the bot's wording).
- About 11,000 lines of TypeScript, of which 7,305 are in one file (`orchestrator.ts`). About 4,700 lines are Svelte.
- No tests, no CI, no release workflow.
- Not publishable as is: type-safety warnings, floating promises, direct filesystem access, console logging, version and license mismatches, tracked build artifacts.

## Findings by severity (first-pass analysis)

### A. Blockers for community review and correctness

1. Startup cache wait is wrong: `if (metadataCache.resolvedLinks)` is always truthy, so the `resolved` branch is dead and the tree can be built before tags are indexed.
2. Notes are read through `processFrontMatter` (a read-modify-write API), serially, once per note, at startup.
3. Folder metadata is stored with Node `fs` in `<vault>/.TagNodeMeta` (reads, writes, rename to `.trash`), plus `require('crypto')`.
4. Hard-coded plugin path `.obsidian/plugins/Tag-Folder-Explorer/rollback-register.ndjson` (wrong case, ignores `configDir`, folder not created). Nothing calls `writeToRollbackRegister`.
5. Review-bot issues: `console.log` everywhere (including `console.log(this.treeRoot)` at startup), `window.app` global, empty `fundingUrl`, version mismatches (`manifest.json` 1.0.1, `package.json` 1.0.0, `versions.json` has only 1.0.0 mapped to 0.15.0, `dist/manifest.json` 1.0.0), and a LICENSE that is the 0BSD sample text while `package.json` says MIT.
6. The build does not typecheck `.svelte` files; `svelte-check` exists but is not part of `build`.
7. The sync path can leave stale or racing state: `modify` fires per save with a full re-serialization and no debounce; some `syncExternal*` calls are not awaited; the plugin ignores its own edits through a boolean flag.
8. Body-tag editing slices files using possibly stale cache offsets (comments in the code admit it can corrupt files). One function is marked "DEPRECATED" in a comment but still exists.

### B. Architecture and design

- `Orchestrator` is a god object (7,305 lines, about 90 public methods).
- `ControllerInterface` (966 lines) is almost pure pass-through.
- Import cycles: `main` and `orchestrator`, `main` and `settings`, `main` to `eventlistener` to `orchestrator` to `main`.
- The backend depends on the plugin class and on a Svelte store; the lock lives in two places.
- Model, storage, and file editing are mixed (`fileEditor.ts` has both note editing and a sidecar-file store; `TagNode` and `TreeRoot` call `fs`).
- `interfaces.ts` (805 lines) mirrors the classes; naming is inconsistent.
- `TagFolderPlugin` holds view tracking, tree version, and the lock.
- `plugin.controller` and `plugin.model` are public nullable fields; a view opened before `initializeTree` finishes receives `null`, and `TagExplorer.svelte` throws "model is not initialized".
- `activateTagExplorerView` always opens a new tab. (Not a defect: the owner wants this, D-52. It stays as it is.)
- Error handling logs and returns `false`, `null`, or `{ success, error }` with three different conventions.

### C. Svelte and UI

- `MainView.svelte` is 1,889 lines with duplicated markup and pasted SVGs.
- `any`-typed `bind:this` refs, exported functions, and a `refreshKey` counter drive updates.
- `$derived(await ...)` in `MetadataView` needs the experimental async compiler option.
- Two state systems (runes and one writable store).
- Hard-coded colors break light themes; global CSS class names are unprefixed.
- Accessibility gaps: no tree roles, Enter-only keyboard handling, silenced a11y warnings, drag and drop with no keyboard alternative.

### D. Dependencies and tooling

- About ten unused packages; `obsidian: "latest"` unpinned; old `typescript`, `esbuild`, and `@typescript-eslint`.
- ESLint config is legacy-format, did not lint `.svelte`, and `eslint` itself was not a dependency.
- `tsconfig.json`: no `strict`, no `noUnusedLocals`, typo `mainold.ts.txtt`, `$lib` paths to a nonexistent folder, `lib` older than `target`.
- `esbuild.config.mjs`: `dist/` copy goes stale in watch mode, no `context.dispose()`, duplicated Svelte preprocess config.
- Tracked junk: `mainold.ts.txt`, `dist/manifest.json`, `dist/styles.css`, sample rollback files.
- No tests, no CI. README lacks install, usage, settings, and desktop-only notice.

### E. Uniformity

- File casing mixed, mis-cased method names (`getleftSidebarTree`, `getrightSidebarData`, `getmainViewData`), indentation mixed (tabs, 2 spaces, 4 spaces), duplicated view-type constant, four dead `handle*Test` methods, unused imports, many commented-out blocks.

Each of these has a task that resolves it. The mapping is in the [roadmap](../architecture_and_roadmap.md#5-roadmap) and in each task file's "Findings addressed" section.
