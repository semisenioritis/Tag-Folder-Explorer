# C1-02 Token layer and a UI check script

## Goal

Write the tokens once, and add a script that keeps the rules from eroding.

## Findings

UI-10, UI-12, UI-14 to UI-16. There is no shared vocabulary for color, space, radius, or type.

## Design

**Tokens.** Add the table from [02_design_language.md](../02_design_language.md#3-token-layer) to `styles.css` under `.tag-folder-explorer`. Each token has a fallback chain where the Obsidian variable is theme-specific, for example:

```css
.tag-folder-explorer {
--tf-bg-selected: var(--nav-item-background-selected, var(--background-modifier-hover));
--tf-radius-control: var(--clickable-icon-radius, var(--radius-s));
}
```

Tokens are not applied to components in this task. Each later sub-phase swaps raw values for tokens as it touches a surface.

**Check script.** `scripts/check-ui.mjs` (run by `npm run check:ui`) scans `styles.css` and `src/**/*.svelte` and `src/modals.ts` and `src/settings.ts` and reports:

| Rule | Detects |
|---|---|
| no-color-literal | `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(`, `rgba(`, `hsl(`, `hsla(` outside comments |
| no-pasted-svg | `<svg` in a `.svelte` file |
| no-static-style | `style="..."` without a `{` expression |
| no-title-tooltip | `title="` on an element |
| no-px-font | `font-size:` with a `px` value |
| no-unprefixed-global | a class selector in `styles.css` that does not start with `.tag-folder-` or `body.tag-folder-` |
| no-obsidian-class-rule | a rule in `styles.css` whose selector starts with an Obsidian class (`.modal-`, `.setting-item`, `.nav-`, `.tree-item`) |

It prints counts per rule per file. A `ui-check.baseline.json` file records today's counts (the "before" in the measurements table). The script fails when a count goes **up**, and the final target (C9) is zero in every rule. It is a dev tool and is not part of the plugin bundle.

## Steps

1. Write the tokens.
2. Write `scripts/check-ui.mjs`, add `check:ui` to `package.json`, write the baseline.
3. Run it and paste the starting counts into the audit's measurements table.

## Acceptance

- `npm run check:ui` runs and reports the baseline.
- Tokens resolve in DevTools inside the view and match the Obsidian values.

## Depends on

C1-01.
