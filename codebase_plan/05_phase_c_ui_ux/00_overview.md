# Phase C: UI and UX polish

## Goal

Give the plugin a modern, minimal interface that looks like it belongs in Obsidian and still reads as its own tool. Phase C changes how the plugin looks and feels. It does not change what the plugin does, how the code is organized, or how it meets review standards.

Owner's instruction: refine the aesthetic look; modern minimalist UI and UX; blend into the classic Obsidian interface "just enough to ensure visual coherence while maintaining its independence"; not about code optimization or standards. Phase C runs after Phase A (done) and **before** Phase B.

## Why before Phase B

Phase B splits the 2,969-line `MainView.svelte`, introduces `TreeState`, and swaps the controller for `UiApi`. Those moves are safer when the visual result is already settled: Phase B can then be judged by "the screenshots are identical", not by taste. The cost is that Phase C edits large Svelte files that Phase B will later split. The strategy below keeps that cost small.

## Where Phase C sits

```mermaid
flowchart LR
  A["Phase A (done)"] --> C["Phase C: UI and UX polish"] --> B["Phase B: refactor"]
```

The folder is numbered `05` only so that existing links into `03_phase_b_refactor` and `04_appendix` stay valid. Execution order is A, then C, then B (decision D-56).

## Scope

| In scope | Out of scope |
|---|---|
| Colors, surfaces, borders, radii, spacing, type, icons, motion | Any behavior change (what a click does, what is stored) |
| Layout of the toolbar, panels, cards, rows, table, metadata panel | New features (new views, new data in the UI) unless the owner approves one in the decisions log |
| Visible states: hover, focus, selected, drop target, busy, empty, error | The keyboard model, ARIA roles, and screen-reader work (stay in [B7-06](../03_phase_b_refactor/B7_svelte_layer/06_accessibility.md)) |
| Modal, menu, tooltip, notice, and settings presentation | Splitting files, `TreeState`, `UiApi`, removing `bind:this` (Phase B) |
| UI wording: case, typos, tooltip text | Lint and type findings (Phase A, done) |
| Theme robustness (light, dark, community themes, accent color) | Mobile layouts (the plugin is desktop only, D-05) |

## Principles

The full text is in [02_design_language.md](02_design_language.md). In short:

1. **Inherit, do not invent.** Every color, size, radius, and font comes from an Obsidian variable. No hex values.
2. **Quiet chrome, loud content.** Folders and notes lead. Controls recede until needed.
3. **Two surface tiers.** Content on the primary background, panels on the secondary. Hover and selection use Obsidian's own fills.
4. **Independence through structure.** The three-pane layout, the path bar, the card grid, and the pin and legend markers are the plugin's own. Its only added color is the legend palette.
5. **State is visible.** Selection, drop target, busy, and empty states are always drawn.
6. **Works in every theme.** Verified on a fixed theme matrix.

## Sub-phases and execution order

| Order | ID | Sub-phase | Outcome |
|---|---|---|---|
| 1 | [C0](C0_baseline_and_design_language/00_overview.md) | Baseline and design language | Test vault, theme matrix, "before" captures, published design language |
| 2 | [C1](C1_tokens_and_foundations/00_overview.md) | Tokens and foundations | One scoped token layer; legend palette from Obsidian colors; global class collisions removed |
| 3 | [C2](C2_iconography/00_overview.md) | Iconography | One icon component on Obsidian's icon set; no pasted SVG; theme-aware glyphs |
| 4 | [C3](C3_shell_and_toolbars/00_overview.md) | Shell and toolbars | Calm panels, native-style buttons, a real path bar, visible resize handles, status line |
| 5 | [C4](C4_tag_tree/00_overview.md) | Tag tree | Left tree matches the file explorer, with a visible current folder |
| 6 | [C5](C5_main_view/00_overview.md) | Main view | Grid, list, and table views redrawn; pin and legend markers; visible selection |
| 7 | [C6](C6_metadata_panel/00_overview.md) | Metadata panel | Flat, readable property sections |
| 8 | [C7](C7_dialogs_menus_settings_copy/00_overview.md) | Dialogs, menus, settings, copy | Native-pattern dialogs, tidy menu and tooltips, consistent wording |
| 9 | [C8](C8_interaction_states_motion/00_overview.md) | Interaction states and motion | One set of hover, focus, active, busy, and error rules; restrained motion |
| 10 | [C9](C9_verification_and_signoff/00_overview.md) | Verification and sign-off | Theme matrix pass, updated checklist, "after" captures, owner sign-off |

