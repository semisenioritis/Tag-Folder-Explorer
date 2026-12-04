import { Plugin, ItemView, WorkspaceLeaf } from "obsidian";
import { logger, configureLogger } from "./utils/logger";
import { MESSAGES } from "./utils/messages";
import { notifyError, notifyInfo } from "./utils/notify";
import { BUSY_ERROR } from "./types/result";
import { createBatchDebouncer, type BatchDebouncer } from "./utils/debounce";
import { parseExcludedFolders, sameFolderList } from "./utils/excludedFolders";
import type { ViewStateResult } from "obsidian";

import { TreeRoot } from "./TreeRoot";
import { ControllerInterface } from "./controllerInterface";
import { ModelInterface } from "./modelInterface";
import { Orchestrator } from "./orchestrator";
import { EventListener } from "./eventlistener";
import { shiftTagsFromBodyToMetadata } from "./fileEditor";
import { initWorkspaceHelpers } from "./windows";
import { openDocuments } from "./utils/windowDocuments";
import {
	EXCLUSION_UPDATE_DELAY_MS,
	EXCLUSION_UPDATE_MAX_WAIT_MS,
	VIEW_TYPE_TAG_EXPLORER,
} from "./constants";
import {
	isNavState,
	isTagExplorerApi,
	type NavState,
	type RebuildState,
	type TagExplorerApi,
} from "./types/navigation";

import TagExplorer from "./svelte-components/TagExplorer.svelte";

import { mount, unmount } from "svelte";

import { DEFAULT_SETTINGS, TagFolderSettingTab, normalizeSettings } from "./settings";
import type { TagFolderPluginSettings } from "./settings";

/** The one key of the debouncer that applies a change of the folders to skip. */
const EXCLUSION_KEY = "folders-to-skip";

export class TagExplorerView extends ItemView {
	component: TagExplorerApi | undefined;
	plugin: TagFolderPlugin;
	private currentTreeVersion: number = 0;
	/** Set when a change was broadcast while this view was hidden. Cleared when it refreshes. */
	private dirtyWhileHidden = false;
	/** The plugin's change stamp when this view last refreshed. */
	private seenChangeStamp = 0;
	// Stored state for persistence
	private savedState: {
		currentPath?: string;
		backPaths?: string[];
		forwardPaths?: string[];
	} = {};
	/**
	 * Renders run one after another. Svelte's unmount() returns a Promise, so without this a second
	 * render could mount a new component while the old one is still being removed.
	 */
	private rendering: Promise<void> = Promise.resolve();
	/** Set by onClose so a render that was still queued does not mount into a closed view. */
	private closed = false;

