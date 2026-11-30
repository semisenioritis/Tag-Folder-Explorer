import { App, Plugin, TAbstractFile, TFile } from "obsidian";
import { logger } from "./utils/logger";
import { createBatchDebouncer, type BatchDebouncer } from "./utils/debounce";
import type { Orchestrator } from "./orchestrator";

/** How long a note must stay quiet before its change is applied to the tree. */
export const SYNC_DEBOUNCE_MS = 400;

/** The longest a change waits while other notes keep changing. */
export const SYNC_MAX_WAIT_MS = 2000;

/**
 * Passes changes made outside the plugin (the user's editor, a sync tool, another plugin) to the
 * orchestrator, which updates the virtual tree.
 *
 * - Creation, rename and deletion are handled at once.
 * - Modifications are collected per note and handled together after SYNC_DEBOUNCE_MS of quiet, so
 *   typing in a note does not update the tree per keystroke and a burst of changed notes makes one
 *   refresh. Both the vault's `modify` and the metadata cache's `changed` count: they usually
 *   arrive for the same save and then collapse into one. `changed` also reports a note that was
 *   edited while Obsidian was closed, which `modify` never does.
 * - The notes are read from disk when the tree is updated, never from the event, because the
 *   metadata cache can be behind a write.
 *
 * The listener starts before the tree is built and holds what it receives until `attach` gives it
 * the orchestrator, so a note that changes while the tree is being built is not missed.
 */
export class EventListener {
	private app: App;
	private plugin: Plugin;
	private disposed = false;
	private resolveReady!: (orchestrator: Orchestrator | null) => void;
	/** Resolves with the orchestrator once attached, or with null when the listener was disposed first. */
	private ready: Promise<Orchestrator | null>;
	private modifications: BatchDebouncer<string>;

	constructor(plugin: Plugin) {
		this.plugin = plugin;
		this.app = plugin.app;
		this.ready = new Promise((resolve) => {
			this.resolveReady = resolve;
		});
		this.modifications = createBatchDebouncer<string>({
			delayMs: SYNC_DEBOUNCE_MS,
			maxWaitMs: SYNC_MAX_WAIT_MS,
			run: (paths) => this.applyModifications(paths),
		});
	}

	/** Subscribes to the file events. Obsidian removes the subscriptions when the plugin unloads. */
	registerListeners(): void {
		const { vault, metadataCache } = this.app;
		this.plugin.registerEvent(vault.on("create", (file) => void this.handleCreate(file)));
		this.plugin.registerEvent(
			vault.on("rename", (file, oldPath) => void this.handleRename(file, oldPath)),
		);
		this.plugin.registerEvent(vault.on("modify", (file) => this.scheduleModification(file)));
		this.plugin.registerEvent(vault.on("delete", (file) => this.handleDelete(file)));
		this.plugin.registerEvent(
			metadataCache.on("changed", (file) => this.scheduleModification(file)),
		);
	}

	/** Gives the listener the orchestrator. Everything held until now is handled. */
	attach(orchestrator: Orchestrator): void {
		if (this.disposed) return;
		this.resolveReady(orchestrator);
	}

	/** Stops the listener: waiting changes are dropped, no timer is left, later events are ignored. */
	dispose(): void {
		this.disposed = true;
		this.modifications.dispose();
		this.resolveReady(null);
	}

	/** Only markdown notes take part. Folders and other files are ignored. */
	private asNote(file: TAbstractFile): TFile | null {
		return file instanceof TFile && file.extension === "md" ? file : null;
	}

	private async handleCreate(file: TAbstractFile): Promise<void> {
		const note = this.asNote(file);
		if (!note || this.disposed) return;
		await this.forward("create", note.path, (o) => o.syncExternalFileCreation(note));
	}

	private async handleRename(file: TAbstractFile, oldPath: string): Promise<void> {
		const note = this.asNote(file);
		if (!note || this.disposed) return;
		// A change that was waiting under the old path now belongs to the new one.
		if (this.modifications.cancel(oldPath)) {
			this.modifications.schedule(note.path);
		}
		await this.forward(`rename from ${oldPath} to`, note.path, (o) =>
			o.syncExternalFileRename(note, oldPath),
		);
	}

	private handleDelete(file: TAbstractFile): void {
		const note = this.asNote(file);
		if (!note || this.disposed) return;
		// Nothing to sync for a note that is gone.
		this.modifications.cancel(note.path);
		void this.forward("delete", note.path, (o) => o.syncExternalFileDelete(note));
	}

	private scheduleModification(file: TAbstractFile): void {
		const note = this.asNote(file);
		if (!note || this.disposed) return;
		logger.debug(`Detected file modification: ${note.path}`);
		this.modifications.schedule(note.path);
	}

	/** Runs the handler once the orchestrator exists. A failure is logged, never thrown. */
	private async forward(
		what: string,
		path: string,
		handler: (orchestrator: Orchestrator) => Promise<void>,
	): Promise<void> {
		try {
			const orchestrator = await this.ready;
			if (!orchestrator || this.disposed) return;
			logger.debug(`Detected file ${what}: ${path}`);
			await handler(orchestrator);
		} catch (error) {
			logger.error(`Could not sync the ${what} of ${path}:`, error);
		}
	}

	/** One batch of modified notes: each is read and compared with the tree, and the views refresh once. */
	private async applyModifications(paths: string[]): Promise<void> {
		const orchestrator = await this.ready;
		if (!orchestrator || this.disposed) return;
		await orchestrator.batchTreeUpdates(async () => {
			for (const path of paths) {
				// The note may have been deleted or renamed while the change was waiting.
				const file = this.app.vault.getAbstractFileByPath(path);
				if (!(file instanceof TFile) || file.extension !== "md") continue;
				try {
					await orchestrator.syncExternalFileModify(file);
				} catch (error) {
					logger.error(`Could not sync the modification of ${path}:`, error);
				}
			}
		});
	}
}
