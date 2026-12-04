<script lang="ts">
	import Icon from "./Icon.svelte";
	import { tooltip } from "./tooltip";
	import { onDestroy } from "svelte";
	import { logger } from "../utils/logger";
	import { notifyError, reportResult } from "../utils/notify";
	import { getNearestExistingPath } from "../utils/paths";
	import { Menu } from "obsidian";
	import type { ISerializedTagNode, frontendFile, frontendFolder } from "../interfaces";
	import { openFileInNewTab } from "../windows";
	import type { ControllerInterface } from "../controllerInterface";
	import type { ModelInterface } from "../modelInterface";
	import { openTagExplorerInNewTab } from "../windows";
	import { startPointerDrag } from "../utils/pointerDrag";
	import { setWindowTimeout, type WindowTimeout } from "../utils/windowTimer";

	// Props
	interface Props {
		currentPath: string;
		onUpdate: (newPath: string) => void; // Add function signature
		onFocusChange?: (type: "folder" | "file", path: string, parentpath: string) => void; // Handler for focus changes
		refreshKey?: number; // Key to force re-derivation of mainViewData
		controller: ControllerInterface | null | undefined;
		model: ModelInterface | null | undefined;
		/** What the user has selected, for the highlight. Set by the explorer. */
		focusedObjectType?: "folder" | "file";
		focusedObjectPath?: string;
		getColorForName: (name: string) => string;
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
		mainViewSortFlag: boolean;
		viewForm: "blocks" | "list" | "details";
	}

	let {
		currentPath,
		onUpdate,
		onFocusChange,
		refreshKey = 0,
		controller,
		model,
		focusedObjectType,
		focusedObjectPath,
		getColorForName,
		onItemDrop,
		mainViewSortFlag,
		viewForm,
	}: Props = $props();

	if (!model) {
		throw new Error("model is not initialized");
	}

	// Narrowing from the guard above does not carry into closures or the template.
	function requireModel(): ModelInterface {
		if (!model) {
			throw new Error("model is not initialized");
		}
		return model;
	}

	// The view's own refresh counter. It is separate from the `refreshKey` prop, so a request from
	// the explorer is never swallowed by a local bump that happens to reach the same number.
	let localRefresh = $state(0);

	let mainViewData: ISerializedTagNode | null = $derived.by(() => {
		// Include both counters in the derivation to force recalculation when either changes
		void refreshKey;
		void localRefresh;
		try {
			return requireModel().getmainViewData(currentPath, mainViewSortFlag);
		} catch (e) {
			// A missing folder must not throw inside a reactive computation
			logger.error(`Could not read folder "${currentPath}":`, e);
			return null;
		}
	});

	// Track click timeouts to prevent single-click on double-click
	let clickTimer: WindowTimeout | null = null;
	const CLICK_DELAY = 250; // milliseconds

	function handleContextMenu(
		event: MouseEvent,
		type: "folder" | "file",
		item: frontendFolder | frontendFile,
	) {
		event.preventDefault();
		event.stopPropagation();

		const menu = new Menu();

		if (type == "file") {
			// Commenteing this out cuz for some reason it was not displaying the results on the ui so just sticking to the classic controlls

			// menu.addItem((menuItem) =>
			//   menuItem
			//     .setTitle(`Add Legend`)
			//     .setIcon("pencil")
			//     .onClick(async() => {
			//       if (currentPath != ""){
			//         await controller!.triggerLegendModal(type, item.path, currentPath)

			//         // After the action, re-fetch just this file's color
			//         const file = mainViewData!.files.find(f => f.path === item.path);
			//         if (file) {
			//           fileButtonColors[item.path] = await getFileButtonColor(file);
			//         }

			//       }
			//     })
			// );

			menu.addItem((menuItem) =>
				menuItem
					.setTitle(filePinnedStatuses[item.path] ? `Unpin` : `Pin`)
					.setIcon("pin")
					.onClick(async () => {
						reportResult(await controller?.cyclePinnedOfFile(item.path, currentPath));

						const file = mainViewData?.files.find((f) => f.path === item.path);
						if (file) {
							filePinnedStatuses[item.path] = await getFilePinnedStatus(file);
						}
					}),
			);

			// Commenting out for now.

			// menu.addItem((menuItem) =>
			//   menuItem
			//     .setTitle(`Toggle Legend Lock`)
			//     .setIcon("pencil")
			//     .onClick(() => {

			//       console.log(`Dummy Toggle Legend Lock`);
			//     })
			// );

			// menu.addItem((menuItem) =>
			//   menuItem
			//     .setTitle(`Toggle Pin Lock`)
			//     .setIcon("pencil")
			//     .onClick(() => {
			//       console.log(`Dummy Toggle Pin Lock`);
			//     })
			// );

			// menu.addItem((menuItem) =>
			//   menuItem
			//     .setTitle(`Toggle Bookmark`)
			//     .setIcon("pencil")
			//     .onClick(() => {
			//       console.log(`Toggle Bookmark`);
			//     })
			// );

			menu.addSeparator();
			menu.addItem((menuItem) =>
				menuItem
					.setTitle(`Copy to...`)
					.setIcon("clipboard-plus")
					.onClick(async () => {
						await controller!.triggerCopyModal(type, item.path, currentPath);
					}),
			);

			menu.addItem((menuItem) =>
				menuItem
					.setTitle(`Move to...`)
					.setIcon("file-symlink")
					.onClick(async () => {
						await controller!.triggerMoveModal(type, item.path, currentPath);
					}),
			);

			menu.addItem((menuItem) =>
				menuItem
					.setTitle(`Reveal in file explorer`)
					.setIcon("file-search-corner")
					.onClick(async () => {
						await controller!.revealFileInNavigation(item.path);
					}),
			);

			menu.addSeparator();
			menu.addItem((menuItem) =>
				menuItem
					.setTitle(`Rename`)
					.setIcon("text-cursor-input")
					.onClick(async () => {
						await controller!.triggerRenameModal(type, item.path, currentPath);
					}),
			);

			menu.addSeparator();
			menu.addItem((menuItem) =>
				menuItem
					.setTitle(`Remove file`)
					.setIcon("trash-2")
					.setWarning(true)
					.onClick(async () => {
						await controller!.triggerDeleteModal(type, item.path, currentPath);
					}),
			);
		} else if (type == "folder") {
			// Commenteing this out cuz for some reason it was not displaying the results on the ui so just sticking to the classic controlls

			// menu.addItem((menuItem) =>
			//   menuItem
			//     .setTitle(`Add Legend`)
			//     .setIcon("pencil")
			//     .onClick(async() => {
			//       if (currentPath != ""){
			//         await controller!.triggerLegendModal(type, item.path, currentPath)
			//         recomputeMainView()

			//       }
			//     })
			// );

			menu.addItem((menuItem) =>
				menuItem
					.setTitle(getFolderPinnedStatus(item as frontendFolder) ? `Unpin` : `Pin`)
					.setIcon("pin")
					.onClick(async () => {
						reportResult(await controller?.cyclePinnedOfFolder(item.path));
						recomputeMainView();
					}),
			);

			// Commenting out for now.

			// menu.addItem((menuItem) =>
			//   menuItem
			//     .setTitle(`Toggle Legend Lock`)
			//     .setIcon("pencil")
			//     .onClick(() => {
			//       console.log(`Dummy Toggle Legend Lock`);
			//     })
			// );

			// menu.addItem((menuItem) =>
			//   menuItem
			//     .setTitle(`Toggle Pin Lock`)
			//     .setIcon("pencil")
			//     .onClick(() => {
			//       console.log(`Dummy Toggle Pin Lock`);
			//     })
			// );

			// menu.addItem((menuItem) =>
			//   menuItem
			//     .setTitle(`Toggle Bookmark`)
			//     .setIcon("pencil")
			//     .onClick(() => {
			//       console.log(`Dummy Toggle Bookmark`);
			//     })
			// );

			menu.addSeparator();
			menu.addItem((menuItem) =>
				menuItem
					.setTitle(`Copy to...`)
					.setIcon("clipboard-plus")
					.onClick(async () => {
						await controller!.triggerCopyModal(type, item.path, currentPath);
					}),
			);

			menu.addItem((menuItem) =>
				menuItem
					.setTitle(`Move to...`)
					.setIcon("folder-symlink")
					.onClick(async () => {
						await controller!.triggerMoveModal(type, item.path, currentPath);
					}),
			);

			menu.addItem((menuItem) =>
				menuItem
					.setTitle(`Duplicate`)
					.setIcon("folder-plus")
					.onClick(async () => {
						reportResult(await controller!.recreateFolder(item.path, currentPath));
					}),
			);

			menu.addSeparator();
			menu.addItem((menuItem) =>
				menuItem
					.setTitle(`Rename`)
					.setIcon("text-cursor-input")
					.onClick(async () => {
						await controller!.triggerRenameModal(type, item.path, currentPath);
					}),
			);

			menu.addSeparator();
			menu.addItem((menuItem) =>
				menuItem
					.setTitle(`Delete folder`)
					.setIcon("trash-2")
					.setWarning(true)
					.onClick(async () => {
						await controller!.triggerDeleteModal(type, item.path, currentPath);
					}),
			);
		}

		// Show the menu at the cursor position
		menu.showAtMouseEvent(event);
	}

	function handleFolderDblClick(folder: frontendFolder) {
		// Cancel any pending single-click
		if (clickTimer !== null) {
			clickTimer.cancel();
			clickTimer = null;
		}

		let foldername = folder.name;
		let folderpath = folder.path;
		let oldpath = currentPath;

		onUpdate(folderpath);

		// Update focus state when folder is opened
		if (onFocusChange) {
			onFocusChange("folder", folderpath, oldpath);
		}
	}

	function handleFileDblClick(file: frontendFile) {
		// Cancel any pending single-click
		if (clickTimer !== null) {
			clickTimer.cancel();
			clickTimer = null;
		}

		let filepath = file.path;
		let oldpath = currentPath;

		openFileInNewTab(filepath);

		// Update focus state when file is opened
		if (onFocusChange) {
			onFocusChange("file", filepath, oldpath);
		}
	}

	function handleFolderClick(folder: frontendFolder, ctrlClicked: boolean) {
		// Delay single-click action to check for double-click
		clickTimer?.cancel();
		// Started on the window the user is in, so a popout's timer stops with its window
		clickTimer = setWindowTimeout(
			activeWindow,
			() => {
				let foldername = folder.name;
				let folderpath = folder.path;

				// Update focus state when folder is opened
				if (onFocusChange) {
					onFocusChange("folder", folderpath, currentPath);
				}

				if (ctrlClicked) {
					openTagExplorerInNewTab(folder.path);
				} else {
				}

				clickTimer = null;
			},
			CLICK_DELAY,
		);
	}

	function handleFileClick(file: frontendFile, ctrlClicked: boolean) {
		// Delay single-click action to check for double-click
		clickTimer?.cancel();
		// Started on the window the user is in, so a popout's timer stops with its window
		clickTimer = setWindowTimeout(
			activeWindow,
			() => {
				let filepath = file.path;
				let oldpath = currentPath;

				// Update focus state when file is opened
				if (onFocusChange) {
					onFocusChange("file", filepath, oldpath);
				}

				clickTimer = null;
			},
			CLICK_DELAY,
		);
	}

	/** Tooltip texts for the pin and legend markers. */
	function pinTooltip(pinned: boolean): string {
		return pinned ? "Unpin" : "Pin";
	}

	function legendTooltip(color: string | undefined): string {
		return color ? `Legend: ${color}. Select to change.` : "Add legend color";
	}

	function isSelected(type: "folder" | "file", path: string): boolean {
		return focusedObjectType === type && focusedObjectPath === path;
	}

	function handleKeyDown(event: KeyboardEvent, handler: Function, item: any) {
		if (event.key === "Enter" || event.key === " ") {
			event.preventDefault();
			handler(item);
		}
	}

	function handleMainViewClick() {
		if (onFocusChange) {
			onFocusChange("folder", currentPath, "");
		}
	}

	function handleItemClick(event: MouseEvent, handler: Function, item: any) {
		// Stop event from bubbling to main-view
		event.stopPropagation();
		handler(item, event.ctrlKey || event.metaKey);
	}

	async function handleLegendActionButtonClickFolder(event: MouseEvent, tagPath: string) {
		event.stopPropagation();
		reportResult(await controller?.cycleLegendForFolder(tagPath));

		// Update local reactive data
		recomputeMainView();
	}
	async function handleLegendActionButtonClickFile(event: MouseEvent, filePath: string) {
		event.stopPropagation();
		reportResult(await controller?.cycleLegendOfFile(filePath, currentPath));

		// Update only this file's cached legend color; avoid full-view recompute

		// After the action, re-fetch just this file's color
		const file = mainViewData?.files.find((f) => f.path === filePath);
		if (file) {
			fileButtonColors[filePath] = await getFileButtonColor(file);
		}
	}

	async function getFileButtonColor(file: frontendFile): Promise<string> {
		try {
			if (!controller) {
				throw new Error("controller is not initialized");
			}
			const status = await controller.readLegendStatusOfFile(file.path, currentPath);
			return status.color || "";
		} catch (e) {
			reportReadFailure(`Could not read the legend of "${file.path}"`, e);
			return "";
		}
	}

	function getFolderButtonColor(folder: frontendFolder): string {
		try {
			if (!controller) {
				throw new Error("model is not initialized");
			}
			const status = controller.readLegendStatusOfFolder(folder.path);
			return status.legend || "";
		} catch (e) {
			return "";
		}
	}

	async function handlePinnedActionButtonClickFolder(event: MouseEvent, tagPath: string) {
		event.stopPropagation();

		reportResult(await controller?.cyclePinnedOfFolder(tagPath));

		// Update local reactive data
		recomputeMainView();
	}

	async function handlePinnedActionButtonClickFile(event: MouseEvent, filePath: string) {
		event.stopPropagation();
		reportResult(await controller?.cyclePinnedOfFile(filePath, currentPath));

		// After the action, re-fetch just this file's pinned status
		const file = mainViewData?.files.find((f) => f.path === filePath);
		if (file) {
			filePinnedStatuses[filePath] = await getFilePinnedStatus(file);
		}
	}

	function getFolderPinnedStatus(folder: frontendFolder): boolean {
		try {
			if (!controller) {
				throw new Error("model is not initialized");
			}
			const status = controller.readPinnedStatusOfFolder(folder.path);
			return status.pinned || false;
		} catch (e) {
			return false;
		}
	}

	async function getFilePinnedStatus(file: frontendFile): Promise<boolean> {
		try {
			if (!controller) {
				throw new Error("controller is not initialized");
			}
			const status = await controller.readPinnedStatusOfFile(file.path, currentPath);

			return status.pinned || false;
		} catch (e) {
			reportReadFailure(`Could not read the pinned state of "${file.path}"`, e);
			return false;
		}
	}

	/** Not reactive: only used to tell a newer load from an older one. */
	let loadGeneration = 0;
	let noticeGeneration = -1;

	/** Logs every failed read, and shows one notice per load so a bad folder does not flood. */
	function reportReadFailure(message: string, error: unknown): void {
		if (noticeGeneration !== loadGeneration) {
			noticeGeneration = loadGeneration;
			notifyError(message, error);
		} else {
			logger.error(message, error);
		}
	}

	function recomputeMainView(): void {
		localRefresh++;
	}

	let fileButtonColors = $state<Record<string, string>>({});
	let filePinnedStatuses = $state<Record<string, boolean>>({});

	const hasPinnedItems = $derived.by(() => {
		if (!mainViewData) return false;

		const hasPinnedFolders = mainViewData.children.some(
			(child) => getFolderPinnedStatus(child) === true,
		);
		const hasPinnedFiles = mainViewData.files.some(
			(file) => filePinnedStatuses[file.path] === true,
		);

		return hasPinnedFolders || hasPinnedFiles;
	});

	/** Loads colors and pinned states together. Only the latest load may write its result. */
	async function loadFileData(files: frontendFile[]) {
		const gen = ++loadGeneration;
		const [colors, pins] = await Promise.all([
			Promise.all(files.map(async (file) => [file.path, await getFileButtonColor(file)] as const)),
			Promise.all(files.map(async (file) => [file.path, await getFilePinnedStatus(file)] as const)),
		]);
		if (gen !== loadGeneration) return;
		fileButtonColors = Object.fromEntries(colors);
		filePinnedStatuses = Object.fromEntries(pins);
	}

	let shownFolderPath: string | null = null;

	// `$effect.pre` runs before the DOM update, so a folder never renders with another folder's values.
	$effect.pre(() => {
		const data = mainViewData;
		try {
			if (data?.path !== shownFolderPath) {
				// A different folder: drop the old values. Files without a value count as unpinned.
				shownFolderPath = data?.path ?? null;
				fileButtonColors = {};
				filePinnedStatuses = {};
			}
			void loadFileData(data?.files ?? []).catch((e) =>
				logger.error("Could not load file statuses:", e),
			);
		} catch (e) {
			logger.error("Could not update file statuses:", e);
		}
	});

	// The shown folder is gone (deleted or renamed): move to the nearest folder that still exists.
	$effect(() => {
		if (mainViewData !== null || currentPath === "") return;
		try {
			const target = getNearestExistingPath(
				currentPath,
				(candidate) => requireModel().getmainViewData(candidate, mainViewSortFlag) !== null,
			);
			if (target !== currentPath) {
				onUpdate(target);
			}
		} catch (e) {
			logger.error(`Could not leave missing folder "${currentPath}":`, e);
		}
	});

	function handleDragOverDisabled(event: DragEvent) {
		event.preventDefault(); // Necessary to allow dropping
		activeDropTargetKey = null;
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
		activeDropTargetKey = null;
		isBackgroundActive = false;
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
		if (uriPath) {
			return { type: "file", path: uriPath, parentPath: "", source: "external" };
		}

		return null;
	}

	function getDropTargetKey(type: "folder" | "file", path: string, parentPath: string): string {
		return `${type}|${path}|${parentPath}`;
	}

	function handleDragOver(event: DragEvent, dropTargetKey?: string) {
		event.preventDefault(); // Necessary to allow dropping
		if (dropTargetKey && activeDropTargetKey !== dropTargetKey) {
			activeDropTargetKey = dropTargetKey;
			isBackgroundActive = false;
		}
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
		activeDropTargetKey = null;
		isBackgroundActive = false;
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

	function handleBgDrop(
		event: DragEvent,
		targetType: "folder",
		targetPath: string,
		targetParentPath: string,
	) {
		event.preventDefault();
		activeDropTargetKey = null;
		isBackgroundActive = false;
		try {
			const payload = getDragPayload(event);
			if (!payload) return;

			if (payload.type == "folder") {
				// Trigger the requested function
				onItemDrop(
					payload.type,
					payload.path,
					payload.parentPath,
					targetType,
					targetPath,
					"",
					"internal",
					event.ctrlKey || event.metaKey,
				);
			}
			if (payload.type == "file") {
				if (targetPath != "") {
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
				}
			}
		} catch (e) {
			logger.error("Failed to parse drag data:", e);
		}
	}

	let activeDropTargetKey: string | null = $state(null);
	let isBackgroundActive: boolean = $state(false);

	function handleBackgroundDragOver(event: DragEvent) {
		event.preventDefault();
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = "move";
		}

		isBackgroundActive = activeDropTargetKey === null;
	}

	function handleBackgroundDragLeave(event: DragEvent) {
		const target = event.currentTarget as HTMLElement;
		const related = event.relatedTarget as Node | null;
		if (!target.contains(related)) {
			isBackgroundActive = false;
			activeDropTargetKey = null;
		}
	}

	function handleDragSessionEnd() {
		activeDropTargetKey = null;
		isBackgroundActive = false;
	}

	interface DetailsColumn {
		id: string;
		label: string;
		width: number;
		minWidth: number;
	}

	let detailsColumns = $state<DetailsColumn[]>([
		{ id: "type", label: "Type", width: 50, minWidth: 50 },
		{ id: "name", label: "Name", width: 260, minWidth: 160 },
		{ id: "desc", label: "Description", width: 380, minWidth: 80 },
		{ id: "path", label: "Path", width: 320, minWidth: 180 },
		{ id: "created", label: "Created time", width: 175, minWidth: 67 },
		{ id: "modified", label: "Modified time", width: 175, minWidth: 67 },
		{ id: "contents", label: "Contents", width: 380, minWidth: 80 },
		{ id: "parent", label: "Parent", width: 100, minWidth: 80 },
		{ id: "legend", label: "Legend", width: 110, minWidth: 50 },
		{ id: "pinned", label: "Pinned", width: 100, minWidth: 50 },
	]);

	const detailsGridTemplate = $derived.by(() =>
		detailsColumns.map((column) => `${column.width}px`).join(" "),
	);

	let resizingColumnId: string | null = null;
	let resizeStartX = 0;
	let resizeStartWidth = 0;

	/** Ends the column drag that is running, if any. */
	let stopColumnDrag: (() => void) | null = null;

	// The drag listens on the handle, with the pointer captured, not on `window` (see startResize in
	// TagExplorer.svelte). That also works in a popout window.
	function handleDetailsResizeStart(event: PointerEvent, columnId: string) {
		event.preventDefault();
		event.stopPropagation();

		const column = detailsColumns.find((item) => item.id === columnId);
		if (!column) return;

		// not `instanceof HTMLElement`: in a popout window the element is of another window's class
		const handle = event.currentTarget as HTMLElement;
		stopColumnDrag?.();
		resizingColumnId = columnId;
		resizeStartX = event.clientX;
		resizeStartWidth = column.width;

		stopColumnDrag = startPointerDrag(handle, event, {
			onMove: handleDetailsResizeMove,
			onEnd: () => {
				resizingColumnId = null;
				stopColumnDrag = null;
			},
		});
	}

	function handleDetailsResizeMove(event: MouseEvent) {
		if (!resizingColumnId) return;

		const deltaX = event.clientX - resizeStartX;

		detailsColumns = detailsColumns.map((column) => {
			if (column.id !== resizingColumnId) return column;

			return {
				...column,
				width: Math.max(column.minWidth, resizeStartWidth + deltaX),
			};
		});
	}

	onDestroy(() => {
		stopColumnDrag?.();
		clickTimer?.cancel();
	});

	function formatDate(dateString: string | number | undefined): string {
		if (!dateString) return "N/A";
		const date = new Date(dateString);
		return date
			.toLocaleDateString("en-US", {
				hour12: false,
				year: "numeric",
				month: "numeric",
				day: "2-digit",
				hour: "2-digit",
				minute: "2-digit",
				second: "2-digit",
			})
			.replace(",", "");
	}
