import { describe, expect, it, vi } from "vitest";
import { createNewFile } from "../fileEditor";

// fileEditor.createNewFile no longer changes the name it is given: an unsafe name is refused, so it
// can never reach Obsidian. A name that is already taken gets a number.

function setup(existing: string[] = []) {
	const create = vi.fn(async (path: string) => ({ path }));
	const app = {
		vault: {
			adapter: { exists: async (path: string) => existing.includes(path) },
			create,
		},
	};
	return { app: app as never, create };
}

describe("createNewFile: path and numbering", () => {
	it("creates at the vault root when no folder is given", async () => {
		const { app, create } = setup();
		const result = await createNewFile(app, "", "Note");
		expect(result.success).toBe(true);
		expect(create).toHaveBeenCalledWith("Note.md", "");
	});

	it("creates inside the given folder", async () => {
		const { app, create } = setup();
		await createNewFile(app, "Dir/Sub", "Note");
		expect(create).toHaveBeenCalledWith("Dir/Sub/Note.md", "");
	});

	it("uses 'Untitled' when no name is given", async () => {
		const { app, create } = setup();
		await createNewFile(app, "");
		expect(create).toHaveBeenCalledWith("Untitled.md", "");
	});

	it("adds a number when the name is taken: 'Note 1', then 'Note 2'", async () => {
		const first = setup(["Note.md"]);
		await createNewFile(first.app, "", "Note");
		expect(first.create).toHaveBeenCalledWith("Note 1.md", "");

		const second = setup(["Dir/Note.md", "Dir/Note 1.md"]);
		await createNewFile(second.app, "Dir", "Note");
		expect(second.create).toHaveBeenCalledWith("Dir/Note 2.md", "");
	});
});

describe("createNewFile: the name is checked, not changed", () => {
	it("uses a name exactly as given when it is safe", async () => {
		const { app, create } = setup();
		await createNewFile(app, "", "Résumé (v2) 日本語");
		expect(create).toHaveBeenCalledWith("Résumé (v2) 日本語.md", "");
	});

	it("trims the whitespace around the name", async () => {
		const { app, create } = setup();
		await createNewFile(app, "", "  padded  ");
		expect(create).toHaveBeenCalledWith("padded.md", "");
	});

	it.each(["a?b", "???", "x/y", "a:b", 'a"b', "a*b", "a<b", "a>b", "a|b", "a#b", "a^b", "a[b", "a]b", "a\\b", "", "   "])(
		"refuses %j and creates nothing",
		async (name) => {
			const { app, create } = setup();
			const result = await createNewFile(app, "", name);
			expect(result).toEqual({ success: false, file: null });
			expect(create).not.toHaveBeenCalled();
		},
	);

	it("reports failure when Obsidian cannot create the note", async () => {
		const { app, create } = setup();
		create.mockRejectedValueOnce(new Error("EACCES"));
		const result = await createNewFile(app, "", "Note");
		expect(result).toEqual({ success: false, file: null });
	});
});
