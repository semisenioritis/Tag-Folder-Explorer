# B7-02 `Icon` component

> **Phase C note (D-56, D-59):** this task is done in [C2](../../05_phase_c_ui_ux/C2_iconography/00_overview.md) before Phase B. Here it reduces to: confirm no `<svg` is left in the components and move `Icon.svelte` and `iconNames.ts` into `ui/svelte/` with the rest of the split. Findings and line numbers below describe the code before Phase C.

## Goal

One icon component replaces the hundreds of lines of pasted SVG markup.

## Findings

- `TagExplorer.svelte`: the header buttons paste complete Lucide SVGs (folder-tree, file, folder-open, gallery-horizontal-end, folders, chevrons), including commented-out alternatives, with `class="lucide lucide-...-icon"` and `style="padding:2px"`.
- `MainView.svelte`: the folder and file card markup repeats inline SVGs (folder, file, pin) with hard-coded stroke colors (`#c1acec`, `#ffffffB0`), `style="opacity: 70%;"`.
- `BottomStatusBar.svelte`: one unlabeled SVG conveying state by color.
- The context menu in `MainView` already uses Obsidian icon names through `Menu.setIcon("pin")`, `"clipboard-plus"`, `"file-symlink"`, `"text-cursor-input"`, `"trash-2"`, and so on.

## Design

Use Obsidian's built-in icon set (which includes the Lucide icons Obsidian ships) through `setIcon(el, name)`:

```svelte
<!-- ui/svelte/Icon.svelte -->
<script lang="ts">
	import { setIcon } from "obsidian";
	let { name, size = 16, label = "" }: { name: string; size?: number; label?: string } = $props();
	let el: HTMLSpanElement;
	$effect(() => { setIcon(el, name); });
</script>
<span bind:this={el} class="tag-folder-icon" style:--icon-size="{size}px" role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : "true"}></span>
```

- Icons use `currentColor`, so theme text color applies; no hard-coded colors (B7-05).
- If an icon the UI needs is not in Obsidian's set, add it through `addIcon(id, svgContent)` once in `onload` and reference it by name.
- The Lucide package (`@lucide/svelte`) was removed in A0-02 and is not reintroduced.

## Steps

1. Create `Icon.svelte` and a small mapping `iconNames.ts` (`folder`, `file`, `pin`, `tree`, `untagged`, `emptyFolders`, `allFiles`, `allFolders`, `chevronLeft`, `chevronRight`, and so on) naming the Obsidian icon ids; check each id renders (look at Obsidian's icon list in the running app).
2. Replace every inline SVG in the three components; delete the commented-out SVGs.
3. Visual check in light and dark themes.

## Acceptance

- No `<svg` in the components (except if an icon cannot be provided otherwise, documented).
- Icons follow the theme color.

## Depends on

B7-01 (not strictly), A0-02.
