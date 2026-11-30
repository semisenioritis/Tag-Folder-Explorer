# A4-14 Locked legend messages name the tag path

## Goal

The message shown when a cycle or update is refused because the note's legend is locked contains the tag path, as the code intended.

## Owner decision (D-44)

Fill in the placeholder.

## Findings

A7-03: `cycleLegendOfFile` and `updateLegendOfFile` set `successStatusReason = "File has locked tag path: ${lockedTagPath}"` in a double-quoted string, so the user reads the literal text `${lockedTagPath}`. `cyclePinnedOfFile` already builds its message with a template literal.

## Steps

1. Change the two scenario expectations in `attributeScenarios.ts` to `File has locked tag path: 🔒/ work`. Run them and watch them fail.
2. Change both strings to template literals.
3. Search `orchestrator.ts` for other `"...${` strings in double or single quotes (one grep) and fix any that are real placeholders. Report the count.

## Acceptance

- The two scenarios pass with the filled-in text.
- The grep finds no remaining placeholder inside a plain string.

## Behavior change

Text only.

## Depends on

A7-03.

## Result (done)
- `cycleLegendOfFile` and `updateLegendOfFile` now build the refusal with a template literal, so the text is `File has locked tag path: <lockedTagPath>` with the real value (for example `File has locked tag path: <lock icon>/ work`).
- Grep over `src/*.ts` for `"...${..."` inside plain quotes: exactly these two placeholders, no others. (Other hits are template literals that contain an apostrophe.)
- Tests: the two scenarios in `attributeScenarios.ts` now expect the filled-in text (they fail on the old code).
