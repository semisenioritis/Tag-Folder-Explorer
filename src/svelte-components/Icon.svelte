<script lang="ts" module>
	// Icon ids that were already reported, so one wrong id logs once and not on every render.
	const reported: Record<string, true> = {};
</script>

<script lang="ts">
	import { getIcon, setIcon } from "obsidian";
	import { logger } from "../utils/logger";

	/** "inherit" takes the size from the surrounding Obsidian styles, for example the tree chevron. */
	type Size = "s" | "xl" | "inherit";

	interface Props {
		/** An Obsidian icon id, for example "home" or "folder-tree". */
		name: string;
		size?: Size;
		/** Extra class names, for example a color class. */
		class?: string;
	}

	let { name, size = "s", class: className = "" }: Props = $props();
	let el: HTMLSpanElement | undefined = $state();

	$effect(() => {
		if (!el) return;
		if (!getIcon(name) && !reported[name]) {
			reported[name] = true;
			logger.warn(`Icon "${name}" does not exist in this version of Obsidian.`);
		}
		setIcon(el, name);
	});
</script>

<span bind:this={el} class="tag-folder-icon tag-folder-icon-{size} {className}" aria-hidden="true"></span>
