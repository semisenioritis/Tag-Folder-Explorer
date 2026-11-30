import { App, PluginSettingTab, Setting } from "obsidian";
import type TagFolderPlugin from "./main";

export interface TagFolderPluginSettings {
	folderPathsToSkip: string;
	showObsMetaData: boolean;
	fieldsToSkip: string;
	debugLogging: boolean;
}

export const DEFAULT_SETTINGS: TagFolderPluginSettings = {
	folderPathsToSkip: "",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

/**
 * Builds a valid settings object from whatever `loadData()` returned. A missing field, or a field
 * of the wrong type, gets its default. Unknown fields are dropped. The result is always a new
 * object, so the shared `DEFAULT_SETTINGS` is never mutated.
 */
export function normalizeSettings(raw: unknown): TagFolderPluginSettings {
	const data: Record<string, unknown> =
		typeof raw === "object" && raw !== null && !Array.isArray(raw)
			? (raw as Record<string, unknown>)
			: {};
	const text = (key: "folderPathsToSkip" | "fieldsToSkip"): string => {
		const value = data[key];
		return typeof value === "string" ? value : DEFAULT_SETTINGS[key];
	};
	const flag = (key: "showObsMetaData" | "debugLogging"): boolean => {
		const value = data[key];
		return typeof value === "boolean" ? value : DEFAULT_SETTINGS[key];
	};
	return {
		folderPathsToSkip: text("folderPathsToSkip"),
		fieldsToSkip: text("fieldsToSkip"),
		showObsMetaData: flag("showObsMetaData"),
		debugLogging: flag("debugLogging"),
	};
}
export class TagFolderSettingTab extends PluginSettingTab {
	plugin: TagFolderPlugin;

	constructor(app: App, plugin: TagFolderPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;

		containerEl.empty();

		const setting = new Setting(containerEl)
			.setName("Folders to skip in tree")
			.addTextArea((text) =>
				text
					.setPlaceholder("Folder paths")
					.then((t) => {
						const control = t.inputEl.closest(".setting-item-control");
						if (control?.instanceOf(HTMLElement)) {
							control.addClass("setting-item-control-wide");
						}
						t.inputEl.addClass("setting-item-data-contents");
					})
					.setValue(this.plugin.settings.folderPathsToSkip)
					.onChange(async (value) => {
						this.plugin.settings.folderPathsToSkip = value;
						await this.plugin.saveSettings();
					}),
			);

		setting.descEl.empty();

		const skip_folder_lines = [
			"These are physical folders in your vault that you don't want to be indexed and included in the Tag-tree.",
			"",
			"Enter each folder path on a new line",
			"",
			"For e.g:",
			"Subject/Maths",
			"Personal/Journal",
		];

		skip_folder_lines.forEach((line) => {
			if (line === "") {
				setting.descEl.createEl("br");
			} else {
				setting.descEl.createDiv({ text: line });
			}
		});

		new Setting(containerEl)
			.setName("Show metadata created by Obsidian")
			.setDesc("Toggle to show or hide Obsidian-created metadata")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.showObsMetaData).onChange(async (value) => {
					this.plugin.settings.showObsMetaData = value;
					await this.plugin.saveSettings();
				}),
			);

		const fieldsToSkip = new Setting(containerEl)
			.setName("Metadata fields to skip while rendering sidebar")
			.addTextArea((text) =>
				text
					.setPlaceholder("Metadata fields")
					.then((t) => {
						const control = t.inputEl.closest(".setting-item-control");
						if (control?.instanceOf(HTMLElement)) {
							control.addClass("setting-item-control-wide");
						}
						t.inputEl.addClass("setting-item-data-contents");
					})
					.setValue(this.plugin.settings.fieldsToSkip)
					.onChange(async (value) => {
						this.plugin.settings.fieldsToSkip = value;
						await this.plugin.saveSettings();
					}),
			);

		fieldsToSkip.descEl.empty();

		const field_to_skip_lines = [
			"These are metadata fields in your files that you dont want to render in the Metadata Sidebar.",
			"",
			"Enter each metadata field on a new line",
			"",
			"For e.g:",
			"tags",
			"assigned",
			"category",
		];

		field_to_skip_lines.forEach((line) => {
			if (line === "") {
				fieldsToSkip.descEl.createEl("br");
			} else {
				fieldsToSkip.descEl.createDiv({ text: line });
			}
		});

		new Setting(containerEl)
			.setName("Enable debug logging")
			.setDesc(
				"Write diagnostic messages to the developer console. Leave this off unless you are troubleshooting.",
			)
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.debugLogging).onChange(async (value) => {
					this.plugin.settings.debugLogging = value;
					await this.plugin.saveSettings();
				}),
			);
	}
}
