# A1-07 Svelte declaration and `setState` (RC6, RC7)

## Goal

The Svelte component handle and the view state are typed, so `main.ts` calls on the component are checked.

## Cause

- `component: ReturnType<typeof TagExplorer> | undefined` (`main.ts:102`). The ESLint TypeScript parser cannot resolve `.svelte` imports without an ambient module declaration. None exists (`*.d.ts` and `declare module` were not found in `src`), so the import is `any`. This makes `main.ts:129` (`getNavigationState?.()`), `220`, `221` (`updateTreeData?.()`, `refreshCurrentNode?.()`) unsafe-call and member-access; `navigationState.currentPath/backPaths/forwardPaths` (137 to 139) follow.
- `async setState(state: any, result: any)` (`main.ts:146`): lines 149 to 151 unsafe member access (`state.currentPath`, `.backPaths`, `.forwardPaths`); line 154 passes both to `super.setState` (unsafe-argument).

## Steps

1. Add `src/svelte.d.ts`:
   ```ts
   declare module '*.svelte' {
   	import type { Component } from 'svelte';
   	const component: Component<Record<string, unknown>, Record<string, unknown>, string>;
   	export default component;
   }
   ```
   (check the generic signature against Svelte 5.44's `Component` type; adjust). Alternatively rely on `svelte-check`'s generated types; the ESLint TS parser still needs the declaration.
2. Define the exported API of `TagExplorer.svelte` as an interface used by `main.ts`:
   ```ts
   interface TagExplorerApi {
   	updateTreeData(treeData: unknown, version: number): void;
   	refreshCurrentNode(): void;
   	getNavigationState(): NavState;
   }
   ```
   and type the component field as `(TagExplorerApi & Record<string, unknown>) | undefined`, or return the exported functions through `mount()`'s return value with an explicit cast guarded by the interface. Give `getNavigationState` an explicit return type in `TagExplorer.svelte`.
3. `types/navigation.ts`: `NavState { currentPath: string; backPaths: string[]; forwardPaths: string[] }` and `isNavState(value: unknown): value is Partial<NavState>`.
4. `setState(state: unknown, result: ViewStateResult)`; read fields through `isNavState`; `await super.setState(state, result)`. `ViewStateResult` is exported by `obsidian` (`obsidian.d.ts:6544`).
5. `getState()` returns `Record<string, unknown>` merged with `NavState`.

## Acceptance

- Zero findings on `main.ts` lines 129 to 154 and 220 to 221.
- `svelte-check` reports no new error for `TagExplorer.svelte`'s exports.
- Opening and closing the view and restoring layout (including saved navigation state) works.

## Risks

- `mount()`'s return type in Svelte 5 exposes the component's exports only if declared; verify with `svelte-check` and a runtime call.

## Behavior change

None.

## Depends on

A1-01.
