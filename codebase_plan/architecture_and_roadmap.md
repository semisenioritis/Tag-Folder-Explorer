# Tag Folder Explorer: architecture and roadmap

This file is the bird's-eye view. It shows how the components interact today, how they will interact after the refactor, and how the tasks depend on each other. Every section links to the folder that holds the details.

Navigation:

| Folder | Content |
|---|---|
| [00_context_and_decisions](00_context_and_decisions/00_overview.md) | Owner design intent, decisions, environment, conversation record |
| [01_current_state_analysis](01_current_state_analysis/00_overview.md) | What the code is today, its problems, and the Obsidian bot findings |
| [02_phase_a_warnings_and_issues](02_phase_a_warnings_and_issues/00_overview.md) | Phase A: fix warnings and issues in place |
| [03_phase_b_refactor](03_phase_b_refactor/00_overview.md) | Phase B: restructure the code base |
| [04_appendix](04_appendix/00_overview.md) | Full bot instance lists, lint reproduction, diagrams |
| [05_phase_c_ui_ux](05_phase_c_ui_ux/00_overview.md) | Phase C: UI and UX polish. Runs after Phase A and before Phase B (D-56) |

---

## 1. What the plugin is

An Obsidian desktop plugin (`isDesktopOnly: true`). It builds virtual folders out of nested tags, so one note can appear in several folders. The stack is TypeScript, Svelte 5 (runes), esbuild, and the Obsidian API. Folder metadata (description, legend, pinned, bookmark, Raindrop link) lives in one JSON file per tag folder inside the hidden vault folder `.TagNodeMeta`. Tags are read and written in note YAML frontmatter only.

Goal of this plan: a code base that passes the Obsidian community plugin review, has no god object, no duplication families, no import cycles, and is covered by unit tests, so new features can be added without breaking existing ones.

## 2. Architecture today (as-is)

```mermaid
flowchart TB
  subgraph OBS["Obsidian host"]
    VEV["vault events: create, rename, modify, delete"]
    MC["metadataCache"]
    FM["fileManager: processFrontMatter, trash"]
    WS["workspace: leaves, sidebars"]
    ADP["vault.adapter"]
    CLIP["navigator.clipboard"]
    FS[("Node fs: .TagNodeMeta and .trash")]
  end

  subgraph SHELL["main.ts (523 lines)"]
    PLG["TagFolderPlugin: lifecycle, settings, lock flag, activeViews, treeRoot, controller, model, broadcast"]
    VIEW["TagExplorerView: ItemView, mount and unmount Svelte"]
  end

  SET["settings.ts: settings and SettingTab"]
  EVL["eventlistener.ts: registers 4 vault listeners, 4 dead test handlers"]
  WIN["windows.ts: open tab helpers, global window.app"]
  STORE["store.ts: inconsistencyFlag writable"]

  subgraph UI["Svelte UI"]
    TE["TagExplorer.svelte 1153 lines: layout, navigation, drag and drop"]
    TT["TagTreeView.svelte"]
    MV["MainView.svelte 1889 lines"]
    MD["MetadataView.svelte"]
    SB["BottomStatusBar.svelte"]
  end

  subgraph FACADES["Facades"]
    CTRL["ControllerInterface 966 lines: about 60 pass-through writes and some reads"]
    MODEL["ModelInterface 144 lines: view reads"]
  end

  ORCH["Orchestrator 7305 lines: sync handlers, file and folder ops, legend, pinned, bookmark, clipboard, modal prompts, reads, lock handling, rollback stub"]
  MODALS["modals.ts: Input, Confirmation, SingleSelect"]

  subgraph MODELL["In-memory model"]
    TR["TreeRoot 1216 lines"]
    TN["TagNode 764 lines"]
    FL["FileLeaf 245 lines"]
  end

  FE["fileEditor.ts 1706 lines: note YAML edits plus .TagNodeMeta JSON store"]
  IFC["interfaces.ts 805 lines: mirror interfaces and view types"]

  PLG -->|"onload: registerView"| VIEW
  PLG -->|"initializeTree: create"| TR
  PLG -->|"creates"| ORCH
  PLG -->|"creates"| CTRL
  PLG -->|"creates"| MODEL
  PLG -->|"creates"| EVL
  PLG --> SET
  SET -.->|"cycle: value import of plugin"| PLG
  VIEW -->|"props: controller, model, settings"| TE
  VIEW -->|"exported functions: updateTreeData, refreshCurrentNode"| TE
  TE --> TT
  TE --> MV
  TE --> MD
  TE --> SB
  TT -->|"reads"| MODEL
  MV -->|"reads and per-row async reads"| MODEL
  MD -->|"reads"| MODEL
  TE -->|"writes: drop, modals"| CTRL
  MV -->|"writes and status reads"| CTRL
  MD -->|"writes"| CTRL
  TT --> WIN
  MV --> WIN
  SB -->|"subscribes"| STORE
  TE -->|"subscribes"| STORE
  WIN -->|"global window.app"| WS

  CTRL -->|"1 to 1 delegation"| ORCH
  MODEL --> TR
  MODEL -->|"unused import"| FE
  EVL -->|"vault.on via registerEvent"| VEV
  EVL -->|"syncExternal create, rename, modify, delete"| ORCH

  ORCH -.->|"cycle: value import of plugin"| PLG
  ORCH -->|"get and set lock flag, broadcastTreeUpdate"| PLG
  ORCH -->|"queueMicrotask set"| STORE
  ORCH -->|"opens"| MODALS
  ORCH --> TR
  ORCH --> FL
  ORCH --> FE
  ORCH --> CLIP
  ORCH -->|"adapter write, trash, reveal file explorer"| ADP
  ORCH --> WS
  PLG -->|"broadcast updateTree"| VIEW

  TR --> TN
  TR --> FL
  TR -->|"readdirSync, readFileSync, createHash"| FS
  TN -->|"existsSync, read, write, rename to .trash"| FS
  TN --> FE
  FL -->|"processFrontMatter for reads"| FM
  FL -->|"cachedRead"| ADP
  FE -->|"processFrontMatter writes and reads"| FM
  FE -->|"getFileCache for body tags"| MC
  FE -->|"fs and crypto"| FS
  TR -.-> IFC
  TN -.-> IFC
  FL -.-> IFC
```