	constructor(leaf: WorkspaceLeaf, plugin: TagFolderPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType() {
		return VIEW_TYPE_TAG_EXPLORER;
	}

	getDisplayText() {
		return "Tag explorer";
	}

	/**
	 * Save the current view state for persistence
	 */
	getState() {
		// While no component exists (before the first render, or while the old one is being
		// removed) keep the state that was restored, so a layout save cannot write a blank one.
		const navigationState: NavState = this.component?.getNavigationState() ?? {
			currentPath: this.savedState.currentPath ?? "",
			backPaths: this.savedState.backPaths ?? [],
			forwardPaths: this.savedState.forwardPaths ?? [],
		};

		return {
			...super.getState(),
			currentPath: navigationState.currentPath,
			backPaths: navigationState.backPaths,
			forwardPaths: navigationState.forwardPaths,
		};
	}

	/**
	 * Restore the view state from saved data
	 */
	async setState(state: unknown, result: ViewStateResult): Promise<void> {
		// Store the state to use when rendering. A saved state in the wrong shape is ignored.
		const nav = isNavState(state) ? state : {};
		this.savedState = {
			currentPath: nav.currentPath ?? "",
			backPaths: nav.backPaths ?? [],
			forwardPaths: nav.forwardPaths ?? [],
		};

		await super.setState(state, result);

		// Re-render the view if the state changes after the component is already mounted
		if (this.component) {
			await this.renderView();
		}
	}

	async onOpen() {
		this.closed = false;

		// Register this view with the plugin
		this.plugin.addViewInstance(this);

		// Listen for when this view becomes active
		this.registerEvent(
			this.app.workspace.on("active-leaf-change", (leaf) => {
				if (leaf === this.leaf) {
					this.onViewBecameActive();
				}
			}),
		);

		await this.renderView();
	}

	/**
	 * Called when this view becomes the active view
	 * Checks if tree version has changed and updates if necessary
	 */
	private onViewBecameActive(): void {
		const currentBackendVersion = this.plugin.getTreeVersion();

		// A metadata-only change (legend, pin, description) does not change the tree version, so
		// the hidden marker and the change stamp are checked as well.
		if (
			this.currentTreeVersion !== currentBackendVersion ||
			this.dirtyWhileHidden ||
			this.seenChangeStamp !== this.plugin.getChangeStamp()
		) {
			this.refreshTree();
		}
	}

	/** Called by the plugin when it skipped this view because it was hidden during a change. */
	markDirtyWhileHidden(): void {
		this.dirtyWhileHidden = true;
	}

	/** Passes the rebuild state to the mounted component (busy indicator or failure line). */
	setRebuildState(state: RebuildState): void {
		this.component?.setRebuildState?.(state);
	}

	/**
	 * Refresh the tree from the backend
	 */
	private refreshTree(): void {
		if (!this.component) return;

		const treeData = this.plugin.treeRoot?.getSortedTree();
		const version = this.plugin.getTreeVersion();

		if (treeData) {
			this.updateTree(treeData, version);
		}
	}

	/**
	 * Update the tree with new data and version
	 * Called by the plugin when broadcasting updates
	 * Also refreshes the current node in the main view
	 *
	 * @param treeData - The serialized tree data
	 * @param version - The tree version number
	 */
	updateTree(treeData: unknown, version: number): void {
		this.currentTreeVersion = version;
		this.seenChangeStamp = this.plugin.getChangeStamp();
		this.dirtyWhileHidden = false;

		if (this.component) {
			// Update the Svelte component with new tree data and trigger node refresh
			this.component.updateTreeData(treeData, version);
			this.component.refreshCurrentNode();
		}
	}

	/**
	 * Queue a render. Renders never overlap, and a render that fails does not stop the ones after it.
	 */
	private renderView(): Promise<void> {
		this.rendering = this.rendering.catch(() => undefined).then(() => this.doRender());
		return this.rendering;
	}

	/**
	 * Called when the tag tree has been built (or has failed to build). Renders the view if it is
	 * showing the placeholder. A view that already has a component is left alone.
	 */
	renderIfNotMounted(): Promise<void> {
		// The check runs inside the queue, so two calls in a row mount one component, not two.
		this.rendering = this.rendering
			.catch(() => undefined)
			.then(() => (this.component ? undefined : this.doRender()));
		return this.rendering;
	}

	/** Remove the mounted component and wait until Svelte has finished removing it. */
	private async unmountComponent(): Promise<void> {
		const old = this.component;
		if (!old) return;
		this.component = undefined;
		await unmount(old);
	}

	private async doRender(): Promise<void> {
		if (this.closed) return;

		await this.unmountComponent();

		// The view may have been closed while the old component was being removed.
		if (this.closed) return;

		this.contentEl.empty();
		// Root of the plugin's styles: carries the UI tokens and removes Obsidian's default view padding.
		this.contentEl.addClass("tag-folder-explorer");

		// A view opened before the tree is built (or restored from a saved layout) has no services yet.
		// It shows a message and is rendered again when the build ends (see renderIfNotMounted).
		const plugin = this.plugin;
		if (!plugin.treeRoot || !plugin.controller || !plugin.model) {
			this.contentEl.createDiv({
				cls: "pane-empty",
				text:
					plugin.getTreeStatus() === "failed"
						? MESSAGES.treeUnavailable
						: MESSAGES.treeBuilding,
			});
			return;
		}

		// Get initial tree data with version
		const treeData = this.plugin.treeRoot?.getSortedTree();
		const version = this.plugin.getTreeVersion();
		this.currentTreeVersion = version;
		this.seenChangeStamp = this.plugin.getChangeStamp();
		this.dirtyWhileHidden = false;

		const mounted: unknown = mount(TagExplorer, {
			target: this.contentEl,
			props: {
				settings: this.plugin.settings,
				controller: this.plugin.controller,
				model: this.plugin.model,
				initialTreeData: treeData,
				initialVersion: version,
				initialCurrentPath: this.savedState.currentPath,
				initialBackPaths: this.savedState.backPaths,
				initialForwardPaths: this.savedState.forwardPaths,
				onNavigationChange: () => {
					// Request workspace to save layout when navigation changes
					this.app.workspace.requestSaveLayout();
				},
			},
		});
		if (!isTagExplorerApi(mounted)) {
			throw new Error(
				"TagExplorer.svelte must export updateTreeData, refreshCurrentNode and getNavigationState",
			);
		}
		this.component = mounted;
		// A rebuild may already be running or have failed when this view mounts
		this.setRebuildState(this.plugin.getRebuildState());

		logger.debug("Tag Explorer mounted with version:", version);
	}

	async onClose() {
		this.closed = true;

		// Unregister this view from the plugin
		this.plugin.removeViewInstance(this);

		// Let a render that is already running finish, then remove whatever it mounted.
		await this.rendering.catch(() => undefined);
		await this.unmountComponent();
	}
}

export default class TagFolderPlugin extends Plugin {
	settings: TagFolderPluginSettings = { ...DEFAULT_SETTINGS };
	private readonly HIDE_OBSIDIAN_METADATA_CLASS = "tag-folder-hide-metadata";

