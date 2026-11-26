# A7 Characterization tests: overview

## Goal

Pin today's observable behavior of the pure logic, so the behavior-affecting changes in A4 and A5 and the whole of Phase B can be checked against it. "Characterization" means the tests record what the code does now, including quirks, and any later change to that output must be deliberate.

Owner decision: unit tests plus a manual test checklist (D-15).

## Position in the sequence

Stable ID A7. Runs **after A3 and before A4** (D-28). A1 to A3 are behavior-preserving and covered by smaller tests added inside those tasks.

## Scope

In scope (pure or nearly pure, testable with the mocked `obsidian` module and a fake vault):

- Tree building from a fake vault (`TreeRoot.create`, `recomputeTree`, `getSortedTree` output).
- External sync diff (`syncExternalFileCreation`, `Rename`, `Modify`, `Delete`) using a fake `FileLeaf` tag source.
- Attribute logic: legend cycle order, pinned and bookmark toggles, lock behavior (🔒 blocks cycling), prefixed and locked path strings.
- Path and hash helpers: `hashTagPath`, `checkIfTagIsValid`, `sanitizeFileName`, `toHashtagSafe`, tag normalization, `getTags`.
- Serializer output (golden JSON).

Out of scope for unit tests (covered by the manual checklist): real Obsidian UI behavior, drag and drop, modals, view state restore, popout windows, clipboard permission prompts.

## Tasks

| # | Task |
|---|---|
| 01 | [Tree build tests](01_tree_build_tests.md) |
| 02 | [Sync diff tests](02_sync_diff_tests.md) |
| 03 | [Attribute logic tests](03_attribute_logic_tests.md) |
| 04 | [Path, hash, and parsing tests](04_path_hash_parsing_tests.md) |
| 05 | [Manual test checklist](05_manual_test_checklist.md) |

## Exit criteria

- `npm test` passes and covers the five areas above.
- A golden-file approach is used for the serializer and for the sample vault; golden files live under `src/__tests__/golden/` (ignored by the scanner).
- `docs/manual-test-checklist.md` exists and has been executed once in a test vault, with the result recorded.
- Known quirks recorded as tests with a comment `// current behavior, see codebase_plan` (for example the inverted Ctrl plus empty-parent drag-and-drop branch, which is UI-level and goes to the manual checklist instead).

## Depends on

A0-05 (harness), A1 (types, so test fixtures are typed), A3 (ordering fixed, so the tests assert the corrected behavior of the sync handlers).

## Rule

If a test fails after a later change, decide explicitly: either the change is wrong, or the behavior is intentionally changed and the test and this plan are updated with the reason.
