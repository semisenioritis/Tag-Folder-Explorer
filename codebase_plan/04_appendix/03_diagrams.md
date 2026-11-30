# Diagrams

The primary copies of the current and target architecture diagrams and the write and sync sequence are in [architecture_and_roadmap.md](../architecture_and_roadmap.md). This file keeps the extra diagrams from the analysis.

## Layered target (summary, from the hotspots analysis)

```mermaid
flowchart TD
  UI[Svelte UI + modals] --> Cmd[Commands / operations]
  UI --> Q[TreeQueries read-only]
  Cmd --> Lock[OperationLock]
  Cmd --> Tree[TreeRoot / TagNode pure model]
  Cmd --> Notes[NoteTagService]
  Cmd --> Store[FolderMetadataStore]
  Sync[TreeSynchronizer] --> Tree
  Sync --> Notes
  Q --> Tree
  Cmd --> Bus[TreeState / change notifier]
  Sync --> Bus
  Bus --> UI
```

## Import cycles today

```mermaid
flowchart LR
  main["main.ts"] -->|value import| orchestrator["orchestrator.ts"]
  orchestrator -->|value import of plugin, type-only use| main
  main -->|value import| settings["settings.ts"]
  settings -->|value import of plugin, type-only use| main
  main --> eventlistener["eventlistener.ts"]
  eventlistener -->|value import of Orchestrator, type-only use| orchestrator
  main --> controller["controllerInterface.ts"]
  controller -->|value import of Orchestrator, type-only use| orchestrator
```

## Lock protocol today versus target

```mermaid
sequenceDiagram
  participant UI
  participant Ctrl as ControllerInterface
  participant Orch as Orchestrator (today)
  participant Plug as Plugin flag
  participant Store as Svelte store
  UI->>Ctrl: action
  Ctrl->>Orch: delegate
  Orch->>Plug: if flag set -> reject "Inconsistency flag is true"
  Orch->>Plug: set flag true (owner only)
  Orch->>Store: queueMicrotask set true
  Orch-->>Orch: work, reset flag before every return
  Orch->>Plug: set flag false
  Orch->>Store: queueMicrotask set false
```

```mermaid
sequenceDiagram
  participant UI
  participant Api as UiApi
  participant Orch as Orchestrator.run (target)
  participant Lock as OperationLock queue
  participant Bus as ChangeBus
  UI->>Api: action
  Api->>Orch: run(label, fn)
  Orch->>Lock: enqueue (waits its turn)
  Lock-->>Orch: turn granted with OperationContext (batchId)
  Orch-->>Orch: fn(ctx): physical edit, virtual edit
  Orch->>Bus: emit scoped events
  Orch->>Lock: release in finally
  Lock-->>UI: busy state via subscription (UI adapter)
```
