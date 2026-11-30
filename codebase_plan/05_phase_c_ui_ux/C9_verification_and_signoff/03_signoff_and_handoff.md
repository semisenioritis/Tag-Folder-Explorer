# C9-03 Sign-off and handoff to Phase B

## Goal

Close Phase C cleanly so Phase B can restructure without changing how things look.

## Steps

1. **Measurements.** Fill the "after" column of the [audit](../01_current_ui_audit.md#4-measurements-to-track).
2. **Decisions.** Close D-61, D-63, D-65, D-66, D-67, D-68, D-69, D-70 in the [decisions log](../../00_context_and_decisions/02_decisions_log.md).
3. **Owner review.** The owner compares `docs/ui/baseline/` and `docs/ui/after/` and signs off.
4. **B7 handoff.** Update the B7 task files:
   - B7-02 and B7-05: mark "done in Phase C"; keep only their acceptance greps.
   - B7-03, B7-04: add the rule that each split is accepted when the C9 captures are pixel-identical.
   - Replace B7 line-number findings with fresh numbers.
   - Add the new CSS and component line counts to the B7 overview.
5. **Roadmap.** Mark Phase C done in [architecture_and_roadmap.md](../../architecture_and_roadmap.md).
6. **Release.** The owner decides (D-32) whether the interface change ships as its own minor release before Phase B. If yes, bump the version through the existing flow.
7. **Branch.** Merge `ui/ux` into the integration branch before B1 starts, so Phase B begins from the settled interface.

## Acceptance

- Owner sign-off recorded in the decisions log.
- B7 files updated.
- `ui/ux` merged, or the owner states otherwise.

## Depends on

C9-02.
