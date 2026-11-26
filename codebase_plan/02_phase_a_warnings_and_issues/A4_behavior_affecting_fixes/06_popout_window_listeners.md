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

## Acceptance

- `prefer-active-doc` and `prefer-window-timers` report zero.
- Listeners do not leak (unmount mid-drag in a test).
- Resizing works in a popout window.

## Behavior change

Fixes popout behavior.

## Depends on

A2-03.
