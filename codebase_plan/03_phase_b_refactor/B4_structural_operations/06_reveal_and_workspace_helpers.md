# B4-06 Reveal and workspace helpers

## Goal

All workspace and view helpers live in one UI module with the `App` injected, no globals, and typed private-API access.

## Pieces

| Function | Origin | Notes |
|---|---|---|
| `openFileInNewTab(app, path)` | `windows.ts` | uses `window.app` today (A1-06 passes `app` in) |
| `openTagExplorerInNewTab(app, tagPath)` | `windows.ts` (L46), redefines `VIEW_TYPE_TAG_EXPLORER` | use `constants.ts`; opens a new tab deliberately (user choice) and sets the navigation state to `tagPath` |
| `openRaindropInSidebar(app, url)` | `windows.ts` (about L60 to 105) | relies on the core Web viewer view type (`webviewer`), untyped; `rightSplit.expand()` returns void (no `await`; A2-02); guard that the view type exists; check `minAppVersion` |
| `revealFileInNavigation(app, filePath)` | `orchestrator.ts` L7254 to 7300, also exposed in `controllerInterface.ts` L961 | not an operation (no mutation, no lock); belongs here |

## `revealFileInNavigation` target

```ts
export async function revealInFileExplorer(app: App, file: TFile): Promise<void> {
	// 1. make sure the left sidebar is expanded (no fixed sleep: use ensureSideLeaf with reveal: true)
	// 2. get or create the 'file-explorer' leaf
	// 3. if the view exposes revealInFolder (typed shim, A1-06), call it
	// 4. otherwise open the file and run the command 'file-explorer:reveal-active-file'
}
```

- Replace the 200 ms `setTimeout` sleep with `await workspace.ensureSideLeaf('file-explorer', 'left', { reveal: true })`, which expands and reveals.
- `setEphemeralState({ focus: true })` stays on the leaf if it helps; it is typed (`obsidian.d.ts:6470`, `7105`).
- Wrap in `try/catch`; on failure, `Notice`.

## Steps

1. Create `ui/workspaceHelpers.ts` and move the four functions; pass `app` explicitly.
2. Update the call sites: Svelte components receive the helpers through the view context (B7-01).
3. Delete `windows.ts` and `revealFileInNavigation` from the orchestrator and controller.

## Acceptance

- No `window.app`; no `setTimeout` sleeps; the reveal works with the sidebar collapsed and expanded, and when the file explorer is closed.

## Depends on

A1-06, B1-01.