</script>

{#if mainViewData}
	<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
	<div
		class="main-view-container"
		onclick={handleMainViewClick}
		draggable="false"
		ondragend={handleDragSessionEnd}
		ondrop={(e) =>
			mainViewData && handleBgDrop(e, "folder", mainViewData.path, mainViewData.parent ?? "")}
		class:tag-folder-drop-zone={isBackgroundActive}
		ondragover={(e) => handleBackgroundDragOver(e)}
		ondragleave={handleBackgroundDragLeave}
	>
		<div class="main-content-area">
			{#if mainViewData}
				<!-- <pre class="debug-info">{JSON.stringify(mainViewData, null, 2)}</pre> -->
			{/if}

			<div class="main-view">
				{#if mainViewData}
					{#if viewForm == "blocks"}
						<div class="file-grid">
							<!-- Render child folders/tags -->
							{#each mainViewData.children as child, index}
								{#if getFolderPinnedStatus(child) == true}
									<div
										class="item-blocks tag-folder-card tag-folder-card-folder"
										class:tag-folder-selected={isSelected("folder", child.path)}
										role="button"
										tabindex="0"
										use:tooltip={child.path}
										onclick={(e) =>
											handleItemClick(e, handleFolderClick, child)}
										oncontextmenu={(e) => handleContextMenu(e, "folder", child)}
										ondblclick={(e) => {
											e.stopPropagation();
											handleFolderDblClick(child);
										}}
										onkeydown={(e) =>
											handleKeyDown(e, handleFolderDblClick, child)}
										draggable="true"
										ondragstart={(e) =>
											handleDragStart(
												e,
												"folder",
												child.path,
												child.parentPath,
											)}
										ondragover={(e) =>
											handleDragOver(
												e,
												getDropTargetKey(
													"folder",
													child.path,
													child.parentPath,
												),
											)}
										ondrop={(e) =>
											handleDrop(e, "folder", child.path, child.parentPath)}
										class:tag-folder-drop-target={activeDropTargetKey ===
											getDropTargetKey(
												"folder",
												child.path,
												child.parentPath,
											)}
									>
										<div class="icon-blocks">
											<Icon name="folder" size="xl" class="tag-folder-glyph-folder" />
										</div>
										<div class="label-blocks">{child.name}</div>
										{#if currentPath !== ""}
											<button
												class="legend-button circle tag-folder-swatch"
												class:hidden={getFolderButtonColor(child) === ""}
												style:--tf-swatch={getColorForName(getFolderButtonColor(child)) || null}
												onclick={(e) =>
													handleLegendActionButtonClickFolder(
														e,
														child.path,
													)}
												ondblclick={(e) => e.stopPropagation()}
												aria-label={legendTooltip(getFolderButtonColor(child))}
												use:tooltip={legendTooltip(getFolderButtonColor(child))}
											></button>
										{/if}

										<button
											class="top-left square"
											class:pinned={getFolderPinnedStatus(child) == true}
											onclick={(e) =>
												handlePinnedActionButtonClickFolder(e, child.path)}
											ondblclick={(e) => e.stopPropagation()}
											use:tooltip={pinTooltip(getFolderPinnedStatus(child) == true)}
										>
											<Icon name="pin" />
										</button>
									</div>
								{/if}
							{/each}

							<!-- Render files -->
							{#if currentPath != ""}
								{#each mainViewData.files as file}
									{#if filePinnedStatuses[file.path] === true}
										<div
											class="item-blocks tag-folder-card tag-folder-card-note"
											class:tag-folder-selected={isSelected("file", file.path)}
											role="button"
											tabindex="0"
											aria-label={file.path}
											onclick={(e) =>
												handleItemClick(e, handleFileClick, file)}
											oncontextmenu={(e) =>
												handleContextMenu(e, "file", file)}
											ondblclick={(e) => {
												e.stopPropagation();
												handleFileDblClick(file);
											}}
											onkeydown={(e) =>
												handleKeyDown(e, handleFileDblClick, file)}
											draggable="true"
											ondragstart={(e) =>
												handleDragStart(
													e,
													"file",
													file.path,
													file.parentPath,
												)}
											ondragover={handleDragOverDisabled}
											ondrop={(e) =>
												handleDropDisabled(
													e,
													"file",
													file.path,
													file.parentPath,
												)}
										>
											<div class="icon-blocks">
												<Icon name="file-text" size="xl" class="tag-folder-glyph-note" />
											</div>
											<div class="label-blocks">{file.name}</div>
											{#if currentPath !== ""}
												<!-- <button class="legend-button circle tag-folder-swatch" class:hidden={await getFileButtonColor(file) === ""} style="background-color: {getColorForName( await getFileButtonColor(file))}" onclick={(e) => handleLegendActionButtonClickFile(e, file.path)} ondblclick={(e) => e.stopPropagation()} aria-label="Action"></button> -->
												<button
													class="legend-button circle tag-folder-swatch"
													class:hidden={!fileButtonColors[file.path]}
													style:--tf-swatch={getColorForName(fileButtonColors[file.path] ?? "") || null}
													onclick={(e) =>
														handleLegendActionButtonClickFile(
															e,
															file.path,
														)}
													ondblclick={(e) => e.stopPropagation()}
													aria-label={legendTooltip(fileButtonColors[file.path])}
													use:tooltip={legendTooltip(fileButtonColors[file.path])}
												></button>
											{/if}

											<button
												class="top-left square"
												class:pinned={filePinnedStatuses[file.path] ===
													true}
												onclick={(e) =>
													handlePinnedActionButtonClickFile(e, file.path)}
												ondblclick={(e) => e.stopPropagation()}
												use:tooltip={pinTooltip(filePinnedStatuses[file.path] === true)}
											>
												<Icon name="pin" />
											</button>
										</div>
									{/if}
								{/each}
							{/if}
						</div>

						{#if hasPinnedItems}
							<div class="section-divider"></div>
						{/if}
						<div class="file-grid">
							<!-- Render child folders/tags -->
							{#each mainViewData.children as child, index}
								{#if getFolderPinnedStatus(child) == false}
									<div
										class="item-blocks tag-folder-card tag-folder-card-folder"
										class:tag-folder-selected={isSelected("folder", child.path)}
										role="button"
										tabindex="0"
										aria-label={child.path}
										onclick={(e) =>
											handleItemClick(e, handleFolderClick, child)}
										oncontextmenu={(e) => handleContextMenu(e, "folder", child)}
										ondblclick={(e) => {
											e.stopPropagation();
											handleFolderDblClick(child);
										}}
										onkeydown={(e) =>
											handleKeyDown(e, handleFolderDblClick, child)}
										draggable="true"
										ondragstart={(e) =>
											handleDragStart(
												e,
												"folder",
												child.path,
												child.parentPath,
											)}
										ondragover={(e) =>
											handleDragOver(
												e,
												getDropTargetKey(
													"folder",
													child.path,
													child.parentPath,
												),
											)}
										ondrop={(e) =>
											handleDrop(e, "folder", child.path, child.parentPath)}
										class:tag-folder-drop-target={activeDropTargetKey ===
											getDropTargetKey(
												"folder",
												child.path,
												child.parentPath,
											)}
									>
										<div class="icon-blocks">
											<Icon name="folder" size="xl" class="tag-folder-glyph-folder" />
										</div>
										<div class="label-blocks">{child.name}</div>
										{#if currentPath !== ""}
											<button
												class="legend-button circle tag-folder-swatch"
												class:hidden={getFolderButtonColor(child) === ""}
												style:--tf-swatch={getColorForName(getFolderButtonColor(child)) || null}
												onclick={(e) =>
													handleLegendActionButtonClickFolder(
														e,
														child.path,
													)}
												ondblclick={(e) => e.stopPropagation()}
												aria-label={legendTooltip(getFolderButtonColor(child))}
												use:tooltip={legendTooltip(getFolderButtonColor(child))}
											></button>
										{/if}

										<button
											class="top-left square"
											class:pinned={getFolderPinnedStatus(child) == true}
											onclick={(e) =>
												handlePinnedActionButtonClickFolder(e, child.path)}
											ondblclick={(e) => e.stopPropagation()}
											use:tooltip={pinTooltip(getFolderPinnedStatus(child) == true)}
										>
											<Icon name="pin" />
										</button>
									</div>
								{/if}
							{/each}

							<!-- Render files -->
							{#if currentPath != ""}
								{#each mainViewData.files as file}
									{#if filePinnedStatuses[file.path] !== true}
										<div
											class="item-blocks tag-folder-card tag-folder-card-note"
											class:tag-folder-selected={isSelected("file", file.path)}
											role="button"
											tabindex="0"
											aria-label={file.path}
											onclick={(e) =>
												handleItemClick(e, handleFileClick, file)}
											oncontextmenu={(e) =>
												handleContextMenu(e, "file", file)}
											ondblclick={(e) => {
												e.stopPropagation();
												handleFileDblClick(file);
											}}
											onkeydown={(e) =>
												handleKeyDown(e, handleFileDblClick, file)}
											draggable="true"
											ondragstart={(e) =>
												handleDragStart(
													e,
													"file",
													file.path,
													file.parentPath,
												)}
											ondragover={handleDragOverDisabled}
											ondrop={(e) =>
												handleDropDisabled(
													e,
													"file",
													file.path,
													file.parentPath,
												)}
										>
											<div class="icon-blocks">
												<Icon name="file-text" size="xl" class="tag-folder-glyph-note" />
											</div>
											<div class="label-blocks">{file.name}</div>
											{#if currentPath !== ""}
												<!-- <button class="legend-button circle tag-folder-swatch" class:hidden={await getFileButtonColor(file) === ""} style="background-color: {getColorForName( await getFileButtonColor(file))}" onclick={(e) => handleLegendActionButtonClickFile(e, file.path)} ondblclick={(e) => e.stopPropagation()} aria-label="Action"></button> -->
												<button
													class="legend-button circle tag-folder-swatch"
													class:hidden={!fileButtonColors[file.path]}
													style:--tf-swatch={getColorForName(fileButtonColors[file.path] ?? "") || null}
													onclick={(e) =>
														handleLegendActionButtonClickFile(
															e,
															file.path,
														)}
													ondblclick={(e) => e.stopPropagation()}
													aria-label={legendTooltip(fileButtonColors[file.path])}
													use:tooltip={legendTooltip(fileButtonColors[file.path])}
												></button>
											{/if}

											<button
												class="top-left square"
												class:pinned={filePinnedStatuses[file.path] ===
													true}
												onclick={(e) =>
													handlePinnedActionButtonClickFile(e, file.path)}
												ondblclick={(e) => e.stopPropagation()}
												use:tooltip={pinTooltip(filePinnedStatuses[file.path] === true)}
											>
												<Icon name="pin" />
											</button>
										</div>
									{/if}
								{/each}
							{/if}
						</div>
					{:else if viewForm == "list"}
						<div class="file-list">
							<!-- Render child folders/tags -->
							{#each mainViewData.children as child, index}
								{#if getFolderPinnedStatus(child) == true}
									<div
										class="item-list tag-folder-row folder"
										class:tag-folder-selected={isSelected("folder", child.path)}
										role="button"
										tabindex="0"
										aria-label={child.path}
										onclick={(e) =>
											handleItemClick(e, handleFolderClick, child)}
										oncontextmenu={(e) => handleContextMenu(e, "folder", child)}
										ondblclick={(e) => {
											e.stopPropagation();
											handleFolderDblClick(child);
										}}
										onkeydown={(e) =>
											handleKeyDown(e, handleFolderDblClick, child)}
										draggable="true"
										ondragstart={(e) =>
											handleDragStart(
												e,
												"folder",
												child.path,
												child.parentPath,
											)}
										ondragover={(e) =>
											handleDragOver(
												e,
												getDropTargetKey(
													"folder",
													child.path,
													child.parentPath,
												),
											)}
										ondrop={(e) =>
											handleDrop(e, "folder", child.path, child.parentPath)}
										class:tag-folder-drop-target={activeDropTargetKey ===
											getDropTargetKey(
												"folder",
												child.path,
												child.parentPath,
											)}
									>
										<div class="icon-list">
											<Icon name="folder" size="s" class="tag-folder-glyph-folder" />
										</div>
										<div class="label-list">{child.name}</div>
										{#if currentPath !== ""}
											<button
												class="legend-button circle tag-folder-swatch"
												class:hidden={getFolderButtonColor(child) === ""}
												style:--tf-swatch={getColorForName(getFolderButtonColor(child)) || null}
												onclick={(e) =>
													handleLegendActionButtonClickFolder(
														e,
														child.path,
													)}
												ondblclick={(e) => e.stopPropagation()}
												aria-label={legendTooltip(getFolderButtonColor(child))}
												use:tooltip={legendTooltip(getFolderButtonColor(child))}
											></button>
										{/if}

										<button
											class="top-left-list square"
											class:pinned={getFolderPinnedStatus(child) == true}
											onclick={(e) =>
												handlePinnedActionButtonClickFolder(e, child.path)}
											ondblclick={(e) => e.stopPropagation()}
											use:tooltip={pinTooltip(getFolderPinnedStatus(child) == true)}
										>
											<Icon name="pin" />
										</button>
									</div>
								{/if}
							{/each}

							<!-- Render files -->
							{#if currentPath != ""}
								{#each mainViewData.files as file}
									{#if filePinnedStatuses[file.path] === true}
										<div
											class="item-list tag-folder-row file"
											class:tag-folder-selected={isSelected("file", file.path)}
											role="button"
											tabindex="0"
											aria-label={file.path}
											onclick={(e) =>
												handleItemClick(e, handleFileClick, file)}
											oncontextmenu={(e) =>
												handleContextMenu(e, "file", file)}
											ondblclick={(e) => {
												e.stopPropagation();
												handleFileDblClick(file);
											}}
											onkeydown={(e) =>
												handleKeyDown(e, handleFileDblClick, file)}
											draggable="true"
											ondragstart={(e) =>
												handleDragStart(
													e,
													"file",
													file.path,
													file.parentPath,
												)}
											ondragover={handleDragOverDisabled}
											ondrop={(e) =>
												handleDropDisabled(
													e,
													"file",
													file.path,
													file.parentPath,
												)}
										>
											<div class="icon-list">
												<Icon name="file-text" size="s" class="tag-folder-glyph-note" />
											</div>
											<div class="label-list">{file.name}</div>
											{#if currentPath !== ""}
												<!-- <button class="legend-button circle tag-folder-swatch" class:hidden={await getFileButtonColor(file) === ""} style="background-color: {getColorForName( await getFileButtonColor(file))}" onclick={(e) => handleLegendActionButtonClickFile(e, file.path)} ondblclick={(e) => e.stopPropagation()} aria-label="Action"></button> -->
												<button
													class="legend-button circle tag-folder-swatch"
													class:hidden={!fileButtonColors[file.path]}
													style:--tf-swatch={getColorForName(fileButtonColors[file.path] ?? "") || null}
													onclick={(e) =>
														handleLegendActionButtonClickFile(
															e,
															file.path,
														)}
													ondblclick={(e) => e.stopPropagation()}
													aria-label={legendTooltip(fileButtonColors[file.path])}
													use:tooltip={legendTooltip(fileButtonColors[file.path])}
												></button>
											{/if}

											<button
												class="top-left-list square"
												class:pinned={filePinnedStatuses[file.path] ===
													true}
												onclick={(e) =>
													handlePinnedActionButtonClickFile(e, file.path)}
												ondblclick={(e) => e.stopPropagation()}
												use:tooltip={pinTooltip(filePinnedStatuses[file.path] === true)}
											>
												<Icon name="pin" />
											</button>
										</div>
									{/if}
								{/each}
							{/if}
						</div>

						{#if hasPinnedItems}
							<div class="section-divider"></div>
						{/if}
						<div class="file-list">
							<!-- Render child folders/tags -->
							{#each mainViewData.children as child, index}
								{#if getFolderPinnedStatus(child) == false}
									<div
										class="item-list tag-folder-row folder"
										class:tag-folder-selected={isSelected("folder", child.path)}
										role="button"
										tabindex="0"
										aria-label={child.path}
										onclick={(e) =>
											handleItemClick(e, handleFolderClick, child)}
										oncontextmenu={(e) => handleContextMenu(e, "folder", child)}
										ondblclick={(e) => {
											e.stopPropagation();
											handleFolderDblClick(child);
										}}
										onkeydown={(e) =>
											handleKeyDown(e, handleFolderDblClick, child)}
										draggable="true"
										ondragstart={(e) =>
											handleDragStart(
												e,
												"folder",
												child.path,
												child.parentPath,
											)}
										ondragover={(e) =>
											handleDragOver(
												e,
												getDropTargetKey(
													"folder",
													child.path,
													child.parentPath,
												),
											)}
										ondrop={(e) =>
											handleDrop(e, "folder", child.path, child.parentPath)}
										class:tag-folder-drop-target={activeDropTargetKey ===
											getDropTargetKey(
												"folder",
												child.path,
												child.parentPath,
											)}
									>
										<div class="icon-list">
											<Icon name="folder" size="s" class="tag-folder-glyph-folder" />
										</div>
										<div class="label-list">{child.name}</div>
										{#if currentPath !== ""}
											<button
												class="legend-button circle tag-folder-swatch"
												class:hidden={getFolderButtonColor(child) === ""}
												style:--tf-swatch={getColorForName(getFolderButtonColor(child)) || null}
												onclick={(e) =>
													handleLegendActionButtonClickFolder(
														e,
														child.path,
													)}
												ondblclick={(e) => e.stopPropagation()}
												aria-label={legendTooltip(getFolderButtonColor(child))}
												use:tooltip={legendTooltip(getFolderButtonColor(child))}
											></button>
										{/if}

										<button
											class="top-left-list square"
											class:pinned={getFolderPinnedStatus(child) == true}
											onclick={(e) =>
												handlePinnedActionButtonClickFolder(e, child.path)}
											ondblclick={(e) => e.stopPropagation()}
											use:tooltip={pinTooltip(getFolderPinnedStatus(child) == true)}
										>
											<Icon name="pin" />
										</button>
									</div>
								{/if}
							{/each}

							<!-- Render files -->
							{#if currentPath != ""}
								{#each mainViewData.files as file}
									{#if filePinnedStatuses[file.path] !== true}
										<div
											class="item-list tag-folder-row file"
											class:tag-folder-selected={isSelected("file", file.path)}
											role="button"
											tabindex="0"
											aria-label={file.path}
											onclick={(e) =>
												handleItemClick(e, handleFileClick, file)}
											oncontextmenu={(e) =>
												handleContextMenu(e, "file", file)}
											ondblclick={(e) => {
												e.stopPropagation();
												handleFileDblClick(file);
											}}
											onkeydown={(e) =>
												handleKeyDown(e, handleFileDblClick, file)}
											draggable="true"
											ondragstart={(e) =>
												handleDragStart(
													e,
													"file",
													file.path,
													file.parentPath,
												)}
											ondragover={handleDragOverDisabled}
											ondrop={(e) =>
												handleDropDisabled(
													e,
													"file",
													file.path,
													file.parentPath,
												)}
										>
											<div class="icon-list">
												<Icon name="file-text" size="s" class="tag-folder-glyph-note" />
											</div>
											<div class="label-list">{file.name}</div>
											{#if currentPath !== ""}
												<!-- <button class="legend-button circle tag-folder-swatch" class:hidden={await getFileButtonColor(file) === ""} style="background-color: {getColorForName( await getFileButtonColor(file))}" onclick={(e) => handleLegendActionButtonClickFile(e, file.path)} ondblclick={(e) => e.stopPropagation()} aria-label="Action"></button> -->
												<button
													class="legend-button circle tag-folder-swatch"
													class:hidden={!fileButtonColors[file.path]}
													style:--tf-swatch={getColorForName(fileButtonColors[file.path] ?? "") || null}
													onclick={(e) =>
														handleLegendActionButtonClickFile(
															e,
															file.path,
														)}
													ondblclick={(e) => e.stopPropagation()}
													aria-label={legendTooltip(fileButtonColors[file.path])}
													use:tooltip={legendTooltip(fileButtonColors[file.path])}
												></button>
											{/if}

											<button
												class="top-left-list square"
												class:pinned={filePinnedStatuses[file.path] ===
													true}
												onclick={(e) =>
													handlePinnedActionButtonClickFile(e, file.path)}
												ondblclick={(e) => e.stopPropagation()}
												use:tooltip={pinTooltip(filePinnedStatuses[file.path] === true)}
											>
												<Icon name="pin" />
											</button>
										</div>
									{/if}
								{/each}
							{/if}
						</div>
					{:else if viewForm == "details"}
						<div class="details-view-container">
							<div class="details-table" role="table">
								<div
									class="details-table-header"
									style={`grid-template-columns: ${detailsGridTemplate};`}
									role="row"
								>
									{#each detailsColumns as column}
										<div class="details-header-cell" role="columnheader">
											<span class="details-header-label">{column.label}</span>
											<button
												class="details-column-resizer"
												aria-label={`Resize ${column.label}`}
												onpointerdown={(event) =>
													handleDetailsResizeStart(event, column.id)}
											></button>
										</div>
									{/each}
								</div>

								<div class="details-table-body" role="rowgroup">
									{#each mainViewData.children as child, index}
										{#if getFolderPinnedStatus(child) == true}
											<div
												class="details-data-row tag-folder-row"
												class:tag-folder-selected={isSelected("folder", child.path)}
												style={`grid-template-columns: ${detailsGridTemplate};`}
												role="row"
												tabindex="0"
												use:tooltip={child.path}
												onclick={(e) =>
													handleItemClick(e, handleFolderClick, child)}
												oncontextmenu={(e) =>
													handleContextMenu(e, "folder", child)}
												ondblclick={(e) => {
													e.stopPropagation();
													handleFolderDblClick(child);
												}}
												onkeydown={(e) =>
													handleKeyDown(e, handleFolderDblClick, child)}
												draggable="true"
												ondragstart={(e) =>
													handleDragStart(
														e,
														"folder",
														child.path,
														child.parentPath,
													)}
												ondragover={(e) =>
													handleDragOver(
														e,
														getDropTargetKey(
															"folder",
															child.path,
															child.parentPath,
														),
													)}
												ondrop={(e) =>
													handleDrop(
														e,
														"folder",
														child.path,
														child.parentPath,
													)}
												class:tag-folder-drop-target={activeDropTargetKey ===
													getDropTargetKey(
														"folder",
														child.path,
														child.parentPath,
													)}
											>
												<div
													class="details-data-cell details-center-align"
													role="cell"
												>
													<Icon name="folder" size="s" class="tag-folder-glyph-folder" />
												</div>
												<div
													class="details-data-cell details-center-align details-title"
													role="cell"
												>
													{child.name}
												</div>

												{#await requireModel().getDetailedViewData(currentPath, "folder", child.path)}
													<!-- promise is pending -->
													<div
														class="details-data-cell"
														role="cell"
													></div>
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														/{child.path}
													</div>
													<div
														class="details-data-cell"
														role="cell"
													></div>
													<div
														class="details-data-cell"
														role="cell"
													></div>
												{:then details}
													<!-- promise was fulfilled -->
													<div
														class="details-data-cell details-long-text"
														role="cell"
													>
														{details?.description}
													</div>
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														/{child.path}
													</div>
													<div
														class="details-data-cell details-center-align details-single-line"
														role="cell"
													>
														{formatDate(details?.created)}
													</div>
													<div
														class="details-data-cell details-center-align details-single-line"
														role="cell"
													>
														{formatDate(details?.modified)}
													</div>
												{/await}
												<div
													class="details-data-cell details-long-text"
													role="cell"
												>
													-
												</div>
												<div
													class="details-data-cell details-center-align"
													role="cell"
												>
													{currentPath}
												</div>
												<div
													class="details-data-cell details-center-align"
													role="cell"
												>
													{#if currentPath !== ""}
														<button
															class="legend-button circle tag-folder-swatch details-legend"
															class:hidden={getFolderButtonColor(
																child,
															) === ""}
															style:--tf-swatch={getColorForName(getFolderButtonColor(child)) || null}
															onclick={(e) =>
																handleLegendActionButtonClickFolder(
																	e,
																	child.path,
																)}
															ondblclick={(e) => e.stopPropagation()}
															aria-label={legendTooltip(getFolderButtonColor( child))}
															use:tooltip={legendTooltip(getFolderButtonColor( child))}
														></button>
													{/if}
												</div>
												<div
													class="details-data-cell details-center-align"
													role="cell"
												>
													<button
														class="top-left-list square details-legend"
														class:pinned={getFolderPinnedStatus(
															child,
														) == true}
														onclick={(e) =>
															handlePinnedActionButtonClickFolder(
																e,
																child.path,
															)}
														ondblclick={(e) => e.stopPropagation()}
														use:tooltip={pinTooltip(getFolderPinnedStatus( child) == true)}
													>
														<Icon name="pin" />
													</button>
												</div>
											</div>
										{/if}
									{/each}

									{#if currentPath != ""}
										{#each mainViewData.files as file}
											{#if filePinnedStatuses[file.path] === true}
												<div
													class="details-data-row tag-folder-row"
													class:tag-folder-selected={isSelected("file", file.path)}
													style={`grid-template-columns: ${detailsGridTemplate};`}
													role="row"
													tabindex="0"
													use:tooltip={file.path}
													onclick={(e) =>
														handleItemClick(e, handleFileClick, file)}
													oncontextmenu={(e) =>
														handleContextMenu(e, "file", file)}
													ondblclick={(e) => {
														e.stopPropagation();
														handleFileDblClick(file);
													}}
													onkeydown={(e) =>
														handleKeyDown(e, handleFileDblClick, file)}
													draggable="true"
													ondragstart={(e) =>
														handleDragStart(
															e,
															"file",
															file.path,
															file.parentPath,
														)}
													ondragover={handleDragOverDisabled}
													ondrop={(e) =>
														handleDropDisabled(
															e,
															"file",
															file.path,
															file.parentPath,
														)}
												>
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														<Icon name="file-text" size="s" class="tag-folder-glyph-note" />
													</div>
													<div
														class="details-data-cell details-center-align details-title"
														role="cell"
													>
														{file.name}
													</div>

													{#await requireModel().getDetailedViewData(currentPath, "file", file.path)}
														<!-- promise is pending -->
														<div
															class="details-data-cell"
															role="cell"
														></div>
														<div
															class="details-data-cell details-center-align"
															role="cell"
														>
															{file.path}
														</div>
														<div
															class="details-data-cell"
															role="cell"
														></div>
														<div
															class="details-data-cell"
															role="cell"
														></div>
														<div
															class="details-data-cell"
															role="cell"
														></div>
													{:then details}
														<!-- promise was fulfilled -->
														<div
															class="details-data-cell details-long-text"
															role="cell"
														>
															{details?.filemetadata?.["description"]}
														</div>
														<div
															class="details-data-cell details-center-align"
															role="cell"
														>
															{file.path}
														</div>
														<div
															class="details-data-cell details-center-align details-single-line"
															role="cell"
														>
															{formatDate(
																details?.fileobsdata?.ctime,
															)}
														</div>
														<div
															class="details-data-cell details-center-align details-single-line"
															role="cell"
														>
															{formatDate(
																details?.fileobsdata?.mtime,
															)}
														</div>
														<div
															class="details-data-cell details-long-text"
															role="cell"
														>
															{details?.fileinitial}
														</div>
													{/await}
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														{currentPath}
													</div>
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														{#if currentPath !== ""}
															<!-- <button class="legend-button circle tag-folder-swatch" class:hidden={await getFileButtonColor(file) === ""} style="background-color: {getColorForName( await getFileButtonColor(file))}" onclick={(e) => handleLegendActionButtonClickFile(e, file.path)} ondblclick={(e) => e.stopPropagation()} aria-label="Action"></button> -->
															<button
																class="legend-button circle tag-folder-swatch details-legend"
																class:hidden={!fileButtonColors[
																	file.path
																]}
																style:--tf-swatch={getColorForName(fileButtonColors[file.path] ?? "") || null}
																onclick={(e) =>
																	handleLegendActionButtonClickFile(
																		e,
																		file.path,
																	)}
																ondblclick={(e) =>
																	e.stopPropagation()}
																aria-label={legendTooltip(fileButtonColors[file.path])}
																use:tooltip={legendTooltip(fileButtonColors[file.path])}
															></button>
														{/if}
													</div>
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														<button
															class="top-left square details-legend"
															class:pinned={filePinnedStatuses[
																file.path
															] === true}
															onclick={(e) =>
																handlePinnedActionButtonClickFile(
																	e,
																	file.path,
																)}
															ondblclick={(e) => e.stopPropagation()}
															use:tooltip={pinTooltip(filePinnedStatuses[file.path] === true)}
														>
															<Icon name="pin" />
														</button>
													</div>
												</div>
											{/if}
										{/each}
									{/if}
									<!-- unpinned files and folders -->
									{#if hasPinnedItems}
										<div class="section-divider"></div>
									{/if}
									{#each mainViewData.children as child, index}
										{#if getFolderPinnedStatus(child) == false}
											<div
												class="details-data-row tag-folder-row"
												class:tag-folder-selected={isSelected("folder", child.path)}
												style={`grid-template-columns: ${detailsGridTemplate};`}
												role="row"
												tabindex="0"
												use:tooltip={child.path}
												onclick={(e) =>
													handleItemClick(e, handleFolderClick, child)}
												oncontextmenu={(e) =>
													handleContextMenu(e, "folder", child)}
												ondblclick={(e) => {
													e.stopPropagation();
													handleFolderDblClick(child);
												}}
												onkeydown={(e) =>
													handleKeyDown(e, handleFolderDblClick, child)}
												draggable="true"
												ondragstart={(e) =>
													handleDragStart(
														e,
														"folder",
														child.path,
														child.parentPath,
													)}
												ondragover={(e) =>
													handleDragOver(
														e,
														getDropTargetKey(
															"folder",
															child.path,
															child.parentPath,
														),
													)}
												ondrop={(e) =>
													handleDrop(
														e,
														"folder",
														child.path,
														child.parentPath,
													)}
												class:tag-folder-drop-target={activeDropTargetKey ===
													getDropTargetKey(
														"folder",
														child.path,
														child.parentPath,
													)}
											>
												<div
													class="details-data-cell details-center-align"
													role="cell"
												>
													<Icon name="folder" size="s" class="tag-folder-glyph-folder" />
												</div>
												<div
													class="details-data-cell details-center-align details-title"
													role="cell"
												>
													{child.name}
												</div>

												{#await requireModel().getDetailedViewData(currentPath, "folder", child.path)}
													<!-- promise is pending -->
													<div
														class="details-data-cell"
														role="cell"
													></div>
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														/{child.path}
													</div>
													<div
														class="details-data-cell"
														role="cell"
													></div>
													<div
														class="details-data-cell"
														role="cell"
													></div>
												{:then details}
													<!-- promise was fulfilled -->
													<div
														class="details-data-cell details-long-text"
														role="cell"
													>
														{details?.description}
													</div>
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														/{child.path}
													</div>
													<div
														class="details-data-cell details-center-align details-single-line"
														role="cell"
													>
														{formatDate(details?.created)}
													</div>
													<div
														class="details-data-cell details-center-align details-single-line"
														role="cell"
													>
														{formatDate(details?.modified)}
													</div>
												{/await}
												<div
													class="details-data-cell details-long-text"
													role="cell"
												>
													-
												</div>
												<div
													class="details-data-cell details-center-align"
													role="cell"
												>
													{currentPath}
												</div>
												<div
													class="details-data-cell details-center-align"
													role="cell"
												>
													{#if currentPath !== ""}
														<button
															class="legend-button circle tag-folder-swatch details-legend"
															class:hidden={getFolderButtonColor(
																child,
															) === ""}
															style:--tf-swatch={getColorForName(getFolderButtonColor(child)) || null}
															onclick={(e) =>
																handleLegendActionButtonClickFolder(
																	e,
																	child.path,
																)}
															ondblclick={(e) => e.stopPropagation()}
															aria-label={legendTooltip(getFolderButtonColor( child))}
															use:tooltip={legendTooltip(getFolderButtonColor( child))}
														></button>
													{/if}
												</div>
												<div
													class="details-data-cell details-center-align"
													role="cell"
												>
													<button
														class="top-left-list square details-legend"
														class:pinned={getFolderPinnedStatus(
															child,
														) == true}
														onclick={(e) =>
															handlePinnedActionButtonClickFolder(
																e,
																child.path,
															)}
														ondblclick={(e) => e.stopPropagation()}
														use:tooltip={pinTooltip(getFolderPinnedStatus( child) == true)}
													>
														<Icon name="pin" />
													</button>
												</div>
											</div>
										{/if}
									{/each}

									{#if currentPath != ""}
										{#each mainViewData.files as file}
											{#if filePinnedStatuses[file.path] !== true}
												<div
													class="details-data-row tag-folder-row"
													class:tag-folder-selected={isSelected("file", file.path)}
													style={`grid-template-columns: ${detailsGridTemplate};`}
													role="row"
													tabindex="0"
													use:tooltip={file.path}
													onclick={(e) =>
														handleItemClick(e, handleFileClick, file)}
													oncontextmenu={(e) =>
														handleContextMenu(e, "file", file)}
													ondblclick={(e) => {
														e.stopPropagation();
														handleFileDblClick(file);
													}}
													onkeydown={(e) =>
														handleKeyDown(e, handleFileDblClick, file)}
													draggable="true"
													ondragstart={(e) =>
														handleDragStart(
															e,
															"file",
															file.path,
															file.parentPath,
														)}
													ondragover={handleDragOverDisabled}
													ondrop={(e) =>
														handleDropDisabled(
															e,
															"file",
															file.path,
															file.parentPath,
														)}
												>
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														<Icon name="file-text" size="s" class="tag-folder-glyph-note" />
													</div>
													<div
														class="details-data-cell details-center-align details-title"
														role="cell"
													>
														{file.name}
													</div>

													{#await requireModel().getDetailedViewData(currentPath, "file", file.path)}
														<!-- promise is pending -->
														<div
															class="details-data-cell"
															role="cell"
														></div>
														<div
															class="details-data-cell details-center-align"
															role="cell"
														>
															{file.path}
														</div>
														<div
															class="details-data-cell"
															role="cell"
														></div>
														<div
															class="details-data-cell"
															role="cell"
														></div>
														<div
															class="details-data-cell"
															role="cell"
														></div>
													{:then details}
														<!-- promise was fulfilled -->
														<div
															class="details-data-cell details-long-text"
															role="cell"
														>
															{details?.filemetadata?.["description"]}
														</div>
														<div
															class="details-data-cell details-center-align"
															role="cell"
														>
															{file.path}
														</div>
														<div
															class="details-data-cell details-center-align details-single-line"
															role="cell"
														>
															{formatDate(
																details?.fileobsdata?.ctime,
															)}
														</div>
														<div
															class="details-data-cell details-center-align details-single-line"
															role="cell"
														>
															{formatDate(
																details?.fileobsdata?.mtime,
															)}
														</div>
														<div
															class="details-data-cell details-long-text"
															role="cell"
														>
															{details?.fileinitial}
														</div>
													{/await}
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														{currentPath}
													</div>
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														{#if currentPath !== ""}
															<!-- <button class="legend-button circle tag-folder-swatch" class:hidden={await getFileButtonColor(file) === ""} style="background-color: {getColorForName( await getFileButtonColor(file))}" onclick={(e) => handleLegendActionButtonClickFile(e, file.path)} ondblclick={(e) => e.stopPropagation()} aria-label="Action"></button> -->
															<button
																class="legend-button circle tag-folder-swatch details-legend"
																class:hidden={!fileButtonColors[
																	file.path
																]}
																style:--tf-swatch={getColorForName(fileButtonColors[file.path] ?? "") || null}
																onclick={(e) =>
																	handleLegendActionButtonClickFile(
																		e,
																		file.path,
																	)}
																ondblclick={(e) =>
																	e.stopPropagation()}
																aria-label={legendTooltip(fileButtonColors[file.path])}
																use:tooltip={legendTooltip(fileButtonColors[file.path])}
															></button>
														{/if}
													</div>
													<div
														class="details-data-cell details-center-align"
														role="cell"
													>
														<button
															class="top-left square details-legend"
															class:pinned={filePinnedStatuses[
																file.path
															] === true}
															onclick={(e) =>
																handlePinnedActionButtonClickFile(
																	e,
																	file.path,
																)}
															ondblclick={(e) => e.stopPropagation()}
															use:tooltip={pinTooltip(filePinnedStatuses[file.path] === true)}
														>
															<Icon name="pin" />
														</button>
													</div>
												</div>
											{/if}
										{/each}
									{/if}
								</div>
							</div>
						</div>
					{/if}
				{:else}
					<div class="empty-state">
						<Icon name="folder-open" size="xl" />
						<p>No data available for this path</p>
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.main-view-container {
		flex: 1;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		min-height: 0;
	}

	.main-content-area {
		flex: 1;
		overflow: auto;
		min-height: 0;
		padding: var(--tf-gap-4);
	}

	.main-view {
		height: 100%;
	}

	.file-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
		gap: var(--tf-gap-3);
	}

	.file-list {
		display: flex;
		flex-direction: column;
		gap: 0;
	}

/* Grid card: a glyph and a name. Transparent at rest, a fill on hover, a fill and ring when selected. */
.tag-folder-card {
position: relative;
display: flex;
flex-direction: column;
align-items: center;
gap: var(--tf-gap-2);
padding: var(--tf-gap-3) var(--tf-gap-2);
border-radius: var(--tf-radius-m);
cursor: pointer;
user-select: none;
}

.tag-folder-card:hover {
background: var(--tf-bg-hover);
}

.tag-folder-card.tag-folder-selected {
background: var(--tf-bg-selected);
box-shadow: inset 0 0 0 1px var(--tf-accent);
}

.tag-folder-card:focus-visible {
outline: none;
box-shadow: var(--tf-focus-shadow-inset);
}

.tag-folder-card.tag-folder-selected:focus-visible {
box-shadow: inset 0 0 0 2px var(--tf-accent);
}

/* List row: glyph, name, then a legend slot and a pin slot of fixed width, so names line up. */
.tag-folder-row.item-list {
position: relative;
display: flex;
flex-direction: row;
align-items: center;
gap: var(--tf-gap-2);
min-height: 32px;
padding: var(--tf-gap-1) var(--tf-gap-2);
border-radius: var(--tf-radius-s);
cursor: pointer;
user-select: none;
}

.tag-folder-row.item-list:hover {
background: var(--tf-bg-hover);
}

.tag-folder-row.item-list.tag-folder-selected {
background: var(--tf-bg-selected);
box-shadow: inset 0 0 0 1px var(--tf-accent);
}

.tag-folder-row.item-list:focus-visible {
outline: none;
box-shadow: var(--tf-focus-shadow-inset);
}

.tag-folder-row.item-list.tag-folder-selected:focus-visible {
box-shadow: inset 0 0 0 2px var(--tf-accent);
}

/* In a list row the markers take part in the layout instead of floating over the row. */
.item-list .legend-button,
.item-list .top-left-list {
position: static;
flex-shrink: 0;
margin: 0;
}

	.icon-blocks {
		display: flex;
		line-height: 1;
	}

	.icon-list {
		display: flex;
		flex-shrink: 0;
		line-height: 1;
	}

	.label-blocks {
		max-width: 100%;
		font-size: var(--tf-font-small);
		color: var(--tf-text);
		text-align: center;
		overflow-wrap: anywhere;
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}

	.label-list {
		flex: 1;
		min-width: 0;
		font-size: var(--tf-font-small);
		color: var(--tf-text);
		text-align: left;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

/*
 * Markers: the pin and the legend dot. Each has a 20px hit area.
 * A marker that is not shown cannot be clicked or focused. Markers appear while the card or row is
 * hovered or holds focus, so a keyboard user focuses the row first and then tabs to its markers.
 * A pinned item keeps a quiet pin: 40% at rest, full on hover or focus. A colored legend dot stays visible.
 */
.legend-button,
.square {
display: inline-flex;
align-items: center;
justify-content: center;
width: 20px;
height: 20px;
padding: 0;
border: none;
border-radius: var(--tf-radius-s);
background: transparent;
box-shadow: none;
cursor: pointer;
transition:
opacity var(--tf-duration) var(--tf-ease),
background-color var(--tf-duration) var(--tf-ease);
}

.legend-button {
position: absolute;
bottom: 4px;
right: 4px;
opacity: 0.5;
}

.top-left {
position: absolute;
top: 4px;
left: 4px;
}

.top-left-list {
position: absolute;
top: 2px;
left: 1px;
}

/*
 * Markers: the pin and the legend dot. Each has a 20px hit area.
 * A marker that is not shown cannot be clicked or focused. Markers appear while the card or row is
 * hovered or holds focus, so a keyboard user focuses the row first and then tabs to its markers.
 * A pinned item keeps a quiet pin: 40% at rest, full on hover or focus. A colored legend dot stays visible.
 */
.legend-button,
.square {
color: var(--tf-text-faint);
opacity: 0;
visibility: hidden;
pointer-events: none;
}

.pinned {
color: var(--tf-accent-text);
opacity: 0.4;
visibility: visible;
pointer-events: auto;
}

/* The dot itself: 10px, filled with the legend color, with a faint ring so it shows on any background. */
.legend-button::before {
content: "";
width: 12px;
height: 12px;
box-sizing: border-box;
border-radius: 50%;
background-color: var(--tf-swatch, transparent);
box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tf-text) 25%, transparent);
}

/* No color yet: a dashed ring that shows only while the card or row is hovered or focused. */
.legend-button.hidden {
opacity: 0;
visibility: hidden;
pointer-events: none;
}

.legend-button.hidden::before {
background-color: transparent;
box-shadow: none;
border: 1px dashed var(--tf-text-faint);
}

:is(.item-blocks, .item-list, .details-data-row):is(:hover, :focus-within) .square,
:is(.item-blocks, .item-list, .details-data-row):is(:hover, :focus-within) .legend-button {
opacity: 1;
visibility: visible;
pointer-events: auto;
}

.square:hover,
.legend-button:hover {
background-color: var(--tf-bg-hover);
}

.square:focus-visible,
.legend-button:focus-visible {
outline: none;
opacity: 1;
box-shadow: var(--tf-focus-shadow);
}

	/* Nothing to show: a quiet icon and one sentence. */
	.empty-state {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--tf-gap-3);
		padding: var(--tf-gap-6) var(--tf-gap-4);
		color: var(--tf-text-faint);
		text-align: center;
		--icon-size: var(--icon-xl);
	}

	.empty-state p {
		margin: 0;
		color: var(--tf-text-muted);
		font-size: var(--tf-font-small);
	}

	/* A card or row a drag would drop onto. An outline, so nothing changes size. */
	.tag-folder-drop-target {
		background: var(--tf-bg-selected);
		outline: 1px solid var(--tf-accent);
		outline-offset: -1px;
	}

	/* Dropping on empty space in the folder drops into the folder itself. */
	.tag-folder-drop-zone {
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tf-accent) 50%, transparent);
	}

	/* Between pinned items and the rest. */
	.section-divider {
		height: 1px;
		margin: var(--tf-gap-3) 0;
		background-color: var(--tf-divider);
	}

	.details-view-container {
		width: 100%;
		height: 100%;
		min-height: 0;
		overflow-x: auto;
		overflow-y: hidden;
	}

/* Details table: a plain data list. No outer frame and no vertical lines; hairline under the header. */
.details-table {
display: flex;
flex-direction: column;
min-width: max-content;
height: 100%;
min-height: 0;
overflow: hidden;
}

.details-table-header {
display: grid;
border-bottom: 1px solid var(--tf-divider);
}

.details-header-cell {
position: relative;
display: flex;
align-items: center;
height: 32px;
padding: 0 var(--tf-gap-2);
user-select: none;
}

.details-header-label {
font-size: var(--tf-font-smaller);
color: var(--tf-text-muted);
}

/* Column resizer: an 8px grab area on the cell edge. Its line shows on hover and while dragging. */
.details-column-resizer {
position: absolute;
top: 0;
right: -4px;
width: 8px;
height: 100%;
border: none;
padding: 0;
margin: 0;
background: transparent;
cursor: col-resize;
box-shadow: none;
}

.details-column-resizer::after {
content: "";
position: absolute;
top: 20%;
bottom: 20%;
left: 50%;
width: 2px;
transform: translateX(-50%);
border-radius: 1px;
background-color: var(--divider-color-hover, var(--tf-accent));
opacity: 0;
transition: opacity var(--tf-duration) var(--tf-ease);
}

.details-column-resizer:hover::after,
.details-column-resizer:active::after,
.details-column-resizer:focus-visible::after {
opacity: 1;
}

.details-table-body {
display: flex;
flex-direction: column;
flex: 1;
min-height: 0;
overflow-y: auto;
overflow-x: hidden;
padding-top: var(--tf-gap-1);
}

.details-data-row {
display: grid;
height: 32px;
margin: 0 var(--tf-gap-1);
border-radius: var(--tf-radius-s);
cursor: pointer;
user-select: none;
}

.details-data-row:hover {
background: var(--tf-bg-hover);
}

.details-data-row.tag-folder-selected {
background: var(--tf-bg-selected);
box-shadow: inset 0 0 0 1px var(--tf-accent);
}

.details-data-row:focus-visible {
outline: none;
box-shadow: var(--tf-focus-shadow-inset);
}

.details-data-row.tag-folder-selected:focus-visible {
box-shadow: inset 0 0 0 2px var(--tf-accent);
}

/* One line per cell. A long value is cut with an ellipsis; widen the column to read more. */
.details-data-cell {
min-width: 0;
height: 32px;
padding: 0 var(--tf-gap-2);
overflow: hidden;
color: var(--tf-text);
font-size: var(--tf-font-small);
line-height: 32px;
white-space: nowrap;
text-overflow: ellipsis;
}

/* Cells that hold an icon or a button are centered vertically instead. */
.details-data-cell:has(> button, > :global(.tag-folder-icon)) {
display: flex;
align-items: center;
}

.details-long-text {
color: var(--tf-text-muted);
font-size: var(--tf-font-smaller);
}

.details-legend {
position: unset;
}
</style>
