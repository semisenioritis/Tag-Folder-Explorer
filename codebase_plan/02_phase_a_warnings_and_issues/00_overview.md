# Phase A: fix warnings and issues in place

## Goal

Clear the Obsidian review findings and the known correctness issues **without restructuring the code**. Phase A leaves the same files in the same places. It makes the code typed, lint-clean, correct in its async behavior, free of Node filesystem access, and ready to release. Phase B then restructures on top of a clean, tested baseline.

Owner's instruction: "the priority is to first fix the warnings and issues. Once that is done, we will proceed to the refactoring."

## Sub-phases and execution order

| Order | ID | Sub-phase | Outcome |
|---|---|---|---|
| 1 | [A0](A0_harness_and_tooling/00_overview.md) | Harness and tooling | Working lint, typecheck, format, and test harness; dependency and repository hygiene |
| 2 | [A1](A1_shared_types/00_overview.md) | Shared types | RC1 to RC8: about 450 type-safety warnings cleared with no behavior change |
| 3 | [A2](A2_mechanical_fixes/00_overview.md) | Mechanical fixes | Unused code, escapes, API substitutions, dead code, logger |
| 4 | [A3](A3_promise_correctness/00_overview.md) | Promise correctness | Floating, misused, and thenable promise findings fixed; user feedback on failures |
| 5 | [A7](A7_characterization_tests/00_overview.md) | Characterization tests | Safety net, written before any behavior-affecting change |
| 6 | [A4](A4_behavior_affecting_fixes/00_overview.md) | Behavior-affecting fixes | Each change is explicit and tested |
| 7 | [A5](A5_storage_via_adapter/00_overview.md) | Storage via adapter | `fs`, `path`, `crypto` removed |
| 8 | [A6](A6_release_readiness/00_overview.md) | Release readiness | Manifest, license, README, CI, attestation |

A7's ID is stable but it runs after A3 and before A4. A4 and A5 change behavior or storage access, and the tests must pin today's observable behavior first.

## Rules for every Phase A task

1. **One task, one reviewable change.** Each task lists its files, steps, and acceptance checks.
2. **Typecheck and lint after each task.** `npx tsc --noEmit -skipLibCheck` must pass; `npx eslint .` must show the expected reduction (each task states the expected rule counts).
3. **No unrequested refactoring.** Anything that moves code between files belongs to Phase B.
4. **Behavior changes are named.** A task that changes behavior says so under "Behavior change", and is covered by a characterization test or a manual checklist item.
5. **No deleting of unconfirmed decisions.** Items tied to decision D-17 (lock-related code) are kept as is by owner decision and listed as documented exceptions.
6. **Warning count tracking.** Each sub-phase records the lint count before and after in `00_overview.md` of the sub-phase when executed.

## Expected warning trajectory

| After | Local findings (start: 784) | Main reduction |
|---|---|---|
| A0 | about 784 (harness fixes only; `depend/ban-dependencies` cleared) | tooling |
| A1 | about 300 | `no-unsafe-*`, `no-explicit-any`, `no-redundant-type-constituents` |
| A2 | about 120 | unused vars, escapes, `no-console`, API substitutions, dead code |
| A3 | about 100 | floating, misused, thenable |
| A4 | about 95 | `prefer-file-manager-trash-file`, `prefer-active-doc`, `prefer-window-timers`, `hardcoded-config-path` |
| A5 | about 90 | "Direct filesystem access" (not a lint rule locally; bot finding) |
| A6 | about 85 or fewer | license, manifest, setting definitions, `prefer-instanceof`, `prefer-create-el` |

These are estimates. After each sub-phase, record the actual count and re-forecast. The target is zero findings except documented exceptions.

## Gated items

- D-17 (lock-related unused variables): decided, kept as is. See [A2-01](A2_mechanical_fixes/01_unused_imports_and_variables.md).
- `trashFile` behavior change (D-19): see [A4-01](A4_behavior_affecting_fixes/01_trash_file.md).