Main problems visible in this picture:

- `Orchestrator` is the hub for writes, status reads, sync, modals, clipboard, and workspace access.
- Reads and writes take different routes (`ModelInterface` versus `ControllerInterface`), and status reads use the controller.
- `TreeRoot`, `TagNode`, and `fileEditor` call Node `fs` directly, so the model is not pure.
- Dotted arrows are import cycles: `main` and `settings`, `main` and `orchestrator`, plus `main` to `eventlistener` to `orchestrator` to `main`.
- The lock exists twice (plugin flag and Svelte store).

Details: [01_current_state_analysis](01_current_state_analysis/00_overview.md).

## 3. Architecture after the refactor (to-be)

```mermaid
flowchart TB
  subgraph OBS["Obsidian host"]
    VEV["vault events"]
    MC["metadataCache: changed, resolved"]
    FM["fileManager: processFrontMatter, trashFile"]
    WS["workspace"]
    ADP["vault.adapter: hidden folders and .trash"]
    CLIP["navigator.clipboard"]
  end

  MAIN["main.ts: lifecycle only. onload, onunload, commands, ribbon, registerView"]
  SET["settings.ts"]
  CTX["PluginContext: narrow interface over the plugin. app, manifest, settings"]
  SVC["createServices: composition root. builds and wires everything once"]

  MAIN --> SVC
  MAIN --> SET
  SVC -->|"provides"| CTX

  subgraph UIL["ui/ layer"]
    VIEW["TagExplorerView.ts: mounts Svelte, awaits unmount"]
    STATE["TreeState: reactive runes object. tree, current path, navigation"]
    LOCKUI["lock status adapter: lock subscription to Svelte readable"]
    COMP["Svelte components: split MainView, Icon, cards, rows, MetadataView, TagTreeView, status bar"]
    UMOD["ui/modals: input, confirm, select. collect input, then call UiApi"]
    UWIN["workspace helpers: open tab, reveal file. app injected"]
  end

  subgraph APPL["application layer"]
    UIAPI["UiApi: slim facade defined by UI needs. one object, grouped: files, folders, attributes, clipboard"]
    QRY["TreeQueries: read only view models per section. leftTree, mainView with batched statuses, rightPanel, rowDetails"]
    ORCH["Orchestrator: sole entry for mutations. serial queue, OperationContext with batchId, journal hook, change emit"]
    LOCK["OperationLock: queue plus busy state, try and finally scoped"]
    BUS["ChangeBus: scoped events. tree, node path, file path"]
    SYNC["TreeSynchronizer: vault and metadata events. debounced, idempotent diff, replayed after busy, never dropped"]
    subgraph OPS["operations/"]
      FOPS["fileOps: create, rename, remove, hard delete, move, copy"]
      DOPS["folderOps: create, rename, remove, move, duplicate, recreate"]
      ATTR["AttributeService: one engine. kind legend, pinned, bookmark. target file or folder. op add, remove, cycle, lock, unlock"]
      CLIPOPS["clipboardOps: copy, cut, paste with payload validation"]
    end
    JRN["Journal interface: future rollback and undo. batches by batchId. no-op for now"]
  end

  subgraph DOM["domain layer: pure, no Obsidian, no fs, no Svelte"]
    TR["TreeRoot"]
    TN["TagNode"]
    FL["FileLeaf"]
    TYP["types/: Result, Frontmatter, FolderMetadata, ViewModels"]
  end

  subgraph IO["io/ layer: all physical edits"]
    NOTE["noteEditor: YAML tag and property writes via processFrontMatter. fresh reads via vault.read plus parseYaml. cache read only for initial build"]
    META["folderMetaStore: .TagNodeMeta JSON per folder. in-memory cache, write-through via adapter. delete moves file to .trash"]
    CLIPIO["clipboard adapter"]
  end

  SVC --> UIAPI
  SVC --> QRY
  SVC --> ORCH
  SVC --> SYNC
  SVC --> NOTE
  SVC --> META

  VIEW --> STATE
  VIEW --> COMP
  COMP --> STATE
  COMP -->|"reads"| QRY
  COMP -->|"writes via"| UIAPI
  COMP --> UMOD
  UMOD --> UIAPI
  COMP --> UWIN
  UWIN --> WS
  LOCKUI -->|"subscribe"| LOCK
  COMP --> LOCKUI
  BUS -->|"scoped refresh"| STATE

  UIAPI -->|"commands"| ORCH
  UIAPI -->|"queries"| QRY
  ORCH --> LOCK
  ORCH --> FOPS
  ORCH --> DOPS
  ORCH --> ATTR
  ORCH --> CLIPOPS
  ORCH --> JRN
  ORCH -->|"emit after mutation"| BUS
  FOPS --> TR
  DOPS --> TR
  ATTR --> TR
  CLIPOPS --> TR
  FOPS --> NOTE
  DOPS --> NOTE
  DOPS --> META
  ATTR --> NOTE
  ATTR --> META
  CLIPOPS --> CLIPIO
  QRY --> TR
  QRY --> META
  SYNC --> LOCK
  SYNC --> TR
  SYNC --> NOTE
  SYNC -->|"emit"| BUS

  TR --> TN
  TR --> FL
  NOTE --> FM
  NOTE --> MC
  NOTE --> ADP
  META --> ADP
  CLIPIO --> CLIP
  VEV --> SYNC
  MC -->|"changed: fresh data"| SYNC
```

