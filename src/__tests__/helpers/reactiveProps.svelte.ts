/**
 * Props for a mounted Svelte component that a test can change afterwards. The component reads
 * them through the returned proxy, so assigning `props.currentPath = "b"` re-runs its effects.
 */
export function reactiveProps<T extends object>(initial: T): T {
	const props = $state(initial);
	return props;
}
