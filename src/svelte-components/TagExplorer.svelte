<script lang="ts">
	import { inconsistencyFlag } from "../store";
	import { logger } from "../utils/logger";
	import { getNearestExistingPath as nearestExistingPath } from "../utils/paths";
	import { reportResult } from "../utils/notify";
	import { onDestroy } from "svelte";
	import Icon from "./Icon.svelte";
	import { fade } from "svelte/transition";
	import { startPointerDrag } from "../utils/pointerDrag";
	import TagTreeView from "./TagTreeView.svelte";
	import MainView from "./MainView.svelte";
	import MetadataView from "./MetadataView.svelte";

	import type { TagFolderPluginSettings } from "../settings";
	import type { NavState } from "../types/navigation";

	import type { ControllerInterface } from "../controllerInterface";
	import type { ModelInterface } from "../modelInterface";
	import BottomStatusBar from "./BottomStatusBar.svelte";

	// Props
	interface Props {
		settings?: TagFolderPluginSettings;
		controller?: ControllerInterface | null;
		model?: ModelInterface | null;
		initialTreeData?: unknown;
		initialVersion?: number;
		initialCurrentPath?: string;
		initialBackPaths?: string[];
		initialForwardPaths?: string[];
		onNavigationChange?: () => void;
	}

	let {
		settings,
		controller,
		model,
		initialTreeData,
		initialVersion = 0,
		initialCurrentPath = "",
		initialBackPaths = [],
		initialForwardPaths = [],
		onNavigationChange,
	}: Props = $props();

	if (!model) {
		throw new Error("model is not initialized");
	}

	let currVaultName = model.getVaultName();

	function pathExists(path: string): boolean {
		if (!model) {
			throw new Error("model is not initialized");
		}
		return model.doesTagPathExist(path);
	}

	function getNearestExistingPath(path: string): string {
		return nearestExistingPath(path, pathExists);
	}

	// State for sidebar collapse
	let leftCollapsed = $state(false);
	let rightCollapsed = $state(false);

	// actual variables to maintain state
	let currentPath = $state(getNearestExistingPath(initialCurrentPath));

	// Navigation history arrays for back/forward functionality
	let backPaths = $state<string[]>([...initialBackPaths]);
	let forwardPaths = $state<string[]>([...initialForwardPaths]);

	// State for currently focused object
	let focusedObjectType = $state<"folder" | "file">("folder");
	let focusedObjectPath = $state<string>("");
	let focusedObjectParent = $state<string>("");

	// Reference to TagTreeView component for updates
	let tagTreeViewRef: any = $state(null);

	// Reference to MainView component for updates
	let mainViewRef: any = $state(null);

	// Trigger for forcing MainView to re-derive its data
	let mainViewRefreshKey = $state(0);

	// focusedObjectPath will store:
	// - Tag path (e.g., "programming/typescript") if focusedObjectType is 'folder'
	// - Physical file path (e.g., "path/to/file.md") if focusedObjectType is 'file'

	/**
	 * Update tree data - called by TagExplorerView when tree changes
	 * Passes the update directly to TagTreeView which holds the state
	 */
	export function updateTreeData(newTreeData: unknown, newVersion: number): void {
		// Pass update directly to TagTreeView - no duplicate state here
		tagTreeViewRef?.updateTreeData?.(newTreeData, newVersion);
	}

	/**
	 * Refresh the current node in the main view
	 * Called when tree changes to ensure main view shows updated node data
	 */
	export function refreshCurrentNode(): void {
		// Increment key to force MainView to re-derive its data
		mainViewRefreshKey++;
	}

	/**
	 * Get the current navigation state for persistence
	 */
	export function getNavigationState(): NavState {
		return {
			currentPath,
			backPaths: [...backPaths],
			forwardPaths: [...forwardPaths],
		};
	}

	function toggleLeft() {
		leftCollapsed = !leftCollapsed;
	}

	function toggleRight() {
		rightCollapsed = !rightCollapsed;
	}

	// Handle updates to focused object
	function handleFocusChange(type: "folder" | "file", path: string, parentpath: string) {
		focusedObjectType = type;
		focusedObjectPath = path;
		focusedObjectParent = parentpath;
	}

	function handleUpdate(newData: string) {
		// When visiting a new location via tree navigation
		// Add current path to back history
		if (currentPath !== newData) {
			backPaths = [...backPaths, currentPath];
			// Clear forward history when visiting a new location
			forwardPaths = [];
		}
		currentPath = newData;
		onNavigationChange?.();
	}

	function goBack() {
		if (backPaths.length === 0) return;

		// Add current path to forward history
		forwardPaths = [...forwardPaths, currentPath];

		// Pop from back history and navigate to it
		const newPath = backPaths[backPaths.length - 1];
		backPaths = backPaths.slice(0, -1);

		currentPath = getNearestExistingPath(newPath);
		handleFocusChange("folder", currentPath, "");
		onNavigationChange?.();
	}

	function goForward() {
		if (forwardPaths.length === 0) return;

		// Add current path to back history
		backPaths = [...backPaths, currentPath];

		// Pop from forward history and navigate to it
		const newPath = forwardPaths[forwardPaths.length - 1];
		forwardPaths = forwardPaths.slice(0, -1);

		currentPath = getNearestExistingPath(newPath);
		handleFocusChange("folder", currentPath, "");
		onNavigationChange?.();
	}

	function goToParentFolder() {
		let tempCurrPath = currentPath;
		let lastSlash = tempCurrPath.lastIndexOf("/");
		let newpath = lastSlash === -1 ? "" : tempCurrPath.slice(0, lastSlash);

		// Add current path to back history when navigating to parent
		backPaths = [...backPaths, currentPath];
		// Clear forward history when using parent navigation
		forwardPaths = [];

		currentPath = getNearestExistingPath(newpath);

		handleFocusChange("folder", currentPath, tempCurrPath);
		onNavigationChange?.();
	}

	function goToHomeFolder() {
		let tempCurrPath = currentPath;

		// Add current path to back history when navigating to home
		if (currentPath !== "") {
			backPaths = [...backPaths, currentPath];
			// Clear forward history when using home navigation
			forwardPaths = [];
		}

		currentPath = "";

		handleFocusChange("folder", currentPath, tempCurrPath);
		onNavigationChange?.();
	}

	function refreshCurerntFolder() {
		let tempCurrPath = currentPath;
		currentPath = "";
		currentPath = getNearestExistingPath(tempCurrPath);

		handleFocusChange("folder", currentPath, tempCurrPath);
	}

	let leftWidth = $state(250);
	let rightWidth = $state(250);
	let containerEl: HTMLDivElement | null = null;

	let resizing: String = "";
	/** Ends the drag that is running, if any. */
	let stopDrag: (() => void) | null = null;

	// The drag listens on the handle, with the pointer captured, not on `window`. In a popout
	// window `window` is the main window, which never sees that window's mouse events. And the
	// listeners belong to the handle, so they go away with the component, also in the middle of a
	// drag.
	function startResize(event: PointerEvent, side: "left" | "right") {
		// not `instanceof HTMLElement`: in a popout window the element is of another window's class
		const handle = event.currentTarget as HTMLElement;
		event.preventDefault();
		stopDrag?.();
		resizing = side;
		stopDrag = startPointerDrag(handle, event, {
			onMove: onMouseMove,
			onEnd: () => {
				resizing = "";
				stopDrag = null;
			},
		});
	}

	onDestroy(() => stopDrag?.());

	function onMouseMove(event: MouseEvent) {
		if (!containerEl) {
			return;
		}

		const bounds = containerEl.getBoundingClientRect();

		if (resizing === "left") {
			leftWidth = Math.max(0, event.clientX - bounds.left);
		}

		if (resizing === "right") {
			rightWidth = Math.max(0, bounds.right - event.clientX);
		}
	}

	// The stored legend color names. Each maps to a token in styles.css, which maps to Obsidian's palette.
	const LEGEND_COLOR_NAMES = ["red", "orange", "yellow", "green", "blue", "purple"];

	/** The CSS value for a legend color name, or "" for no color or an unknown name. */
	function getColorForName(colorName: string): string {
		const normalizedName = colorName.toLowerCase().trim();
		return LEGEND_COLOR_NAMES.includes(normalizedName)
			? `var(--tf-legend-${normalizedName})`
			: "";
	}

	async function onItemDrop(
		sourceType: "folder" | "file",
		sourcePath: string,
		sourceParentPath: string,
		targetType: "folder",
		targetPath: string,
		targetParentPath: string,
		source: "internal" | "external",
		ctrlPressed: boolean,
	) {
		if (source == "external") {
			if (sourceType === "file") {
				sourcePath = sourcePath + ".md";

				reportResult(await controller!.addFileToTagpath(targetPath, sourcePath));
			}
		} else {
			logger.debug(
				`Item dropped: source (${sourceType}) ${sourcePath}  ${sourceParentPath} -> target (${targetType}) ${targetPath}  ${targetParentPath} `,
			);

			if (sourceType === "file") {
				if (targetPath == "") {
					reportResult(
						await controller!.removeFileFromFolder(sourceParentPath, sourcePath),
					);
				} else {
					if (ctrlPressed) {
						if (sourceParentPath == "") {
							reportResult(
								await controller!.moveFileToFolder(
									sourceParentPath,
									targetPath,
									sourcePath,
								),
							);
						} else {
							reportResult(
								await controller!.copyFileToFolder(
									sourceParentPath,
									targetPath,
									sourcePath,
								),
							);
						}
					} else {
						reportResult(
							await controller!.moveFileToFolder(
								sourceParentPath,
								targetPath,
								sourcePath,
							),
						);
						// probably display a notice that somethign moved from somewhere to somewhere
					}
				}
			} else if (sourceType === "folder") {
				if (ctrlPressed) {
					reportResult(await controller!.recreateFolder(sourcePath, targetPath));
				} else {
					reportResult(
						await controller!.moveFolderToFolder(
							sourceParentPath,
							targetPath,
							sourcePath,
						),
					);
					// probably display a notice that somethign moved from somewhere to somewhere
				}
			}
		}
	}

	let mainViewSortFlag = $state(true);
	let treeViewSortFlag = $state(true);

	function flipMainViewSortFlag() {
		mainViewSortFlag = !mainViewSortFlag;

		mainViewRefreshKey += 1;
	}

	function flipLeftSidebarViewSortFlag() {
		treeViewSortFlag = !treeViewSortFlag;

		mainViewRefreshKey += 1;
	}

	async function renameSelectedItem(type: "folder" | "file", path: string, parentpath: string) {
		await controller!.triggerRenameModal(type, path, parentpath);
	}

	async function createNewFileInFolder(type: "file", parentpath: string) {
		await controller!.triggerNewFileOrFolderModal(type, parentpath);
	}

	async function createNewFolderInFolder(type: "folder", parentpath: string) {
		await controller!.triggerNewFileOrFolderModal(type, parentpath);
	}

	async function deleteSelectedItem(type: "folder" | "file", path: string, parentpath: string) {
		await controller!.triggerDeleteModal(type, path, parentpath);
	}

	let viewForm: "blocks" | "list" | "details" = $state("blocks");

	function toggleViewForm() {
		if (viewForm == "blocks") {
			viewForm = "list";
		} else if (viewForm == "list") {
			viewForm = "details";
		} else if (viewForm == "details") {
			viewForm = "blocks";
		}
	}

	let treeView: "tree" | "untagged" | "emptyfolders" | "allfiles" | "allfolders" = $state("tree");

	function toggleTreeView() {
		if (treeView == "tree") {
			treeView = "untagged";
		} else if (treeView == "untagged") {
			treeView = "emptyfolders";
		} else if (treeView == "emptyfolders") {
			treeView = "allfiles";
		} else if (treeView == "allfiles") {
			treeView = "allfolders";
		} else if (treeView == "allfolders") {
			treeView = "tree";
		}
	}
