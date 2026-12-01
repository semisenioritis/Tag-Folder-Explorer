import { setTooltip, type TooltipPlacement } from "obsidian";

/**
 * Svelte action: shows Obsidian's own tooltip on an element, and keeps the text current.
 * Use it as `use:tooltip={"Rename"}`. Obsidian also stores the text as the element's accessible name.
 */
export function tooltip(node: HTMLElement, text: string, placement: TooltipPlacement = "bottom") {
	setTooltip(node, text, { placement });
	return {
		update(next: string) {
			setTooltip(node, next, { placement });
		},
	};
}
