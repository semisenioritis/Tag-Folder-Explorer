# C0-03 Publish the design language

## Goal

Move the design language out of the plan into `docs/ui-design-language.md`, where the code base owns it, and add a short "how to add UI" guide.

## Design

`docs/ui-design-language.md` contains: the principles, the token table (with the results of the C0-02 check), the type and spacing scale, the borrowed class list, the component patterns, the wording rules, and the do and do not table, taken from [02_design_language.md](../02_design_language.md). Add:

- **How to add a control:** pick a pattern, use tokens, add a tooltip, add the state styles, capture in two themes.
- **How to add a color:** do not. Use a token. If none fits, propose one in the decisions log.
- **Review checklist** (copied from the C9 theme pass).

The plan file keeps the decisions and the history; the doc keeps the rules.

## Steps

1. Copy and edit the sections.
2. Link the doc from `README.md` (developer section) and from `AGENTS.md` under "UX & copy guidelines" (one line).
3. Add the doc to `docs/` index if one exists.

## Acceptance

- `docs/ui-design-language.md` exists and its token table matches `styles.css` after C1-02.
- `AGENTS.md` links to it.

## Depends on

C0-02.
