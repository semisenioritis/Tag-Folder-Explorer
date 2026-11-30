import { parse as parseYamlText } from "yaml";

// Minimal stand-in for the "obsidian" module, used only by unit tests (see vitest.config.ts).
// The real package ships types only. Add symbols here when a module under test needs them.
// TFile and TFolder are real classes because the plugin code uses `instanceof` on them.

export class TAbstractFile {
	path = "";
	name = "";
	parent: TFolder | null = null;
}

export class TFile extends TAbstractFile {
	basename = "";
	extension = "";
	stat = { ctime: 0, mtime: 0, size: 0 };
}

export class TFolder extends TAbstractFile {
	children: TAbstractFile[] = [];

	isRoot(): boolean {
		return this.path === "/";
	}
}

export class FileSystemAdapter {
	getBasePath(): string {
		return "";
	}
}

export class App {}

export class Notice {
	/** Every message shown since the last `Notice.reset()`. Tests read this. */
	static shown: string[] = [];
	static reset(): void {
		Notice.shown = [];
	}
	constructor(public message: string) {
		Notice.shown.push(message);
	}
}

export class Modal {}

export class ItemView {
	app: unknown;
	leaf: unknown;
	contentEl: unknown = {};
	constructor(leaf: { app?: unknown }) {
		this.leaf = leaf;
		this.app = leaf.app;
	}
	getState(): Record<string, unknown> {
		return {};
	}
	setState(_state: unknown, _result: unknown): Promise<void> {
		return Promise.resolve();
	}
	registerEvent(_ref: unknown): void {}
}
/** Records what the plugin registers, so tests can call the commands and the ribbon callback. */
export class Plugin {
	app: unknown;
	commands: Array<{ id: string; name: string; callback?: () => unknown }> = [];
	ribbon: Array<{ icon: string; title: string; callback: () => unknown }> = [];
	data: unknown = null;
	constructor(app?: unknown) {
		this.app = app;
	}
	addCommand(command: { id: string; name: string; callback?: () => unknown }): unknown {
		this.commands.push(command);
		return command;
	}
	addRibbonIcon(icon: string, title: string, callback: () => unknown): unknown {
		this.ribbon.push({ icon, title, callback });
		return {};
	}
	registerView(): void {}
	addSettingTab(): void {}
	registerEvent(): void {}
	loadData(): Promise<unknown> {
		return Promise.resolve(this.data);
	}
	saveData(data: unknown): Promise<void> {
		this.data = data;
		return Promise.resolve();
	}
}

export class PluginSettingTab {}

export class Setting {}

export function normalizePath(path: string): string {
	return (
		path
			.replace(/\\/g, "/")
			.replace(/\/+/g, "/")
			.replace(/^\/|\/$/g, "") || "/"
	);
}

export function getFrontMatterInfo(content: string): {
	exists: boolean;
	frontmatter: string;
	contentStart: number;
} {
	const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);
	if (!match) return { exists: false, frontmatter: "", contentStart: 0 };
	return { exists: true, frontmatter: match[1] ?? "", contentStart: match[0].length };
}

export function parseYaml(yaml: string): unknown {
	// A real YAML parser, so the fresh-read path is tested on real block YAML. Obsidian's own
	// parseYaml is a different library: compare the two once by hand (manual checklist).
	return parseYamlText(yaml);
}
