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
	constructor(public message: string) {}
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
export class Plugin {}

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

export function parseYaml(_yaml: string): unknown {
	// Not needed yet. A real YAML reader is added here when A4-02 tests the fresh-read path.
	throw new Error("parseYaml is not implemented in the test mock");
}