Dependency rules for the target:

1. `main.ts` handles lifecycle only and calls `createServices()` once.
2. The UI talks to one `UiApi` for writes and one `TreeQueries` for reads. Neither touches the plugin class.
3. `Orchestrator` stays the single entry point for mutations. It owns the queue, the batch context, the journal hook, and change emission. The actual work lives in `operations/`.
4. `domain/` is pure: no Obsidian imports, no `fs`, no Svelte. All physical edits live in `io/`.
5. Dependencies point downward. The plugin is reached only through `PluginContext`, so there are no cycles.
6. The backend never imports `svelte/store`. A small UI adapter subscribes to the lock and mirrors it into a Svelte readable.

### Write and sync flows (to-be)

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant C as Svelte component
  participant M as ui modal
  participant A as UiApi
  participant O as Orchestrator
  participant L as OperationLock queue
  participant X as operation module
  participant N as noteEditor and folderMetaStore
  participant T as TreeRoot
  participant B as ChangeBus
  participant S as TreeState
  participant Y as TreeSynchronizer
  participant H as Obsidian events

  Note over U,S: User action: pin a file, or move a file by drag and drop
  U->>C: click or drop
  C->>M: only if input is needed
  M-->>C: confirmed value
  C->>A: command
  A->>O: run operation
  O->>L: enqueue, open OperationContext with batchId
  L-->>O: turn granted, busy state published to the status bar
  O->>X: execute with context
  X->>N: physical edit through Obsidian API or adapter
  N-->>X: ok or error
  X->>T: virtual edit after the physical edit succeeded
  X-->>O: Result with ok or error
  O->>B: emit scope, for example node path or file path
  O->>L: release in finally
  O-->>C: Result
  C-->>U: Notice on error
  B->>S: scoped refresh of the affected section only

  Note over H,S: External change: user edits a note outside the plugin
  H->>Y: vault modify or metadataCache changed
  Y->>L: is a plugin operation running
  alt busy
    L-->>Y: yes, replay this event after the queue drains
  else idle
    Y->>N: fresh read of tags
    Y->>T: idempotent diff against the tree, add and remove only what differs
    Y->>B: emit scope
    B->>S: scoped refresh
  end
