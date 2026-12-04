<script lang="ts">
	import { inconsistencyFlag } from "../store";
	import { logger } from "../utils/logger";
	import { getNearestExistingPath as nearestExistingPath } from "../utils/paths";
	import { reportResult } from "../utils/notify";
	import { onDestroy } from "svelte";
	import Icon from "./Icon.svelte";
	import { tooltip } from "./tooltip";
	import { fade } from "svelte/transition";
	// Fade length in ms. Zero when the user asks for reduced motion.
	const fadeDuration = activeWindow.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 150;
	import { startPointerDrag } from "../utils/pointerDrag";
	import TagTreeView from "./TagTreeView.svelte";
	import MainView from "./MainView.svelte";
	import MetadataView from "./MetadataView.svelte";

	import type { TagFolderPluginSettings } from "../settings";
	import type { NavState, RebuildState } from "../types/navigation";
	import { MESSAGES } from "../utils/messages";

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

	// Trigger for making the metadata panel read its item again
	let metadataRefreshKey = $state(0);
	// Whether the tree is being rebuilt or the last rebuild failed (set by the plugin)
	let rebuildState = $state<RebuildState>("idle");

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
		metadataRefreshKey++;
	}

	/**
	 * Refresh the current node in the main view
	 * Called when tree changes to ensure main view shows updated node data
	 */
	export function setRebuildState(state: RebuildState): void {
		rebuildState = state;
	}

	export function refreshCurrentNode(): void {
		// Increment key to force MainView to re-derive its data
		mainViewRefreshKey++;
		metadataRefreshKey++;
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

	/*
	 * A sidebar slides over the main view; the main view changes width once per toggle.
	 * - Collapse: the grid track shrinks at once, so the main view widens at the start. The panel
	 *   then slides shut over it.
	 * - Expand: the panel slides open over the main view. The track widens when the slide ends, so
	 *   the main view narrows at the end.
	 * `*LayoutOpen` is the grid track's state; `*Collapsed` is the panel's.
	 */
	let leftLayoutOpen = $state(true);
	let rightLayoutOpen = $state(true);
	let leftSidebarEl: HTMLDivElement | null = $state(null);
	let rightSidebarEl: HTMLDivElement | null = $state(null);

	/** True when the panel's width transition takes no time (reduced motion), so no transitionend comes. */
	function slideIsInstant(el: HTMLElement | null): boolean {
		const style = el?.ownerDocument.defaultView?.getComputedStyle(el);
		return !style || parseFloat(style.transitionDuration) === 0;
	}

	function toggleLeft() {
		leftCollapsed = !leftCollapsed;
		if (leftCollapsed || slideIsInstant(leftSidebarEl)) leftLayoutOpen = !leftCollapsed;
	}

	function toggleRight() {
		rightCollapsed = !rightCollapsed;
		if (rightCollapsed || slideIsInstant(rightSidebarEl)) rightLayoutOpen = !rightCollapsed;
	}

	/** When a panel's slide ends, the grid track takes the panel's state. */
	function onSidebarTransitionEnd(event: TransitionEvent, side: "left" | "right") {
		if (event.target !== event.currentTarget || event.propertyName !== "width") return;
		if (side === "left") leftLayoutOpen = !leftCollapsed;
		else rightLayoutOpen = !rightCollapsed;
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

	/** Opens one level of the current path. Recorded in history like any other folder change. */
	function goToPathSegment(path: string) {
		if (path === currentPath) return;
		const previousPath = currentPath;

		backPaths = [...backPaths, currentPath];
		forwardPaths = [];

		currentPath = getNearestExistingPath(path);

		handleFocusChange("folder", currentPath, previousPath);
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

	// Open sidebars are kept between these widths, whatever the drag gives.
	const SIDEBAR_MIN_WIDTH = 250;
	const SIDEBAR_MAX_WIDTH = 450;
	// A collapsed sidebar is a strip that holds only the expand button.
	const COLLAPSED_TRACK = "calc(var(--tf-icon-button-size) + 2 * var(--tf-gap-1))";

	function clampSidebarWidth(width: number): number {
		return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width));
	}

	let leftOpenWidth = $derived(clampSidebarWidth(leftWidth));
	let rightOpenWidth = $derived(clampSidebarWidth(rightWidth));

	// Columns: left sidebar, left handle, main view, right handle, right sidebar. The tracks do not
	// animate; the panels do (see toggleLeft).
	let gridColumns = $derived(
		[
			leftLayoutOpen ? `${leftOpenWidth}px` : COLLAPSED_TRACK,
			"0",
			"minmax(0, 1fr)",
			"0",
			rightLayoutOpen ? `${rightOpenWidth}px` : COLLAPSED_TRACK,
		].join(" "),
	);

	let resizing = $state<"" | "left" | "right">("");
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
	// The path bar: one entry per tag level, built from the current path.
	const pathSegments = $derived(
		currentPath
			.split("/")
			.filter((name) => name !== "")
			.map((name, index, all) => ({ name, path: all.slice(0, index + 1).join("/") })),
	);

	let pathBarEl: HTMLElement | undefined = $state();
	let pathOverflowing = $state(false);

	// Keep the end of the path in view (the current folder), and fade the start when it is cut off.
	$effect(() => {
		void currentPath;
		const el = pathBarEl;
		if (!el) return;
		const sync = () => {
			pathOverflowing = el.scrollWidth > el.clientWidth;
			el.scrollLeft = el.scrollWidth;
		};
		sync();
		const observer = new ResizeObserver(sync);
		observer.observe(el);
		return () => observer.disconnect();
	});
</script>

{#if $inconsistencyFlag || rebuildState === "running"}
	<div class="loading-overlay" transition:fade={{ duration: fadeDuration }}>
		<div class="spinner"></div>
		<div class="loading-text">Rebuilding folder structure...</div>
	</div>
{:else if rebuildState === "failed"}
	<div class="rebuild-failed" role="status">{MESSAGES.rebuildFailedStatus}</div>
{/if}

<div
	class="dual-sidebar-container"
	class:is-resizing={resizing !== ""}
	style:grid-template-columns={gridColumns}
	bind:this={containerEl}
>
	<!-- Left Sidebar -->
	<div
		class="sidebar left-sidebar"
		class:collapsed={leftCollapsed}
		style:--tf-sidebar-open-width={`${leftOpenWidth}px`}
		bind:this={leftSidebarEl}
		ontransitionend={(e) => onSidebarTransitionEnd(e, "left")}
	>
		<div class="sidebar-header">
			<button
				type="button"
				class="clickable-icon tag-folder-icon-button collapse-btn"
				onclick={toggleLeft}
				use:tooltip={leftCollapsed ? "Expand tag tree" : "Collapse tag tree"}
			>
				{#if leftCollapsed}
					<Icon name="chevron-right" />
				{:else}
					<Icon name="chevron-left" />
				{/if}
			</button>

			<span class="sidebar-title left-title" class:hidden={leftCollapsed}>Tag tree</span>

			<div class="sidebar-button-holder" class:hidden={leftCollapsed}>
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					onclick={() => toggleTreeView()}
					use:tooltip={"Change tree view"}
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
				</button>

				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					onclick={() => flipLeftSidebarViewSortFlag()}
					use:tooltip={"Change sort order"}
				>
					{#if !treeViewSortFlag}
						<Icon name="arrow-down-wide-narrow" />
					{:else}
						<Icon name="arrow-down-narrow-wide" />
					{/if}
				</button>
			</div>
		</div>
		<div class="sidebar-content" class:hidden={leftCollapsed}>
			<!-- Left sidebar content - Tag Tree -->
			<TagTreeView
				bind:this={tagTreeViewRef}
				{currentPath}
				{focusedObjectType}
				{focusedObjectPath}
				{focusedObjectParent}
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
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					disabled={backPaths.length === 0}
					onclick={() => goBack()}
					use:tooltip={"Back"}
				>
					<Icon name="arrow-left" />
				</button>
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					disabled={forwardPaths.length === 0}
					onclick={() => goForward()}
					use:tooltip={"Forward"}
				>
					<Icon name="arrow-right" />
				</button>
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					onclick={() => goToParentFolder()}
					use:tooltip={"Go to parent folder"}
				>
					<Icon name="arrow-up" />
				</button>
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					onclick={() => goToHomeFolder()}
					use:tooltip={"Home"}
				>
					<Icon name="home" />
				</button>
			</div>

			<nav
				class="path-bar"
				class:is-overflowing={pathOverflowing}
				aria-label="Current location"
				bind:this={pathBarEl}
			>
				<button
					type="button"
					class="clickable-icon tag-folder-crumb tag-folder-crumb-home"
					class:is-current={pathSegments.length === 0}
					onclick={() => goToHomeFolder()}
					use:tooltip={"Vault root"}
				>
					<span class="crumb-label">{currVaultName}</span>
				</button>
				{#each pathSegments as segment, index (segment.path)}
					<span class="crumb-sep" aria-hidden="true"><Icon name="chevron-right" size="inherit" /></span>
					{#if index === pathSegments.length - 1}
						<span class="tag-folder-crumb is-current" use:tooltip={segment.path}>
							<span class="crumb-label">{segment.name}</span>
						</span>
					{:else}
						<button
							type="button"
							class="clickable-icon tag-folder-crumb"
							onclick={() => goToPathSegment(segment.path)}
							use:tooltip={segment.path}
						>
							<span class="crumb-label">{segment.name}</span>
						</button>
					{/if}
				{/each}
			</nav>
			<div class="button-holder">
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					onclick={() => refreshCurerntFolder()}
					use:tooltip={"Refresh"}
				>
					<Icon name="refresh-cw" />
				</button>
			</div>
		</div>

		<div class="main-subheader">
			<div class="button-holder">
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					onclick={() => createNewFileInFolder("file", currentPath)}
					use:tooltip={"New file"}
				>
					<Icon name="file-plus" />
				</button>
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					onclick={() => createNewFolderInFolder("folder", currentPath)}
					use:tooltip={"New folder"}
				>
					<Icon name="folder-plus" />
				</button>
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					onclick={() =>
						renameSelectedItem(focusedObjectType, focusedObjectPath, focusedObjectParent)}
					use:tooltip={"Rename"}
				>
					<Icon name="text-cursor-input" />
				</button>
			</div>

			<div class="button-holder button-holder-end">
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					onclick={() => flipMainViewSortFlag()}
					use:tooltip={"Change sort order"}
				>
					{#if !mainViewSortFlag}
						<Icon name="arrow-down-wide-narrow" />
					{:else}
						<Icon name="arrow-down-narrow-wide" />
					{/if}
				</button>
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button"
					onclick={() => toggleViewForm()}
					use:tooltip={"Change view"}
				>
					{#if viewForm == "blocks"}
						<Icon name="layout-grid" />
					{:else if viewForm == "list"}
						<Icon name="stretch-horizontal" />
					{:else if viewForm == "details"}
						<Icon name="logs" />
					{/if}
				</button>
				<span class="tag-folder-toolbar-sep" aria-hidden="true"></span>
				<button
					type="button"
					class="clickable-icon tag-folder-icon-button tag-folder-icon-button-danger"
					onclick={() =>
						deleteSelectedItem(focusedObjectType, focusedObjectPath, focusedObjectParent)}
					use:tooltip={"Delete"}
				>
					<Icon name="trash-2" />
				</button>
			</div>
		</div>

		<MainView
			bind:this={mainViewRef}
			{currentPath}
			{focusedObjectType}
			{focusedObjectPath}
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
		style:--tf-sidebar-open-width={`${rightOpenWidth}px`}
		bind:this={rightSidebarEl}
		ontransitionend={(e) => onSidebarTransitionEnd(e, "right")}
	>
		<div class="sidebar-header">
			<button
				type="button"
				class="clickable-icon tag-folder-icon-button collapse-btn right-btn"
				onclick={toggleRight}
				use:tooltip={rightCollapsed ? "Expand metadata" : "Collapse metadata"}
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
					refreshKey={metadataRefreshKey}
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
		/* Only the scrim is see-through. The spinner and the text stay fully visible. */
		background-color: color-mix(in srgb, var(--tf-bg) 70%, transparent);
		z-index: 1000;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
	}

	.spinner {
		border: 2px solid var(--tf-border);
		border-top-color: var(--tf-accent);
		border-radius: 50%;
		width: 20px;
		height: 20px;
		animation: spin 1s linear infinite;
	}

	.rebuild-failed {
		padding: var(--tf-gap-1) var(--tf-gap-2);
		font-size: var(--tf-font-smaller);
		color: var(--tf-danger);
	}

	.loading-text {
		margin-top: var(--tf-gap-2);
		color: var(--tf-text-muted);
		font-size: var(--tf-font-small);
	}

	@media (prefers-reduced-motion: reduce) {
		.spinner {
			animation: none;
		}
	}

	@keyframes spin {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(360deg);
		}
	}

	/*
	 * Resize handle between panels. It is the divider: a thin line that thickens and takes the accent
	 * on hover and while dragging, as Obsidian's own dividers do. The 8px hit area overlaps the
	 * neighbours (negative margins), so it takes no layout space.
	 */
	.handle {
		position: relative;
		z-index: 25;
		flex-shrink: 0;
		width: 8px;
		margin: 0 -4px;
		cursor: ew-resize;
	}

	.handle::after {
		content: "";
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		width: var(--divider-width, 1px);
		transform: translateX(-50%);
	}

	.handle:hover::after,
	.handle:active::after {
		width: var(--divider-width-hover, 3px);
		background-color: var(--divider-color-hover, var(--tf-accent));
	}

	/*
	 * Five columns, set inline: left sidebar, left handle, main view, right handle, right sidebar.
	 * The handles sit in zero-width tracks. The tracks do not animate.
	 */
	.dual-sidebar-container {
		display: grid;
		grid-template-rows: minmax(0, 1fr);
		height: 100%;
		width: 100%;
		overflow: hidden;
	}

	/*
	 * Panels sit on the secondary background. The resize handle is the divider.
	 * A panel animates its own width. While it is wider than its track it overflows over the main
	 * view: the left panel to the right, the right panel to the left. It sits above the main view's
	 * sticky toolbars (z-index 10) and below the resize handles (25), which overlap its edge.
	 */
	.sidebar {
		position: relative;
		z-index: 20;
		display: flex;
		flex-direction: column;
		background-color: var(--tf-bg-panel);
		width: var(--tf-sidebar-open-width);
		min-width: 0;
		overflow: hidden;
		border-radius: 5px;
		transition: width var(--tf-duration) var(--tf-ease);
	}

	.left-sidebar {
		justify-self: start;
	}

	.right-sidebar {
		justify-self: unsafe end;
	}

	/* No animation while a handle is dragged, so the panel follows the pointer. */
	.dual-sidebar-container.is-resizing .sidebar {
		transition: none;
	}

	/* Collapsed: a slim strip that holds only the expand button. */
	.sidebar.collapsed {
		width: calc(var(--tf-icon-button-size) + 2 * var(--tf-gap-1));
	}

	/*
	 * An open panel's header and content keep the open width while the track animates. The panel
	 * clips them, so they slide in instead of squeezing. The left panel's content is pinned to its
	 * right edge, the side that moves.
	 */
	.sidebar:not(.collapsed) > .sidebar-header,
	.sidebar:not(.collapsed) > .sidebar-content {
		width: var(--tf-sidebar-open-width);
		box-sizing: border-box;
	}

	.left-sidebar:not(.collapsed) > .sidebar-header,
	.left-sidebar:not(.collapsed) > .sidebar-content {
		align-self: flex-end;
	}

	.sidebar.collapsed .sidebar-header {
		justify-content: center;
		padding: 0;
	}

	.sidebar-header {
		display: flex;
		align-items: center;
		gap: var(--tf-gap-1);
		padding: 0 var(--tf-gap-2);
		height: var(--tf-nav-row-h);
		box-sizing: border-box;
		border-bottom: 1px solid var(--tf-divider);
		flex-shrink: 0;
	}

	.left-sidebar .sidebar-header {
		flex-direction: row;
	}

	.right-sidebar .sidebar-header {
		flex-direction: row-reverse;
	}

	.sidebar-title {
		font-weight: var(--tf-weight-medium);
		font-size: var(--tf-font-small);
		line-height: 1.2;
		color: var(--tf-text);
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.left-title {
		margin-left: var(--tf-gap-1);
		margin-right: auto;
	}

	/* The right header is row-reverse (button on the right). Auto margin on the right pushes the title to the left edge, in line with the metadata content. */
	.right-title {
		margin-left: var(--size-4-3);
		margin-right: auto;
	}

	.collapsed .sidebar-title {
		display: none;
	}



	.sidebar-content {
		flex: 1;
		overflow-y: auto;
		scrollbar-gutter: stable;
		padding: var(--tf-gap-3);
	}

	/* The tree has its own spacing from Obsidian, so it needs less room around it. */
	.left-sidebar .sidebar-content {
		padding: var(--tf-gap-2);
	}

	/* The metadata panel is read like a form: more room at the sides. */
	.right-sidebar .sidebar-content {
		padding: var(--tf-gap-2) var(--tf-gap-4);
	}

	.main-content {
		min-width: 0;
		display: flex;
		flex-direction: column;
		overflow-y: auto;
		background-color: var(--tf-bg);
		min-height: 0;
	}


	.main-header {
		display: flex;
		align-items: center;
		gap: var(--tf-gap-1);
		padding: 0 var(--tf-gap-2);
		margin-left: var(--size-2-1);
		margin-right: var(--size-2-1);
		border-radius: 5px;
		background-color: var(--tf-bg-toolbar-nav);
		height: var(--tf-nav-row-h);
		flex-shrink: 0;
		position: sticky;
		top: 0;
		z-index: 10;
	}

	.main-subheader {
		display: flex;
		align-items: center;
		gap: var(--tf-gap-1);
		padding: 0 var(--tf-gap-2);
		margin-left: var(--size-2-1);
		margin-right: var(--size-2-1);
		margin-top: var(--size-2-1);
		border-bottom: 1px solid var(--tf-divider);
		border-radius: 5px;
		background-color: var(--tf-bg-toolbar-action);
		height: var(--tf-action-row-h);
		flex-shrink: 0;
		position: sticky;
		top: var(--tf-nav-row-h);
		z-index: 9;
	}

	.button-holder {
		display: flex;
		align-items: center;
		gap: var(--tf-gap-1);
	}

	.button-holder-end {
		margin-left: auto;
	}


	.sidebar-button-holder {
		display: flex;
		flex-direction: row;
		align-items: center;
	}









	.path-bar {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: var(--tf-gap-1);
		height: var(--tf-icon-button-size);
		overflow-x: auto;
		overflow-y: hidden;
		white-space: nowrap;
		scrollbar-width: none;
	}

	.path-bar::-webkit-scrollbar {
		display: none;
	}

	/* The start fades out when the path is wider than the bar. */
	.path-bar.is-overflowing {
		mask-image: linear-gradient(to right, transparent, black var(--size-4-6));
	}

	.tag-folder-crumb {
		display: inline-flex;
		align-items: center;
		flex-shrink: 0;
		gap: var(--tf-gap-1);
		height: var(--tf-icon-button-size);
		padding: 0 var(--tf-gap-2);
		border: none;
		border-radius: var(--tf-radius-control);
		background: transparent;
		box-shadow: none;
		color: var(--tf-text-muted);
		font-size: var(--tf-font-small);
	}

	button.tag-folder-crumb {
		cursor: pointer;
		transition:
			background-color var(--tf-duration) var(--tf-ease),
			color var(--tf-duration) var(--tf-ease);
	}

	button.tag-folder-crumb:hover {
		background-color: var(--tf-bg-hover);
		color: var(--tf-text);
	}

	button.tag-folder-crumb:focus-visible {
		outline: none;
		box-shadow: var(--tf-focus-shadow);
	}

	.tag-folder-crumb.is-current {
		color: var(--tf-text);
		font-weight: var(--tf-weight-medium);
	}

	.crumb-label {
		max-width: 28ch;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.crumb-sep {
		display: inline-flex;
		flex-shrink: 0;
		color: var(--tf-text-faint);
		--icon-size: var(--icon-xs);
	}

	@media (prefers-reduced-motion: reduce) {
		button.tag-folder-crumb {
			transition: none;
		}
	}



	.hidden {
		display: none;
	}
</style>
