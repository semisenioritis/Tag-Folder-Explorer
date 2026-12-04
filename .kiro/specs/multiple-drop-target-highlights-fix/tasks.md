# Implementation Plan

## Overview

This plan captures the existing defect before implementation, locks down unaffected behavior, applies the scoped drag-target identity fix, and validates correctness through targeted and full-project checks.

## Tasks

- [x] 1. Write bug-condition and active-destination lifecycle exploration tests
  - **Property 1: Bug Condition** - Exactly one branch-unique destination highlights
  - **CRITICAL**: Write and run these tests against the unfixed component before changing `src/svelte-components/TagTreeView.svelte`; the duplicate-highlight assertions MUST fail and the failures confirm the bug.
  - Add focused component-test fixtures with two expanded branches whose child folders have different full paths but repeat a name, sibling index, or nesting depth.
  - Encode `isBugCondition(input)` from the design: a drag is in progress over a valid ordinary folder and another rendered folder with a different path shares its level and sibling index and is highlighted.
  - Assert the `expectedBehavior(result)` predicate from the design: only the hovered destination path is active, exactly one destination has `tag-folder-drop-target`, and drop arguments remain unchanged.
  - Cover drag-enter on an ordinary folder row and on a file row inside that folder; the file row must resolve to its containing folder path rather than a recursive render position.
  - Exercise replacement and cleanup sequences: folder A → folder B, delayed leave from A after B becomes active, leave to a non-destination, ordinary/root/untagged drop, drag end, and cancellation. Assert at most one active highlight and no stale highlight after termination.
  - Scope generated cases to deterministic path-distinct collisions and generated event sequences so failures produce reproducible counterexamples.
  - Run the targeted Vitest file on unfixed code, record the duplicate or stale-highlight counterexamples, and do not alter production code while completing this task.
  - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3_

- [x] 2. Write observation-first preservation property tests
  - **Property 2: Preservation** - Existing destination and tree behavior
  - **IMPORTANT**: Observe and record behavior on the unfixed component before implementing the fix; all preservation tests MUST pass on unfixed code.
  - Build deterministic component fixtures and callback spies for root Tags, Untagged files, ordinary folders, and file rows, restricted to cases where `isBugCondition(input)` is false.
  - Record and assert that root highlights alone and retains its supported folder-drop routing, and Untagged files highlights alone and retains its supported file-drop routing.
  - Record and assert the exact existing `onItemDrop` target folder path and target parent path for ordinary-folder rows and file rows representing their containing folders.
  - Generate supported source/destination combinations and compare observed callback arguments; generate invalid or disabled combinations and assert no highlight and no callback.
  - Without a drag in progress, record and assert unchanged folder/file selection, current-folder activation, expansion/collapse, sorted rendering, and filtered rendering.
  - Include distinct full-path nodes with equal names, sibling positions, or depths and assert they remain distinct for selection and drop routing.
  - Run the targeted Vitest file and confirm every preservation property passes before production changes.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [x] 3. Fix branch-unique drop-target identity and lifecycle

  - [x] 3.1 Introduce one authoritative destination model
    - In `src/svelte-components/TagTreeView.svelte`, replace the independent positional/root/untagged active state with one nullable discriminated destination representing `{ type: "folder", path }`, `{ type: "root" }`, `{ type: "untagged" }`, or no destination.
    - Add small identity and idempotent reset helpers where useful; keep the component lifecycle-safe and avoid unrelated refactoring.
    - _Bug_Condition: `isBugCondition(input)` is true when a valid ordinary destination shares level and sibling index with a highlighted folder at another full path._
    - _Expected_Behavior: `expectedBehavior(result)` requires the active identity and sole highlighted destination to equal the pointer destination._
    - _Preservation: Existing destination eligibility, drop routing and arguments, and non-drag tree behavior remain unchanged._
    - _Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

  - [x] 3.2 Activate and render the actual destination identity
    - Change ordinary folder drag-enter handling to activate `node.path`; make ordinary file rows activate their containing `node.path` and untagged file rows activate the special untagged destination.
    - Make root and untagged enter handlers replace the same shared active destination atomically.
    - Update styling predicates so an ordinary row compares its full path and special rows compare their destination type; do not add highlight styling to file rows.
    - Preserve all source/target validity checks and existing drop payload construction.
    - _Bug_Condition: Repeated `${level}_${index}` values in separate branches must no longer identify or style a destination._
    - _Expected_Behavior: For a valid pointer destination, exactly its branch-unique identity receives `tag-folder-drop-target`._
    - _Preservation: Root, untagged, ordinary-folder, and file-row destinations keep their current eligibility and operation arguments._
    - _Requirements: 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 3.6_

  - [x] 3.3 Centralize identity-aware replacement and cleanup
    - Clear a leave only when the destination being left is still active, while retaining the containment check for movement within a row.
    - Reset active state after every ordinary, root, and untagged drop and on drag end or cancellation; register any DOM listener through the component lifecycle and keep cleanup idempotent.
    - Ensure a delayed leave from an old destination cannot clear a newer destination and entering a new valid destination replaces the old one in one assignment.
    - Do not change `handleDrop`, `handleRootDrop`, `handleUntaggedDrop`, `getDragPayload`, or `onItemDrop` semantics beyond centralized highlight cleanup.
    - _Bug_Condition: Fragmented state or stale nested events can otherwise represent multiple or obsolete destinations._
    - _Expected_Behavior: Event sequences maintain at most one active destination and end with the latest valid destination or none after termination._
    - _Preservation: Drop callback routing and payloads remain byte-for-byte equivalent for supported destinations._
    - _Requirements: 2.2, 2.3, 3.1, 3.2, 3.3, 3.4_

  - [x] 3.4 Verify the bug-condition and lifecycle exploration tests now pass
    - **Property 1: Expected Behavior** - Exactly one branch-unique destination highlights
    - Re-run the same tests from task 1; do not replace them with new post-fix tests.
    - Confirm folder-row and containing-file-row entry highlight only the hovered branch-unique folder, including equal-name, equal-position, and equal-depth fixtures.
    - Confirm replacement, stale leave, leave-to-outside, drop, drag-end, and cancellation sequences satisfy Correctness Property 3 with no stale or simultaneous highlights.
    - Confirm the counterexamples recorded before implementation now pass.
    - _Requirements: 2.1, 2.2, 2.3_

  - [x] 3.5 Verify all preservation properties still pass
    - **Property 2: Preservation** - Existing destination and tree behavior
    - Re-run the same tests from task 2; do not write substitute tests after the implementation.
    - Confirm root, untagged, ordinary-folder, and file-row highlight and drop flows retain the recorded callback paths and parent paths.
    - Confirm invalid destinations remain inert and selection, current-folder activation, expansion, sorting, and filtering remain unchanged.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [-] 4. Checkpoint - validate tests, static checks, and production build
  - Run the targeted drag-target Vitest file first, then run `npm test` for the complete test suite.
  - Run `npm run check` to validate TypeScript and Svelte diagnostics.
  - Run `npm run build` to validate the production bundle without committing generated `main.js`.
  - Confirm all commands pass and review the final diff to ensure changes are limited to focused tests and drag-target identity/cleanup in `TagTreeView.svelte`; ask the user if any validation failure cannot be resolved within this scope.
  - _Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

## Notes

- Complete tasks in order. Tasks 1 and 2 establish the unfixed baseline before any production change.
- Do not commit generated build artifacts such as `main.js`.
