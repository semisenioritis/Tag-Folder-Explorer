import { describe, expect, it, vi } from "vitest";
import { renameFile } from "../fileEditor";

// fileEditor.renameFile builds the new path from the note's parent folder. Obsidian's folder paths
// have no trailing slash, and the vault root is "/". It also no longer changes the name it is
// given: an unsafe name is refused, so it can never reach Obsidian (a "/" would move the note).

function setup(options: { parentPath: string | null; existing?: string[]; name?: string }) {
	const file = {
		extension: "md",
		parent: options.parentPath === null ? null : { path: options.parentPath },
		name: options.name ?? "old.md",
	};
	const others = new Set(options.existing ?? []);
	const renameSpy = vi.fn(async (_file: unknown, _path: string) => undefined);
	const app = {
		vault: {
			getAbstractFileByPath: (path: string) => (others.has(path) ? { path } : null),
		},
		fileManager: { renameFile: renameSpy },
	};
	return { file, app: app as never, renameSpy };
}

describe("renameFile: new path", () => {
	it("a note at the vault root (parent path '/') stays at the root", async () => {
		const { file, app, renameSpy } = setup({ parentPath: "/" });
		const result = await renameFile(app, file as never, "new");
		expect(result.success).toBe(true);
		expect(renameSpy).toHaveBeenCalledWith(file, "new.md");
	});

	it("a note in a folder keeps its folder: the path has a slash between folder and name", async () => {
		const { file, app, renameSpy } = setup({ parentPath: "test" });
		await renameFile(app, file as never, "new");
		expect(renameSpy).toHaveBeenCalledWith(file, "test/new.md");
	});

	it("a note in a nested folder keeps its folder", async () => {
		const { file, app, renameSpy } = setup({ parentPath: "a/b" });
		await renameFile(app, file as never, "new");
		expect(renameSpy).toHaveBeenCalledWith(file, "a/b/new.md");
	});

	it("a note with no parent folder is treated as being at the root", async () => {
		const { file, app, renameSpy } = setup({ parentPath: null });
		await renameFile(app, file as never, "new");
		expect(renameSpy).toHaveBeenCalledWith(file, "new.md");
	});

	it("keeps the file extension", async () => {
		const { file, app, renameSpy } = setup({ parentPath: "test" });
		(file as { extension: string }).extension = "txt";
		await renameFile(app, file as never, "new");
		expect(renameSpy).toHaveBeenCalledWith(file, "test/new.txt");
	});
});

describe("renameFile: name conflicts", () => {
	it("adds a number in a folder: 'new 1', then 'new 2'", async () => {
		const first = setup({ parentPath: "test", existing: ["test/new.md"] });
		await renameFile(first.app, first.file as never, "new");
		expect(first.renameSpy).toHaveBeenCalledWith(first.file, "test/new 1.md");

		const second = setup({ parentPath: "test", existing: ["test/new.md", "test/new 1.md"] });
		await renameFile(second.app, second.file as never, "new");
		expect(second.renameSpy).toHaveBeenCalledWith(second.file, "test/new 2.md");
	});

	it("adds a number at the root too", async () => {
		const { file, app, renameSpy } = setup({ parentPath: "/", existing: ["new.md"] });
		await renameFile(app, file as never, "new");
		expect(renameSpy).toHaveBeenCalledWith(file, "new 1.md");
	});

	it("a note renamed to its own current name keeps it, with no number", async () => {
		const { file, app, renameSpy } = setup({ parentPath: "test" });
		const selfPath = "test/same.md";
		// the note itself is what getAbstractFileByPath finds at that path
		(app as { vault: { getAbstractFileByPath: (p: string) => unknown } }).vault.getAbstractFileByPath = (
			path: string,
		) => (path === selfPath ? file : null);
		await renameFile(app, file as never, "same");
		expect(renameSpy).toHaveBeenCalledWith(file, selfPath);
	});
});

describe("renameFile: the name is checked, not changed", () => {
	it("uses a name with characters that were never removed, exactly as given", async () => {
		const { file, app, renameSpy } = setup({ parentPath: "test" });
		await renameFile(app, file as never, "Résumé (v2) 日本語");
		expect(renameSpy).toHaveBeenCalledWith(file, "test/Résumé (v2) 日本語.md");
	});

	it("trims the whitespace around the name", async () => {
		const { file, app, renameSpy } = setup({ parentPath: "test" });
		await renameFile(app, file as never, "  padded  ");
		expect(renameSpy).toHaveBeenCalledWith(file, "test/padded.md");
	});

	it.each(["a?b", "???", "x/y", "a:b", 'a"b', "a*b", "a<b", "a>b", "a|b", "a#b", "a^b", "a[b", "a]b", "a\\b", "", "   "])(
		"refuses %j and does not touch the note",
		async (name) => {
			const { file, app, renameSpy } = setup({ parentPath: "test" });
			const result = await renameFile(app, file as never, name);
			expect(result.success).toBe(false);
			expect(renameSpy).not.toHaveBeenCalled();
		},
	);

	it("reports failure when Obsidian refuses the rename", async () => {
		const { file, app, renameSpy } = setup({ parentPath: "test" });
		renameSpy.mockRejectedValueOnce(new Error("EBUSY"));
		const result = await renameFile(app, file as never, "new");
		expect(result.success).toBe(false);
	});
});
