<script lang="ts">
	import { onMount } from "svelte";
	import Icon from "./Icon.svelte";

	import { openFileInNewTab, openTagExplorerInNewTab } from "../windows";
	import { logger } from "../utils/logger";
	import type { ControllerInterface } from "../controllerInterface";
	import type { ModelInterface } from "../modelInterface";
	import type { FileData, TagNodeData, SerializedTreeData } from "../interfaces";

	// Props
	interface Props {
		currentPath: string;
		/** What the user has selected, for the highlight. Set by the explorer. */
		focusedObjectType?: "folder" | "file";
		focusedObjectPath?: string;
		focusedObjectParent?: string;
		onUpdate: (newPath: string) => void; // Add function signature
		onFocusChange?: (type: "folder" | "file", path: string, parentpath: string) => void; // Handler for focus changes
		refreshKey?: number;
		treeViewSortFlag: boolean;
		initialTreeData?: unknown;
		initialVersion?: number;
		controller: ControllerInterface | null | undefined;
		model: ModelInterface | null | undefined;
		onItemDrop: (
			sourceType: "folder" | "file",
			sourcePath: string,
			sourceParentPath: string,
			targetType: "folder",
			targetPath: string,
			targetParentPath: string,
			source: "internal" | "external",
			ctrlPressed: boolean,
		) => void;
		treeView: "tree" | "untagged" | "emptyfolders" | "allfiles" | "allfolders";
	}

	let {
		currentPath,
		focusedObjectType,
		focusedObjectPath,
		focusedObjectParent,
		onUpdate,
		onFocusChange,
		refreshKey,
		treeViewSortFlag,
		initialTreeData,
		initialVersion = 0,
		controller,
		model,
		onItemDrop,
		treeView,
	}: Props = $props();

	if (!model) {
		throw new Error("model is not initialized");
	}

	// State - Initialize with provided data or fetch from backend
	let treeData = $state<SerializedTreeData>(
		initialTreeData
			? (initialTreeData as SerializedTreeData)
			: (model!.getleftSidebarTree(treeViewSortFlag).tree as SerializedTreeData),
	);

	let treeVersion = $state<number>(initialVersion);
	let expandedTags = $state<Set<string>>(new Set());
	const ROOT_TAGS_NODE_PATH = "__root_tags__";

	/**
	 * Update tree data - called when the backend broadcasts an update
	 */
	export function updateTreeData(newTreeData: unknown, newVersion: number): void {
		treeData = model!.getleftSidebarTree(treeViewSortFlag).tree as SerializedTreeData;
		treeVersion = newVersion;
		logger.debug("TagTreeView updated to version:", newVersion);
	}

	$effect(() => {
		void refreshKey;
		treeData = model!.getleftSidebarTree(treeViewSortFlag).tree as SerializedTreeData;
	});

	// Highlight helpers. The current folder gets Obsidian's is-active look; a selected item gets a fill.
	function isFolderSelected(path: string): boolean {
		return focusedObjectType === "folder" && focusedObjectPath === path && path !== currentPath;
	}

	/** parent is given for rows inside a tag folder, so a note filed under several tags marks only the one that was clicked. */
	function isFileSelected(path: string, parent?: string): boolean {
		if (focusedObjectType !== "file" || focusedObjectPath !== path) return false;
		return parent === undefined || focusedObjectParent === undefined || focusedObjectParent === parent;
	}

	function toggleTag(path: string) {
		if (expandedTags.has(path)) {
			expandedTags.delete(path);
		} else {
			expandedTags.add(path);
		}
		expandedTags = new Set(expandedTags); // trigger reactivity
	}

	function isExpanded(path: string): boolean {
		return expandedTags.has(path);
	}

	function handleFolderClick(folder: string, parentPath: string = "", ctrlClicked: boolean) {
		if (ctrlClicked) {
			openTagExplorerInNewTab(folder);
		} else {
			let folderpath = folder;

			onUpdate(folderpath);

			if (onFocusChange) {
				onFocusChange("folder", folderpath, parentPath);
			}
		}
	}

	function handleFileClick(file: string, parentPath: string = "") {
		let filepath = file;

		if (onFocusChange) {
			onFocusChange("file", filepath, parentPath);
		}

		openFileInNewTab(filepath);

	}

	function handleDragOverDisabled(event: DragEvent) {
		event.preventDefault(); // Necessary to allow dropping
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = "none";
		}
	}

	function handleDropDisabled(
		event: DragEvent,
		targetType: "folder" | "file",
		targetPath: string,
		parentPath: string,
	) {
		event.preventDefault();
		resetActiveDestination();
		if (event.dataTransfer) {
			try {
				event.dataTransfer.dropEffect = "none";
			} catch (e) {
				logger.error("Failed to parse drag data:", e);
			}
		}
	}

	function handleDragStart(
		event: DragEvent,
		type: "folder" | "file",
		path: string,
		parentPath: string,
	) {
		if (event.dataTransfer) {
			event.dataTransfer.setData(
				"application/json",
				JSON.stringify({ type, path, parentPath }),
			);
			event.dataTransfer.effectAllowed = "move";
		}
	}

	interface DragPayload {
		type: "folder" | "file";
		path: string;
		parentPath: string;
		source: "internal" | "external";
	}

	function parseObsidianOpenUri(raw: string): string | null {
		try {
			const url = new URL(raw);
			if (url.protocol !== "obsidian:") return null;

			const fileParam = url.searchParams.get("file");
			if (!fileParam) return null;

			return decodeURIComponent(fileParam).trim() || null;
		} catch {
			return null;
		}
	}

	function parseExternalFilePath(raw: string): string | null {
		const trimmed = raw.trim();
		if (!trimmed) return null;

		const firstLine = trimmed
			.split(/\r?\n/)
			.map((line) => line.trim())
			.find((line) => line.length > 0 && !line.startsWith("#"));

		if (!firstLine) return null;

		const obsidianPath = parseObsidianOpenUri(firstLine);
		if (obsidianPath) return obsidianPath;

		const wikiMatch = firstLine.match(/^\[\[([^\]|]+)(?:\|[^\]]+)?\]\]$/);
		if (wikiMatch?.[1]) {
			return wikiMatch[1].trim() || null;
		}

		return firstLine;
	}

	function getDragPayload(event: DragEvent): DragPayload | null {
		const dataTransfer = event.dataTransfer;
		if (!dataTransfer) return null;

		// Internal plugin drag payload
		const internalJson = dataTransfer.getData("application/json");
		if (internalJson) {
			try {
				const data = JSON.parse(internalJson) as Partial<DragPayload>;
				if (
					(data.type === "folder" || data.type === "file") &&
					typeof data.path === "string"
				) {
					return {
						type: data.type,
						path: data.path,
						parentPath: typeof data.parentPath === "string" ? data.parentPath : "",
						source: "internal",
					};
				}
			} catch {}
		}

		// External drag payload from Obsidian file explorer
		const textUriList = dataTransfer.getData("text/uri-list");
		const uriPath = parseExternalFilePath(textUriList);
		if (uriPath && uriPath.length > 0) {
			return { type: "file", path: uriPath, parentPath: "", source: "external" };
		}

		return null;
	}

	function handleDragOver(event: DragEvent) {
		event.preventDefault(); // Necessary to allow dropping
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = "move";
		}
	}

	function handleDrop(
		event: DragEvent,
		targetType: "folder",
		targetPath: string,
		targetParentPath: string,
	) {
		event.preventDefault();
		resetActiveDestination();

		try {
			const payload = getDragPayload(event);
			if (!payload) return;

			onItemDrop(
				payload.type,
				payload.path,
				payload.parentPath,
				targetType,
				targetPath,
				targetParentPath,
				payload.source,
				event.ctrlKey || event.metaKey,
			);
		} catch (e) {
			logger.error("Failed to parse drag data:", e);
		}
	}

	function handleRootDrop(event: DragEvent, targetType: "folder", targetPath: string) {
		event.preventDefault();
		resetActiveDestination();

		if (event.dataTransfer) {
			try {
				const dataStr = event.dataTransfer.getData("application/json");
				if (!dataStr) return;

				const data = JSON.parse(dataStr);
				const sourcePath = data.path;
				const sourceType = data.type;
				const sourceParentPath = data.parentPath;

				if (sourceType == "folder") {
					// Trigger the requested function
					onItemDrop(
						sourceType,
						sourcePath,
						sourceParentPath,
						targetType,
						targetPath,
						"",
						"internal",
						event.ctrlKey || event.metaKey,
					);
				}
			} catch (e) {
				logger.error("Failed to parse drag data:", e);
			}
		}
	}

	function handleUntaggedDrop(event: DragEvent, targetType: "folder", targetPath: string) {
		event.preventDefault();
		resetActiveDestination();

		if (event.dataTransfer) {
			try {
				const dataStr = event.dataTransfer.getData("application/json");
				if (!dataStr) return;

				const data = JSON.parse(dataStr);
				const sourcePath = data.path;
				const sourceType = data.type;
				const sourceParentPath = data.parentPath;

				if (sourceType == "file") {
					// Trigger the requested function
					onItemDrop(
						sourceType,
						sourcePath,
						sourceParentPath,
						targetType,
						targetPath,
						"",
						"internal",
						event.ctrlKey || event.metaKey,
					);
				}
			} catch (e) {
				logger.error("Failed to parse drag data:", e);
			}
		}
	}

	type ActiveDestination =
		| { type: "folder"; path: string }
		| { type: "root" }
		| { type: "untagged" };

	let activeDestination: ActiveDestination | null = $state(null);

	function resetActiveDestination(): void {
		activeDestination = null;
	}

	function isActiveDestination(destination: ActiveDestination): boolean {
		if (destination.type === "folder") {
			return activeDestination?.type === "folder" && activeDestination.path === destination.path;
		}
		return activeDestination?.type === destination.type;
	}

	function activateDestination(destination: ActiveDestination): void {
		activeDestination = destination;
	}

	function clearDestinationOnLeave(
		event: DragEvent,
		destination: ActiveDestination,
	): void {
		const target = event.currentTarget as HTMLElement | null;
		const related = event.relatedTarget as Node | null;
		if (target && related && target.contains(related)) return;
		if (isActiveDestination(destination)) resetActiveDestination();
	}

	function handleDragEnter(path: string) {
		activateDestination({ type: "folder", path });
	}

	function handleDragLeave(event: DragEvent, path: string) {
		clearDestinationOnLeave(event, { type: "folder", path });
	}

	function handleDragEnterRoot() {
		activateDestination({ type: "root" });
	}

	function handleDragLeaveRoot(event: DragEvent) {
		clearDestinationOnLeave(event, { type: "root" });
	}

	function handleDragEnterUntagged() {
		activateDestination({ type: "untagged" });
	}

	function handleDragLeaveUntagged(event: DragEvent) {
		clearDestinationOnLeave(event, { type: "untagged" });
	}

	onMount(() => {
		const dragWindow =
			typeof activeWindow === "undefined" ? globalThis.window : activeWindow;
		dragWindow.addEventListener("dragend", resetActiveDestination);
		dragWindow.addEventListener("dragcancel", resetActiveDestination);

		return () => {
			dragWindow.removeEventListener("dragend", resetActiveDestination);
			dragWindow.removeEventListener("dragcancel", resetActiveDestination);
		};
	});
