# A1-04 Result envelope (RC3)

## Goal

One result type replaces about 105 `error?: any` declarations in `orchestrator.ts` and `controllerInterface.ts`.

## Cause

Every operation returns `{ success: boolean; error?: any }` (or with `newPath?`, `file?`, `nodePath?`). The `any` comes from `catch (error) { return { success: false, error } }` mixed with string errors.

## Inventory

- `orchestrator.ts`: 47 signatures `Promise<{ success: boolean; error?: any }>`, 5 with `newPath?`, 1 with `file?`, plus the one-offs at 62 to 63 (`writeToRollbackRegister`; deleted in A2-04), `jsonObject: Record<string, any>` parameters at 2007 to 2009, 2066 to 2068, 2129 to 2131, 2192 to 2194.
- `controllerInterface.ts`: lines 33, 49, 64, 80, 97, 117, 137, 151, 163, 179, 199, 200, 213, 214, 227, 228, 244, 245, 257, 271, 287, 303, 321, 340, 358, 375, 393, 411, 427, 443, 459, 475, 491, 505, 519, 533, 547, 561, 577, 593, 609, 624, 638, 652, 669, 683, 698, 715, 731, 832, 851, 870, 889, 911, 932, 953.

## Decision

`Result<T>` with `error: unknown` at the type level, and a small helper to turn caught values into readable text for `Notice` and logs:

```ts
export function errorMessage(e: unknown): string { return e instanceof Error ? e.message : String(e); }
```

Existing callers read `result.error` as text in only a few places. Where a caller shows or logs it, use `errorMessage(result.error)`.

## Steps

1. Add `types/result.ts` (A1-01).
2. Replace each signature mechanically. Where the current code returns a string in `error`, keep returning a string (it is assignable to `unknown`). Where it returns the caught value, keep it.
3. Fix call sites that read `result.error` (about 66 `.error` references in `orchestrator.ts`; classify each: logged, compared, or shown). Narrow with `typeof` or call `errorMessage`.
4. `controllerInterface.ts` follows. Since the controller is removed in B5, make only the mechanical change here.
5. Keep the field names (`success`, `error`, `newPath`, `file`, `nodePath`) so the Svelte callers do not change.

## Acceptance

- Zero `no-explicit-any` findings on these lines.
- `tsc` passes; Svelte call sites compile under `svelte-check` (the components read `result.success` and sometimes `result.error`).

## Risks

- Svelte files that read `result.error` as a string will now see `unknown`. Mitigation: grep `.error` in `src/svelte-components` and fix with `errorMessage`.

## Behavior change

None.

## Depends on

A1-01, A1-03 (the `Record<string, any>` parameters are retyped there).