C1 and C2 are foundations: C3 to C7 consume them. C3 to C7 can be reviewed in any order once C1 and C2 are done; the listed order follows how much of the screen each one touches. C8 is a sweep that makes the earlier work consistent.

## Rules for every Phase C task

1. **Visual only.** A task changes markup classes, CSS, icons, and strings. If a task needs a script change (for example to add a class for a selected row), keep it to presentation wiring and list it under "Script touch" in the task. Anything else is a Phase B change.
2. **CSS first.** `MainView.svelte` holds 12 near-identical item blocks (3 view modes x pinned or not x folder or file). Change shared classes and tokens, not each block. Where a markup edit must reach all 12 blocks (icons, class names), apply it with one scripted, reviewable edit and check the block count before and after.
3. **Green at every step.** `npm run lint`, `npm run check`, `npm test`, and `npm run build` pass after each task. The plugin loads in the test vault.
4. **Show before and after.** Each task attaches captures of the surfaces it touched, in at least Default light and Default dark. C9 repeats the full matrix.
5. **No hex, rgb, or hsl values** in plugin CSS or markup. Colors come from variables (`color-mix()` over variables is allowed).
6. **No new dependencies.** No icon packs, no CSS frameworks.
7. **Prefix everything global** with `tag-folder-`. Component styles stay scoped.
8. **Record decisions.** A design choice that is not obvious goes into the decisions log (D-56 onward) before the task closes.
9. **Update this plan** when a task changes shape, and record real numbers (inline styles left, hex values left, CSS lines) in each sub-phase overview.

## Relationship to Phase B (B7)

| B7 task | Effect of Phase C |
|---|---|
| [B7-02 Icon component](../03_phase_b_refactor/B7_svelte_layer/02_icon_component.md) | Done in [C2](C2_iconography/00_overview.md). B7-02 shrinks to "confirm no `<svg` is left". |
| [B7-05 Theming and CSS](../03_phase_b_refactor/B7_svelte_layer/05_theming_and_css.md) | Done across C1, C3 to C8. B7-05 shrinks to "confirm the acceptance greps still pass after the split". |
| [B7-06 Accessibility](../03_phase_b_refactor/B7_svelte_layer/06_accessibility.md) | Stays in B7. Phase C only draws focus rings, selection, and contrast. |
| [B7-03](../03_phase_b_refactor/B7_svelte_layer/03_split_mainview.md), [B7-04](../03_phase_b_refactor/B7_svelte_layer/04_split_other_components.md) splits | Must move markup without restyling. Each split is accepted when the C9 captures are pixel-identical. |
| Line numbers in B7 findings | They describe the code before Phase C. Re-derive them after C9. |

## Exit criteria

- No hex, rgb, or hsl color in `styles.css` or any `.svelte` file (checked by grep).
- No `<svg` pasted in a component; every glyph comes from the icon component.
- No static `style=` attribute in a component. Dynamic values go through CSS variables.
- Every surface uses at most two background tiers plus hover and selected fills.
- Legend colors come from Obsidian's color variables. The stored color names (`red`, `orange`, `yellow`, `green`, `blue`, `purple`) are unchanged.
- The current selection (the item that Rename and Delete act on) is always visible.
- Readable and correct on the full theme matrix in light and dark, with the accent color changed once.
- `docs/ui-design-language.md` exists and matches what shipped. `docs/manual-test-checklist.md` has an updated UI section.
- Owner sign-off on the "after" captures.

## Risks

| Risk | Mitigation |
|---|---|
| Editing the large Svelte files twice (C, then B7) | CSS-first, scripted mechanical edits, no logic edits, pixel-identical gate for B7 splits |
| Obsidian class names are not a stable API | Prefer documented CSS variables. Reuse only the short list of classes in the design language, each with a token fallback |
| Themes restyle `button`, `textarea`, `input`, and headings | Scoped component styles, explicit resets on plugin controls, theme matrix includes a theme that does this heavily |
| Scope creep into features | New ideas go to the "ideas parked" list in the design language; the owner decides in the log |
| Subjective results | Principles and measurable exit criteria above; owner review at C3, C5, C6 with captures |

## Depends on

Phase A complete (done). Needs a running Obsidian with the test vault from the [manual checklist](../../docs/manual-test-checklist.md).

## Unblocks

[B1](../03_phase_b_refactor/B1_composition_root_queue_context/00_overview.md). Phase B starts after C9.