</script>

{#if $inconsistencyFlag}
	<div class="loading-overlay" transition:fade={{ duration: 300 }}>
		<div class="spinner"></div>
		<div class="loading-text">Rebuilding folder structure...</div>
	</div>
{/if}

<div class="dual-sidebar-container" bind:this={containerEl}>
	<!-- Left Sidebar -->
	<div
		class="sidebar left-sidebar"
		class:collapsed={leftCollapsed}
		style:min-width={leftCollapsed ? "0px" : "250px"}
		style:width={leftCollapsed ? "auto" : `${leftWidth}px`}
		style:max-width="450px"
	>
		<div class="sidebar-header">
			<button class="collapse-btn" onclick={toggleLeft} aria-label="Toggle left sidebar">
				{#if leftCollapsed}
					<Icon name="chevron-right" />
				{:else}
					<Icon name="chevron-left" />
				{/if}
			</button>

			<span class="sidebar-title left-title" class:hidden={leftCollapsed}>Tag Tree</span>

			<div class="sidebar-button-holder" class:hidden={leftCollapsed}>
				<div
					class="header-button"
					role="button"
					tabindex="0"
					onclick={() => toggleTreeView()}
					onkeydown={(e) => e.key === "Enter" && toggleTreeView()}
					title="Change Tree"
				>
					{#if treeView == "tree"}
						<Icon name="folder-tree" />
					{:else if treeView == "untagged"}
						<Icon name="file" />
					{:else if treeView == "emptyfolders"}
						<Icon name="folder-open" />
					{:else if treeView == "allfiles"}
						<Icon name="gallery-horizontal-end" />
					{:else if treeView == "allfolders"}
						<Icon name="folders" />
					{/if}
				</div>

				<div
					class="header-button"
					role="button"
					tabindex="0"
					onclick={() => flipLeftSidebarViewSortFlag()}
					onkeydown={(e) => e.key === "Enter" && flipLeftSidebarViewSortFlag()}
					title="Sort Order: Tree View"
				>
					{#if !treeViewSortFlag}
						<Icon name="arrow-down-wide-narrow" />
					{:else}
						<Icon name="arrow-down-narrow-wide" />
					{/if}
				</div>
			</div>
		</div>
		<div class="sidebar-content" class:hidden={leftCollapsed}>
			<!-- Left sidebar content - Tag Tree -->
			<TagTreeView
				bind:this={tagTreeViewRef}
				{currentPath}
				onUpdate={handleUpdate}
				onFocusChange={handleFocusChange}
				refreshKey={mainViewRefreshKey}
				{treeViewSortFlag}
				{initialTreeData}
				{initialVersion}
				{controller}
				{model}
				{onItemDrop}
				{treeView}
			/>
		</div>
	</div>

	<div id="leftHandle" class="handle" onpointerdown={(e) => startResize(e, "left")}></div>

	<!-- Main Content Area -->
	<div class="main-content">
		<div class="main-header">
			<div class="button-holder">
				<div
					class="header-button"
					class:disabled={backPaths.length === 0}
					role="button"
					tabindex="0"
					onclick={() => goBack()}
					onkeydown={(e) => e.key === "Enter" && goBack()}
					aria-label="Go back"
				>
					<Icon name="arrow-left" />
				</div>
				<div
					class="header-button"
					class:disabled={forwardPaths.length === 0}
					role="button"
					tabindex="0"
					onclick={() => goForward()}
					onkeydown={(e) => e.key === "Enter" && goForward()}
					aria-label="Go forward"
				>
					<Icon name="arrow-right" />
				</div>
			</div>

			<div
				class="header-button"
				role="button"
				tabindex="0"
				onclick={() => goToHomeFolder()}
				onkeydown={(e) => e.key === "Enter" && goToHomeFolder()}
			>
				<Icon name="home" />
			</div>

			<div class="path-holder">
				<span class="main-title">
					<strong style="color: var(--color-base-60);">
						{currVaultName}:/
					</strong>{currentPath}
				</span>
			</div>

			<div
				class="header-button"
				role="button"
				tabindex="0"
				onclick={() => refreshCurerntFolder()}
				onkeydown={(e) => e.key === "Enter" && refreshCurerntFolder()}
			>
				<Icon name="refresh-cw" />
			</div>

			<div
				class="header-button"
				role="button"
				tabindex="0"
				onclick={() => goToParentFolder()}
				onkeydown={(e) => e.key === "Enter" && goToParentFolder()}
			>
				<Icon name="arrow-up" />
			</div>
		</div>

		<div class="main-subheader">
			<span class="main-subtitle">Options: </span>

			<div
				class="subheader-button"
				role="button"
				tabindex="0"
				onclick={() => flipMainViewSortFlag()}
				onkeydown={(e) => e.key === "Enter" && flipMainViewSortFlag()}
				title="Sort Order: Main View"
			>
				{#if !mainViewSortFlag}
					<Icon name="arrow-down-wide-narrow" />
				{:else}
					<Icon name="arrow-down-narrow-wide" />
				{/if}
			</div>

			<div
				class="subheader-button"
				role="button"
				tabindex="0"
				onclick={() =>
					renameSelectedItem(focusedObjectType, focusedObjectPath, focusedObjectParent)}
				onkeydown={(e) =>
					e.key === "Enter" &&
					renameSelectedItem(focusedObjectType, focusedObjectPath, focusedObjectParent)}
				title="Rename File/Folder!"
			>
				<Icon name="text-cursor-input" />
			</div>

			<div
				class="subheader-button"
				role="button"
				tabindex="0"
				onclick={() => createNewFileInFolder("file", currentPath)}
				onkeydown={(e) => e.key === "Enter" && createNewFileInFolder("file", currentPath)}
				title="New File"
			>
				<Icon name="file-plus" />
			</div>

			<div
				class="subheader-button"
				role="button"
				tabindex="0"
				onclick={() => createNewFolderInFolder("folder", currentPath)}
				onkeydown={(e) =>
					e.key === "Enter" && createNewFolderInFolder("folder", currentPath)}
				title="New Folder"
			>
				<Icon name="folder-plus" />
			</div>

			<div
				class="subheader-button"
				role="button"
				tabindex="0"
				onclick={() => toggleViewForm()}
				onkeydown={(e) => e.key === "Enter" && toggleViewForm()}
				title="Change View"
			>
				{#if viewForm == "blocks"}
					<Icon name="layout-grid" />
				{:else if viewForm == "list"}
					<Icon name="stretch-horizontal" />
				{:else if viewForm == "details"}
					<Icon name="logs" />
				{/if}
			</div>

			<div
				class="subheader-button subheader-button-left"
				role="button"
				tabindex="0"
				onclick={() =>
					deleteSelectedItem(focusedObjectType, focusedObjectPath, focusedObjectParent)}
				onkeydown={(e) =>
					e.key === "Enter" &&
					deleteSelectedItem(focusedObjectType, focusedObjectPath, focusedObjectParent)}
				title="Delete Selected"
			>
				<Icon name="trash-2" />
			</div>
		</div>

		<MainView
			bind:this={mainViewRef}
			{currentPath}
			onUpdate={handleUpdate}
			onFocusChange={handleFocusChange}
			refreshKey={mainViewRefreshKey}
			{controller}
			{model}
			{getColorForName}
			{onItemDrop}
			{mainViewSortFlag}
			{viewForm}
		/>

		<BottomStatusBar />
	</div>

	<div id="rightHandle" class="handle" onpointerdown={(e) => startResize(e, "right")}></div>

	<!-- Right Sidebar -->
	<div
		class="sidebar right-sidebar"
		class:collapsed={rightCollapsed}
		style:min-width={rightCollapsed ? "0px" : "250px"}
		style:width={rightCollapsed ? "auto" : `${rightWidth}px`}
		style:max-width="450px"
	>
		<div class="sidebar-header">
			<button
				class="collapse-btn right-btn"
				onclick={toggleRight}
				aria-label="Toggle right sidebar"
			>
				{#if rightCollapsed}
					<Icon name="chevron-left" />
				{:else}
					<Icon name="chevron-right" />
				{/if}
			</button>
			<span class="sidebar-title right-title" class:hidden={rightCollapsed}>Metadata</span>
		</div>
		{#if !rightCollapsed}
			<div class="sidebar-content">
				<!-- Left sidebar content will go here -->
				<MetadataView
					{currentPath}
					{focusedObjectType}
					{focusedObjectPath}
					{focusedObjectParent}
					showObsMetaData={settings?.showObsMetaData}
					fieldsToSkip={settings?.fieldsToSkip}
					{controller}
					{model}
					{getColorForName}
				/>
			</div>
		{/if}
	</div>
</div>

<style>
	.loading-overlay {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background-color: var(--background-primary);
		opacity: 0.3;
		z-index: 1000;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
	}

	.spinner {
		border: 4px solid var(--background-modifier-border);
		border-top: 4px solid var(--interactive-accent);
		border-radius: 50%;
		width: 40px;
		height: 40px;
		animation: spin 1s linear infinite;
	}

	.loading-text {
		margin-top: 10px;
		color: var(--text-normal);
		font-weight: bold;
	}

	@keyframes spin {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(360deg);
		}
	}

	.handle {
		width: 5px;
		cursor: ew-resize;
	}

	.dual-sidebar-container {
		display: flex;
		height: 100%;
		width: 100%;
		overflow: hidden;
	}

	.sidebar {
		display: flex;
		flex-direction: column;
		background-color: var(--background-secondary);
		border: 1px solid var(--background-modifier-border);
		transition: width 0.2s ease;
		flex-shrink: 0;
	}

	.left-sidebar {
		border-right: 1px solid var(--background-modifier-border);
	}

	.right-sidebar {
		border-left: 1px solid var(--background-modifier-border);
	}

	.sidebar.collapsed {
		width: 40px;
	}

	.sidebar-header {
		display: flex;
		align-items: center;

		padding: 8px;
		border-bottom: 1px solid var(--background-modifier-border);
		background-color: var(--background-secondary-alt);
		min-height: 40px;
	}

	.left-sidebar .sidebar-header {
		flex-direction: row;
	}

	.right-sidebar .sidebar-header {
		flex-direction: row-reverse;
	}

	.sidebar-title {
		font-weight: 500;
		font-size: 14px;
		color: var(--text-normal);
		white-space: nowrap;
		overflow: hidden;
	}

	.left-title {
		margin-left: 10px;
		margin-right: auto;
	}

	.collapsed .sidebar-title {
		display: none;
	}

	.collapse-btn {
		background: none;
		border: none;
		cursor: pointer;
		padding: 4px;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--text-muted);
		border-radius: 4px;
	}

	.collapse-btn:hover {
		background-color: var(--background-modifier-hover);
		color: var(--text-normal);
	}

	.sidebar-content {
		flex: 1;
		overflow-y: auto;
		scrollbar-gutter: stable;
		padding: 12px;
	}

	.main-content {
		flex: 1;
		display: flex;
		flex-direction: column;
		overflow-y: auto;
		background-color: var(--background-primary);
		min-height: 0;
	}

	.right-btn {
		margin-left: auto;
	}
	.right-title {
		margin-right: auto;
	}

	.main-title {
		font-weight: 500;
		font-size: 14px;
		color: var(--text-normal);
		white-space: nowrap;
		padding-right: 20px;
	}

	.main-subtitle {
		font-weight: 500;
		font-size: 14px;
		color: var(--text-normal);
		white-space: nowrap;
		overflow: hidden;
		height: 20px;
	}

	.main-header {
		display: flex;
		flex-direction: row;
		align-items: center;

		padding: 5px;
		padding-left: 0px;
		padding-right: 0px;
		border-bottom: 1px solid var(--background-modifier-border);
		background-color: var(--background-secondary-alt);
		min-height: 40px;
		position: sticky;
		top: 0;
		z-index: 10;
	}

	.main-subheader {
		display: flex;
		align-items: center;

		padding: 4px;
		border-bottom: 1px solid var(--background-modifier-border);
		background-color: var(--background-primary-alt);
		min-height: 40px;
		position: sticky;
		top: 40px;
		z-index: 9;
	}

	.button-holder {
		display: flex;
		flex-direction: row;
		align-items: center; /* vertical centering */

		height: 100%;
		margin-right: 5px;
	}

	.header-button {
		color: var(--tf-text-muted);
		height: 100%;
		aspect-ratio: 1 / 1;
		background-color: var(--background-primary-alt); /* your hex color */
		border-radius: 10px;
		padding: 5px;
		margin-left: 3px;
		margin-right: 3px;

		display: grid;
		align-items: center; /* vertical centering */
		place-items: center;

		cursor: pointer;
		transition: background-color 0.2s ease; /* smooth hover */
	}

	.sidebar-button-holder {
		display: flex;
		flex-direction: row;
		align-items: center;
	}

	.header-button:hover {
		color: var(--tf-text);
		background-color: var(--background-primary);
		/* or a hex value like #e2e2e2 */
	}

	.header-button:active {
		transform: scale(0.96);
	}

	.header-button.disabled {
		opacity: 0.3;
		cursor: not-allowed;
		pointer-events: none;
	}

	.subheader-button {
		color: var(--tf-text-muted);
		height: 100%;
		aspect-ratio: 1 / 1;
		background-color: var(--background-secondary-alt); /* your hex color */
		border-radius: 10px;
		padding: 4px;
		margin-left: 3px;
		margin-right: 3px;

		display: grid;
		align-items: center; /* vertical centering */
		place-items: center;

		cursor: pointer;
		transition: background-color 0.2s ease; /* smooth hover */
		/* border: 2px solid var(--background-modifier-border); */
		box-sizing: border-box;
	}

	.subheader-button:hover {
		color: var(--tf-text);
		background-color: var(--background-primary);
		/* or a hex value like #e2e2e2 */
	}

	.subheader-button:active {
		transform: scale(0.96);
	}

	.subheader-button-left {
		margin-left: auto;
	}

	.subheader-button-left:hover {
		background-color: #e84545;
		/* or a hex value like #e2e2e2 */
	}

	.path-holder {
		flex: 1;
		background-color: var(--background-primary-alt); /* your hex color */
		border-radius: 16px;
		height: 100%;
		display: grid;
		align-items: center; /* vertical centering */
		padding-left: 10px;

		overflow-x: auto;
		white-space: nowrap;

		/* Hide scrollbar - Firefox */
		scrollbar-width: none;

		/* Hide scrollbar - IE/Edge */
		-ms-overflow-style: none;
	}

	.path-holder::-webkit-scrollbar {
		display: none; /* Chrome, Safari */
	}

	.hidden {
		display: none;
	}
</style>
