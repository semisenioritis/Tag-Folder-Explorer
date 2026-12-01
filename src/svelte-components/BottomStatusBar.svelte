<script lang="ts">
	import Icon from "./Icon.svelte";
	import { inconsistencyFlag } from "../store";
</script>

<div class="statusbar">
	{#if $inconsistencyFlag}
		<div class="status-icon-holder status-error">
			<Icon name="book-x" />
		</div>
	{:else}
		<div class="status-icon-holder status-ok">
			<Icon name="book-check" />
		</div>
	{/if}
</div>

<style>
	.statusbar {
		height: 30px;
		background-color: var(--background-primary-alt);
		display: flex;
		justify-content: flex-end; /* right */
		align-items: center; /* vertical center */
	}

	.status-icon-holder {
		padding: 2px;
	}

	.status-error {
		color: var(--text-error);
	}

	.status-ok {
		color: var(--text-success);
	}
</style>