	/**
	 * Shared runtime flag for all Tag Explorer view instances.
	 * This is process-wide state for this plugin instance (per vault session).
	 * It indicates if any tree/system is in an inconsistent state.
	 * Each function reads this flag before it proceeds.
	 * If the flag is false, it proceeds.
	 * It first makes the flag true, ensureing that it is locked.
	 * Then it completes its own function.
	 * Once it is done or it encounters an error and is about to return, it resets the flag to false
	 * This prevents race conditions.
	 */
	private tagExplorerInconsistentState: boolean = false;

	/**
	 * Whether the tag tree is still being built, is ready, or failed to build. It starts as building,
	 * and the build at layout ready sets it to ready or failed. A view opened before that shows a
	 * message instead of mounting (A4-03).
	 */
	private treeStatus: "building" | "ready" | "failed" = "building";
	/** Passes file changes made outside the plugin to the tree. Created before the tree is built. */
	private eventListener: EventListener | null = null;
	/** The orchestrator the tree is changed through. Set when the tree is built. */
	private orchestrator: Orchestrator | null = null;
	/**
	 * Rebuilds the tree some time after the "Folders to skip in tree" setting changed. The text area
	 * saves on every keystroke and a rebuild reads every note, so it waits for the typing to pause.
	 */
	private exclusionUpdate: BatchDebouncer<string> | null = null;
	treeRoot: TreeRoot | null = null;
	controller: ControllerInterface | null = null;
	model: ModelInterface | null = null;

	/**
	 * Track all active TagExplorerView instances for broadcasting updates.
	 * Views are added in onOpen() and removed in onClose().
	 */
	private activeViews: Set<TagExplorerView> = new Set();
	/** Incremented on every broadcast change (see broadcastTreeUpdate). */
	private changeStamp = 0;
	private rebuildState: RebuildState = "idle";

