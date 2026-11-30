# A3-02 Svelte unmount and mount ordering

## Goal

A new component is never mounted before the old one has finished unmounting.

## Sites

`main.ts:158` (`setState`), `main.ts:231` (`renderView`), `main.ts:266` (`onClose`). Svelte 5's `unmount(component, options?)` returns `Promise<void>` that resolves after outro transitions (confirmed in the installed typings).

## Steps

1. `renderView` becomes `private async renderView(): Promise<void>`. It empties `contentEl` only after `await unmount(this.component)`, then mounts.
2. `setState` awaits `renderView` after `await super.setState(state, result)`.
3. `onOpen` awaits `renderView()`.
4. `onClose` awaits `unmount(this.component)` and sets `this.component = undefined`.
5. Guard against re-entrancy: if `setState` is called while a render is in progress, chain on the previous promise (keep a `private rendering: Promise<void> = Promise.resolve()` and set `this.rendering = this.rendering.then(() => this.doRender())`). This prevents two concurrent mounts when `setState` fires during `onOpen`.
6. Keep `component.updateTreeData` and `refreshCurrentNode` calls unchanged (they are synchronous).
7. Optionally pass `{ outro: false }` to `unmount` if the transition delay is not wanted when switching state; decide by looking at `TagExplorer`'s transitions (there is a `fade` on the loading overlay).

## Acceptance

- Zero `no-floating-promises` at those lines.
- Opening, closing, reloading the plugin, and restoring a saved layout with a navigation state each result in exactly one mounted component (check the DOM: one `.dual-sidebar-container` per view).

## Behavior change

None visible; removes a rare double mount.

## Depends on

A1-07 (typed component handle).

## Result (executed)
- `renderView` queues renders on a promise chain (a failed render does not block the next). `doRender` awaits `unmount()`, then empties the container, then mounts. `onClose` sets a `closed` flag, waits for any running render, then awaits the unmount. A render queued before close does not mount after it.
- `getState` falls back to the restored navigation state while no component exists, so a layout save in the short window between unmount and mount cannot write a blank state. This follows from awaiting the unmount, which made that window real.
- `TagExplorerView` is now exported from `main.ts` so it can be tested. B7-08 moves it to its own file. Tests: `src/__tests__/viewMounting.test.ts` (4 of 8 fail on the old code).
- `{ outro: false }` was not needed: Svelte 5 plays no outro unless `outro: true` is passed.