```

Behavior changes versus today, both following the owner's single-authority principle:

- A second action while one is running **waits in a queue**. Today it is rejected with "Inconsistency flag is true".
- An external file change arriving during a plugin operation is **replayed afterwards**. Today it is silently dropped. The sync diff is idempotent, so replay is safe.

## 4. Mapping of today's pieces to target pieces

| Today | Target |
|---|---|
| `main.ts` (plugin + view + lock flag + broadcast) | `main.ts` lifecycle only; `ui/TagExplorerView.ts`; `OperationLock`; `ChangeBus` |
| `orchestrator.ts` sync handlers (L94-400) | `TreeSynchronizer` |
| `orchestrator.ts` file and folder operations (L403-3250) | `operations/fileOps`, `operations/folderOps`, `operations/clipboardOps` |
| `orchestrator.ts` legend, pinned, bookmark (L3254-6626, about 32 mutators and 3 readers) | `operations/AttributeService` (one engine, descriptor per kind) |
| `orchestrator.ts` modal prompts (L6740-7250) | `ui/modals` call `UiApi`; operations never open UI |
| `orchestrator.ts` `revealFileInNavigation` (L7254) | `ui` workspace helper |
| `orchestrator.ts` `writeToRollbackRegister`, `toHashtagSafe`, `toSafeFileName` | rollback removed (design kept in docs); the two name cleaners were removed too: names are checked, not cleaned (`utils/nameValidation.ts`, D-38, D-39) |
| `ControllerInterface` (60 pass-throughs) | `UiApi` (slim, grouped) |
| `ModelInterface` and controller `read*` | `TreeQueries` (per-section methods, batched status data) |
| `fileEditor.ts` part 1 (note YAML) | `io/noteEditor` |
| `fileEditor.ts` part 2 (`.TagNodeMeta` JSON) and `TagNode`/`TreeRoot` `fs` use | `io/folderMetaStore` |
| `TreeRoot`, `TagNode`, `FileLeaf` | `domain/` (pure; names keep the capital first letter) |
| `interfaces.ts` (805 lines) | `types/` (interfaces only where two implementations or a test double exist) |
| `store.ts` + plugin lock flag | `OperationLock` + UI adapter |
| `windows.ts` | `ui` workspace helpers (app injected) |
| `eventlistener.ts` | `eventListener.ts` (camelCase), feeds `TreeSynchronizer` |

## 5. Roadmap

Phase A fixes warnings and issues in place with minimal structural change. Phase C polishes the look and feel of the interface (colors, icons, layout, states, wording) without changing behavior. Phase B restructures. Owner decisions: **warnings first, then the interface, then the refactor.** The Phase C folder is numbered `05` only to keep existing links valid; it executes between A and B.

| ID | Task group | Main outcome |
|---|---|---|
| [A0](02_phase_a_warnings_and_issues/A0_harness_and_tooling/00_overview.md) | Harness and tooling | Lint, check, Vitest; dependency cleanup; repo hygiene |
| [A1](02_phase_a_warnings_and_issues/A1_shared_types/00_overview.md) | Shared types | About 450 type-safety warnings cleared |
| [A2](02_phase_a_warnings_and_issues/A2_mechanical_fixes/00_overview.md) | Mechanical fixes | Unused code, escapes, API substitutions, dead code, logger |
| [A3](02_phase_a_warnings_and_issues/A3_promise_correctness/00_overview.md) | Promise correctness | Floating, misused, and thenable promise findings fixed; Notice feedback |
| [A7](02_phase_a_warnings_and_issues/A7_characterization_tests/00_overview.md) | Characterization tests | Safety net before behavior changes (sequenced before A4) |
| [A4](02_phase_a_warnings_and_issues/A4_behavior_affecting_fixes/00_overview.md) | Behavior-affecting fixes | `trashFile`, fresh reads, startup readiness, debounce, popout listeners |
| [A5](02_phase_a_warnings_and_issues/A5_storage_via_adapter/00_overview.md) | Storage via adapter | `fs`, `path`, `crypto` removed; layout and hash names unchanged |
| [A6](02_phase_a_warnings_and_issues/A6_release_readiness/00_overview.md) | Release readiness | Manifest, MIT license, README, CI release with attestation |
| [C0](05_phase_c_ui_ux/C0_baseline_and_design_language/00_overview.md) | Baseline and design language | Test vault, theme matrix, "before" captures, published design language |
| [C1](05_phase_c_ui_ux/C1_tokens_and_foundations/00_overview.md) | Tokens and foundations | Scoped `--tf-*` tokens, legend palette from Obsidian colors, no global collisions |
| [C2](05_phase_c_ui_ux/C2_iconography/00_overview.md) | Iconography | One icon component on Obsidian's icon set; no pasted SVG |
| [C3](05_phase_c_ui_ux/C3_shell_and_toolbars/00_overview.md) | Shell and toolbars | Two surface tiers, native-style buttons, path bar, status line |
| [C4](05_phase_c_ui_ux/C4_tag_tree/00_overview.md) | Tag tree | File-explorer look, visible current folder |
| [C5](05_phase_c_ui_ux/C5_main_view/00_overview.md) | Main view | Grid, list, table redrawn; markers; visible selection |
| [C6](05_phase_c_ui_ux/C6_metadata_panel/00_overview.md) | Metadata panel | Flat, readable sections |
| [C7](05_phase_c_ui_ux/C7_dialogs_menus_settings_copy/00_overview.md) | Dialogs, menus, settings, copy | Native-pattern dialogs, tidy menu, tooltips, wording |
| [C8](05_phase_c_ui_ux/C8_interaction_states_motion/00_overview.md) | Interaction states and motion | One state system, restrained motion |
| [C9](05_phase_c_ui_ux/C9_verification_and_signoff/00_overview.md) | Verification and sign-off | Theme matrix pass, checklist, owner sign-off. Docs, checklist and guard script done; matrix pass and owner sign-off pending |
| [B1](03_phase_b_refactor/B1_composition_root_queue_context/00_overview.md) | Composition root, queue, context | No cycles; queue replaces flag; `OperationContext` |
| [B2](03_phase_b_refactor/B2_queries_and_change_events/00_overview.md) | `TreeQueries` and `ChangeBus` | One read path; scoped refresh |
| [B3](03_phase_b_refactor/B3_attribute_engine/00_overview.md) | Attribute engine | About 35 duplicate methods become one engine |
| [B4](03_phase_b_refactor/B4_structural_operations/00_overview.md) | Structural operations | Orchestrator file dismantled; modals move to UI |
| [B5](03_phase_b_refactor/B5_ui_api/00_overview.md) | `UiApi` | `ControllerInterface` replaced |
| [B6](03_phase_b_refactor/B6_io_split_pure_model/00_overview.md) | `io/` split, pure model | `fileEditor.ts` split; model classes pure |
| [B7](03_phase_b_refactor/B7_svelte_layer/00_overview.md) | Svelte layer | Component split, `TreeState`, theming, accessibility |
| [B8](03_phase_b_refactor/B8_naming_formatting_docs/00_overview.md) | Naming, formatting, docs | camelCase files, tabs, checklists |

Note on A7: the ID stays stable, but it should run after A3 and before A4. A4 and A5 change behavior, and the tests must exist first.

### Task dependency graph

```mermaid
flowchart LR
  A0["A0 Harness and tooling"] --> A1["A1 Shared types"]
  A1 --> A2["A2 Mechanical fixes"]
  A2 --> A3["A3 Promise correctness"]
  A3 --> A7["A7 Characterization tests"]
  A7 --> A4["A4 Behavior-affecting fixes"]
  A4 --> A5["A5 Storage via adapter"]
  A5 --> A6["A6 Release readiness"]
  A6 --> C0["C0 Baseline and design language"]
  C0 --> C1["C1 Tokens and foundations"]
  C1 --> C2["C2 Iconography"]
  C2 --> C3["C3 Shell and toolbars"]
  C3 --> C4["C4 Tag tree"]
  C3 --> C5["C5 Main view"]
  C3 --> C6["C6 Metadata panel"]
  C3 --> C7["C7 Dialogs, menus, settings, copy"]
  C4 --> C8["C8 Interaction states and motion"]
  C5 --> C8
  C6 --> C8
  C7 --> C8
  C8 --> C9["C9 Verification and sign-off"]
  C9 --> B1["B1 Composition root, queue, context"]
  A7 --> B1
  B1 --> B2["B2 TreeQueries and ChangeBus"]
  B1 --> B3["B3 Attribute engine"]
  B2 --> B4["B4 Structural operations"]
  B3 --> B4
  B4 --> B5["B5 UiApi"]
  A5 --> B6["B6 io split and pure model"]
  B4 --> B6
  B5 --> B7["B7 Svelte layer"]
  B2 --> B7
  B6 --> B8["B8 Naming, formatting, docs"]
  B7 --> B8
