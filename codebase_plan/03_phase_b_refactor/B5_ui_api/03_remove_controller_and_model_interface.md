# B5-03 Remove the controller and the model interface

## Goal

Delete the files that are now dead, and the temporary adapters left in earlier tasks.

## Steps

1. Confirm no imports: `grep -R "controllerInterface\|modelInterface\|ControllerInterface\|ModelInterface" src`.
2. Delete `src/controllerInterface.ts` (966 lines) and `src/modelInterface.ts` (144 lines).
3. Remove from `main.ts` and `services.ts` any leftover creation of them.
4. Remove the temporary delegation methods in the old `Orchestrator` (if any remain from B3-05) and the `Result` adapter shims.
5. Remove them from the lint ignore list and from `tsconfig` includes if listed.
6. Update the docs and the manual checklist (sections that name `controller`).

## Acceptance

- Both files are gone; the build, lint, check, and tests pass.
- The number of lines removed is recorded in the sub-phase overview (expected: about 1,100 lines).

## Depends on

B5-02.