	async onload() {
		initWorkspaceHelpers(this.app);
		await this.loadSettings();
		configureLogger(() => this.settings.debugLogging);
		this.exclusionUpdate = createBatchDebouncer<string>({
			delayMs: EXCLUSION_UPDATE_DELAY_MS,
			maxWaitMs: EXCLUSION_UPDATE_MAX_WAIT_MS,
			run: () => this.applyExclusionChange(),
		});
		this.applyObsMetadataVisibility();

		logger.debug("Tag Folder Plugin loaded");

		// The class must be on the body of every window. A popout that opens later gets it here.
		this.registerEvent(
			this.app.workspace.on("window-open", (_workspaceWindow, win) => {
				this.applyObsMetadataVisibilityTo(win.document);
			}),
		);

		this.registerView(VIEW_TYPE_TAG_EXPLORER, (leaf) => new TagExplorerView(leaf, this));

		// Build the tree once, when the workspace is ready. It does not wait for Obsidian to finish
		// indexing the notes: the build reads each note's properties from the metadata cache and reads
		// the note itself when the cache has no entry for it yet (A4-02). Notes that change later are
		// picked up by the vault events. (The old code waited for `resolvedLinks`, which is always set,
		// and for a `resolved` event that also fires after every later edit.)
		this.app.workspace.onLayoutReady(async () => {
			await this.initializeTreeSafely();
		});

		this.addRibbonIcon("folder-tree", "Open tag explorer", () => {
			void this.openTagExplorer();
		});

		// This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new TagFolderSettingTab(this.app, this));

		this.addCommand({
			id: "pull-tags-into-frontmatter",
			name: "Pull all tags from body into metadata",
			callback: async () => {
				const activeFile = this.app.workspace.getActiveFile();
				if (!activeFile) {
					notifyInfo(MESSAGES.openNoteFirst);
					return;
				}

				// shiftTagsFromBodyToMetadata reports most failures by returning false, not by throwing.
				try {
					const moved = await shiftTagsFromBodyToMetadata(this.app, activeFile);
					if (!moved) {
						notifyError(MESSAGES.moveTagsFailed);
					}
				} catch (error) {
					notifyError(MESSAGES.moveTagsFailed, error);
				}
			},
		});

		this.addCommand({
			id: "launch-tag-file-explorer",
			name: "Launch tag file explorer",
			callback: () => {
				void this.openTagExplorer();
			},
		});
	}

	/** Open the explorer from a command or the ribbon, and tell the user if that fails. */
	private async openTagExplorer(): Promise<void> {
		try {
			await this.activateTagExplorerView();
		} catch (error) {
			notifyError(MESSAGES.openExplorerFailed, error);
		}
	}

	/**
	 * Builds the tag tree. A failure is logged and shown once. The services stay empty, because
	 * nothing may use a half-built tree.
	 */
	private async initializeTreeSafely(): Promise<void> {
		try {
			await this.initializeTree();
			this.treeStatus = "ready";
		} catch (error) {
			this.treeRoot = null;
			this.controller = null;
			this.model = null;
			this.treeStatus = "failed";
			this.eventListener?.dispose();
			this.orchestrator = null;
			this.exclusionUpdate?.cancel(EXCLUSION_KEY);
			this.eventListener = null;
			notifyError(MESSAGES.buildTreeFailed, error);
		}
		// A setting saved while the tree was being built was not applied by the build
		if (this.treeStatus === "ready") this.scheduleExclusionUpdate();
		// Views opened before this point are showing a message. Tell them to render.
		await this.renderWaitingViews();
	}

	/** Gives every open view the chance to leave its placeholder. One failing view does not stop the others. */
	private async renderWaitingViews(): Promise<void> {
		const results = await Promise.allSettled(
			[...this.activeViews].map((view) => view.renderIfNotMounted()),
		);
		for (const result of results) {
			if (result.status === "rejected") {
				logger.error(
					"A tag explorer view could not render after the tree was built:",
					result.reason,
				);
			}
		}
	}

