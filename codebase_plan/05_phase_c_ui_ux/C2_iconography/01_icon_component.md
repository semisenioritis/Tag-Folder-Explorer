# C2-01 Icon component

## Goal

One small component renders any Obsidian icon at a token size.

## Findings

UI-17: icon size, stroke width, padding, and color vary by place. `padding:2px` is applied inline to 20 px icons, pins are 15 px, cards 24 px.

## Design

```svelte
<!-- src/svelte-components/Icon.svelte -->
<script lang="ts">
import { setIcon } from "obsidian";
type Size = "s" | "m" | "xl";
let { name, size = "s" }: { name: string; size?: Size } = $props();
let el: HTMLSpanElement | undefined;
$effect(() => {
if (el) setIcon(el, name);
});
</script>

<span bind:this={el} class="tag-folder-icon tag-folder-icon-{size}" aria-hidden="true"></span>
```

- `setIcon` replaces the children of the span with Obsidian's `svg.svg-icon`. Obsidian's own rules size it through `--icon-size` and `--icon-stroke`. The component sets those two variables from classes, not from inline styles:

```css
.tag-folder-icon { display: inline-flex; color: inherit; }
.tag-folder-icon-s { --icon-size: var(--tf-icon-s); --icon-stroke: var(--tf-icon-stroke-s); }
.tag-folder-icon-m { --icon-size: var(--tf-icon-m); --icon-stroke: var(--tf-icon-stroke-m); }
.tag-folder-icon-xl { --icon-size: var(--tf-icon-xl); --icon-stroke: var(--tf-icon-stroke-xl); }
```

- The glyph uses `currentColor`, so the parent sets its color with a token.
- `aria-hidden` is always true here. A control that has only an icon gets its name from its own `aria-label` (B7-06 handles the rest).
- In development builds, an unknown name logs once through `logger.debug` (the icon check in C0-02 prevents shipping one).

## Script touch

New file. No existing script changes.

## Steps

1. Create the component and the three size classes in `styles.css`.
2. Render it in one place (the Home button) to check the result in T1, T2 and a popout window.

## Acceptance

- Size and stroke follow the tokens.
- The icon recolors when the parent's `color` changes.
- Works in a popout window.

## Depends on

C1-02.
