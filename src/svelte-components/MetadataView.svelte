<script lang="ts">
	import Icon from "./Icon.svelte";
	import { logger } from "../utils/logger";
	import { tooltip } from "./tooltip";
	import type { ControllerInterface } from "../controllerInterface";
	import { MESSAGES } from "../utils/messages";
	import { notifyError, notifyInfo, reportResult } from "../utils/notify";
	import type { ModelInterface } from "../modelInterface";
	import { openTagExplorerInNewTab, openRaindropInSidebar } from "../windows";

	// Props
	interface Props {
		currentPath: string;
		focusedObjectType: string;
		focusedObjectPath: string;
		focusedObjectParent: string;
		showObsMetaData?: boolean;
		fieldsToSkip?: string;
		controller: ControllerInterface | null | undefined;
		model: ModelInterface | null | undefined;
		getColorForName: (name: string) => string;
		/** Changes whenever the tree or the shown item changed, so the metadata is read again. */
		refreshKey?: number;
	}

	let {
		currentPath,
		focusedObjectType,
		focusedObjectPath,
		focusedObjectParent,
		showObsMetaData = true,
		fieldsToSkip = "",
		controller,
		model,
		getColorForName,
		refreshKey = 0,
	}: Props = $props();

	if (!model) {
		throw new Error("model is not initialized");
	}

	/** Reads the metadata of the focused item. A missing item gives null instead of an error. */
	async function readMetadata(_refreshKey: number): Promise<any | null> {
		try {
			return (
				(await model!.getrightSidebarData(
					focusedObjectParent,
					focusedObjectType,
					focusedObjectPath,
				)) ?? null
			);
		} catch (error) {
			logger.debug(`Metadata of ${focusedObjectPath} could not be read`, error);
			return null;
		}
	}

	// `refreshKey` is an input, so a change of the tree or of the item reads the metadata again.
	let metadataViewData: any | null = $derived(await readMetadata(refreshKey));

	let descriptionValue = $derived.by(() => {
		let tempdescriptionValue;
		if (focusedObjectType == "folder") {
			if (metadataViewData?.description) {
				tempdescriptionValue = metadataViewData.description;
			} else {
				tempdescriptionValue = "";
			}
		} else if (focusedObjectType == "file") {
			if (metadataViewData?.filemetadata && "description" in metadataViewData.filemetadata) {
				tempdescriptionValue = metadataViewData.filemetadata["description"];
			} else {
				tempdescriptionValue = "";
			}
		}
		return tempdescriptionValue;
	});

	let raindropUrlValue = $derived.by(() => {
		let tempraindropUrlValue;
		if (focusedObjectType == "folder") {
			if (metadataViewData?.raindropLink) {
				tempraindropUrlValue = metadataViewData.raindropLink;
			} else {
				tempraindropUrlValue = "";
			}
		}
		return tempraindropUrlValue;
	});

	let legendValue = $derived.by(() => {
		let templegendValue;
		if (focusedObjectType == "folder") {
			if (metadataViewData?.legend) {
				templegendValue = metadataViewData.legend;
			}
		}
		return templegendValue;
	});

	// Parse fieldsToSkip into a Set for efficient lookup
	let fieldsToSkipSet = $derived.by(() => {
		if (!fieldsToSkip) return new Set<string>();
		return new Set(
			fieldsToSkip
				.split("\n")
				.map((field) => field.trim().toLowerCase())
				.filter((field) => field.length > 0),
		);
	});

	// Helper function to check if a field should be displayed
	function shouldDisplayField(fieldName: string): boolean {
		return !fieldsToSkipSet.has(fieldName.toLowerCase());
	}

	function formatDate(dateString: string): string {
		if (!dateString) return "N/A";
		const date = new Date(dateString);
		return date.toLocaleDateString("en-US", {
			year: "numeric",
			month: "short",
			day: "numeric",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
		});
	}

	function formatTimestamp(timestamp: number): string {
		if (!timestamp) return "N/A";
		const date = new Date(timestamp);
		return date.toLocaleDateString("en-US", {
			year: "numeric",
			month: "short",
			day: "numeric",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
		});
	}

	function formatFieldName(fieldName: string): string {
		// Convert field names like "modified" to "Modified"
		return fieldName.charAt(0).toUpperCase() + fieldName.slice(1);
	}

	function isTagsField(fieldName: string): boolean {
		return fieldName.trim().toLowerCase() === "tags";
	}

	function normalizeTag(tag: string): string {
		return tag
			.trim()
			.replace(/^#/, "")
			.replace(/^\/+|\/+$/g, "");
	}

	function parseTagsFromValue(value: unknown): string[] {
		if (Array.isArray(value)) {
			return value.map((tag) => normalizeTag(String(tag))).filter((tag) => tag.length > 0);
		}

		if (typeof value === "string") {
			return value
				.split(",")
				.map((tag) => normalizeTag(tag))
				.filter((tag) => tag.length > 0);
		}

		return [];
	}

	async function handleTagClick(tag: string): Promise<void> {
		await openTagExplorerInNewTab(tag);
	}

	async function handleRaindropButtonClick(raindropurl: string): Promise<void> {
		await openRaindropInSidebar(raindropurl);
	}

	async function handleDescriptionUpdate() {
		if (!controller) return;

		try {
			if (focusedObjectType === "folder") {
				reportResult(
					await controller.updateFolderDescription(focusedObjectPath, {
						description: descriptionValue,
					}),
				);
			} else if (focusedObjectType === "file") {
				reportResult(
					await controller.updateFileDescription(focusedObjectParent, focusedObjectPath, {
						description: descriptionValue,
					}),
				);
			}

			await recomputeMetadata();
		} catch (error) {
			notifyError(MESSAGES.saveDescriptionFailed, error);
		}
	}

	async function handleRaindropUrlUpdate() {
		if (!controller) return;

		try {
			if (focusedObjectType === "folder") {
				const urlValidationValue = raindropUrlValue.trim();

				const pattern = /^https:\/\/app\.raindrop\.io\/.+$/;

				if (!pattern.test(urlValidationValue)) {
					notifyInfo(MESSAGES.invalidRaindropUrl);
					raindropUrlValue = "";
					return;
				}

				reportResult(
					await controller.updateFolderRaindropioLink(focusedObjectPath, {
						raindropLink: raindropUrlValue,
					}),
				);
			}
			await recomputeMetadata();
		} catch (error) {
			notifyError(MESSAGES.saveRaindropLinkFailed, error);
		}
	}

	async function handleLegendUpdate() {
		if (!controller) return;

		try {
			if (focusedObjectType === "folder") {
				reportResult(
					await controller.updateFolderLegend(focusedObjectPath, {
						legend: legendValue,
					}),
				);
			}
			await recomputeMetadata();
		} catch (error) {
			notifyError(MESSAGES.saveLegendFailed, error);
		}
	}

	async function recomputeMetadata(): Promise<void> {
		if (!model) {
			throw new Error("model is not initialized");
		}
		metadataViewData = await model.getrightSidebarData(
			focusedObjectParent,
			focusedObjectType,
			focusedObjectPath,
		);
	}

	function doesNotStartWithPluginPrefixes(
		value: string,
		prefixes: string[] = ["🏷-Legend-", "Description", "🏷-Pinned"],
	): boolean {
		const lowerValue = value.toLowerCase();

		return !prefixes.some((prefix) => lowerValue.startsWith(prefix.toLowerCase()));
	}
</script>

{#snippet header(
	kind: "home" | "folder" | "file",
	name: string,
	path: string,
	showRaindrop: boolean,
)}
	<div class="metadata-header">
		<div class="metadata-header-top">
			<div class="metadata-header-glyph">
				{#if kind === "home"}
					<Icon name="home" size="xl" class="tag-folder-glyph-folder" />
				{:else if kind === "folder"}
					<Icon name="folder" size="xl" class="tag-folder-glyph-folder" />
				{:else}
					<Icon name="file-text" size="xl" class="tag-folder-glyph-note" />
				{/if}
			</div>
			{#if showRaindrop}
				<div class="raindrop-button">
					<button
						class="raindrop-button-internal"
						type="button"
						onclick={() => handleRaindropButtonClick(raindropUrlValue)}
						use:tooltip={"Raindrop.io"}
					>
						<span class="raindrop-text">Raindrop.io</span>
						<Icon name="cloud" />
					</button>
				</div>
			{/if}
		</div>
		<div class="metadata-header-text">
			<div class="metadata-header-name">{name || "N/A"}</div>
			<div class="metadata-header-path">{path || "/"}</div>
		</div>
	</div>
{/snippet}
{#if focusedObjectType == "folder"}
	{#if !metadataViewData || metadataViewData.name == ""}
		<div class="metadata-container">
			{@render header("home", "Home", "/", false)}

			<details class="metadata-section" open>
				<summary class="metadata-title">
					<Icon name="chevron-right" class="tag-folder-chevron" />General info
				</summary>
				<div class="metadata-field">
					<span class="field-label">Name</span>
					<span class="field-value">Home</span>
				</div>

				<div class="metadata-field">
					<span class="field-label">Path</span>
					<span class="field-value path">/</span>
				</div>
			</details>
		</div>
	{:else}
		{#if metadataViewData}
			<div class="metadata-container">
				{@render header(
					"folder",
					metadataViewData.name,
					metadataViewData.path,
					raindropUrlValue != "",
				)}

				<details class="metadata-section" open>
					<summary class="metadata-title">
						<Icon name="chevron-right" class="tag-folder-chevron" />General info
					</summary>

					<div class="metadata-field">
						<span class="field-label">Name</span>
						<span class="field-value">{metadataViewData.name || "N/A"}</span>
					</div>

					<div class="metadata-field">
						<span class="field-label">Path</span>
						<span class="field-value path">{metadataViewData.path || "N/A"}</span>
					</div>

					<div class="metadata-field">
						<span class="field-label">Created</span>
						<span class="field-value">{formatDate(metadataViewData.created)}</span>
					</div>

					<div class="metadata-field">
						<span class="field-label">Modified</span>
						<span class="field-value">{formatDate(metadataViewData.modified)}</span>
					</div>
				</details>

				<details class="metadata-section" open>
					<summary class="metadata-title">
						<Icon name="chevron-right" class="tag-folder-chevron" />Description
					</summary>
					<textarea
						placeholder="Add a description"
						class="description-text"
						bind:value={descriptionValue}
						onchange={handleDescriptionUpdate}></textarea>
				</details>

				{#if currentPath != ""}
					{#if metadataViewData.legend}
						<details class="metadata-section">
							<summary class="metadata-title">
								<Icon name="chevron-right" class="tag-folder-chevron" />Legend
							</summary>
							<div class="legend-list">
								{#each Object.entries(metadataViewData.legend) as [color, label]}
									<div class="legend-item">
										<span class="legend-icon" data-legend-color={color}>
											<span
												class="circle tag-folder-swatch"
												style:--tf-swatch={getColorForName(color) || null}
											></span>
										</span>
										<!-- <span class="legend-label">{label}</span> -->
										<textarea
											placeholder="Label"
											class="legend-label"
											bind:value={metadataViewData.legend[color]}
											onchange={handleLegendUpdate}></textarea>
									</div>
								{/each}
							</div>
						</details>
					{/if}
				{/if}

				<details class="metadata-section" open>
					<summary class="metadata-title">
						<Icon name="chevron-right" class="tag-folder-chevron" />Raindrop.io folder
					</summary>
					<textarea
						placeholder="Add your raindrop.io folder url here..."
						class="description-text"
						bind:value={raindropUrlValue}
						onchange={handleRaindropUrlUpdate}></textarea>
				</details>
			</div>
		{:else}
			<div class="empty-state">
				<p>No metadata available</p>
			</div>
		{/if}
	{/if}
{/if}

{#if focusedObjectType == "file"}
	{#if metadataViewData}
		<div class="metadata-container">
			{@render header(
				"file",
				metadataViewData.filenamestring,
				metadataViewData.filepathstring,
				false,
			)}

			<details class="metadata-section" open>
				<summary class="metadata-title">
					<Icon name="chevron-right" class="tag-folder-chevron" />General info
				</summary>

				<div class="metadata-field">
					<span class="field-label">Name</span>
					<span class="field-value">{metadataViewData.filenamestring || "N/A"}</span>
				</div>

				<div class="metadata-field">
					<span class="field-label">Path</span>
					<span class="field-value path">{metadataViewData.filepathstring || "N/A"}</span>
				</div>
			</details>

			<details class="metadata-section" open>
				<summary class="metadata-title">
					<Icon name="chevron-right" class="tag-folder-chevron" />Description
				</summary>
				<textarea
					placeholder="Add a description"
					class="description-text"
					bind:value={descriptionValue}
					onchange={handleDescriptionUpdate}></textarea>
			</details>

			{#if metadataViewData.filemetadata && Object.keys(metadataViewData.filemetadata).length > 0}
				{@const filteredMetadata = Object.entries(metadataViewData.filemetadata).filter(
					([key]) => shouldDisplayField(key),
				)}
				{#if filteredMetadata.length > 0}
					<details class="metadata-section" open>
						<summary class="metadata-title">
							<Icon name="chevron-right" class="tag-folder-chevron" />File metadata
						</summary>
						{#each filteredMetadata as [key, value]}
							{#if doesNotStartWithPluginPrefixes(key)}
								<div class="metadata-field">
									<span class="field-label">{formatFieldName(key)}</span>
									{#if isTagsField(key)}
										{@const tags = parseTagsFromValue(value)}
										{#if tags.length > 0}
											<div class="field-value tags-container">
												{#each tags as tag}
													<button
														class="tag-pill"
														type="button"
														onclick={() => handleTagClick(tag)}
														use:tooltip={`#${tag}`}
													>
														#{tag}
													</button>
												{/each}
											</div>
										{:else}
											<span class="field-value">N/A</span>
										{/if}
									{:else}
										<span class="field-value">{value || "N/A"}</span>
									{/if}
								</div>
							{/if}
						{/each}
					</details>
				{/if}
			{/if}

			{#if metadataViewData.fileobsdata && showObsMetaData}
				<details class="metadata-section">
					<summary class="metadata-title">
						<Icon name="chevron-right" class="tag-folder-chevron" />Obsidian info
					</summary>
					<div class="metadata-field">
						<span class="field-label">Created time</span>
						<span class="field-value">
							{formatTimestamp(metadataViewData.fileobsdata.ctime)}
						</span>
					</div>
					<div class="metadata-field">
						<span class="field-label">Modified time</span>
						<span class="field-value">
							{formatTimestamp(metadataViewData.fileobsdata.mtime)}
						</span>
					</div>
				</details>
			{/if}
		</div>
	{:else}
		<div class="empty-state">
			<p>No file data available</p>
		</div>
	{/if}
{/if}

{#if metadataViewData?.fileinitial}
	<details class="metadata-section">
		<summary class="metadata-title">
			<Icon name="chevron-right" class="tag-folder-chevron" />File content
		</summary>
		<textarea readonly class="description-text">{metadataViewData.fileinitial}</textarea>
	</details>
{/if}

<style>
	.metadata-container {
		padding: 0;
		color: var(--tf-text);
	}

	/*
	 * Header: a large glyph with the Raindrop button beside it, then the name and the path below.
	 */
	.metadata-header {
		display: flex;
		flex-direction: column;
		gap: var(--tf-gap-3);
		padding: var(--tf-gap-4) 0;
		margin-bottom: var(--tf-gap-2);
	}

	.metadata-header-top {
		display: flex;
		align-items: center;
		gap: var(--tf-gap-3);
	}

	/* The glyph is a third of the panel's width. Obsidian's SVG fills the box. */
	.metadata-header-glyph {
		display: flex;
		flex: 0 0 calc(100% / 3);
		aspect-ratio: 1;
		margin-left: 10px;
	}

	.metadata-header-glyph :global(.tag-folder-icon),
	.metadata-header-glyph :global(svg) {
		width: 100%;
		height: 100%;
	}

	.metadata-header-text {
		display: flex;
		flex-direction: column;
		gap: var(--size-2-2);
		min-width: 0;
		margin-left: 10px;
	}

	.metadata-header-name {
		overflow: hidden;
		color: var(--tf-text);
		font-size: var(--tf-font-title);
		font-weight: var(--tf-weight-semibold);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.metadata-header-path {
		overflow: hidden;
		color: var(--tf-text-muted);
		font-family: var(--font-monospace);
		font-size: var(--tf-font-small);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Pushed to the bottom-right corner of the icon row. */
	.raindrop-button {
		flex-shrink: 0;
		align-self: flex-end;
		margin-left: auto;
		margin-right: 20px;
		margin-bottom: 10px;
	}

	.raindrop-button-internal {
		border: 1px solid var(--background-modifier-border);
		background: #1c82ae29;
		color: #3e95bb;
		border-radius: 999px;
		padding: 4px;
		font-size: 12px;
		cursor: pointer;
		box-shadow: none;
		text-align: left;
		max-width: 100%;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;

		display: inline-flex;
		align-items: center;
		width: fit-content;
	}

	/* hidden text */
	.raindrop-text {
		opacity: 0;
		max-width: 0;
		overflow: hidden;
		white-space: nowrap;

		transform: translateX(6px);
		transition:
			opacity var(--tf-duration) var(--tf-ease),
			transform var(--tf-duration) var(--tf-ease),
			max-width var(--tf-duration) var(--tf-ease);
	}

	/* reveal text */
	.raindrop-button-internal:hover .raindrop-text {
		opacity: 1;
		transform: translateX(0);
		max-width: 100px;
		margin-left: 6px;
		margin-right: 6px;
	}

	.metadata-section {
		padding: var(--tf-gap-3) 0;
		border-bottom: 1px solid var(--tf-divider);
	}

	.metadata-section:last-child {
		border-bottom: none;
	}

	.metadata-title {
		display: flex;
		align-items: center;
		gap: var(--tf-gap-1);
		margin: 0 calc(-1 * var(--tf-gap-1)) var(--tf-gap-2);
		padding: var(--tf-gap-1);
		border-radius: var(--tf-radius-s);
		color: var(--tf-text);
		font-size: var(--tf-font-small);
		font-weight: var(--tf-weight-semibold);
		cursor: pointer;
		user-select: none;
	}

	.metadata-field {
		display: grid;
		grid-template-columns: minmax(72px, 28%) minmax(0, 1fr);
		gap: var(--tf-gap-2);
		margin-bottom: var(--tf-gap-1);
	}

	.field-label {
		color: var(--tf-text-muted);
		font-size: var(--tf-font-smaller);
		padding-top: 1px;
	}

	.field-value {
		min-width: 0;
		color: var(--tf-text);
		font-size: var(--tf-font-small);
		overflow-wrap: anywhere;
	}

	.tags-container {
		display: flex;
		flex-wrap: wrap;
		gap: var(--tf-gap-1);
	}

	.tag-pill {
		display: inline-block;
		max-width: 100%;
		padding: var(--tag-padding-y, 2px) var(--tag-padding-x, var(--size-4-2));
		border: var(--tag-border-width, 0) solid var(--tag-border-color, transparent);
		border-radius: var(--tag-radius, 2em);
		background: var(--tag-background);
		box-shadow: none;
		color: var(--tag-color, var(--tf-accent-text));
		font-size: var(--tag-size, var(--tf-font-smaller));
		font-weight: var(--tag-weight, inherit);
		text-decoration: var(--tag-decoration, none);
		text-overflow: ellipsis;
		text-align: left;
		white-space: nowrap;
		overflow: hidden;
		cursor: pointer;
	}

	.tag-pill:hover {
		border-color: var(--tag-border-color-hover, var(--tag-border-color, transparent));
		background: var(--tag-background-hover);
		color: var(--tag-color-hover, var(--tf-accent-text));
		text-decoration: var(--tag-decoration-hover, none);
	}

	.field-value.path {
		font-family: var(--font-monospace);
		font-size: var(--tf-font-smaller);
	}

	.description-text {
		box-sizing: border-box;
		width: 100%;
		min-height: calc(2lh + 2 * var(--tf-gap-2) + 2px);
		padding: var(--tf-gap-2);
		border: 1px solid var(--tf-border);
		border-radius: var(--tf-radius-s);
		background-color: var(--tf-bg-field);
		box-shadow: none;
		color: var(--tf-text);
		font-size: var(--tf-font-small);
		line-height: 1.5;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
		resize: none;
		field-sizing: content;
	}

	.legend-list {
		display: flex;
		flex-direction: column;
		gap: var(--tf-gap-1);
	}

	.legend-item {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: var(--tf-gap-2);
	}

	.legend-icon {
		display: flex;
		flex-shrink: 0;
	}

	.circle {
		display: inline-block;
		width: 14px;
		height: 14px;
		border-radius: 50%;
	}
	.description-text:focus,
	.legend-label:focus {
		border-color: var(--tf-focus-ring);
		box-shadow: 0 0 0 1px var(--tf-focus-ring);
		outline: none;
	}

	.legend-label {
		box-sizing: border-box;
		width: 100%;
		padding: var(--tf-gap-1) var(--tf-gap-2);
		border: 1px solid var(--tf-border);
		border-radius: var(--tf-radius-s);
		background-color: var(--tf-bg-field);
		box-shadow: none;
		color: var(--tf-text);
		font-size: var(--tf-font-small);
		line-height: 1.5;
		resize: none;
		field-sizing: content;
	}

	.empty-state {
		padding: 32px 16px;
		text-align: center;
		color: var(--text-muted);
		font-size: 13px;
	}

	/* The browser's own marker is hidden; each heading carries an Icon chevron instead. */
	details > summary {
		list-style: none;
	}

	details > summary::-webkit-details-marker {
		display: none;
	}

	.tag-pill:focus-visible,
	.raindrop-button-internal:focus-visible {
		outline: none;
		box-shadow: var(--tf-focus-shadow);
	}
	.metadata-title:focus-visible {
		outline: none;
		box-shadow: var(--tf-focus-shadow-inset);
	}
	.metadata-title:hover {
		background-color: var(--tf-bg-hover);
	}

	/* The chevron turns when the section is open. */

	details[open] > summary :global(.tag-folder-chevron) {
		transform: rotate(90deg);
	}
</style>
