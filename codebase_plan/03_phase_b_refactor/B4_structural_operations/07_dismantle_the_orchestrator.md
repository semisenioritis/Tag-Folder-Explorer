# B4-07 Dismantle the orchestrator

## Goal

`src/orchestrator.ts` is gone. `app/orchestrator.ts` is the small coordinator.

## Checklist of what must have left the old file

| Content | Destination | Task |
|---|---|---|
| Sync handlers (L94 to 400) | `app/treeSynchronizer.ts` | B1-04 |
| Lock protocol and flag accessors | `app/operationLock.ts` | B1-02 |
| `owner` parameters | `OperationContext` | B1-03 |
| Attribute families (L3254 to 6626) | `operations/attributeService.ts` and descriptors | B3 |
| File operations | `operations/fileOps.ts` | B4-02 |
| Folder operations | `operations/folderOps.ts` | B4-03 |
| Clipboard | `operations/clipboardOps.ts`, `io/clipboard.ts` | B4-04 |
| Modal prompts | `ui/modals/prompts.ts` | B4-05 |
| `revealFileInNavigation` | `ui/workspaceHelpers.ts` | B4-06 |
| `toHashtagSafe`, `toSafeFileName` | removed; replaced by `utils/nameValidation.ts` (checks, no cleaning) | D-38, D-39 |
| `writeToRollbackRegister` | deleted | A2-04 |
| Plugin import, store import | none | B1-01, B1-02 |

## Steps

1. Run `wc`-style line counts and a grep for remaining method names; anything left is moved or deleted.
2. Delete `src/orchestrator.ts`; keep `app/orchestrator.ts` (the coordinator) at under about 200 lines.
3. Remove temporary delegation methods and adapters introduced in B3-05 and B1-02.
4. Update imports across the code base; run `npm run lint`, `npm run check`, `npm test`.
5. Record the final line counts per file in this sub-phase overview.

## Acceptance

- No source file above about 300 lines in `app/` and `operations/`.
- Full A7 suite and the manual checklist pass.
- `grep -R "orchestrator" src` shows only the coordinator and its users.

## Depends on

B4-02 to B4-06, B3-05.
