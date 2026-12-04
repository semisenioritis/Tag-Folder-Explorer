# Design Document

## Overview

This design turns the plan in `codebase_plan/` into a concrete target for the Tag Folder Explorer plugin. The work has three phases, run in the order A, C, B (D-56).

- **Phase A (A0 to A7)** fixes review-scanner warnings and correctness issues in place. Order: A0, A1, A2, A3, A7, A4, A5, A6. Characterization tests (A7) run before the behavior-changing groups A4 and A5. Phase A is complete.
- **Phase C (C0 to C9)** polishes the user interface visually: colors, surfaces, icons, layout, states, motion and wording. It changes no behavior, data or API (D-57). Source plan: `codebase_plan/05_phase_c_ui_ux/` (the folder number `05` only keeps old links valid).
- **Phase B (B1 to B8)** restructures the code into layers with one-way dependencies: `main.ts` and `services.ts` on top, then `ui/`, `app/`, `operations/`, `domain/` and `io/`, with `types/` and `utils/` shared. B1 starts only after the owner signs off C9.

```mermaid
flowchart LR
  A["Phase A (done)"] --> C["Phase C: UI and UX polish"] --> B["Phase B: refactor"]
```

Today a 7305-line `Orchestrator`, a 966-line `ControllerInterface`, a 1706-line `fileEditor.ts` and three import cycles hold the code together. After Phase B:

- `main.ts` holds lifecycle code only and calls `createServices()` once.
- The `Orchestrator` stays the single entry point for mutations (D-09). It owns a serial queue, an `OperationContext`, a `Journal` hook and change emission. The work lives in `operations/`.
- Reads go through one lock-free `TreeQueries`. Writes go through one slim `UiApi`.
- `domain/` is pure. All physical edits live in `io/` (`noteEditor`, `folderMetaStore`).
- About 35 duplicate legend, pinned and bookmark methods become one `AttributeService` driven by descriptors.

### Design decisions and rationale

| Decision | Rationale | Source |
|---|---|---|
| Fix warnings first, refactor after | Measurable lint counts per task; smaller diffs | D-01 |
| Characterization tests (A7) before A4 and A5 | A4 and A5 change behavior and storage access; tests pin today's behavior first | D-28, Req 5.10 |
| Serial queue replaces the inconsistency flag | Missed releases and rejected second actions disappear; release happens in `finally` | D-09, D-22 |
| Replay external events after the queue drains | Dropped events leave the tree stale. The diff is idempotent, so replay is safe | D-23 |
| `OperationContext { batchId, parent }` replaces the `owner` flag | Same grouping idea, explicit, ready for undo | D-16 |
| `vault.adapter` plus Web Crypto, in-memory cache | Removes `fs`, `path`, `crypto`; file names and layout stay identical, so no migration | D-04, Req 7 |
| Staged create and remove for folder metadata that the caller cannot wait for: memory changes at once, the file is written or moved in the background, a failed create is rolled back, a failure is logged. Awaited writes change memory only after the file write succeeded | `new TagNode(...)` and `removeChildNode` are synchronous. A staged call keeps them synchronous without letting memory and disk differ for long, and `whenIdle()` lets `recomputeTree` wait | D-55 (default) |
| Fresh `vault.read` plus `parseYaml` after writes and on every recompute; only the first build after launch trusts the metadata cache | The metadata cache lags behind writes. The read mode is a parameter to `processFile`, never a field, so the first build's mode cannot leak into later calls | D-21 |
| The metadata cache is read only for the first build after launch. Sync handlers, including `metadataCache` `changed`, read the note fresh. The `cache` argument of `changed` is unused | A debounced event can carry a cache that is older than a plugin write made in between, and applying it would put old tags back into the tree | D-50 |
| Paste skips items that no longer exist, pastes the rest, and lists the skipped items in the result with a one-line notice. If nothing is left, paste fails and changes nothing. The `blind` parameter is removed | The old whole-paste refusal returned lists for a confirmation dialog that was never built. Open item with default behavior | D-51 |
| `fileManager.trashFile` | Follows the user's deletion setting | D-19 |
| Backend never imports `svelte/store` | UI adapter mirrors lock state | D-11 |
| Interfaces only where two implementations or a test double exist | Removes the 805-line mirror `interfaces.ts` | Req 16.6 |
| Desktop only stays | Owner's storage design | D-05 |
| Names are checked, never cleaned | An unsafe name cannot leave a rename or create half done; the user sees which characters are refused | D-38, D-39 |
| Lock and unlock are checked state transitions; one legend color per note and tag path; `modified` set in the write layer; readers never take the flag | A refused call writes nothing, unlock restores the previous state, parallel row reads return real values. The lock UI stays unbuilt (D-17) | D-42 to D-48 |
| Phase C runs after A and before B | B7 splits `MainView.svelte` (2,969 lines) and swaps the controller for `UiApi`. If the look is settled first, each B7 split is judged by identical captures, not by taste. The cost is editing large Svelte files twice, kept small by CSS-first work and scripted edits | D-56 |
| Phase C is visual only | No behavior, stored data, `UiApi` or controller surface, plugin `id`, command ID or stored legend color name changes. A task that needs a script change limits it to presentation wiring and lists it under "Script touch". New UI content needs a decision first | D-57 |
| Three tiers: inherit, borrow, own; `--tf-*` tokens defined once on `.tag-folder-explorer` and mapped to Obsidian variables | Theme and accent changes retune the plugin with no plugin edit. Scoping to the view root keeps tokens off `body` and `:root`. Identity comes from structure, not from added colors | D-58 |
| Icons through Obsidian's `setIcon`, in one `Icon` component with two sizes (`s` and `xl`) | Glyphs follow the user's icon size and stroke settings and the theme. No pasted `<svg>`, no icon pack, no new dependency | D-59 |
| Legend colors from `--color-red` to `--color-purple`; stored names unchanged | Themes can retune the palette. Existing notes and folder JSON keep working, so no migration | D-60 |
| Tag folders carry the accent, notes are neutral | One simple rule gives the plugin its own look without a brand color | D-62 |
| Native dialog pattern: full-width input, right-aligned buttons, `mod-cta`, `mod-warning` through an optional `destructive` flag on `ModalConfig` | Dialogs look like Obsidian's own. The flag is presentation only | D-64 |
| Keep the existing Raindrop button: fixed Raindrop blue, label revealed on hover (C6-04 skipped) | The owner keeps it as designed. `check:ui` allows its two color literals and two pixel font sizes through `ALLOWED`, and its durations use the shared tokens. Link, validation and save logic stay | D-70 (owner) |
| Tooltips through `setTooltip`, never `title=` | Matches Obsidian tooltips and works in popout windows | D-71 |
| `scripts/check-ui.mjs` (`npm run check:ui`) fails on any style defect that its `ALLOWED` list of owner exceptions does not name | A measurable gate for a visual phase. It is a dev tool outside the bundle | D-72 |

The owner answered the former open Phase C items. None is open, and D-69 is a trial:

| Item | Decision |
|---|---|
| D-61 | Two-row toolbar (navigation row, action row), no "Options:" label. The one-row layout is dropped. Navigation row 36 px, action row 36 px (raised from 32 px after review), status line 24 px and right-aligned. Fixed chrome in the main column is 96 px, down from 110 px; acceptance is 96 px or less |
| D-63 | Compact flat metadata header with glyph, name and path, in place of the gradient tile. The smaller-tile alternative is dropped |
| D-65 | The word "file" stays in user-facing text; "note" is not used |
| D-66 | No screenshots are committed and none go in the README. Captures stay local under `docs/ui/baseline/` and `docs/ui/after/`, which are git-ignored, and serve review and the B7 pixel-identical check |
| D-67 | Theme_Matrix: Default light and dark, Minimal, Things and Catppuccin |
| D-68 | Status line shows only "Ready" or "Working"; no item counts |
| D-69 | Path bar breadcrumb whose segments are clickable, as a trial. Segments are `<button>` elements that call the existing folder-open path; the last segment is not a button. The change is committed separately from the restyle so it can be reverted alone, which leaves a non-clickable breadcrumb with the same look. This is the one exception to D-57 |
| D-70 | The Raindrop button keeps its fixed Raindrop blue and its hover-revealed label. C6-04 was skipped on purpose. `check:ui` allows its two color literals and two pixel font sizes through `ALLOWED`, and its motion durations use the shared tokens |

### Research summary

