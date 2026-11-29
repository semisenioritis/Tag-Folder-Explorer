import { describe, expect, it, vi } from "vitest";
import { checkIfTagIsValid, createNewFile, renameFile } from "../fileEditor";

// A2-02 characterization tests. They were run against the code before the regex literals were
// rewritten, so they prove the rewrite changed no observable result.

describe("checkIfTagIsValid", () => {
	const cases: [string, boolean][] = [
		["a", true],
		["a/b", true],
		["#a/b/c", true],
		["Work_2026-q1/Sub-Topic", true],
		["a-b_c", true],
		["", false],
		["#", false],
		["   ", false],
		["a b", false],
		["a//b", false],
		["/a", false],
		["a/", false],
		["a.b", false],
		["a\\b", false],
		["a:b", false],
		["a?b", false],
		["a[b]", false],
		["é", false],
		["日本語", false],
		["##a", false],
	];
	it.each(cases)("%j -> %s", (tag, expected) => {
		expect(checkIfTagIsValid(tag)).toBe(expected);
	});
});

// The characters the filename sanitiser removes: [ ] # ^ | \ / : ?
const FORBIDDEN = "[]#^|\\/:?";

describe("file name sanitiser regex", () => {
	const OLD = /[\[\]#^|\\\/:\?]/g;
	const NEW = /[[\]#^|\\/:?]/g;

	it("matches exactly the same characters for every code unit below 0x250", () => {
		for (let code = 0; code < 0x250; code++) {
			const ch = String.fromCharCode(code);
			expect(ch.replace(NEW, ""), `code ${code}`).toBe(ch.replace(OLD, ""));
		}
	});

	it("removes every forbidden character and nothing else", () => {
		for (const ch of FORBIDDEN) {
			expect(`a${ch}b`.replace(NEW, "")).toBe("ab");
		}
		expect("My Note (v2) - final.draft".replace(NEW, "")).toBe("My Note (v2) - final.draft");
	});
});

describe("createNewFile sanitises the name", () => {
	function fakeApp(existing: string[] = []) {
		const create = vi.fn(async (path: string) => ({ path }));
		const app = {
			vault: {
				adapter: { exists: async (p: string) => existing.includes(p) },
				create,
			},
		};
		return { app: app as never, create };
	}

	it("strips forbidden characters and trims", async () => {
		const { app, create } = fakeApp();
		const r = await createNewFile(app, "", `  a${FORBIDDEN}b  `);
		expect(r.success).toBe(true);
		expect(create).toHaveBeenCalledWith("ab.md", "");
	});

	it("keeps the folder path and picks a free name", async () => {
		const { app, create } = fakeApp(["Dir/Note.md"]);
		await createNewFile(app, "Dir", "No/te".replace("/", ""));
		expect(create).toHaveBeenCalledWith("Dir/Note 1.md", "");
	});
});

describe("renameFile sanitises the name", () => {
	it("strips forbidden characters before renaming", async () => {
		const renameFileSpy = vi.fn(async () => undefined);
		const file = { extension: "md", parent: { path: "Dir/" } };
		const app = {
			vault: { getAbstractFileByPath: () => null },
			fileManager: { renameFile: renameFileSpy },
		};
		const r = await renameFile(app as never, file as never, `x${FORBIDDEN}y `);
		expect(r.success).toBe(true);
		expect(renameFileSpy).toHaveBeenCalledWith(file, "Dir/xy.md");
	});
});
