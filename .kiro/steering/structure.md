# Structure and layering

Target layout under `src/`: `main.ts`, `settings.ts`, `constants.ts`, `services.ts`, `types/`, `domain/`, `io/`, `app/`, `operations/`, `ui/`, `utils/`.

Dependency direction is one way, with no import cycles:
`ui` -> `app` -> `operations` -> `io` and `domain` -> `types`.

- `domain/` (`TreeRoot`, `TagNode`, `FileLeaf`) must not import `obsidian`, `io`, `app`, `ui` or Svelte.
- `io/` holds all physical edits: `noteEditor`, `folderMetaStore`, `clipboard`.
- `operations/` modules do not take the lock and do not open UI.
- `app/` holds `Orchestrator` (the only mutation entry point), `OperationLock`, `TreeSynchronizer`, `TreeQueries`, `ChangeBus`, `UiApi` and the attribute engine.
- The backend must not import `svelte/store` or the Plugin class. Services get a `PluginContext`.
- Svelte components import only `UiApi`, `TreeQueries` types, view-model types and `TreeState`.
- `main.ts` holds lifecycle code only (about 120 lines or less). Build services once in `createServices()`.
- Keep files under about 300 lines.

Order of effects: write the physical edit first, then update the virtual tree. If the physical edit fails, return a failed `Result` and leave the tree unchanged.
