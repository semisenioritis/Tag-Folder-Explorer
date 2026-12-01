<script lang="ts">
	import Icon from "./Icon.svelte";
	import { inconsistencyFlag } from "../store";
</script>

<div class="statusbar">
	{#if $inconsistencyFlag}
		<span class="status">
			<span class="status-spinner"><Icon name="loader" size="inherit" /></span>
			Working
		</span>
	{:else}
		<span class="status">
			<span class="status-ok"><Icon name="check" size="inherit" /></span>
			Ready
		</span>
	{/if}
</div>

<style>
	.statusbar {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		flex-shrink: 0;
		height: var(--tf-status-row-h);
		padding: 0 var(--tf-gap-3);
		color: var(--tf-text-muted);
		font-size: var(--tf-font-smaller);
	}

	.status {
		display: inline-flex;
		align-items: center;
		gap: var(--tf-gap-1);
		--icon-size: var(--icon-xs);
	}

	.status-ok {
		display: inline-flex;
		color: var(--tf-success);
	}

	.status-spinner {
		display: inline-flex;
		animation: spin 1s linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.status-spinner {
			animation: none;
		}
	}
</style>
