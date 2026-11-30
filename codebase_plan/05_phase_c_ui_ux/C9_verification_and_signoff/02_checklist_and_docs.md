# C9-02 Checklist and docs

## Goal

Make the new UI testable by hand and documented for future work.

## Changes

- `docs/manual-test-checklist.md`, section **UI and accessibility**: replace "(after B7)" markers that Phase C now satisfies. Add items for the matrix (themes, accent, font size, narrow width, popout), selection visibility, marker keyboard access, dialog order and buttons, the path bar on a deep path, and reduced motion. Keep the keyboard-model items marked "(after B7)".
- Add the "UI test data" vault section from C0-01.
- `docs/ui-design-language.md`: confirm the token table, patterns, and wording rules match what shipped.
- `README.md`: add screenshots (one light, one dark) from `docs/ui/after/` if the owner approves their size (D-66). Mention that the plugin follows the active theme.
- `AGENTS.md`: the one-line link added in C0-03 stays.
- `scripts/check-ui.mjs`: remove the baseline allowance so every rule must be zero; add `npm run check:ui` to the CI workflow and to the lint instructions.

## Acceptance

- Following the checklist from scratch reproduces the C9-01 results.
- CI runs `check:ui`.

## Depends on

C9-01.