	/** Whether the tag tree is being built, is ready, or failed to build. */
	getTreeStatus(): "building" | "ready" | "failed" {
		return this.treeStatus;
	}

	/**
	 * Initializes the tag tree after the metadata cache is ready.
	 * This is called after both the layout and metadata cache are resolved.
	 */
	private async initializeTree(): Promise<void> {
		// Listen for file changes before the tree is built, so a note that changes meanwhile (or that
		// Obsidian re-indexes because it was edited while Obsidian was closed) is not missed. The
		// listener holds what it receives until the orchestrator is attached below.
		this.eventListener = new EventListener(this);
		this.eventListener.registerListeners();

		// Construct the tag tree structure
		this.treeRoot = await TreeRoot.create(this.app, this.settings);

		// Initialize controller interface for frontend access
		const orchestrator = new Orchestrator(this.app, this.treeRoot, this);
		this.orchestrator = orchestrator;
		this.controller = new ControllerInterface(orchestrator);

		logger.debug("Tag tree constructed successfully (metadata cache resolved)");

		this.model = new ModelInterface(this.treeRoot, this.app);

		// From now on the listener passes external file changes to the orchestrator
		this.eventListener.attach(orchestrator);

		// Note: Initial tree construction doesn't broadcast since no views exist yet
		// When tree is modified later (e.g., by orchestrator), call this.broadcastTreeUpdate()
	}

	async activateTagExplorerView() {
		const w = this.app.workspace;
		let leaf = w.getLeaf(true);
		await leaf.setViewState({ type: VIEW_TYPE_TAG_EXPLORER, active: true });
		await w.revealLeaf(leaf);
	}

	/**
	 * Read the shared Tag Explorer flag.
	 */
	getTagExplorerInconsistentStateFlag(): boolean {
		return this.tagExplorerInconsistentState;
	}

	/**
	 * Update the shared Tag Explorer flag.
	 */
	setTagExplorerInconsistentStateFlag(value: boolean): void {
		this.tagExplorerInconsistentState = value;
	}

	/**
	 * Register a TagExplorerView instance with the plugin for tracking
	 *
	 * @param view - The TagExplorerView instance to register
	 */
	addViewInstance(view: TagExplorerView): void {
		this.activeViews.add(view);
	}

	/**
	 * Unregister a TagExplorerView instance from the plugin
	 *
	 * @param view - The TagExplorerView instance to unregister
	 */
	removeViewInstance(view: TagExplorerView): void {
		this.activeViews.delete(view);
	}

	/**
	 * Get the current tree version from the TreeRoot
	 *
	 * @returns number - The current tree version counter
	 */
	getTreeVersion(): number {
		return this.treeRoot?.getTreeVersion() ?? 0;
	}

	/**
	 * Broadcast tree updates to all currently active (visible) views
	 *
	 * Only views that are visible in the UI will receive the update.
	 * This implements lazy updating for better performance.
	 */
	broadcastTreeUpdate(): void {
		if (!this.treeRoot) return;

		// Every broadcast follows a change, including metadata-only ones that keep the tree version
		this.changeStamp++;

		const serializedTree = this.treeRoot.getSortedTree();
		const version = this.treeRoot.getTreeVersion();

		// Broadcast to all active views that are currently visible
		this.activeViews.forEach((view) => {
			// Check if the view is a TagExplorerView and its container element is visible in the UI
			if (view instanceof TagExplorerView) {
				if (view.containerEl.isShown()) {
					view.updateTree(serializedTree, version);
				} else {
					// Refreshed when it is shown again (see onViewBecameActive)
					view.markDirtyWhileHidden();
				}
			}
		});
	}

	/** Counts the changes broadcast so far. A view that saw an older value is out of date. */
	getChangeStamp(): number {
		return this.changeStamp;
	}

