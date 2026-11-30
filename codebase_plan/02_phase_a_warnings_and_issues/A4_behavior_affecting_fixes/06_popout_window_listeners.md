# A4-06 Popout window listeners

## Goal

Dragging, timers, and the global body class work in popout windows and clean up on unmount.

## Findings

- `window.addEventListener('mousemove' | 'mouseup', ...)` in `MainView.svelte:837-838` (removed at 858 to 859 and in `onDestroy` at 863 to 864) and `TagExplorer.svelte:247-248` (removed at 269 to 270 in `stopResize`; no `onDestroy` fallback, so the listeners leak if the component unmounts mid-drag). The global `window` is the main window, so in a popout window the drag events are not seen.
- `window.setTimeout` for click versus double-click debounce: `MainView.svelte:336, 364`. It is not confirmed that `clickTimeout` is cleared on destroy.
- `main.ts:494, 516, 520`: `document.body.classList` (the hidden-metadata CSS class applies only to the main window). A2-03 changed it to `activeDocument`; popouts still need explicit handling.

## Steps

1. Resize handlers: attach to the element's own document (`el.ownerDocument`) or to `event.view` captured at `mousedown`; use pointer events with `setPointerCapture` on the drag handle, which also removes the need for global listeners. Remove on `pointerup`, `pointercancel`, and in `onDestroy`.
2. Add `onDestroy` to `TagExplorer.svelte` that removes any active listeners.
3. Timers: use `window.setTimeout` from the element's window (`el.win.setTimeout` if available in the Obsidian typings, otherwise `activeWindow.setTimeout`) and clear in `onDestroy`.
4. Body class: apply to every open window. On load iterate the open windows (`workspace.iterateAllLeaves` and each leaf's `view.containerEl.ownerDocument`, plus `activeDocument`), and register `workspace.on('window-open', (workspaceWindow, win) => ...)` (declared at `obsidian.d.ts:6901`; callback receives `WorkspaceWindow` and `Window`) to apply the class to new windows; on `onunload` remove it from all. Use `registerEvent`. For elements, `el.win` (the window an element lives in, `obsidian.d.ts:72`) gives the correct window for timers and listeners.
5. Manual checklist: popout a tab, drag-resize the sidebars and the details table columns, toggle the hide-metadata setting and see the effect in both windows.

## What was done

- **Resize handles (steps 1 and 2).** `utils/pointerDrag.ts`: `startPointerDrag(handle, event, { onMove, onEnd })` captures the pointer on the handle (`setPointerCapture`) and listens on the handle only, for `pointermove`, `pointerup`, `pointercancel` and `lostpointercapture`. It returns a function that ends the drag. `TagExplorer.svelte` (the two sidebar handles) and `MainView.svelte` (the details table column handles) use it, start the drag on `onpointerdown` instead of `onmousedown`, and end a running drag in `onDestroy`. There is no `window` listener left in any component, so nothing can leak when a component is removed in the middle of a drag, and the drag works in a popout window. The sidebar handle now also calls `preventDefault()` on press, as the column handle already did, so a drag does not select text.
- **Click timer (step 3).** `utils/windowTimer.ts`: `setWindowTimeout(win, callback, ms)` returns a handle that remembers its window, so `cancel()` clears the id on the window that issued it (timer ids are per window). `MainView.svelte` starts the single-click delay on `activeWindow` and cancels it in `onDestroy`. Before, the timer was not cleared when the view was destroyed.
- **Hide-metadata class (step 4).** `utils/windowDocuments.ts`: `openDocuments(workspace)` is the main document plus the document of every leaf, so popouts are included. `main.ts` applies the class to all of them on load and when the setting changes, applies it to a popout that opens later (`workspace.on("window-open")`, through `registerEvent`), and removes it from all of them on unload. `activeDocument` is no longer used there, because it is only the window that has the focus.
- **Guard.** `popoutSafety.test.ts` fails if a Svelte component uses `window` or `document` listeners, `window` timers, `document.body` or `onmousedown`, or if `main.ts` goes back to `activeDocument`. The components cannot be rendered in the unit tests, so this is what keeps the fix in place.
- **Lint.** Changing the handles to pointer events made the two `svelte-ignore a11y_no_static_element_interactions` comments above them unnecessary (Svelte only counts mouse and key handlers), and `svelte/no-unused-svelte-ignore` flagged them. They were removed. The lint count is unchanged at the repository level and `svelte-check` shows no new finding.

Left alone: `orchestrator.ts` waits 200 ms with `window.setTimeout` in `revealFileInNavigation`. It is a plain delay in the main window, not tied to an element, so a popout does not change it.

## Acceptance

- `prefer-active-doc` and `prefer-window-timers` report zero.
- Listeners do not leak (unmount mid-drag in a test).
- Resizing works in a popout window.

## Behavior change

Fixes popout behavior.

## Depends on

A2-03.