- Obsidian API: `Vault.adapter` (`read`, `write`, `exists`, `list`, `rename`, `remove`, `mkdir`), `normalizePath`, `FileManager.processFrontMatter`, `FileManager.trashFile`, `Vault.process`, `parseYaml`, `MetadataCache` events `changed` and `resolved` (the plugin uses `changed` only as a trigger to re-read the note, never as a data source, D-50; it does not gate startup on `resolved`, because `resolved` fires again after every edit, D-49), `app.vault.configDir`, `activeDocument` and `activeWindow` for popout support. See [docs.obsidian.md](https://docs.obsidian.md). Obsidian's plugin guidelines forbid `console` noise, require `register*` helpers for cleanup, and ask for sentence case. These shape Requirements 3, 9 and 19.
- Web Crypto: `crypto.subtle.digest('SHA-256', bytes)` in Electron returns the same bytes as Node `createHash('sha256')` for the same UTF-8 input, so the hashed file names stay identical.
- Test tooling: Vitest with a hand-written `obsidian` module mock (alias in `vitest.config.ts`) and `fast-check` for property tests. Cycle check: `madge --circular` or ESLint `import/no-cycle`. Dead export check: `knip`. Layer rule: ESLint `no-restricted-imports` per directory.
- Obsidian styling: the [CSS variables reference](https://github.com/obsidianmd/obsidian-developer-docs/tree/main/en/Reference/CSS%20variables) documents the variables Phase C maps to (`--background-*`, `--text-*`, `--interactive-accent`, `--divider-color`, `--size-4-*`, `--radius-*`, `--icon-*`, `--font-ui-*`, `--color-*`, `--nav-item-*`, `--tag-*`). `setIcon` and `setTooltip` are in the `obsidian` typings (1.14.4). The variables were checked in the running app in C0-02 (Default dark): all 28 are defined; `--icon-m` is 16 px like `--icon-s`, `--nav-item-padding` is `4px 8px 4px 24px` (chevron room), `--divider-width-hover` is 3 px and `--tag-radius` is `2em`. Obsidian class names are not a public API, so the plugin borrows only a short list and gives each a token fallback.
- Svelte 5 runes: a `$state` object in a `.svelte.ts` module is shared reactive state. `$derived` values must not be assigned. `bind:this` plus exported functions are replaced by props and state.

## Architecture

### Layers and dependency rules

```mermaid
flowchart TB
  MAIN["main.ts: lifecycle only"] --> SVC["services.ts: createServices()"]
  SVC --> UI["ui/: view, TreeState, components, modals, lockStatus, workspaceHelpers"]
  SVC --> APP["app/: Orchestrator, UiApi, TreeQueries, OperationLock, ChangeBus, TreeSynchronizer, Journal"]
  UI --> APP
  APP --> OPS["operations/: fileOps, folderOps, clipboardOps, tagTreeOps, attribute*"]
  OPS --> DOM["domain/: TreeRoot, TagNode, FileLeaf"]
  OPS --> IO["io/: noteEditor, folderMetaStore, clipboard"]
  APP --> IO
  APP --> DOM
  IO --> OBS["Obsidian API"]
  UI --> OBS
  TYPES["types/ and utils/: shared, no upward imports"]
```

Rules, each enforced by a check in CI:

1. Dependencies point downward. A cycle check fails the build (Req 9.4).
2. `domain/` imports nothing from `obsidian`, `io/`, `app/`, `ui/` or Svelte (Req 16.2).
3. `operations/` does not acquire the lock, does not import `Modal`, and does not import `app/uiApi` (Req 14.5, deadlock rule).
4. The backend does not import `svelte/store` or the Plugin class (Req 10.10). Services see the plugin only through `PluginContext`.
5. Svelte components import only `UiApi`, `TreeQueries` types, view-model types and `TreeState` (Req 15.4).
6. No source file imports `fs`, `path` or `crypto` (Req 7.10).
7. `utils/notify.ts` is the only module that imports `Notice` from `obsidian`. Only `ui/`, `main.ts` and `app/` call it. `operations/` and `domain/` do not (Req 4.22, 4.29).

### Write flow

```mermaid
sequenceDiagram
  participant C as Svelte component
  participant A as UiApi
  participant O as Orchestrator
  participant L as OperationLock
  participant X as operation module
  participant I as io (noteEditor, folderMetaStore)
  participant T as domain tree
  participant B as ChangeBus
  C->>A: command
  A->>O: run(label, fn)
  O->>L: enqueue, new OperationContext(batchId)
  L-->>O: turn granted, busy published
  O->>X: execute(ctx)
  X->>I: physical edit
  I-->>X: ok or error
  X->>T: virtual edit (only after physical success)
  X-->>O: Result
  O->>B: emit scope
  O->>L: release in finally
  O-->>C: Result (Notice on failure)
```

### Sync flow

```mermaid
flowchart LR
  EV1["vault create, rename, delete"] --> Q{"lock busy? (B1)"}
  EV2["vault modify, metadataCache changed"] --> DEB["batch debouncer keyed by note path: 400 ms quiet, 2000 ms max wait"]
  DEB --> Q
  Q -->|yes| HOLD["hold event"] --> DRAIN["queue drained"] --> SKIP
  Q -->|no| SKIP["skip notes that no longer exist"]
  SKIP --> DIFF["fresh read, idempotent diff"]
  DIFF --> TREE["batchTreeUpdates: apply to tree"]
  TREE --> EMIT{"anything changed?"}
  EMIT -->|yes| INV["invalidate cache, one view refresh and scoped event per batch"]
  EMIT -->|no| NONE["no refresh"]
```

Create, rename and delete are handled at once. A delete cancels the waiting change of that note, and a rename hands it to the new path. `modify` and `changed` both feed one batch debouncer under the path of the note, so the two events of one save count once and a burst of notes becomes one batch. The batch skips a note that no longer exists, reads each remaining note fresh (D-50), applies an idempotent diff inside `batchTreeUpdates`, and invalidates the cache and refreshes the views once, only if a handler recorded a change. The hold and drain branch is B1 work (D-23). Until then, an event that arrives while a plugin operation holds the lock flag is dropped (Req 6.62).

### UI styling layer (Phase C)

The styling layer adds no import direction. It lives in `styles.css`, in scoped component styles and in `ui/` (the `Icon` component and the `tooltip` action, which import only `obsidian`). `scripts/check-ui.mjs` is a dev tool outside the bundle and is not part of the layering rules.

```mermaid
flowchart TB
  OBS["Obsidian and theme CSS variables"] --> TOK["--tf-* tokens on .tag-folder-explorer"]
  TOK --> GLOB["styles.css: shell, panes, borrowed-class rules"]
  TOK --> SCOPED["Component scoped styles"]
  TOK --> ICON["Icon component: setIcon, 3 sizes"]
  SCOPED --> UIc["Svelte components"]
  GLOB --> UIc
  ICON --> UIc
  GUARD["scripts/check-ui.mjs (dev tool)"] -.reads.-> GLOB
  GUARD -.reads.-> UIc
```

**Three tiers (D-58).**

| Tier | Meaning | How |
|---|---|---|
| Inherit | Anything a user or theme can change | Obsidian variables only: colors, fonts, sizes, radii, borders, icon size and stroke, hover and selected fills, focus ring |
| Borrow | Structures Obsidian draws well | A short class list, each with a token fallback (below) |
| Own | What makes the plugin recognizable | Three-pane layout, path bar, card grid and details table, pin and legend markers, metadata panel, and the rule "tag folders carry the accent, notes are neutral" (D-62) |

**Token layer.** About 30 tokens, defined once on `.tag-folder-explorer` and never on `body` or `:root`. Each maps to an Obsidian variable (`--tf-font-title` is a `calc()` over `--font-ui-medium`). Only `--tf-duration` (120ms) and `--tf-ease` (ease-out) are constants.

| Token group | Maps to |
|---|---|
| Surfaces: `--tf-bg`, `--tf-bg-panel`, `--tf-bg-toolbar-nav`, `--tf-bg-toolbar-action` | `--background-primary`, `--background-secondary`; the two toolbar tokens are a `color-mix()` of `--tf-bg` at 94% and 97% with `--text-normal` |
| Fills: `--tf-bg-hover`, `--tf-bg-active`, `--tf-bg-selected` | `--nav-item-background-*`, with `--background-modifier-*` fallbacks |
| Lines: `--tf-divider`, `--tf-border` | `--divider-color`, `--background-modifier-border` |
| Field: `--tf-bg-field` | `--background-modifier-form-field` (text area and input background) |
| Text: `--tf-text`, `-muted`, `-faint`, `--tf-accent-text` | `--text-normal`, `--text-muted`, `--text-faint`, `--text-accent` |
| Accent and state: `--tf-accent`, `--tf-danger`, `--tf-success` | `--interactive-accent`, `--text-error`, `--text-success` |
| Focus: `--tf-focus-ring`, `--tf-focus-shadow`, `--tf-focus-shadow-inset` | `--background-modifier-border-focus`; a 2 px ring from it (outer for buttons and pills, inset for cards, rows and summaries). Only `:focus-visible` draws it |
| Radii: `--tf-radius-control`, `-s`, `-m` | `--clickable-icon-radius`, `--radius-s`, `--radius-m` |
| Space: `--tf-gap-1` to `--tf-gap-6` | `--size-4-1` to `--size-4-6` |
| Type: `--tf-font-smaller`, `-small`, `-medium`, `--tf-weight-*` | `--font-ui-*`, `--font-medium`, `--font-semibold` |
| Title type: `--tf-font-title` | `calc(var(--font-ui-medium) * 1.2)`, used only for the metadata header name (semibold, `--tf-text`) |
| Glyphs: `--tf-icon-s`, `-xl` and `--tf-icon-stroke-s`, `-xl` | `--icon-s`, `--icon-xl`, `--icon-s-stroke-width`, `--icon-xl-stroke-width` (`--icon-m` is not used) |
| Legend: `--tf-legend-red` to `-purple` | `--color-red` to `--color-purple` (D-60) |

**Rules.**

- Two surface tiers: content on `--tf-bg`, side panels on `--tf-bg-panel`. The two toolbar rows are the one exception: the navigation row uses `--tf-bg-toolbar-nav` and the action row uses `--tf-bg-toolbar-action`, a lighter tint. Both are a `color-mix()` over Obsidian variables, tinted toward the text color so they separate from the content in light, dark and community themes, and neither is a color literal. Hover and selection use the fills. No `-alt` tiers, no gradients.
- One divider style: a hairline in `--tf-divider` between panes.
- A 4 px grid from `--tf-gap-*`. No raw pixel margins.
- One radius per role: icon buttons `--tf-radius-control`, rows and inputs `--tf-radius-s`, cards and panels `--tf-radius-m`, pills `--tag-radius`.
- Glyph sizes: toolbar, row, panel and header 16 px (`--icon-s`), card and metadata hero 32 px (`--icon-xl`). Two sizes only.
- Hover, selection and drag states change background, `outline` or `box-shadow`, never size (Req 21.18).
- One duration and one easing, no animation under `prefers-reduced-motion` (Req 21.20).

**Borrowed classes and fallbacks.** Obsidian class names are not a public API. Each borrowed class must still look acceptable with no style.

| Borrowed | Where | Fallback |
|---|---|---|
| `tree-item`, `nav-folder`, `nav-file`, `tree-item-self`, `tree-item-inner`, `tree-item-flair`, `tree-item-children`, `is-collapsed`, `is-active` | Left tree | Row styles set from `--nav-item-*` in plugin rules |
| `clickable-icon` | Toolbar icon buttons | A `--tf-*` button rule gives the same look |
| `mod-cta`, `mod-warning` | Dialog buttons | Buttons stay usable, only emphasis is lost |
| `modal-button-container`, `modal-title`, `modal-content` | Dialogs | The dialog still lays out |
| `setting-item` family | Settings tab | Provided by the `Setting` API |
| `tag` look | Pills in the metadata panel | Built from `--tag-*` variables, not the class |

Native components stay native: `Menu`, `Modal`, `Setting`, `Notice`, `setIcon`, `setTooltip`.

### Phase A strategy

Phase A keeps the current structure. Each sub-phase records the lint count before and after in its overview (Req 19.12). Every task ends with `npm run lint`, `check`, `test` and `build` passing (Req 19.10).

| Group | Design approach |
|---|---|
| A0 | ESLint 10 flat config with `eslint-plugin-obsidianmd` and type-aware rules; Prettier with tabs; Vitest with `obsidian` alias mock; remove `.eslintrc`, `.eslintignore`, `builtin-modules`, unused packages; stop tracking `dist/` copies and `mainold.ts.txt`; keep rollback samples under `docs/`; `tsconfig.json` enables `strict` and keeps `noUnusedLocals` off (D-17) until the lock refinement |
| A1 | Create `src/types/` (`frontmatter.ts`, `folderMetadata.ts`, `result.ts`, `clipboard.ts`, `nav.ts`, `obsidianShims.ts`, view models). Type `processFrontMatter` callbacks, parse JSON through `parseFolderMetadata(unknown): FolderMetadata`, return `Result<T>` everywhere. Prefer guards and `unknown` narrowing to `as` |
| A2 | Mechanical edits: unused imports and variables (D-17 lock-related code stays unchanged as documented lint exceptions), escapes, `activeDocument`, `activeWindow`, `createEl`, `app.vault.configDir`, sentence-case labels with unchanged IDs, delete rollback and test handlers, one copy of hash and path helpers (the file-name sanitisers were removed later in A3, see D-38 and D-39), `logger` utility, `import type` |
| A3 | Await or handle every promise; synchronizer completes tree update before broadcast (executed in A3-01; the rename-into-excluded-folder miss is recorded as D-37 and left unchanged); await unmount before mount (executed in A3-02: render queue, `closed` flag on close, `getState` falls back to the restored navigation state while no component exists); commands and `activateTagExplorerView` handle errors with a Notice, and `initializeTreeSafely()` guards both startup paths (executed in A3-03, user notices in A3-05); modals take async callbacks; `Notice` on failure; modal stay-open or close policy from task A3-05. Executed in A3-04: modals are async-aware through a shared `confirmThenClose`. The confirm button is disabled while the handler runs. The modal closes after success. On failure it stays open, re-enables the button and shows `Notice("Action failed: <reason>")`. The 12 `onConfirm` callbacks go through `requireSuccess`, which throws the operation's error text when the `Result` failed. The `trigger*Modal` functions no longer invalidate the cache or broadcast when the dialog opens. Name-check follow-ups (D-38, D-39): `utils/nameValidation.ts` provides `checkFileName`, `checkFolderName` and `InvalidNameError`. Names are checked, never cleaned. An unsafe name is refused before anything is touched, the dialog stays open and the notice lists the disallowed characters. Folder names trim, turn each whitespace run into one `_` and accept only `A-Z a-z 0-9 _ -`. The create flows check the name before the lock flag is taken. A blank name means `Untitled`. D-40 (non-ASCII folder names) is open and keeps ASCII only. Executed in A3-05: `utils/notify.ts` provides `notifyInfo`, `notifyError`, `reportFailure` and `reportResult`, and is the only module that creates a `Notice`. `utils/messages.ts` holds the `MESSAGES` object. `UserMessageError` in `types/result.ts` marks errors shown as written (`InvalidNameError` is one). The constant `BUSY_ERROR` replaces the 47 `"Inconsistency flag is true"` strings (same text). Operations show no notices, because reads such as `readLegendStatusOfFile` run once per row. Notices are applied in `main.ts`, the modal confirm handlers, `MainView`, `TagExplorer` and `MetadataView`. The paste notices were added in A4-05 (`reportPasteResult`), and `revealFileInNavigation` waits for B4-06. B1-02 removes `BUSY_ERROR` and the busy branch of `reportFailure`. B5-02 replaces the `reportResult` calls with `UiApi` calls |
| A7 | Vitest suites for tree build, sync, table-driven attribute logic, helpers, golden files in `src/__tests__/golden/`, `FolderMetadata` round-trip, and `docs/manual-test-checklist.md` (A7-05, sections listed under Testing Strategy; the first run is performed by a person and recorded in its Run record before A4 starts; items tagged "(after A4-xx)", "(after A5)", "(after A6-01)", "(after B7)" or "current behavior" are updated by the task that changes them; clipboard copy, cut and paste, hard delete and lock, unlock and direct folder color have no UI and are covered by unit tests). `treeBuild.test.ts` and `syncDiff.test.ts` record the D-41 space-in-tag-segment behavior as current behavior (`my tag` becomes `my_tag` in `addChildNode`, but lookup uses the typed name). The attribute table (A7-03) records the legend, pinned and lock findings as current behavior (folder legend writes that are skipped once `SelfLegend` exists, the refused folder pin lock that still writes, an unlock that pins, a second legend color on one note), and A4-12 to A4-17 flip those scenarios deliberately, one task at a time (Req 5.12) |
| A4 | `trashFile`; `noteEditor` read via `vault.read` plus `parseYaml`; only the first build after launch (`TreeRoot.create`) is cache-first, with a direct read for notes without a cache entry, and every later `recomputeTree` reads fresh (A4-02: the mode `cached` or `fresh` is a parameter down to `processFile`, not a field; `readFrontmatterCached`, `readFrontmatterFresh` and `readFrontmatter(app, file, mode)` live in `utils/frontmatter.ts`, move to `io/` in B6, and no read helper uses `processFrontMatter`); startup build (A4-03, D-49): the tree is built once at layout ready (`workspace.onLayoutReady`) with `TreeRoot.create`, with no `resolved` listener and no `resolvedLinks` check, because `resolved` fires again after every edit and the build is correct without waiting; `getTreeStatus()` reports `building`, `ready` or `failed`; `TagExplorerView` shows "Building tag tree..." or "The tag tree could not be built. Reload the plugin to try again." (Obsidian `pane-empty` class, no new CSS) until the build ends, then the plugin calls `renderIfNotMounted()` on every open view inside the render queue; step 4 of the plan (build from `getMarkdownFiles()`) is deliberately not changed and is revisited in B6; a stale persisted cache entry is corrected by the `changed` handler of A4-04; A4-04 as executed (D-50): `utils/debounce.ts` provides `createBatchDebouncer({ delayMs, maxWaitMs, run })` with `schedule`, `cancel`, `flush` and `dispose`, one quiet-period timer for all notes, `maxWaitMs` so a steady stream cannot delay a batch forever, batches that never overlap, errors logged so the next batch still runs, and `window.setTimeout`; `eventlistener.ts` sets `SYNC_DEBOUNCE_MS = 400` and `SYNC_MAX_WAIT_MS = 2000`, handles create, rename and delete at once, feeds `vault.modify` and `metadataCache.changed` into the debouncer under the note path, lets a delete cancel the waiting change and a rename hand it to the new path, and skips notes that no longer exist when the batch runs; `orchestrator.ts` gets `batchTreeUpdates(work)` and `treeChanged()`, so the outermost batch invalidates the cache and refreshes the views once, only if something changed; `main.ts` creates and subscribes the listener before the tree build, holds events until `attach(orchestrator)`, disposes the listener when the build fails and in `onunload`; deviations: step 3 of the plan (use `cache.frontmatter`) is not done (D-50), `modify` stays next to `changed`, own-write detection and the replay queue stay in B1, and one timer serves all notes; A4-05 as executed (D-51, default): `types/clipboard.ts` has `CLIPBOARD_TYPE`, `MAX_CLIPBOARD_ITEMS` (10,000) and `readClipboardPayload(items)` answering `ok`, `none`, `invalid` or `too-large` and never throwing, and copy, cut and paste use the one constant; `pasteFilesAndFolders` maps the results to "Could not read the clipboard." (cause logged), "Nothing to paste.", "The clipboard does not contain tag folder items." and "Too many items to paste. The limit is 10,000." (size check before any item is looked at), skips items that no longer exist or would be pasted into themselves or their own subfolders and lists them in `invalidFiles` and `invalidFolders` while the paste succeeds, fails with "None of the copied items can be pasted here." when nothing is left, releases the lock flag on every return and returns `UserMessageError`s; the `blind` parameter is removed (orchestrator and controller); `utils/notify.ts` has `reportPasteResult(result)` (failure shown as written, success silent unless items were skipped: "Skipped N items that no longer exist or cannot be pasted here."), which the paste control calls instead of `reportResult` when built; sub-operation results stay ignored by paste (B4-04) and no UI calls paste yet; tests in `src/__tests__/pasteClipboard.test.ts`; window-scoped listeners; the ribbon icon and the command keep opening a new tab (D-52, A4-07 removed); `parseExcludedFolders`; one debounced rebuild when "Folders to skip in tree" changes (D-54; whole-path-segment matching of entries, D-53 decided); A4-09 as executed (D-30 decided, keep; D-34 default): deleted `extractAllTagsFromFileBody`, `removeTagFromFileBody`, `removeTagFromFile`, `replaceTagInFileBody`, `replaceTagInFile` and `convertBodyTagsToYaml`, plus `readAllTagsFromFile`, `hasTag` and `hasTagAnywhere` (no caller; the first mixed in body tags, D-02); `shiftTagsFromBodyToMetadata` (command `pull-tags-into-frontmatter`) reads the note once with `vault.read`, finds tags with the pure parser `utils/bodyTags.ts` (skips the properties block, fenced code, inline code, headings and numbers), writes only through `processFrontMatter`, never writes the body, and does not write when nothing is to be added; behavior change: an unusable body tag (for example `#café`) is now skipped and the other tags are added, where before it aborted the command with the failure notice (the notice now shows only when the note cannot be read or written); tests in `src/__tests__/pullTags.test.ts`; the README text (YAML-only scope) is still due in A6-03; A4-10 as executed: every error return of a method that takes the lock flag releases it. Two real leaks were fixed in `orchestrator.ts`: `renameFolder` (failed removal of the old tag) and `removeFileFromFolder` (missing `TFile`), each now resets the flag before returning. A scan over the 53 flag-taking methods (54 catch blocks, all reset) found no other leak: the name checks in `createFileInTagFolder` and `createFolderInFolder` return before the flag is taken, and `recomputeTreeFromSettings` resets in a `finally`. Tests in `src/__tests__/flagRelease.test.ts` (11 tests, 3 failed on the old code), and the characterization test in `attributeProtocol.test.ts` that pinned the leak now expects the flag released. B1-02 replaces the flag and reuses the tests; A4-11 as executed: renaming a folder to its own current name is a no-op that returns the current path, edits no note, renames no metadata file and does not broadcast. Owner decisions: a case-only change stays a new name, and an unchanged name closes the dialog without a notice. `moveFolderToFolder` is unaffected. The owner decision on D-41 is requested before the read and sync changes start. Default: keep the current behavior. A fix would use one shared segment-lookup helper (Req 5.8, 5.11, 6.24). Executed in A4-06: pointer-capture resize handles (`utils/pointerDrag.ts`), window-aware click timer (`utils/windowTimer.ts`), hide-metadata class on all open documents with a `window-open` listener (`utils/windowDocuments.ts`), the guard test `popoutSafety.test.ts`; the 200 ms delay in `revealFileInNavigation` is left alone. A4-12 to A4-17 fix the legend, pinned and lock logic (Req 6.25 to 6.47), tests first, each failing on the current code. A4-12 (D-42): folder legend set replaces an existing color, clear, lock and unlock really write, and the refusals are "This folder's legend is already <color>", "This folder has no legend color to remove", "SelfLegend is already locked", "SelfLegend is already unlocked" and "SelfLegend is locked"; the folder callers continue when a legend call is refused. Executed: the four methods read `SelfLegend` first and write through one helper, `writeFolderLegend` (replace when the folder has a metadata file, add otherwise). Only `moveFolderToFolder`, `duplicateFolder` and `recreateFolder` call them, to reset a color and lock; they ignore the result and only call when the folder has a color, so a refusal never happens. Effect: recreate and duplicate clear color and lock on the new copy (the original keeps them), and move clears them on the moved folder, as it already did for the pin. `folderLegendCallers.test.ts` pins this. A4-13 (D-43): one legend color per note and tag path, set removes the entry from the other color lists in the same `processFrontMatter` call, the same color is refused with "This note's legend is already <color>". Executed: `addLegendToFile` pre-checks with a fresh read, then checks and writes in one `processFrontMatter` callback and also refuses a locked entry under any color; `cycleLegendOfFile` and `updateLegendOfFile` remove the entry from every other color list when they change a color, so old two-color notes are repaired by the next change and nothing is rewritten at load time. Correction to the callers: `moveFileToFolder` and `copyFileToFolder` do not carry a legend; the callers that add one for a new tag path are `moveFolderToFolder`, `duplicateFolder` and `recreateFolder`, tested in `legendOneColor.test.ts`. Known leftover: with two colors on one tag path the reader shows the first color from Red to Purple while cycle and update start from the last, until the next change repairs it. A4-14 (D-44): the locked-legend refusal names the tag path, `File has locked tag path: 🔒/ <tagPath>`. A4-15 (D-45, executed): `modified` is set in the lowest write layer on every successful change of a folder JSON, never on a refused or unchanged write, and `created` is untouched. The rule lives in one function, `writeFolderJson` in `fileEditor.ts`, used by `metadataAddNewProperty`, `metadataReplaceExistingProperty`, `metadataAppendToProperty` and `metadataRemoveSpecificProperty`. A write that would store what is already stored (same values, key already there, key to remove not there, empty payload on a missing file) is not done. A `modified` value that a caller passes next to other keys is ignored. A payload that holds only `modified` is kept as an explicit touch, which the structural operations (move, copy, rename, create, remove) use to mark the old and new parent folders as changed. `metadataRenameFile` only moves the file, and the name and path rewrite that follows refreshes `modified`. `TagNode.createNewMeta` writes `created` and `modified` as one instant. The 18 `updateContent["modified"]` lines in the attribute methods and the one in `writeFolderLegend` were removed. A4-16 (D-46, executed): the six status readers (legend, pinned and bookmark, for notes and folders) never take, set or read the flag and never return the busy text; the owner parameter stays as an unused _owner (default false) until B1-02 removes it; nothing passed 	rue; 50 parallel reads return 50 real answers, and a read during a write returns the old or the new value; tests in ttributeProtocol.test.ts. A4-17 (D-48): lock and unlock are checked state transitions (see "Lock and unlock state tables"). A4-15 goes before or with A4-12 and A4-17, and A4-12, A4-13 and A4-17 go together. D-47 quirks stay (bookmark remove on an unbookmarked folder returns "already false", empty lists stay in the YAML). The lock UI is not built, and D-17 still applies: the lock-related code stays and is fixed, not removed or renamed |
| A5 | `folderMetaStore` over `vault.adapter` with `normalizePath`, Web Crypto hash, cache loaded before tree build, write-through, move to `.trash/TagNodeMetadata/` on delete (A5-03, D-31 decided: a clash replaces the older trashed file, the older copy is kept if the write fails, restore tests added). A5-01 and A5-02 executed: `io/folderMetaStore.ts` (class, `MetaAdapter`) and `io/folderJson.ts` (pure merge rules, D-45) were created in `io/` straight away, so B6-02 does not need to move them. `checkIfTagIsValid` moved to `utils/tags.ts` (`fileEditor` re-exports it). The hash is `hashTagPathAsync` in `utils/hash.ts`. `TreeRoot.create(app, settings, store?)` builds and loads the store from `app.vault.adapter` when none is passed. `TagNode` takes the store instead of `App`, `TagNode.updateMeta` is async (`Promise<boolean>`) and its callers await it, and `populateEmptyTagFoldersFromMetadata` reads `store.allPaths()`. `recomputeTree` waits for background writes (`whenIdle`). Constructors and `removeChildNode` use `createStaged` and `removeStaged` (D-55). The `fileEditor.ts` `metadata*` functions, the synchronous `hashTagPath` and `getVaultBasePath` were deleted, not wrapped. The lint config has a `no-restricted-imports` rule for `fs`, `path`, `crypto` and `electron` (and the `node:` forms) in `src/`, and no such import is left. A leading `#` is dropped in one place, so a tag node path that starts with `#` now uses the same file the readers always used. Known difference: `load()` keeps only files whose name is the hash of their own `path`. Executed in A5-05 (verification): the async ripple was already done in A5-02 and no floating promise is left; `src/__tests__/golden/folderMetadataScenario.txt`, produced by the pre-A5 code (commit 2204dc0, Node `fs`) from 18 folder operations, matches the current output byte for byte (file names, content, key order, 2-space indentation, no trailing newline, trash content) in `storageVerification.test.ts`; read-only use writes nothing to the adapter; the start time with the real Obsidian adapter is a manual item. Found, not fixed: `duplicateFolder` on a top-level folder fails with 'Failed to retrieve created duplicate node' before and after A5, to be handled in B4-03 |
| A6 | Version sync across manifest, `package.json`, `versions.json`; author `semisenioritis`; MIT `LICENSE`; README; GitHub Actions release with attestations (A6-04 skipped by the owner: no workflow in Phase A, the release findings stay open, `npm run check:versions` from A6-01 can be wired into CI later); settings tab (A6-05 executed: D-33 default applied, so `display()` stays, `minAppVersion` stays 1.7.2 and `settings-tab/prefer-setting-definitions` stays as one accepted lint finding; `settings.ts` has `normalizeSettings(raw)`, which gives a missing or wrong-typed field its default, drops unknown fields and always returns a new object; `loadSettings` uses it and the plugin starts from a copy of `DEFAULT_SETTINGS`; tests in `src/__tests__/settings.test.ts`); docs files |

### Phase C strategy

Phase C changes markup classes, CSS, icons and strings only (Req 21). Rules for every task:

| Rule | How |
|---|---|
| CSS first | `MainView.svelte` holds 12 near-identical item blocks (3 view modes x pinned or not x folder or file). Change shared classes and tokens, not each block |
| Scripted mechanical edit | Where markup must reach all 12 blocks (icons, class names), one reviewable script performs the edit, and the block count is checked before and after |
| Green at every step | `npm run lint`, `check`, `test`, `build` pass after each task and the plugin loads in the test vault (Req 21.5) |
| Before and after captures | Each task attaches captures of the surfaces it touched in at least Default light and Default dark. C9 repeats the full Theme_Matrix (Req 21.6) |
| Script touch | A script change is limited to presentation wiring (for example a class for the selected row) and is listed under "Script touch" in the task record (Req 21.3) |
| No behavior change | Each task record says "no behavior change" (Req 19.13). A task that cannot say so stops and asks the owner |
| No new dependency | No icon pack, no CSS framework (Req 21.31) |

| Step | Content |
|---|---|
| C0 | Test vault, Theme_Matrix, baseline captures, published Design_Language. No style change before C0 ends |
| C1, C2 | Foundations: token layer, legend palette, class prefix fixes (C1); `Icon` component on `setIcon` and removal of pasted SVG (C2). C3 to C7 consume them |
| C3 to C7 | Shell and toolbars (with the `tooltip` action in C3-02, needed before C7; navigation row 36 px, action row 36 px, status line 24 px and right-aligned, fixed chrome 96 px or less, D-61), tag tree, main view, metadata panel, dialogs, menus, settings and wording |
| C8 | Sweep: one set of hover, focus, active, busy and error rules; one duration and easing; reduced motion |
| C9 | Theme_Matrix pass, `check:ui` clean (no hit beyond `ALLOWED`), updated manual checklist, "after" captures, `docs/ui-design-language.md`, owner sign-off |

## Components and Interfaces

### PluginContext and composition root (`services.ts`)

```ts
export interface PluginContext {
	readonly app: App;
	readonly manifest: PluginManifest;
	readonly settings: TagFolderSettings;
}

export interface Services {
	lock: OperationLock;
	bus: ChangeBus;
	journal: Journal;
	noteEditor: NoteEditor;
	folderMetaStore: FolderMetaStore;
	tree: TreeHolder;           // holds TreeRoot after initial build
	orchestrator: Orchestrator;
	queries: TreeQueries;
	uiApi: UiApi;
	synchronizer: TreeSynchronizer;
}

export function createServices(ctx: PluginContext): Services;
```

`main.ts` (about 120 lines) loads settings, calls `createServices`, registers the view, commands and ribbon, wires `eventListener.ts` through `registerEvent`, and builds the tree once at `workspace.onLayoutReady` without waiting for the metadata cache (D-49). The listener is created and subscribed before the build and holds the events it receives until `attach(orchestrator)` is called after the build, so a note that Obsidian re-indexes during the build is synced afterwards (Req 6.52, 6.59). The plugin disposes the listener when the build fails and in `onunload` (Req 6.60). It registers no `resolved` listener, because `resolved` fires again after every edit. Nothing public on the plugin is nullable (Req 9.7): the tree sits behind `TreeHolder`, and consumers receive services after construction.

### OperationLock

```ts
export interface LockState { busy: boolean; label: string | null; queued: number }
export interface OperationLock {
	run<T>(label: string, ctx: OperationContext | null, fn: (ctx: OperationContext) => Promise<T>): Promise<T>;
	readonly busy: boolean;
	subscribe(listener: (s: LockState) => void): () => void;
	whenIdle(): Promise<void>;
}
```

- A promise chain runs one top-level operation at a time. A thrown error rejects only that call; the chain continues.
- If `ctx` is supplied, the call is nested: it runs immediately inside the parent's turn and shares the `batchId`.
- A listener that throws does not break the lock.
- An operation over about 30 seconds logs a warning and is not abandoned.

### OperationContext and Journal

```ts
export interface OperationContext {
	readonly batchId: string;
	readonly parent: OperationContext | null;
	readonly label: string;
	readonly startedAt: number;
}
export interface JournalEntry { batchId: string; seq: number; label: string; kind: JournalKind; target: string; before?: unknown; after?: unknown }
export interface Journal {
	record(ctx: OperationContext, e: Omit<JournalEntry, 'batchId' | 'seq'>): void;
	endBatch(ctx: OperationContext, outcome: 'ok' | 'error'): void;
}
export const noopJournal: Journal;
```

### Orchestrator

```ts
export interface Orchestrator {
	run<T>(label: string, fn: (ctx: OperationContext) => Promise<Result<T>>): Promise<Result<T>>;
}
```

`run` takes a lock turn, creates the context, executes `fn`, converts thrown errors to `fail(message)` plus a logged error (Req 10.12), calls `journal.endBatch`, emits the change scope and releases in `finally`. It stays at about 200 lines or less (Req 14.9). All methods of `operations/*` take `ctx` first.

### ChangeBus and TreeQueries

```ts
export type ChangeScope =
	| { kind: 'tree' }
	| { kind: 'node'; path: string }
	| { kind: 'file'; path: string };
export interface ChangeBus {
	emit(scope: ChangeScope): void;
	subscribe(l: (s: ChangeScope) => void): () => void;
}

export interface TreeQueries {
	leftTree(): LeftTreeVM;
	mainView(tagPath: string): MainViewVM;   // rows include legend, pinned, bookmark statuses
	rightPanel(tagPath: string): RightPanelVM;
	rowDetails(tagPath: string, filePath: string): RowDetailsVM;
}
```

- Queries are synchronous, read-only and take no lock. An unknown request returns an empty or not-found view model, never the whole `TreeRoot` (Req 12.4).
- `FileLeaf` keeps an attribute snapshot refreshed by writes and sync, so `mainView` needs no per-row async call (Req 12.2).
- Scope refresh: a `file:<path>` event refreshes only the sections that show that file; `node:<path>` refreshes the node's views; `tree` refreshes the left tree and the current view. `refreshKey` counters disappear.

### TreeSynchronizer

```ts
export interface TreeSynchronizer {
	onCreate(f: TAbstractFile): void;
	onRename(f: TAbstractFile, oldPath: string): void;
	onModify(f: TAbstractFile): void;
	onDelete(f: TAbstractFile): void;
	onMetadataChanged(f: TFile): void;
}
```

Behavior: per-note debounce coalesces a burst into one sync (Req 6.7). If the lock is busy, the event is queued and replayed after `whenIdle()` (Req 11.2, 11.3). A sync reads tags fresh, diffs them against the tree and applies only differences, so applying the same event twice gives the same tree (Req 11.4). After applying, it emits a scoped event. It awaits the tree update before the broadcast (Req 4.2).

### AttributeService

```ts
type Kind = 'legend' | 'pinned' | 'bookmark';
type Target =
	| { type: 'file'; filePath: string; tagPath: string }
	| { type: 'folder'; tagPath: string };

export interface AttributeDescriptor {
	kind: Kind;
	fileKey: string;               // frontmatter key
	folderKey: string;             // JSON key
	valueList?: readonly string[]; // legend colors
	cyclable: boolean;
	lockable: boolean;
	notFound: string;
	transitions: StateTable;       // lock and unlock state tables as data (A4-17, B3)
}

export interface AttributeService {
	add(ctx, d, target, arg?): Promise<Result<void>>;
	remove(ctx, d, target, arg?): Promise<Result<void>>;
	cycle(ctx, d, target): Promise<Result<{ value?: string }>>;
	lock(ctx, d, target, arg?): Promise<Result<void>>;
	unlock(ctx, d, target, arg?): Promise<Result<void>>;
	read(d, target): AttributeStatus;
}
```

Files: `attributeService.ts` (dispatch, guards), `attributeFile.ts` (string-list logic with `🏠/<tagPath>` and `🔒/ <tagPath>`), `attributeFolder.ts` (JSON logic), `attributeDescriptors.ts` (data). Total at most about 600 lines, each at most about 300 (Req 13.7). The 🏠 and 🔒 strings are built in one function (Req 13.5).

Shared flow: resolve target, read state inside the same `processFrontMatter` callback that writes (file) or from the store cache (folder), apply the op to a copy, write, record to the journal, update snapshot, emit. The physical edit precedes the virtual edit (Req 13.8). A 🔒 entry blocks cycling for legend and pinned (D-27). The engine implements the rules as fixed by A4-12 to A4-17, not the old "overwrite `SelfLegend`" quirk (D-35 is superseded by D-42): lock and unlock flip `locked` only, keep the color, and are refused when they do not fit the current state (D-48). The four state tables (note legend and note pinned per tag path, folder legend, folder pinned) become data in the descriptors (`transitions`) and `attributeService.ts` looks the transition up and applies it. For notes, the check and the write happen inside one `processFrontMatter` callback (Req 6.43). For folders, the check and the write are one synchronous read-check-write on the store cache. The folder JSON the engine writes equals the JSON the Orchestrator writes after A4-12 to A4-16 for the same calls (Req 13.9), including `modified` set by the write layer and readers that never take the flag. The unused `metadata` read in the lock methods is preserved (D-17). `docs/lock-design.md` records the state tables and the D-17 quirk, and A6-06 reviewed and extended that file (done). `docs/rollback-design.md` and `docs/architecture.md` also exist. B1-02 also removes the `owner` parameter that the status readers still carry after A4-16 (Req 10.9).

#### Lock and unlock state tables

A state describes one tag path on one note, or one folder. A transition is one operation. Every cell not listed is refused and writes nothing. Source: `A4_behavior_affecting_fixes/17_lock_and_unlock_state_machine.md`.

Note, per tag path (legend and pinned):

| State | `lock` | `unlock` | set / add | clear / remove | cycle or update |
|---|---|---|---|---|---|
| none | → locked (keeps given color for legend) | refused "Legend doesn't exist" / "Pinned doesn't exist" | → owned | refused (not found) | per A4-13 |
| owned(c) | → locked(c) | refused "already unlocked" | per A4-13 (replace, or same color refused) | → none | allowed |
| locked(c) | refused "already has locked tag path" | → owned(c) | refused (locked) | refused (locked) | refused (locked), message names the tag path (A4-14) |

Folder legend (`SelfLegend`):

| State | `lock` | `unlock` | set | clear | cycle or update |
|---|---|---|---|---|---|
| none | → locked(given color, or "") | refused "already unlocked" | → unlocked(c) | refused (no legend) | allowed |
| unlocked(c) | → locked(c) | refused "already unlocked" | → unlocked(new), or refused when same color | → unlocked("") | allowed |
| locked(c) | refused "already locked" | → unlocked(c) | refused "SelfLegend is locked" | refused "SelfLegend is locked" | refused "SelfLegend is locked" |

Folder pinned (`Pinned`):

| State | `lock` | `unlock` | add | remove | cycle |
|---|---|---|---|---|---|
| none or unpinned | → locked (pinned true) | refused "already unlocked" | → pinned | refused or no-op as today | → pinned |
| pinned | → locked | refused "already unlocked" | refused "already pinned" | → unpinned | → unpinned |
| locked | refused "already locked" | → pinned (stays pinned) | refused | refused "Folder pin is locked" | refused "Cannot toggle, folder is locked" |

Invariants:

- A tag path has at most one entry across all colors of a note, and never an owned and a locked entry at once.
- Lock and unlock act on the color the entry already has. The color argument is used only when the state is none.
- A refused call writes nothing: the file or JSON is byte-identical afterwards and `modified` is untouched.
- Lock followed by unlock returns the note or folder to its previous state, color included.
- `modified` is set in one place, the lowest write layer, on every successful change of a folder JSON. It never changes on a refused or unchanged write, and `created` is never touched by a write. The code moves with the metadata write functions to `folderMetaStore` and `io/folderJson.ts` in A5 (already in `io/`), so callers never set it (Req 6.36, 6.37).
- Status readers (legend, pinned, bookmark; note and folder) never take, set or read the lock flag and never return the busy text, so parallel row reads return real values (Req 6.38).
- Existing refusal messages are kept where they exist. Wording of new ones is fixed in A4-17.

### Operation modules

| Module | Functions |
|---|---|
| `fileOps` | create, rename, removeFromFolder, hardDelete (`fileManager.trashFile`), move, copy, updateDescription |
| `folderOps` (and `folderCopyOps` if over about 300 lines) | create, rename, remove, move, duplicate, recreate, updateDescription, updateRaindropLink |
| `clipboardOps` | copy, cut, paste; paste reads the clipboard with `readClipboardPayload`, skips items that no longer exist (D-51) and, from B4-04, reports sub-operations that fail halfway |
| `tagTreeOps` | shared tree helpers |

If a physical edit fails, the function returns `fail(...)` and leaves the tree unchanged (Req 14.10). Name checks live in `utils/nameValidation.ts` (`checkFileName`, `checkFolderName`, `InvalidNameError`; D-38, D-39). The create operations (`fileOps.create`, `folderOps.create`) call them at the top, before any edit. The rename prompt in `ui/modals` calls them before it invokes `UiApi`. `folderOps.rename` does not check the name, because `moveFolderToFolder` passes it a generated name such as `name_1` and a failed check would leave the move half done. `folderOps.rename` returns success with the unchanged path when the new name equals the current name (A4-11), before any note is touched. Lock checks in move, duplicate and recreate stay unenforced; the D-17 lock-related variables (`sourceTagNode`, `fileName`, `currLegendColor` and the lock strings) are carried into the new modules unchanged. They are a backend feature for a later UI (see `docs/lock-design.md`).

### UiApi

```ts
export interface UiApi {
	files: { create; rename; removeFromFolder; hardDelete; move; copy; updateDescription };
	folders: { create; rename; remove; move; duplicate; recreate; updateDescription; updateRaindropLink };
	attributes: { add; remove; cycle; lock; unlock };   // attributes.cycle(kind, target, ...)
	clipboard: { copy; cut; paste };
}
```

Each method wraps `orchestrator.run`. Every method returns `Result<T>` with a precise `T`. The surface is documented in `app/uiApi.ts` only. Modals in `ui/modals` collect input and then call `UiApi`. They use the shared `confirmThenClose` (button disabled while running, close on success, stay open with `Notice("Action failed: <reason>")` on failure; an `InvalidNameError` shows its message as written). A blank name in the new-note and new-folder prompts becomes `Untitled`.

### io layer

```ts
export interface NoteEditor {
	readTags(file: TFile): Promise<string[]>;                 // vault.read + parseYaml
	writeFrontmatter(file: TFile, fn: (fm: Frontmatter) => void): Promise<void>; // processFrontMatter
	trash(file: TFile): Promise<void>;                        // fileManager.trashFile
}

/** The part of DataAdapter the store uses; tests pass a fake that reads and writes a temp directory. */
export interface MetaAdapter {
exists(path: string): Promise<boolean>;
read(path: string): Promise<string>;
write(path: string, data: string): Promise<void>;
mkdir(path: string): Promise<void>;
rename(from: string, to: string): Promise<void>;
remove(path: string): Promise<void>;
list(path: string): Promise<{ files: string[]; folders: string[] }>;
}

export class FolderMetaStore {   // io/folderMetaStore.ts
constructor(adapter: MetaAdapter, now?: () => string);
// sync reads, from memory
has(tagPath: string): boolean;
get(tagPath: string): FolderMetadata | undefined;   // returns a copy
allPaths(): string[];                               // without a leading '#'
load(): Promise<void>;                              // all files into memory before the tree build
// awaited writes: adapter first, cache only after success; resolve false on failure
update(tagPath: string, payload: MetaRecord, op: 'add' | 'replace' | 'append'): Promise<boolean>;
add(tagPath: string, payload: MetaRecord): Promise<boolean>;
replace(tagPath: string, payload: MetaRecord): Promise<boolean>;
append(tagPath: string, payload: MetaRecord): Promise<boolean>;
removeProperty(tagPath: string, property: string): Promise<boolean>;
rename(oldTagPath: string, newTagPath: string): Promise<boolean>; // moves the file only
create(tagPath: string, name: string): Promise<boolean>;          // createStaged + whenIdle
remove(tagPath: string): Promise<boolean>;                        // removeStaged + whenIdle
// staged writes for callers that cannot wait (D-55)
createStaged(tagPath: string, name: string): boolean;
removeStaged(tagPath: string): boolean;
whenIdle(): Promise<void>;
}
// utils/hash.ts: hashTagPathAsync(tagPath): Promise<string>, Web Crypto, 64 lowercase hex
```

- All paths pass through `normalizePath`. The metadata folder is `.TagNodeMeta`. File name is `<hash>.json`, where the hash is `hashTagPathAsync` of the tag path with one leading `#` removed. The `#` is dropped in one place (`key()`).
- Awaited writes (`update`, `add`, `replace`, `append`, `removeProperty`, `rename`, `remove`) write through the adapter first and change the cache only after the write succeeded. A failed write is logged, leaves the cache unchanged and returns `false`.
- All writes run on one write chain for the whole store, so two read-modify-write steps cannot overlap. `whenIdle()` resolves when every write started before the call has finished, and `recomputeTree` waits for it before it reads the store.
- `new TagNode(...)` and `removeChildNode` are synchronous and cannot wait, so they use `createStaged` and `removeStaged` (D-55). The entry is added to or removed from memory at once and the file is written or moved in the background. A failed background create, or a file with that name already on disk, takes the entry out of memory again and logs the problem. A failed background move is logged.
- The `modified` rules of D-45 live in the pure functions of `io/folderJson.ts` (`mergeAdd`, `mergeReplace`, `mergeAppend`, `prepareWrite`, `isTouch`): a changed value sets `modified`, an unchanged or refused write does not, `created` is never touched, and a `modified` next to other keys is ignored.
- `load()` skips a file that is not a JSON object, has no string `path`, or whose name is not the hash of its own `path`. Files edited outside the plugin are read again on the next `load()`; there is no watcher.
- `remove` replaces an existing trashed file of the same name (D-31, decided in A5-03): the trash keeps the newest version. It writes the new content over the older file and then deletes the source, so a failed write leaves the older copy in the trash and the file in the Metadata_Folder. Without a name clash it uses `adapter.rename`. `.trash` and `.trash/TagNodeMetadata` are created when missing. Restore: move `<hash>.json` from `.trash/TagNodeMetadata` back to `.TagNodeMeta` and reload the plugin.
- `io/clipboard.ts` is the only user of `navigator.clipboard`.
- Notes with only inline `#tags` count as untagged (D-02).

### Domain

`TreeRoot`, `TagNode`, `FileLeaf` keep their names. `FileLeaf` takes a `TFile`-like value object `{ path, basename, extension, stat }` and a `TagReader` interface instead of `App`. `TreeRoot.ensureNode(path)` replaces the four duplicated insertion loops. The initial build walks `vault.getMarkdownFiles()` once and uses the metadata cache when an entry exists, otherwise a direct read (Req 6.3).

### UI layer

- `ui/TagExplorerView.ts`: `ItemView` that mounts Svelte and awaits unmount before re-mount. Renders run on a promise chain, `onClose` sets a `closed` flag so no queued render mounts after close, and `getState` falls back to the restored navigation state while no component exists. Resize handles use pointer capture (`utils/pointerDrag.ts`, listeners on the handle only, ended in `onDestroy`), the single-click delay uses `utils/windowTimer.ts` on the window of the element, and `main.ts` applies the hide-metadata body class to every open document (`utils/windowDocuments.ts`, `workspace.on("window-open")` through `registerEvent`) and removes it on unload, so popouts work and nothing leaks (A4-06). `popoutSafety.test.ts` guards against `window` or `document` listeners, `window` timers, `document.body` and `onmousedown` in components.
- `TreeState` (`ui/treeState.svelte.ts`): a `$state` object with tree, current path and navigation state. It subscribes to `ChangeBus` and applies scoped refresh.
- `ui/lockStatus.ts`: Svelte `readable` created from `OperationLock.subscribe`. It feeds the status bar.
- Components: `MainView`, `TagExplorer`, `TagTreeView`, `MetadataView` each split to at most about 400 lines; roles, labels and focus states (B7-06); "Building tag tree..." or failure message while the tree build status is `building` or `failed` (D-49). The look (Obsidian CSS variables, prefixed class names, classes instead of inline `style=`, one `Icon` component) is Phase C work and exists before B7. B7-02 and B7-05 only confirm it with the acceptance greps and `npm run check:ui` clean (no hit beyond `ALLOWED`), and move `Icon.svelte` and `iconNames.ts` into `ui/svelte/`. Each B7-03 and B7-04 split moves markup without restyling and is accepted when the C9 captures of the Theme_Matrix (T1 to T4, light and dark) are pixel-identical and `npm run check:ui` still passes (Req 17.16). The plan sizes were refreshed after Phase C: `MainView.svelte` 2,637 lines, `TagExplorer.svelte` 1,057, `TagTreeView.svelte` 848, `MetadataView.svelte` 780.
- `Icon` component (C2, D-59): props `name` (typed by `iconNames.ts`) and `size` (`s` or `xl`). It calls `setIcon` on a wrapper element in `$effect`, sizes it with `--tf-icon-s` or `--tf-icon-xl` and the matching stroke token, and uses `currentColor`. In a development build it logs an unknown icon name once, and C2-02 is not accepted until that log is clean. It is the only way to draw a glyph. No `<svg` is pasted in any component.
- `tooltip` action (C3-02, D-71): a Svelte action `use:tooltip={text}` that calls `setTooltip(node, text)` and updates when the text changes. No component uses `title=`. It must exist before C7.
- `ModalConfig` gets an optional `destructive?: boolean` (D-64). When true the confirm button gets `mod-warning`, otherwise `mod-cta`. The flag changes presentation only. `confirmThenClose` and the handlers do not change.
- Legend colors (D-60): the stored names `red`, `orange`, `yellow`, `green`, `blue` and `purple` stay as they are in notes and folder JSON. One lookup in the UI maps each name to a CSS class that sets `--tf-legend-<name>`, which maps to `--color-<name>`. Folders and notes use the same lookup. The mapping is presentation wiring and writes nothing.
- `scripts/check-ui.mjs` (`npm run check:ui`, D-72) is a Node dev script outside the bundle and outside the layering rules. It counts color literals (hex, `rgb()`, `hsl()`) in `styles.css` and `.svelte` files, pasted `<svg`, static `style=` attributes, `title=` attributes, pixel font sizes and unprefixed global classes. It fails on any hit that its `ALLOWED` list does not name. `ALLOWED` holds only the owner exception of D-70, the Raindrop button in `MetadataView.svelte` (two color literals and two pixel font sizes), and no baseline file is kept (Req 21.28).
- `ui/workspaceHelpers.ts`: `revealFileInNavigation`, `openFileInNewTab`, `openTagExplorerInNewTab`, `openRaindropInSidebar`, all with `app` injected.

### Target layout

```
src/
  main.ts  settings.ts  constants.ts  services.ts
  types/  domain/  io/  app/  operations/  ui/  utils/
```

Outside `src/`, Phase C adds `scripts/check-ui.mjs` (dev tool, not bundled) and `docs/ui-design-language.md`. `styles.css` stays at the plugin root. Until B7, `Icon.svelte` and `iconNames.ts` live where C2 puts them; B7-02 moves them to `ui/svelte/`.

`utils/` holds `logger.ts`, `notify.ts`, `messages.ts`, `nameValidation.ts` and the single copies of the hash and path helpers. There is no `fileNames.ts`.

TypeScript files use camelCase except `FileLeaf`, `TagNode`, `TreeRoot`. Svelte files stay PascalCase. `eventlistener.ts` becomes `eventListener.ts` in two `git mv` steps.

## Data Models

### Result

```ts
export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };
export const ok: <T>(value: T) => Result<T>;
export const fail: (error: string) => Result<never>;
export class UserMessageError extends Error {} // message is shown to the user as written; InvalidNameError extends it
export const BUSY_ERROR: string; // "Inconsistency flag is true"; removed in B1-02
```

### Frontmatter

```ts
export type Frontmatter = Record<string, unknown>;
```

Tag and attribute readers use `toStringList(unknown): string[]`.

### FolderMetadata (one JSON file per tag folder)

```ts
export interface SelfLegend { legend: string; locked: boolean }
export interface PinnedState { pinned: boolean; locked: boolean }
export interface FolderMetadata {
	description?: string;
	SelfLegend?: SelfLegend;
	Pinned?: PinnedState;
	Bookmarked?: boolean;
	raindropLink?: string;
	modified?: string;   // ISO 8601
	[extra: string]: unknown; // unknown keys are preserved on rewrite
}
export function parseFolderMetadata(raw: unknown): FolderMetadata;
export function serializeFolderMetadata(m: FolderMetadata): string;
```

Existing files keep the same key names, so no migration is needed (Req 7.11). The exact property names are taken from the current `fileEditor.ts` during A1 and pinned by golden files in A7.

### FileMetadata

```ts
export interface FileMetadata {
	legend: string;      // color or ""
	pinned: boolean;
	bookmarked: boolean;
	pinnedLocked: boolean;
	legendLocked: boolean;
}
```

This is the per-file attribute snapshot kept on `FileLeaf`.

### ClipboardPayload

```ts
export interface ClipboardPayload {
	version: 1;
	mode: 'copy' | 'cut';
	items: Array<{ type: 'file'; filePath: string; tagPath: string } | { type: 'folder'; tagPath: string }>;
}
export function isClipboardPayload(v: unknown): v is ClipboardPayload;

export const CLIPBOARD_TYPE: string;       // the one custom type used by copy, cut and paste
export const MAX_CLIPBOARD_ITEMS = 10_000; // size check runs before any item is looked at
export type ClipboardReadResult =
	| { kind: 'ok'; payload: ClipboardPayload }
	| { kind: 'none' }        // no item of CLIPBOARD_TYPE, or a payload with no items
	| { kind: 'invalid' }     // the type is there, the content is not a payload or cannot be read
	| { kind: 'too-large' };
export function readClipboardPayload(items: ClipboardItems): Promise<ClipboardReadResult>; // never throws
```

`pasteFilesAndFolders` maps the results to "Nothing to paste.", "The clipboard does not contain tag folder items." and "Too many items to paste. The limit is 10,000.", and a clipboard that cannot be read to "Could not read the clipboard." (cause logged). It skips items that no longer exist or would land in themselves or their own subfolders, lists them in `invalidFiles` and `invalidFolders`, and succeeds with the lists. If nothing is left it fails with "None of the copied items can be pasted here.". `reportPasteResult` (`utils/notify.ts`) shows a failure as written, shows nothing for a clean success, and shows "Skipped N items that no longer exist or cannot be pasted here." otherwise.

### NavState and view models

```ts
export interface NavState { currentPath: string; history: string[]; historyIndex: number }
export interface RowVM { path: string; name: string; kind: 'file' | 'folder'; status: FileMetadata }
export interface MainViewVM { path: string; rows: RowVM[]; ready: boolean }
export interface LeftTreeVM { nodes: TreeNodeVM[]; ready: boolean }
```

`RightPanelVM`, `RowDetailsVM` and `TreeNodeVM` follow the same pattern. `serializeTree` returns a typed `SerializedTree`.

### Settings

```ts
export interface TagFolderSettings { exclusionPatterns: string; /* other existing keys */ }
export const DEFAULT_SETTINGS: TagFolderSettings;
```

Each setting has a default and validation. The "Folders to skip in tree" text is parsed by `utils/excludedFolders.ts` (`parseExcludedFolders`, Req 6.11). A change to it rebuilds the tree through `Orchestrator.recomputeTreeFromSettings(settings)` about 0.8 s after the typing pauses, only when the parsed list differs from the one the tree was built with, through the shared flag (Req 6.12, 6.73 to 6.76, D-54). An entry matches the folder itself and every path that starts with the entry followed by `/`, applied in `TreeRoot.isExcludedFolder` (D-53, decided: `Subject/Maths` no longer excludes `Subject/Maths2`).

### Obsidian private-API shims

`types/obsidianShims.ts` declares the few private or untyped members the plugin touches, each behind a typed accessor function. No other file casts to reach them.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Redundancy review

Before finalizing, the prework candidates were reviewed for redundancy:

- The lock-queue ordering property (10.1) and the "lock releases in finally" property (10.2) are combined into one property: for any sequence of operations including throwing ones, the queue runs them one at a time in order and always returns to idle. A failing operation does not change this.
- The "events held while busy, replayed after" property (11.2/11.3) and the idempotent-diff property (11.1/11.4) are kept separate: one is about not losing events, the other is about the diff being safe to re-apply. Combining them would hide which guarantee failed.
- The physical-before-virtual property for attributes (13.8) and the equivalent property for structural operations (14.10) are combined into one property parameterized by operation kind, since both assert the same invariant: a failed physical edit leaves the tree unchanged.
- The batchId propagation property (10.6/10.7) stays separate from the lock-queue property: one is about identity threading through nested calls, the other is about scheduling.
- The lock state machine property (6.39 to 6.43) and the one-color property (6.32 to 6.34) stay separate: one is about refused calls and lock round trips on both notes and folders, the other is about legend colors on notes. Property 18 (locked entries never change under cycle) stays as the narrow case and holds together with Property 24.
- Phase C (Requirement 21) adds no property. It changes no behavior (D-57), and its criteria are visual or are checks over a finite set. The legend palette maps six stored names, so one example test covers it. The `check:ui` counts are a script result, not a function over a large input space. Properties 1 to 25 keep their numbers.
- The "only frontmatter tags count" property (6.16) subsumes a narrower check that body-only `#tags` are ignored, so only one property is written.

### Property 1: Mutations always return a well-formed Result

*For any* mutation call on `UiApi`, `Orchestrator`, or an `operations/*` function, and for any outcome (success or thrown error), the returned value is either `{ ok: true, value }` or `{ ok: false, error: string }`, never a value with an `error` field of type `any` or a missing `ok` discriminant.

**Validates: Requirements 2.4, 10.12**

### Property 2: Sync completes before broadcast

*For any* external vault rename or modify event, when `TreeSynchronizer` finishes handling it, the in-memory tree already reflects the change at the moment the corresponding change event is emitted on the `ChangeBus`.

**Validates: Requirements 4.2**

### Property 3: FolderMetadata round-trip

*For all* valid `FolderMetadata` values, serializing then parsing then serializing again produces a value equivalent to serializing once (`serialize(parse(serialize(m))) == serialize(m)`).

**Validates: Requirements 5.6, 1.11**

### Property 4: Initial tree build reads tags correctly regardless of cache state

*For any* set of markdown files, each either present or absent in the metadata cache, the tag set that `TreeRoot` assigns to each file during the initial build equals that file's authoritative frontmatter tag set, independent of whether the cache or a direct read supplied the data. Any later `recomputeTree` reads every note fresh, so it yields the authoritative tag set even when the cache entry is stale.

**Validates: Requirements 6.3, 6.48, 6.49**

### Property 5: One sync per burst

*For any* sequence of N `modify` and `changed` events fired for the same note with gaps shorter than the quiet period (and a total span within `SYNC_MAX_WAIT_MS`), the batch debouncer runs one batch, `TreeSynchronizer` performs exactly one sync pass for that note, and the views refresh once. If the note is deleted before the batch runs, the batch skips it and the note is not in the tree.

**Validates: Requirements 6.7, 6.53, 6.55, 6.57, 6.58**

### Property 6: Paste with an unusable clipboard leaves the tree unchanged, and paste skips missing items

*For any* clipboard that cannot be read, holds no payload, holds a value that fails `isClipboardPayload`, holds more than `MAX_CLIPBOARD_ITEMS` items, or holds a payload whose items are all missing, calling paste leaves the Tree exactly as it was and returns the matching message. *For any* payload where only some items are missing, paste applies only the existing items, lists the missing ones in `invalidFiles` and `invalidFolders`, and succeeds. The lock flag is released on every return.

**Validates: Requirements 6.8, 6.63, 6.64, 6.65, 6.66, 6.67, 6.68, 6.70, 6.71**

### Property 7: Exclusion matching ignores incidental whitespace

*For any* exclusion-pattern string and any variant of it with extra leading or trailing whitespace, slashes, backslashes, blank lines, repeated entries or a different line break (`\n`, `\r\n`, `\r`) added to one or more lines, `parseExcludedFolders` yields the same list and matching a given path produces the same result for both variants.

**Validates: Requirements 6.11**

### Property 8: Only frontmatter tags are counted

*For any* note with an arbitrary body (including inline `#tags`) and an arbitrary YAML frontmatter tag list, the tag set the Plugin assigns to that note equals exactly the frontmatter tag list, and a note with no frontmatter tags is treated as untagged regardless of its body content.

**Validates: Requirements 6.16**

### Property 9: Hash helper matches the legacy digest

*For all* tag paths (including empty string, unicode, and long strings), the Web Crypto–based hash helper returns a 64-character lowercase hexadecimal string equal to the SHA-256 digest of the UTF-8 encoding of the tag path, matching the output of the previous `createHash('sha256')` implementation.

**Validates: Requirements 7.2, 7.13**

### Property 10: Trashed metadata replace is safe (D-31)

*For any* tag path that is deleted, recreated, and deleted again, the second move to `.trash/TagNodeMetadata/` completes without error and leaves one file at that name holding the newest content, with no exception propagated to the caller.

**Validates: Requirements 7.9**

### Property 11: Operation queue runs serially and recovers from failure

*For any* sequence of top-level operations submitted concurrently, including some that throw, `OperationLock` runs them one at a time in submission order, releases the lock in `finally` for every one of them, and returns to an idle, non-busy state once the sequence completes.

**Validates: Requirements 10.1, 10.2**

### Property 12: Nested operations share their root batch

*For any* tree of nested operation calls started from one top-level user action, every `OperationContext` created during that action carries the same `batchId`, and each nested context's `parent` reference resolves back to its direct caller's context.

**Validates: Requirements 10.6, 10.7**

### Property 13: Replayed sync is idempotent

*For any* starting tree and any valid external change event, applying that event to the tree once and applying the same event twice produce an identical resulting tree.

**Validates: Requirements 11.1, 11.4**

### Property 14: No external event is lost while the queue is busy

*For any* sequence of external vault or metadata-cache events arriving while `OperationLock` is busy, every one of them is applied to the tree after the queue drains, with none dropped.

**Validates: Requirements 11.2, 11.3**

### Property 15: Main view rows always carry status data synchronously

*For any* tag path and backing tree, `TreeQueries.mainView` returns rows that each include legend, pinned and bookmark status values directly (no row requires an additional asynchronous call to obtain its status).

**Validates: Requirements 12.2**

### Property 16: Unrecognized queries never leak the whole tree

*For any* malformed or unrecognized query request passed to `TreeQueries`, the returned view model is a typed empty or not-found result, and it never contains a reference to or copy of the complete `TreeRoot`.

**Validates: Requirements 12.4**

### Property 17: Change scope reaches only the sections that show the changed file

*For any* tree and any single-file change event, exactly the UI sections whose current view includes that file path receive a refresh signal, and no section that does not reference that file is refreshed.

**Validates: Requirements 12.6**

### Property 18: A locked attribute never changes under cycle

*For any* file or folder carrying a locked legend or pinned entry, calling cycle on that attribute any number of times never changes its stored value. This property holds together with Property 24, which covers every other operation on a locked entry.

**Validates: Requirements 13.3**

### Property 19: A failed physical edit leaves the tree unchanged

*For any* attribute operation or structural operation (file or folder create, rename, move, copy, remove, or attribute add/remove/cycle/lock/unlock) where the underlying physical edit (note write or metadata-store write) fails, the in-memory tree after the call is structurally identical to the tree before the call.

**Validates: Requirements 13.8, 14.10**

### Property 20: Tree insertion order does not affect the resulting structure

*For any* set of tag paths inserted through `TreeRoot.ensureNode` in any order, the resulting tree structure is identical to the structure produced by inserting the same set of tag paths in sorted order.

**Validates: Requirements 16.7**

### Property 21: Folder-name check is a refusal or a tag-safe name

*For any* input string, `checkFolderName` either refuses it (throws `InvalidNameError`, or treats a whitespace-only input as empty) or returns a name that matches `^[A-Za-z0-9_-]+$` and is accepted by `checkIfTagIsValid`. The returned name equals the trimmed input with each whitespace run replaced by one `_`.

**Validates: Requirements 4.14, 4.15, 4.16, 4.21, 5.4**

### Property 22: Renaming a folder to its own name changes nothing

*For any* tree and any folder in it, renaming that folder to its current name returns success with the path unchanged. The tree, the notes' tags and the folder metadata files are identical before and after, and no change event is emitted.

**Validates: Requirements 6.20**

### Property 23: A failed operation does not block the next one

*For any* operation that takes the lock and *for any* failing step inside it (a failed physical edit, a missing file, or a thrown error), the next operation submitted afterwards runs and is not rejected. The OperationLock in B1-02 satisfies this structurally (Property 11); the A4-10 tests are reused for it.

**Validates: Requirements 6.18, 6.19, 10.2**

### Property 24: Lock state machine invariants

*For any* note or folder and *for any* sequence of lock, unlock, set, clear and cycle operations on its legend or pinned state, (a) a refused call leaves the stored data byte-identical and `modified` unchanged, (b) a tag path never has both an owned and a locked entry and never more than one entry across colors, and (c) a lock followed immediately by an unlock restores the previous state, color included. The state tables of "Lock and unlock state tables" define which calls are refused. Property 18 holds together with this property.

**Validates: Requirements 6.39, 6.40, 6.41, 6.42, 6.43, 13.4**

### Property 25: One legend color per note and tag path

*For any* note, tag path and sequence of legend add, cycle and update calls (starting from a note that holds one color, none, or two colors for the path), after the first successful call the note holds at most one color for that tag path, and setting the color the note already has writes nothing and returns "This note's legend is already <color>".

**Validates: Requirements 6.32, 6.33, 6.34**

## Error Handling

- **Mutation errors**: every `operations/*` function and `AttributeService` method returns `Result<T>`. The `Orchestrator.run` wrapper catches any thrown error, logs it through `logger`, and converts it to `fail(message)` so no exception reaches the UI layer uncaught (Req 10.12).
- **User feedback**: UI callers (and `UiApi` callers after B5-02) report a failed `Result` or a thrown error through `reportFailure` in `utils/notify.ts`, the only module that creates a `Notice` (Req 4.6, 4.22 to 4.36). A `UserMessageError` (`types/result.ts`; `InvalidNameError` is one) is shown as written and not logged as a fault. `BUSY_ERROR` shows "Another action is still running. Try again in a moment." until B1-02 removes it. Any other error is logged and shown as "Action failed: <reason>". Wording lives in `MESSAGES` (`utils/messages.ts`). A modal closes on success and stays open on failure. Operations never show notices, and routine successes show none. A failure in a sync of an outside change is only logged.
- **Physical-before-virtual ordering**: every operation performs the physical edit (note write, adapter write) first. If it throws or returns an error, the function returns `fail(...)` before touching the domain tree, so a failed write never desyncs the tree from disk (Property 19).
- **Unsafe names**: create operations and the rename prompt call `checkFileName` or `checkFolderName` before touching any note, tag, node or metadata file. An unsafe name throws `InvalidNameError`. The modal stays open and shows the message as written, with the disallowed characters listed (Req 4.16, 4.17). `folderOps.rename` does not check names itself, so a generated name from `moveFolderToFolder` cannot fail the move halfway.
- **Modal failures**: a failed confirm handler keeps the modal open, re-enables the confirm button and shows `Notice("Action failed: <reason>")` (Req 4.9, 4.10).
- **Lock release**: until B1-02, every error return of an operation that takes the lock flag resets it (A4-10, Req 6.18). After B1-02 the `finally` in `OperationLock` does this.
- **Clipboard validation**: `clipboardOps.paste` reads the clipboard through `readClipboardPayload` before doing anything else. An unreadable, empty, invalid or too large clipboard produces a failed `Result` with a `UserMessageError` ("Could not read the clipboard.", "Nothing to paste.", "The clipboard does not contain tag folder items.", "Too many items to paste. The limit is 10,000."), and leaves the tree untouched (Property 6). Items that no longer exist are skipped and reported in the result (D-51); if none is left the paste fails with "None of the copied items can be pasted here.". Results of the sub-operations are ignored until B4-04.
- **Sync replay safety**: `TreeSynchronizer` never throws out of its event handlers. A read or diff failure for one note is logged and skipped; it does not stop the processing of other queued events.
- **Startup readiness** (D-49): the plugin builds the tree once at layout ready and does not wait for the metadata cache. `getTreeStatus()` returns `building`, `ready` or `failed`. While the status is `building` or `failed`, `TagExplorerView` shows "Building tag tree..." or "The tag tree could not be built. Reload the plugin to try again." instead of mounting the component, and the failure notice of A3-03 stays. When the build ends, the plugin calls `renderIfNotMounted()` on every open view inside the render queue (Req 6.5, 6.50, 17.14).
- **Lock timeouts**: an operation that runs past the configured limit (about 30 seconds) is logged as a warning. It is not forcibly aborted, since aborting mid-write risks leaving a note or metadata file half-written.
- **Journal failures**: `Journal.record` and `endBatch` must not throw; the `noopJournal` implementation is a no-op by construction, and any future real implementation is expected to swallow its own internal errors rather than fail the operation it is recording.
- **Phase C**: no change to error handling. Phase C only fixes obvious typos in `utils/messages.ts` (for example "Dulpicate") and wording in the UI, listed in the wording inventory of C7-04. Message keys, `UserMessageError` and `reportFailure` stay as they are.
- **Cycle and layering violations**: caught at build time by the CI cycle check and the `no-restricted-imports` lint rule, not at runtime, so a layering mistake fails the pipeline before it reaches a user.

## Testing Strategy

### Dual approach

- **Unit tests** (Vitest) cover specific examples, edge cases and integration points: tree building from a fake vault, external sync for each event type, the legend/pinned/bookmark table from A7, helper functions, golden-file comparison for the serializer and a sample vault, and mock-based checks for `trashFile`, `processFrontMatter` call shape, and listener registration/cleanup.
- **Property tests** (`fast-check`, minimum 100 runs each) cover the universal properties above. Each test is tagged with a comment in the form `Feature: tag-folder-explorer-architecture-refinement, Property {n}: {property text}` and references the design property it implements.
- Phase A behavior is pinned first by the A7 characterization suite (tree build, sync, attribute table, helpers, golden files, round-trip) before A4 and A5 change behavior, per the dependency order in Requirement 5.10 and D-28.

### Property test mapping

| Property | Test technique |
|---|---|
| 1 | `fast-check` generator over mutation call sites with injected throw/success outcomes; assert `Result` shape |
| 2 | Fake vault event, await sync, inspect tree before reading the emitted `ChangeBus` payload |
| 3 | `fast-check` arbitrary for `FolderMetadata`, round-trip serialize/parse |
| 4 | Fake vault with a generator mixing cached and uncached files |
| 5 | Fake timers, generator of event counts, event kinds (`modify`, `changed`) and gaps within the debounce window, with an optional delete before the batch; count batches, sync passes and view refreshes |
| 6 | `fast-check` arbitrary producing malformed payload shapes, oversized item lists and payloads with a random subset of missing items; fake clipboard that can throw on read |
| 7 | Generator of base pattern plus injected whitespace variants |
| 8 | Generator of note bodies with random inline tags and random frontmatter tag lists |
| 9 | Generator of tag path strings, compare against a reference SHA-256 implementation |
| 10 | Generator of tag paths, simulate delete-recreate-delete with a fake adapter |
| 11 | Generator of operation sequences with random success/throw outcomes and random durations |
| 12 | Generator of random nesting depths and branching of nested operation calls |
| 13 | Generator of trees and events, apply once vs. twice, compare |
| 14 | Generator of event sequences arriving during a simulated busy window |
| 15 | Generator of trees, assert every row's status fields are present without awaiting |
| 16 | Generator of malformed/unknown query requests |
| 17 | Generator of trees and a model of which UI section references which path |
| 18 | Generator of locked attribute states, assert cycle is a no-op |
| 19 | Generator of operations with injected physical-layer failures, compare tree before/after |
| 20 | Generator of tag-path sets and random insertion orders, compare resulting structures |
| 21 | `fast-check` arbitrary over full unicode strings plus whitespace-heavy strings; assert refusal or regex match plus `checkIfTagIsValid` parity |
| 22 | Generator of trees and a folder pick; spy on `addTagToFileYaml`, `removeTagFromFileYaml`, metadata rename and `ChangeBus`; compare state before and after |
| 23 | Generator of operations with a failure injected at each step; assert the next operation runs. Reuse the A4-10 table tests |
| 24 | Generator of operation sequences (lock, unlock, set, clear, cycle) over notes and folders in every state of the tables; fixed seed for the A4-17 randomized sequence test; compare bytes and `modified` after refused calls, check the invariants after each step, and check lock then unlock. Reuse the cell tests of `lockStateMachine.test.ts` |
| 25 | Generator of notes holding zero, one or two colors for a tag path plus sequences of add, cycle and update; count colors per tag path, and spy on `processFrontMatter` for the same-color call |

Example tests cover the modal flow (`confirmThenClose`: button disabled while running, close on success, stay open with the notice on failure), the exact `checkFileName` and `checkFolderName` messages and edge cases (whitespace-only is empty, `"a   b"` gives `a_b`, `"my_ folder"` gives `my__folder`, blank means `Untitled`), and a rename to a name that a sibling already has (still `name_1`).

The tests for A4-12 to A4-17 are written first and fail on the current code. They flip the A7-03 scenarios deliberately, one task at a time. They include `lockStateMachine.test.ts` (every cell of the state tables, plus the seeded randomized sequence of Property 24) and the concurrency test (a `lock` and a second change to the same note started without an await between them, where neither overwrites the other's list). Example tests cover the exact message texts: "This folder's legend is already <color>", "This folder has no legend color to remove", "SelfLegend is locked", "SelfLegend is already locked", "SelfLegend is already unlocked", "This note's legend is already <color>" and `File has locked tag path: 🔒/ <tagPath>` with the real tag path. Further example tests cover `modified` (set on a successful write, unchanged on a refused or unchanged write, `created` untouched), the four folder callers that continue after a refused legend call, and 50 parallel status reads that all return real values, including while a write runs. The B3 engine passes the A7 table as updated by A4-12 to A4-17, with no further change to the table (Req 13.2).

### Phase C verification (Requirement 21)

Property-based testing does not apply to Phase C. It is UI rendering, CSS and wording with no behavior change, so it is verified by the following, not by property tests.

- **UI_Guard**: `npm run check:ui` fails on any color literal, pasted SVG, static inline style, `title=` attribute, pixel font size or unprefixed global class that `ALLOWED` does not name. `ALLOWED` names only the Raindrop button (D-70).
- **Acceptance greps** per task, for example no `<svg` in components, no `style=`, no `title=`, no hex, `rgb(` or `hsl(` in `styles.css` or `.svelte` files, and a block count of 12 before and after a scripted edit of `MainView.svelte`.
- **Existing tests stay green**: unit tests, golden files in `src/__tests__/golden/` (including `folderMetadataScenario.txt`) and property tests are not edited by Phase C. A Phase C task that needs a test change has changed behavior and stops. One example test checks that each of the six stored legend color names maps to its token class.
- **Captures**: before and after captures per task in Default light and Default dark. C9 runs the Theme_Matrix (D-67: Default light and dark, Minimal, Things and Catppuccin), each in light and dark, plus an accent color change, a larger font size, a narrow window and a popout window. Captures stay in the local, git-ignored `docs/ui/baseline/` and `docs/ui/after/` and are not committed (D-66).
- **Manual_Checklist**: the UI and accessibility section is updated in C9, including selection always visible, focus ring on keyboard focus, no layout shift on hover, and reduced motion.
- **Owner sign-off**: the owner approves the before and after captures at C9 before B1 starts. The C9 captures are the reference for the pixel-identical gate of B7-03 and B7-04.

### Unit test balance

Unit tests stay focused on concrete examples (a specific drag-and-drop outcome, a specific modal flow, a specific `trashFile` call) and on integration points between layers (`io/` talking to a mocked `obsidian` module, `ui/` talking to a mocked `UiApi`). Property tests carry the burden of exploring the input space, so the unit suite is not expanded to cover cases the properties already generate.

### Tooling

- Vitest with a hand-written `obsidian` module mock (path alias in `vitest.config.ts`).
- `fast-check` for property-based tests, minimum 100 iterations per property, seeded for reproducibility on failure.
- `madge --circular` (or an ESLint `import/no-cycle` rule) in CI to enforce the no-cycle rule (Req 9.4).
- `knip` to find unused exports (Req 16.9) as part of `npm run check` or a dedicated script.
- Golden files under `src/__tests__/golden/` for serializer and sample-vault comparisons (Req 5.5). `folderMetadataScenario.txt` there holds the folder metadata files and trash content that the pre-A5 code wrote for 18 folder operations, and `storageVerification.test.ts` compares the store output with it byte for byte.
- `folderMetaStore.test.ts` replaces `folderMetadataFile.test.ts` (its cases were ported to the store). The fake vault's adapter reads and writes a temp directory. A test that edits a folder file by hand must call `store.load()` afterwards, because the store answers from memory.
- The Manual_Checklist (`docs/manual-test-checklist.md`) covers what automated tests cannot: drag and drop, modal UX, view-state restore across reloads, popout windows, and storage restore from `.trash`. Its sections are Test vault, UI test data, Theme matrix, Startup and view, Tags and tree, File and folder operations, Naming and dialogs, Attributes, Folder metadata storage, UI and accessibility, Notices (A3-05), Release and Run record (Req 5.7, 4.36).
  - Not reachable from the UI today, so not checked by hand and covered by unit tests: clipboard copy, cut and paste (including payload validation), hard delete of a file, and lock, unlock and direct folder color (Req 5.13).
  - A4-03 added four items to Startup and view: the message and then the tree when the view opens right after launch, a restored layout with the same folder and history, a complete tree after startup, and the stale-cache note (the new tags appear shortly after startup, after A4-04).
  - A4-06 replaced the single popout item with eight checks (after A4-06): sidebar handle and column drags in a popout, also when the pointer leaves the window; single versus double click in a popout; closing the tab in the middle of a drag; the hide-metadata class in both windows when the setting changes, in a popout opened later and after disabling the plugin; and the same drags and clicks back in the main window.
  - A4-04 added checks: a second tag added within a second shows in the tree, about 20 notes changed at once give one quiet refresh, an edit followed by a delete within a second leaves the note out of the tree, a pin settles with one quiet refresh, and disabling the plugin right after an edit gives no console error.
  - The unit tests for createBatchDebouncer (utils/debounce.ts) use fake timers: one batch per burst, maxWaitMs, cancel, lush, dispose, no overlap of batches, and an error in one batch does not stop the next.
  - Items that record odd behavior are marked "current behavior" and name the open decision where one applies. Items that depend on later work carry "(after A4-xx)", "(after A5)", "(after A6-01)" or "(after B7)" (Req 5.14). The task that changes such a behavior updates the item in the same change and names it in its task record (Req 5.15).
  - The first run is a step a person performs in a real test vault at the end of A7. The result is recorded as a row in the Run record before the A4 tasks begin (Req 5.9).