	/** Whether a tree rebuild is running or failed last. */
	getRebuildState(): RebuildState {
		return this.rebuildState;
	}

	/**
	 * Records the state of a tree rebuild and tells every view, visible or hidden, so each shows
	 * the busy indicator while it runs, or the failure line with the previous tree.
	 */
	setRebuildState(state: RebuildState): void {
		this.rebuildState = state;
		this.activeViews.forEach((view) => view.setRebuildState(state));
	}

	onunload() {
		logger.debug("Tag Folder Plugin unloaded");
		// Stop the listener first: it clears the timers of changes that are still waiting
		this.eventListener?.dispose();
		this.exclusionUpdate?.dispose();
		this.exclusionUpdate = null;
		this.orchestrator = null;
		this.eventListener = null;
		// Take the class off every window, popouts included
		for (const doc of openDocuments(this.app.workspace)) {
			doc.body.classList.remove(this.HIDE_OBSIDIAN_METADATA_CLASS);
		}

		// Clean up the tree reference
		this.treeRoot = null;
		this.controller = null;
		this.model = null;
	}

	async loadSettings() {
		this.settings = normalizeSettings(await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.applyObsMetadataVisibility();
		this.scheduleExclusionUpdate();
	}

	/**
	 * Rebuilds the tree when the folders to skip in the settings differ from the ones the tree was
	 * built with. It waits for the typing to pause. A text that was changed and then changed back,
	 * or that only differs in line breaks, spaces or slashes, does nothing. Before the tree exists
	 * nothing is scheduled: the build reads the settings itself, and `initializeTreeSafely` checks
	 * again when it is done.
	 */
	private scheduleExclusionUpdate(): void {
		const tree = this.treeRoot;
		if (!tree || !this.exclusionUpdate) return;
		const wanted = parseExcludedFolders(this.settings.folderPathsToSkip);
		if (sameFolderList(wanted, tree.getSkipFolderPath())) {
			this.exclusionUpdate.cancel(EXCLUSION_KEY);
			return;
		}
		this.exclusionUpdate.schedule(EXCLUSION_KEY);
	}

	/** Runs when the typing has paused: rebuilds the tree with the new folders and checks the entries. */
	private async applyExclusionChange(): Promise<void> {
		const tree = this.treeRoot;
		const orchestrator = this.orchestrator;
		if (!tree || !orchestrator) return;
		const wanted = parseExcludedFolders(this.settings.folderPathsToSkip);
		// changed back while it waited
		if (sameFolderList(wanted, tree.getSkipFolderPath())) return;

		const result = await orchestrator.recomputeTreeFromSettings(this.settings);
		if (!result.success) {
			if (result.error === BUSY_ERROR) {
				// another action is running, and rebuilding now would race with it: try again soon
				logger.debug("Folders to skip changed while an action runs. Trying again.");
				this.exclusionUpdate?.schedule(EXCLUSION_KEY);
				return;
			}
			notifyError(MESSAGES.updateTreeFailed, result.error);
			return;
		}

		// The entries are applied as typed, so a folder created later is skipped as well. Say which
		// ones are not folders now, because a typing mistake otherwise has no visible effect.
		const missing = wanted.filter((entry) => !this.app.vault.getFolderByPath(entry));
		if (missing.length > 0) {
			notifyInfo(MESSAGES.skipFoldersMissing(missing));
		}
	}

	/** Hides or shows Obsidian's own properties in the properties panel, in every open window. */
	private applyObsMetadataVisibility(): void {
		for (const doc of openDocuments(this.app.workspace)) {
			this.applyObsMetadataVisibilityTo(doc);
		}
	}

	/** The same for one window. The CSS selector starts with `body.`, so the class goes on that window's body. */
	private applyObsMetadataVisibilityTo(doc: Document): void {
		doc.body.classList.toggle(
			this.HIDE_OBSIDIAN_METADATA_CLASS,
			!this.settings.showObsMetaData,
		);
	}
}
