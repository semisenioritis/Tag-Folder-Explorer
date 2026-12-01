# UI design language

The rules for the look and feel of Tag Folder Explorer. The plugin should look at home in Obsidian and still be recognizable as its own tool. Read this before adding or changing any interface element.

Variable names were checked against the [Obsidian developer docs](https://github.com/obsidianmd/obsidian-developer-docs/tree/main/en/Reference/CSS%20variables) and against a running Obsidian (Default dark theme, 28 variables present). Two differences from the docs: `--icon-m` is 16 px, the same as `--icon-s`, so only the `s` and `xl` glyph sizes are used; and `--nav-item-padding` includes room for the tree chevron (`4px 8px 4px 24px`), so list rows use spacing tokens instead.
## 1. The idea: blend in, stay independent

The plugin is a separate tool that lives inside Obsidian. A user should never think "this looks pasted in", and should also know at a glance that this is the tag explorer and not the file explorer.

| Tier | Meaning | How it is done |
|---|---|---|
| **Inherit** (always) | Anything the user or a theme can already change | Use Obsidian variables only: colors, fonts, sizes, radii, borders, icon size and stroke, hover and selected fills, focus ring |
| **Borrow** (carefully) | Structures that Obsidian already draws well | Reuse a short list of Obsidian classes and native components (section 5). Each use has a token fallback |
| **Own** (deliberately) | What makes this plugin recognizable | Three-pane layout, the path bar, the card grid and details table, the pin and legend markers, the metadata panel. Identity comes from structure and from one rule: **tag folders carry the accent, notes are neutral** |

The plugin adds no brand color. The legend palette is the only added color, and it comes from Obsidian's color variables.

## 2. Principles

1. **Inherit, do not invent.** A hex, rgb, or hsl value in plugin CSS is a defect.
2. **Quiet chrome, loud content.** Folders and notes are the interface. Toolbars are transparent, small, and muted until hovered.
3. **Two surface tiers.** Content sits on `--background-primary`. Side panels sit on `--background-secondary`. Hover and selection use Obsidian's fills. The `-alt` tiers and gradients are not used.
4. **One divider style.** Panes are separated by one hairline in `--divider-color`. A region is not boxed in on all four sides.
5. **A 4 px grid.** Space comes from `--size-4-*` (and `--size-2-*` sparingly). No raw pixel margins.
6. **One radius per role.** Icon buttons: `--clickable-icon-radius`. Rows and inputs: `--radius-s`. Cards and panels: `--radius-m`. Pills: `--tag-radius`.
7. **State is always visible.** Hover, focus, selected, current, drop target, busy, empty, error. No hidden state, no hidden click targets.
8. **Reveal, do not remove.** Secondary controls (pin, legend) may appear on hover or focus. They must also appear on keyboard focus and when active (pinned, colored).
9. **Native components first.** Menu, Modal, Setting, Notice, and `setTooltip` are used as Obsidian provides them.
10. **No layout shift.** Hover, selection, and drag states never change an element's size. Use `outline`, `box-shadow`, or background, not `border` width.
11. **Motion is short and quiet.** One duration, one easing, and none when the user prefers reduced motion.
12. **Works in every theme.** No `.theme-dark` or `.theme-light` branches unless a case is documented. Verified on the theme matrix in the manual test checklist.

## 3. Token layer

Defined once in `styles.css` on the view's root class `.tag-folder-explorer` (not on `body` or `:root`). Components use `--tf-*` tokens. Each token maps to an Obsidian variable, so a theme change or a one-line patch retunes the whole plugin.

| Token | Maps to | Used for |
|---|---|---|
| `--tf-bg` | `--background-primary` | Main column, content |
| `--tf-bg-panel` | `--background-secondary` | Sidebars |
| `--tf-bg-toolbar-nav` | `color-mix` of `--tf-bg` 94% with `--text-normal` | Top toolbar (navigation row). Tinted toward the text color, so it separates from the content in light, dark, and community themes |
| `--tf-bg-toolbar-action` | `color-mix` of `--tf-bg` 97% with `--text-normal` | Second toolbar (action row). A lighter tint than the navigation row |
| `--tf-bg-hover` | `--nav-item-background-hover`, fallback `--background-modifier-hover` | Hover fill |
| `--tf-bg-active` | `--nav-item-background-active`, fallback `--background-modifier-active-hover` | Pressed fill |
| `--tf-bg-selected` | `--nav-item-background-selected`, fallback `--background-modifier-hover` | Selected row or card |
| `--tf-divider` | `--divider-color` | Pane and section lines |
| `--tf-border` | `--background-modifier-border` | Input and card outlines |
| `--tf-bg-field` | `--background-modifier-form-field` | Text area and input background |
| `--tf-text` | `--text-normal` | Primary text |
| `--tf-text-muted` | `--text-muted` | Labels, secondary text |
| `--tf-text-faint` | `--text-faint` | Placeholders, hints |
| `--tf-accent` | `--interactive-accent` | Tag-folder glyphs, selection ring, focus |
| `--tf-focus-ring` | `--background-modifier-border-focus` | Keyboard focus ring color |
| `--tf-focus-shadow`, `--tf-focus-shadow-inset` | 2 px ring from `--tf-focus-ring` | Focus-visible on buttons and pills; on cards, rows, and summaries. Only `:focus-visible` draws it |
| `--tf-accent-text` | `--text-accent` | Accent text and links |
| `--tf-danger` | `--text-error` | Delete and error cues |
| `--tf-success` | `--text-success` | Ready state |
| `--tf-radius-control` | `--clickable-icon-radius` | Icon buttons |
| `--tf-radius-s` / `--tf-radius-m` | `--radius-s` / `--radius-m` | Rows and inputs / cards and panels |
| `--tf-gap-1` ... `--tf-gap-6` | `--size-4-1` ... `--size-4-6` | Spacing |
| `--tf-font-smaller` / `-small` / `-medium` | `--font-ui-smaller` / `--font-ui-small` / `--font-ui-medium` | Type |
| `--tf-font-title` | `calc(var(--font-ui-medium) * 1.2)` | Metadata header name |
| `--tf-weight-medium` / `-semibold` | `--font-medium` / `--font-semibold` | Emphasis |
| `--tf-icon-s` / `-xl` | `--icon-s` / `--icon-xl` | Glyph sizes (`--icon-m` is also 16 px in current Obsidian, so it is not used) |
| `--tf-icon-stroke-s` / `-xl` | `--icon-s-stroke-width` / `--icon-xl-stroke-width` | Glyph strokes |
| `--tf-legend-red` ... `-purple` | `--color-red`, `--color-orange`, `--color-yellow`, `--color-green`, `--color-blue`, `--color-purple` | Legend palette |
| `--tf-duration` | constant `120ms` | Transitions (Obsidian documents no variable for this) |
| `--tf-ease` | constant `ease-out` | Transitions |

About 30 tokens. A new token needs a stated reason in the pull request.

## 4. Type, space, and size scale

| Role | Size | Weight | Color |
|---|---|---|---|
| Panel title | `--tf-font-small` | medium | `--tf-text` |
| Metadata header name | `--tf-font-title` (1.2 x `--font-ui-medium`) | semibold | `--tf-text` |
| Item name (tree, list, card) | `--tf-font-small` | normal | `--tf-text` |
| Section heading (metadata) | `--tf-font-small` | semibold | `--tf-text` |
| Label, caption, table header | `--tf-font-smaller` | normal | `--tf-text-muted` |
| Path, code-like values | `--tf-font-smaller` | normal | `--font-monospace` family |
| Empty and hint text | `--tf-font-small` | normal | `--tf-text-muted` |

Sentence case everywhere. No uppercase transforms.

| Spacing step | Value | Typical use |
|---|---|---|
| gap-1 | 4 px | Inside a control, between icon and label |
| gap-2 | 8 px | Between controls, row padding |
| gap-3 | 12 px | Between grouped blocks, card grid gap |
| gap-4 | 16 px | Panel padding |
| gap-6 | 24 px | Between major sections |

| Glyph | Size and stroke |
|---|---|
| Toolbar, row, panel, and header glyphs | `--icon-s` (16 px), stroke `--icon-s-stroke-width` |
| Card glyph and metadata hero | `--icon-xl` (32 px), stroke `--icon-xl-stroke-width` |

## 5. Borrowed classes and components

Obsidian class names are not a public API. The plugin may depend on them only where the payoff is real, and every use must still look acceptable if the class has no style.

| Borrowed | Where | Fallback if the class changes |
|---|---|---|
| `tree-item`, `nav-folder`, `nav-file`, `tree-item-self`, `tree-item-inner`, `tree-item-flair`, `tree-item-children`, `is-collapsed`, `is-active` | Left tree (already used) | Row styles are set from `--nav-item-*` variables in the plugin's own rules |
| `clickable-icon` | Toolbar icon buttons | A `--tf-*` button rule gives the same look |
| `mod-cta`, `mod-warning` | Dialog buttons | Buttons stay usable; only emphasis is lost |
| `modal-button-container`, `modal-title`, `modal-content` | Dialogs | The dialog still lays out |
| `setting-item` family | Settings tab (native `Setting` API) | Provided by the API |
| `tag` look | Tag pills in the metadata panel | Built from `--tag-*` variables, not from the class |

Native components: `Menu` (context menu), `Modal` and `Setting` (dialogs), `Notice`, `setIcon`, `setTooltip`.

## 6. Component patterns

| Pattern | Rule |
|---|---|
| **Icon button** | Transparent. About 28 px hit area: the 16 px icon plus `--size-2-3` (6 px) padding on each side. Muted icon. Hover: `--tf-bg-hover` and normal text color. Pressed: `--tf-bg-active`. Disabled: 40% opacity. Danger: icon turns `--tf-danger` on hover, no fill. Always a real `<button>` with `aria-label` and a tooltip. |
| **Row** (tree, list) | Tree rows take their size from Obsidian (`--nav-item-padding` is `4px 8px 4px 24px`, with room for the chevron, so it is not used for list rows). List rows use `--tf-gap-1` `--tf-gap-2`. Left-aligned. Hover and selected fills. Count or badge right-aligned in `--tf-text-faint`. |
| **Card** (grid) | Transparent. Hover fill. Selected: fill plus inset ring in `--tf-accent`. Radius `--tf-radius-m`. Name below the glyph, two lines at most. |
| **Marker** (pin, legend dot) | Pin: accent glyph at 14 px, always visible when pinned, otherwise on hover or focus. Legend dot: 10 px filled circle in the legend color with a faint ring; empty state shows a faint ring on hover or focus only. Hit area grows with padding, not with size. |
| **Section** (metadata) | Heading with a muted chevron, hairline between sections, 12 px between fields. |
| **Field** | Two columns: muted label (fixed width) and left-aligned value. No colons. |
| **Pill** | `--tag-*` variables. Button element. |
| **Dialog** | Title, one control, a right-aligned button row: primary (`mod-cta`, or `mod-warning` when destructive) then Cancel. |
| **Empty state** | Centered muted icon and one sentence. |
| **Busy** | Status line text and spinner. A page scrim only when the whole view is blocked. |
| **Tooltip** | `setTooltip(el, text)`. Never `title=`. |

## 7. Wording

- Sentence case: "Tag tree", "New folder", "Copy folder to...".
- Actions are verbs: "Pin", "Unpin", "Reveal in file explorer".
- No trailing "!" and no "Options:" style labels.
- Say "file", not "note".
- Error and success text stays in `utils/messages.ts`; Phase C only fixes obvious typos there.

## 8. Do and do not

| Do | Do not |
|---|---|
| `color: var(--tf-text-muted)` | `color: #999` |
| `background: color-mix(in srgb, var(--tf-accent) 15%, transparent)` | `rgba(124, 58, 237, 0.15)` |
| `outline: 1px solid var(--tf-accent)` on selection | `border: 1px solid ...` that changes size |
| `setIcon(el, "pin")` | a pasted `<svg>` |
| `setTooltip(el, "Rename")` | `title="Rename!"` |
| Class `tag-folder-card` | Class `card` or `modal-input` |
| One scoped rule in the component | A new global rule in `styles.css` |
| `@media (prefers-reduced-motion: reduce)` guard | Unconditional animation |

## 9. Ideas parked (not in Phase C)

Not decided, not scheduled.

- Item counts in the status bar.
- A compact density setting and a user choice of card size.
- Per-folder custom icons or colors beyond the legend.
- A "recent folders" strip in the path bar.
- A mini-map or breadcrumb dropdown for deep tag paths.

## 10. How to add a control

1. Pick the matching pattern in section 6. Do not invent a new look.
2. Style it only with `--tf-*` tokens. If no token fits, stop and propose one.
3. Use the `Icon` component for glyphs and `setTooltip` for tooltips. Give icon-only buttons an `aria-label`.
4. Add hover, pressed, focus-visible, disabled, and selected states from the shared rules.
5. Check it in light and dark in at least Default and Minimal.

## 11. How to add a color

Do not. Use a token. The legend palette is the only added color, and it comes from Obsidian's color variables.

## 12. Review checklist

- Contrast is readable on the panel, main, hover, and selected backgrounds.
- Folder and note glyphs differ clearly.
- Selected, hover, focus-visible, and drop-target states are distinct.
- No double borders, no clipped text, no layout shift on hover or drag.
- Dialogs, menus, tooltips, and notices look native.
- Nothing from the plugin leaks into Obsidian's own interface.
- `npm run check:ui` reports no hits. The only exception is the Raindrop button's brand colors and 12 px label (owner decision), listed in `ALLOWED` in `scripts/check-ui.mjs`.