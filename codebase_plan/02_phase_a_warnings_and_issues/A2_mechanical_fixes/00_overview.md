# A2 Mechanical fixes: overview

## Goal

Remove the findings that need no design decision: unused code, escapes, simple Obsidian API substitutions, dead code, duplicated helpers, and console logging. The code stays in the same files.

## Tasks

| # | Task | Findings |
|---|---|---|
| 01 | [Unused imports and variables](01_unused_imports_and_variables.md) | 32 `no-unused-vars`, the 35 "Other" bot warnings. Contains the gated lock items (D-17) |
| 02 | [Lint rule fixes](02_lint_rule_fixes.md) | `no-useless-escape` 10, `no-useless-assignment` 4, `no-empty` 1, `no-prototype-builtins` 1, `await-thenable` 9, `require` 2 |
| 03 | [Obsidian API substitutions](03_obsidian_api_substitutions.md) | `prefer-active-doc` 3, `prefer-window-timers` 1, `prefer-instanceof` 2, `prefer-create-el` 4, `hardcoded-config-path` 1, sentence case, `setTitle` |
| 04 | [Dead code and duplicates](04_dead_code_and_duplicates.md) | `writeToRollbackRegister`, `*Test` handlers, commented code, `hashPath` x4, vault-path x3, filename sanitiser x3 |
| 05 | [Logging](05_logging.md) | 45 `no-console`, about 90 `console.log` calls |

## Exit criteria

- `no-unused-vars` zero except the 15 documented D-17 items in `orchestrator.ts` (lock-related code kept by owner decision).
- `no-useless-escape`, `no-useless-assignment`, `no-empty`, `no-prototype-builtins`, `await-thenable`, `prefer-*`, `hardcoded-config-path`, `no-console` zero.
- `noUnusedLocals` stays off while the D-17 items exist (owner decision). Revisit when the lock refinement happens.
- `import type` used wherever a class is only used as a type (breaks the value-import edges of the cycles `main`/`orchestrator`, `main`/`settings`, `eventlistener`/`orchestrator`, `controllerInterface`/`orchestrator`). This is a cheap partial step toward B1.

## Depends on

A0, A1 (A1 removes the `any` sources that block safe deletion of dead code).

## Notes

- Deleted code is recoverable from git history. Large deletions go in their own commits so the history stays readable.
- The orchestrator is not reformatted (D-29).