</script>

{#snippet renderTagNode(node: TagNodeData, parentPath: string = "", index: number, level: number)}
	<!-- Tag/Folder Item using Obsidian's native classes -->
	<div class="tree-item nav-folder" class:is-collapsed={!isExpanded(node.path)}>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="tree-item-self nav-folder-title is-clickable mod-collapsible"
			data-path={node.path}
			draggable="true"
			ondragstart={(e) => handleDragStart(e, "folder", node.path, parentPath)}
			ondragover={handleDragOver}
			ondrop={(e) => handleDrop(e, "folder", node.path, parentPath)}
			class:tag-folder-drop-target={activeDestination?.type === "folder" && activeDestination.path === node.path}
			class:is-active={node.path === currentPath}
			class:tag-folder-selected={isFolderSelected(node.path)}
			ondragenter={() => handleDragEnter(node.path)}
			ondragleave={(e) => handleDragLeave(e, node.path)}
			aria-label={node.path}
		>
			<div
				class="tree-item-icon collapse-icon is-clickable"
				class:is-collapsed={!isExpanded(node.path)}
				role="button"
				tabindex="0"
				onclick={() => toggleTag(node.path)}
				onkeydown={(e) => e.key === "Enter" && toggleTag(node.path)}
			>
				<Icon name="right-triangle" size="inherit" />
			</div>
			<div
				class="tree-item-inner nav-folder-title-content my-tree"
				role="button"
				tabindex="0"
				onclick={(e) => handleFolderClick(node.path, parentPath, e.ctrlKey)}
				onkeydown={(e) =>
					e.key === "Enter" && handleFolderClick(node.path, parentPath, e.ctrlKey)}
			>
				{node.name}
			</div>
			<div class="tree-item-flair-outer">
				<span class="tree-item-flair">{node.totalFileCount}</span>
			</div>
		</div>

		{#if isExpanded(node.path)}
			<div
				class="tree-item-children nav-folder-children"
			>
				<!-- Render child tags -->
				{#if node.children && node.children.length > 0}
					{#each node.children as child, index}
						{@render renderTagNode(child, node.path, index, level + 1)}
					{/each}
				{/if}

				<!-- Render files in this tag -->
				{#if node.files && node.files.length > 0}
					{#each node.files as file}
						<div class="tree-item nav-file">
							<!-- svelte-ignore a11y_no_static_element_interactions -->
							<div
								class="tree-item-self nav-file-title tappable is-clickable"
								class:tag-folder-selected={isFileSelected(file.path, node.path)}
								data-path={file.path}
								role="button"
								tabindex="0"
								draggable="true"
								ondragstart={(e) =>
									handleDragStart(e, "file", file.path, node.path)}
								ondragover={handleDragOver}
								ondrop={(e) => handleDrop(e, "folder", node.path, node.parentPath)}
								ondblclick={() => handleFileClick(file.path, node.path)}
								onkeydown={(e) =>
									e.key === "Enter" && handleFileClick(file.path, node.path)}
								ondragenter={() => handleDragEnter(node.path)}
								ondragleave={(e) => handleDragLeave(e, node.path)}
								aria-label={file.path}
							>
								<div class="tree-item-inner nav-file-title-content">
									{file.name}
								</div>
							</div>
						</div>
					{/each}
				{/if}
			</div>
		{/if}
	</div>
{/snippet}

<!-- Tag Tree using Obsidian's native classes -->
{#if treeData && treeData.rootTags}
	{#if treeView == "tree"}
		<div class="nav-files-container node-insert-event">
			<div class="tree-item nav-folder" class:is-collapsed={!isExpanded(ROOT_TAGS_NODE_PATH)}>
				<div
					class="tree-item-self nav-folder-title is-clickable mod-collapsible"
					data-path={""}
					role="button"
					tabindex="0"
					ondragover={handleDragOver}
					ondrop={(e) => handleRootDrop(e, "folder", "")}
					onclick={() => toggleTag(ROOT_TAGS_NODE_PATH)}
					onkeydown={(e) => e.key === "Enter" && toggleTag(ROOT_TAGS_NODE_PATH)}
					class:tag-folder-drop-target={activeDestination?.type === "root"}
					ondragenter={() => handleDragEnterRoot()}
					ondragleave={(e) => handleDragLeaveRoot(e)}
				>
					<div
						class="tree-item-icon collapse-icon"
						class:is-collapsed={!isExpanded(ROOT_TAGS_NODE_PATH)}
					>
						<Icon name="right-triangle" size="inherit" />
					</div>
					<div class="tree-item-inner nav-folder-title-content main-folder-title">
						Tags
					</div>
					<div class="tree-item-flair-outer">
						<span class="tree-item-flair">{treeData.rootTags.length}</span>
					</div>
				</div>

				{#if isExpanded(ROOT_TAGS_NODE_PATH)}
					<div class="tree-item-children nav-folder-children">
						{#each treeData.rootTags as tagNode, index}
							{@render renderTagNode(tagNode, "", index, 1)}
						{/each}
					</div>
				{/if}
			</div>

			{#if treeData.untaggedFiles && treeData.untaggedFiles.length > 0}
				<!-- Untagged Files as a special folder -->
				<div class="tree-item nav-folder" class:is-collapsed={!isExpanded("__untagged__")}>
					<div
						class="tree-item-self nav-folder-title is-clickable mod-collapsible"
						data-path="__untagged__"
						role="button"
						tabindex="0"
						ondragover={handleDragOver}
						ondrop={(e) => handleUntaggedDrop(e, "folder", "")}
						onclick={() => toggleTag("__untagged__")}
						onkeydown={(e) => e.key === "Enter" && toggleTag("__untagged__")}
						class:tag-folder-drop-target={activeDestination?.type === "untagged"}
						ondragenter={() => handleDragEnterUntagged()}
						ondragleave={(e) => handleDragLeaveUntagged(e)}
					>
						<div
							class="tree-item-icon collapse-icon"
							class:is-collapsed={!isExpanded("__untagged__")}
						>
							<Icon name="right-triangle" size="inherit" />
						</div>
						<div class="tree-item-inner nav-folder-title-content main-folder-title">
							Untagged files
						</div>
						<div class="tree-item-flair-outer">
							<span class="tree-item-flair">{treeData.untaggedFiles.length}</span>
						</div>
					</div>

					{#if isExpanded("__untagged__")}
						<div
							class="tree-item-children nav-folder-children"
						>
							{#each treeData.untaggedFiles as file}
								<div class="tree-item nav-file">
									<!-- svelte-ignore a11y_no_static_element_interactions -->
									<div
										class="tree-item-self nav-file-title tappable is-clickable"
										class:tag-folder-selected={isFileSelected(file.path)}
										data-path={file.path}
										role="button"
										tabindex="0"
										draggable="true"
										ondragstart={(e) =>
											handleDragStart(e, "file", file.path, "")}
										ondragover={handleDragOver}
										ondrop={(e) => handleUntaggedDrop(e, "folder", "")}
										ondblclick={() => handleFileClick(file.path, "")}
										onkeydown={(e) =>
											e.key === "Enter" &&
											handleFileClick(file.path, "__untagged__")}
										ondragenter={() => handleDragEnterUntagged()}
										ondragleave={(e) => handleDragLeaveUntagged(e)}
										aria-label={file.path}
									>
										<div class="tree-item-inner nav-file-title-content">
											{file.name}
										</div>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	{:else if treeView == "untagged"}
		<div class="nav-files-container node-insert-event">
			{#if treeData.untaggedFiles && treeData.untaggedFiles.length > 0}
				<div class="tree-item nav-folder" class:is-collapsed={!isExpanded("__untagged__")}>
					<div
						class="tree-item-self nav-folder-title is-clickable mod-collapsible"
						data-path="__untagged__"
						role="button"
						tabindex="0"
						ondragover={handleDragOver}
						ondrop={(e) => handleUntaggedDrop(e, "folder", "")}
						onclick={() => toggleTag("__untagged__")}
						onkeydown={(e) => e.key === "Enter" && toggleTag("__untagged__")}
						class:tag-folder-drop-target={activeDestination?.type === "untagged"}
						ondragenter={() => handleDragEnterUntagged()}
						ondragleave={(e) => handleDragLeaveUntagged(e)}
					>
						<div
							class="tree-item-icon collapse-icon"
							class:is-collapsed={!isExpanded("__untagged__")}
						>
							<Icon name="right-triangle" size="inherit" />
						</div>
						<div class="tree-item-inner nav-folder-title-content main-folder-title">
							Untagged files
						</div>
						<div class="tree-item-flair-outer">
							<span class="tree-item-flair">{treeData.untaggedFiles.length}</span>
						</div>
					</div>

					{#if isExpanded("__untagged__")}
						<div
							class="tree-item-children nav-folder-children"
						>
							{#each treeData.untaggedFiles as file}
								<div class="tree-item nav-file">
									<!-- svelte-ignore a11y_no_static_element_interactions -->
									<div
										class="tree-item-self nav-file-title tappable is-clickable"
										class:tag-folder-selected={isFileSelected(file.path)}
										data-path={file.path}
										role="button"
										tabindex="0"
										draggable="true"
										ondragstart={(e) =>
											handleDragStart(e, "file", file.path, "")}
										ondragover={handleDragOver}
										ondrop={(e) => handleUntaggedDrop(e, "folder", "")}
										ondblclick={() => handleFileClick(file.path, "")}
										onkeydown={(e) =>
											e.key === "Enter" &&
											handleFileClick(file.path, "__untagged__")}
										ondragenter={() => handleDragEnterUntagged()}
										ondragleave={(e) => handleDragLeaveUntagged(e)}
										aria-label={file.path}
									>
										<div class="tree-item-inner nav-file-title-content">
											{file.name}
										</div>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	{:else if treeView == "emptyfolders"}
		<div class="nav-files-container node-insert-event">
			{#if treeData.emptyTagNodes && treeData.emptyTagNodes.length > 0}
				<div
					class="tree-item nav-folder"
					class:is-collapsed={!isExpanded("__emptyfolders__")}
				>
					<div
						class="tree-item-self nav-folder-title is-clickable mod-collapsible"
						data-path="__emptyfolders__"
						role="button"
						tabindex="0"
						onclick={() => toggleTag("__emptyfolders__")}
						onkeydown={(e) => e.key === "Enter" && toggleTag("__emptyfolders__")}
					>
						<div
							class="tree-item-icon collapse-icon"
							class:is-collapsed={!isExpanded("__emptyfolders__")}
						>
							<Icon name="right-triangle" size="inherit" />
						</div>
						<div class="tree-item-inner nav-folder-title-content main-folder-title">
							Empty folders
						</div>
						<div class="tree-item-flair-outer">
							<span class="tree-item-flair">{treeData.emptyTagNodes.length}</span>
						</div>
					</div>

					{#if isExpanded("__emptyfolders__")}
						<div class="tree-item-children nav-folder-children">
							{#each treeData.emptyTagNodes as tagNode, index}
								{@render renderTagNode(tagNode, "", index, 1)}
							{/each}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	{:else if treeView == "allfiles"}
		<div class="nav-files-container node-insert-event">
			{#if treeData.allFiles && treeData.allFiles.length > 0}
				<div class="tree-item nav-folder" class:is-collapsed={!isExpanded("__allfiles__")}>
					<div
						class="tree-item-self nav-folder-title is-clickable mod-collapsible"
						data-path="__allfiles__"
						role="button"
						tabindex="0"
						onclick={() => toggleTag("__allfiles__")}
						onkeydown={(e) => e.key === "Enter" && toggleTag("__allfiles__")}
					>
						<div
							class="tree-item-icon collapse-icon"
							class:is-collapsed={!isExpanded("__allfiles__")}
						>
							<Icon name="right-triangle" size="inherit" />
						</div>
						<div class="tree-item-inner nav-folder-title-content main-folder-title">
							All files
						</div>
						<div class="tree-item-flair-outer">
							<span class="tree-item-flair">{treeData.allFiles.length}</span>
						</div>
					</div>

					{#if isExpanded("__allfiles__")}
						<div class="tree-item-children nav-folder-children">
							{#each treeData.allFiles as file}
								<div class="tree-item nav-file">
									<!-- svelte-ignore a11y_no_static_element_interactions -->
									<div
										class="tree-item-self nav-file-title tappable is-clickable"
										class:tag-folder-selected={isFileSelected(file.path)}
										data-path={file.path}
										role="button"
										tabindex="0"
										draggable="true"
										ondragstart={(e) =>
											handleDragStart(e, "file", file.path, "")}
										ondblclick={() => handleFileClick(file.path, "")}
										onkeydown={(e) =>
											e.key === "Enter" &&
											handleFileClick(file.path, "__allfiles__")}
										aria-label={file.path}
									>
										<div class="tree-item-inner nav-file-title-content">
											{file.name}
										</div>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	{:else if treeView == "allfolders"}
		{#if treeData.allTagNodeFolders && treeData.allTagNodeFolders.length > 0}
			<div class="tree-item nav-folder" class:is-collapsed={!isExpanded("__allfolders__")}>
				<div
					class="tree-item-self nav-folder-title is-clickable mod-collapsible"
					data-path="__allfolders__"
					role="button"
					tabindex="0"
					onclick={() => toggleTag("__allfolders__")}
					onkeydown={(e) => e.key === "Enter" && toggleTag("__allfolders__")}
				>
					<div
						class="tree-item-icon collapse-icon"
						class:is-collapsed={!isExpanded("__allfolders__")}
					>
						<Icon name="right-triangle" size="inherit" />
					</div>
					<div class="tree-item-inner nav-folder-title-content main-folder-title">
						All folders
					</div>
					<div class="tree-item-flair-outer">
						<span class="tree-item-flair">{treeData.allTagNodeFolders.length}</span>
					</div>
				</div>

				{#if isExpanded("__allfolders__")}
					<div class="tree-item-children nav-folder-children">
						{#each treeData.allTagNodeFolders as tagNode, index}
							{@render renderTagNode(tagNode, "", index, 1)}
						{/each}
					</div>
				{/if}
			</div>
		{/if}
	{/if}
{:else}
	<p class="placeholder-text">No tags found</p>
{/if}

<style>
	/* 
   * Obsidian native CSS classes are used for tree rendering.
   * Minimal overrides to ensure proper display in custom view.
   */

	.nav-files-container {
		padding: 0;
		overflow-y: auto;
		overflow-x: hidden;
	}

	/* Ensure the collapse icon rotates properly */
	.collapse-icon.is-collapsed {
		transform: rotate(-90deg);
	}

	.collapse-icon {
		transition: transform var(--tf-duration) var(--tf-ease);
	}

	/* Keyboard focus on a row's label or chevron. Only :focus-visible, so mouse clicks leave no ring. */
	.tree-item-inner:focus-visible,
	.collapse-icon:focus-visible {
		outline: none;
		box-shadow: var(--tf-focus-shadow-inset);
	}
	.placeholder-text {
		color: var(--tf-text-muted);
		font-size: var(--tf-font-small);
		padding: var(--tf-gap-3);
	}

	.my-tree {
		width: 100%;
	}

	/* Group rows (Tags, Untagged files, ...) are headings by weight, not by color. */
	.main-folder-title {
		font-weight: var(--tf-weight-medium);
	}

	/* A row that a drag would drop onto. Drawn with an outline, so the row does not change size. */
	.tag-folder-drop-target {
		background-color: var(--tf-bg-selected);
		outline: 1px solid var(--tf-accent);
		outline-offset: -1px;
	}

	/* The item the toolbar acts on (rename, delete). The open folder uses Obsidian's is-active look. */
	.tag-folder-selected {
		background-color: var(--tf-bg-selected);
	}
</style>
