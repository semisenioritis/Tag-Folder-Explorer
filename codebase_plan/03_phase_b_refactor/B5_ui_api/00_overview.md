# B5 `UiApi`: overview

## Goal

Replace `ControllerInterface` (966 lines of pass-through) with a slim facade the UI calls, grouped by what the UI does, and with the read side served by `TreeQueries`.

## Owner context (point 7)

"The point was initially that I would provide the Svelte UI complete access to a single file instead of individual actions. Instead of giving the Svelte file direct access to every single function inside the orchestrator, I wrote a one-to-one wrapper over the orchestrator containing only those functions that the UI controller would require. A similar mentality was adopted with the model interface. Later more functionality was added as per requirements."

The idea is kept: the UI sees one object with only what it needs. The change is that the object is shaped by UI use, not mirrored one to one, and nothing in it is a duplicate wrapper.

## Findings addressed

- `ControllerInterface`: 60 pass-through methods, a header promising validation that does not exist, `console.log("attempting to call orchestrator")` at L700, inconsistent `owner` default at L779, mis-typed returns (UI reads a color from a method typed `{ success, error }`).
- Method naming typos and mixed styles (`updateFolderRaindropioLink`, `cycleLegendForFolder` versus `cycleLegendOfFile`).

## Tasks

| # | Task |
|---|---|
| 01 | [`UiApi` design](01_uiapi_design.md) |
| 02 | [Migrate Svelte call sites](02_migrate_svelte_call_sites.md) |
| 03 | [Remove the controller and the model interface](03_remove_controller_and_model_interface.md) |

## Exit criteria

- `controllerInterface.ts` and `modelInterface.ts` do not exist.
- Svelte components import only `UiApi`, `TreeQueries` types, view-model types, and `TreeState`.
- The UI's surface area is documented in one file.

## Depends on

B4 (operations exist), B2 (queries exist).