```

Interdependency notes:

- **A0 gates everything.** Without the lint harness no task can show its warning count.
- **A1 before A2.** Typed shapes make the mechanical deletions and API substitutions safer to verify.
- **A3 before A4.** Promise ordering bugs must be fixed before behavior changes make them harder to observe.
- **A7 before A4 and A5.** A4 and A5 change behavior and storage access. The tests pin today's observable behavior first.
- **A5 before B6.** B6 moves the store behind `io/`. The adapter-based implementation is the one that moves.
- **C runs between A and B (D-56).** Phase B edits the same Svelte files, so the interface is settled first and each B7 split is accepted when the C9 captures stay pixel-identical.
- **C0 gates C.** The test vault, theme matrix, and baseline exist before any style change.
- **C1 and C2 before C3 to C7.** Tokens and icons are what the surface tasks consume. C7 needs the `tooltip` action from C3-02.
- **C9 gates B1.** Phase B starts from the signed-off interface.
- **B1 before B2 and B3.** Both need the queue, the context, and the composition root.
- **B3 before B4.** Folder and file operations call the attribute engine for the clean-up steps (for example removing legend and pinned state when a folder is duplicated).
- **B5 after B4.** `UiApi` is defined by what the operation modules expose.
- **B7 last among code tasks.** It depends on the stable `UiApi`, `TreeQueries`, and `ChangeBus`.
- **B8 closes the plan.** The file rename and tab formatting are applied once file locations are final.

## 6. Success criteria for the whole plan

| Criterion | Measure |
|---|---|
| Review bot clean | Local `npx eslint .` shows no findings other than agreed, documented exceptions |
| Type safety | `tsc --noEmit` and `svelte-check` pass with `strict` and `noUnusedLocals` |
| No cycles | A cycle check (for example `madge` or an ESLint import rule) reports none |
| No god object | No source file above about 300 lines, except documented exceptions |
| No duplication families | One attribute engine; one hash helper; one path helper; one sanitiser |
| No Node filesystem access | No `fs`, `path`, `crypto` imports in `src/` |
| Tests | Vitest unit tests cover the tree, sync diff, attribute logic, path and hash helpers |
| Manual checklist | `docs/manual-test-checklist.md` executed in a test vault before each release |
| UI coherence | `npm run check:ui` reports zero; the theme matrix passes in light and dark; owner sign-off on the before and after captures (Phase C) |
| Release | A tagged build produces `main.js`, `manifest.json`, `styles.css` with attestations and a matching manifest |

## 7. Open items (carried from the conversation)

See [the decisions log](00_context_and_decisions/02_decisions_log.md) for the full list. Open at the time of writing:

1. **D-17 (decided, no longer open):** the unused lock-related variables stay as they are. They belong to a backend lock feature that the UI will use later. See [A2-01](02_phase_a_warnings_and_issues/A2_mechanical_fixes/01_unused_imports_and_variables.md).
2. **D-30 (decided: keep the command):** it is reimplemented safely in [A4-09](02_phase_a_warnings_and_issues/A4_behavior_affecting_fixes/09_remove_body_tag_functions.md).
3. **D-32:** the next release version and the real `minAppVersion` ([A6-01](02_phase_a_warnings_and_issues/A6_release_readiness/01_manifest_versions_package_sync.md)).
4. Low impact, defaults apply: D-31 (trash name collisions), D-33 (settings API level), D-34 (drag-and-drop Ctrl branch).

The author name is decided: `semisenioritis` in the manifest, `package.json`, and `LICENSE` (D-08). The manifest currently has `semisemioritis` and changes in [A6-01](02_phase_a_warnings_and_issues/A6_release_readiness/01_manifest_versions_package_sync.md).
