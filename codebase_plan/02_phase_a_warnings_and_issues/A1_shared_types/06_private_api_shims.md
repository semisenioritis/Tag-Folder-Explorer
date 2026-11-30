# A1-06 Private API shims (RC5)

## Goal

Every use of an undocumented or loosely typed Obsidian API goes through a small typed shim with a runtime guard.

## Sites

| Site | Today | Shim |
|---|---|---|
| `TagNode.ts:348` | `(this.app.vault.adapter as any).getBasePath() \|\| ''` | `getVaultBasePath(app): string` using `adapter instanceof FileSystemAdapter ? adapter.getBasePath() : ''` (removed in A5 with `fs`) |
| `TagNode.ts:609`, `TreeRoot.ts:1001` | `as FileSystemAdapter` | same helper |
| `fileEditor.ts:1268` | `(app.vault.adapter as any).basePath` | same helper |
| `fileEditor.ts:927/928`, `983/984` | `// @ts-ignore` then `app.metadataTypeManager?.properties` | `getPropertyTypes(app): Record<string, { widget?: string }>`; interface `MetadataTypeManager { properties?: Record<string, { widget?: string }> }`; read through `(app as App & { metadataTypeManager?: MetadataTypeManager })` and `?? {}` |
| `windows.ts:6` | `(window as any).app as App` | Pass `App` into the helpers (or take it from the plugin context). No global. See also the global `Window.app` declaration alternative: `declare global { interface Window { app: App } }` if a quick fix is needed first |
| `orchestrator.ts:7291-7295` | `leaves[0].view as any` and `explorer.revealInFolder(tFile)` | `interface FileExplorerView { revealInFolder?(file: TFile): void }` with `typeof view.revealInFolder === 'function'`; or open the file and run `file-explorer:reveal-active-file` |
| `orchestrator.ts:1669` | `(mainTagNode as any).parent = ...` | Add a `setParent(parent: ITagNode \| null)` to `ITagNode`/`TagNode` instead of an `as any` write |
| `fileEditor.ts:984` | unused `properties` | delete the variable in A2-01 |

## Steps

1. Create `types/obsidianShims.ts` (or `utils/obsidianShims.ts`) holding the interfaces and helper functions above.
2. Replace each site. The `@ts-ignore` comments are removed.
3. For `revealInFolder`, note that `revealInFolder` is probably not a Promise; drop the `await` or keep it only if the shim declares a Promise.
4. `windows.ts`: the three helpers take an `app` parameter. Call sites in Svelte (`TagTreeView`, `MainView`) need an `app` or a bound helper. Since the Svelte components do not hold `app` today, provide the helpers through the `controller`/`model` props or a small `ui` object passed from `TagExplorerView`. Keep it minimal here; B7 finalizes it.
5. Remove the module-level `const app` from `windows.ts`.

## Acceptance

- No `as any` and no `@ts-ignore` in the files above.
- `windows.ts` has no global `window.app` read.
- The reveal-in-navigation and open-in-new-tab features work in a test vault.

## Risks

- `FileSystemAdapter` guard returns `''` on non-desktop adapters. Because the plugin is desktop-only, this never happens, and A5 removes the use.
- `metadataTypeManager` may be absent in some Obsidian versions; the helper returns `{}` and the type-compatibility check then treats every property as new (the same as today's `properties` undefined case, which would currently throw at `key in properties`; note this improves robustness).

## Behavior change

Slight robustness gain only: no throw when `metadataTypeManager` is missing.

## Depends on

A1-01.
