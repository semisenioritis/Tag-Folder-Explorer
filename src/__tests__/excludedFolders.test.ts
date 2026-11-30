import { afterEach, describe, expect, it } from "vitest";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { parseExcludedFolders, sameFolderList } from "../utils/excludedFolders";
import { createFakeVault, type FakeNote, type FakeVault } from "./helpers/fakeVault";

// A4-08: the "Folders to skip in tree" setting is one path per line. Reading it is forgiving about
// what people type: any line break, spaces around an entry, slashes at either end, backslashes,
// blank lines and repeated lines. What it matches did not change: an entry excludes the folder
// with that path and everything whose path starts with it (see treeBuild.test.ts).

describe("parseExcludedFolders", () => {
	it("gives nothing for an empty setting", () => {
		expect(parseExcludedFolders("")).toEqual([]);
		expect(parseExcludedFolders("   \n\t\n")).toEqual([]);
	});

	it("reads one path per line, in order", () => {
		expect(parseExcludedFolders("Subject/Maths\nPersonal/Journal")).toEqual([
			"Subject/Maths",
			"Personal/Journal",
		]);
	});

	it.each([
		["LF", "a\nb"],
		["CRLF", "a\r\nb"],
		["a lone CR", "a\rb"],
		["a trailing line break", "a\nb\n"],
		["a trailing CRLF", "a\r\nb\r\n"],
	])("splits on %s", (_name, text) => {
		expect(parseExcludedFolders(text)).toEqual(["a", "b"]);
	});

	it("trims spaces and tabs around an entry, and keeps spaces inside a folder name", () => {
		expect(parseExcludedFolders("  My Folder \t\n\tOther  ")).toEqual(["My Folder", "Other"]);
	});

	it("drops blank lines", () => {
		expect(parseExcludedFolders("a\n\n   \n\nb")).toEqual(["a", "b"]);
	});

	it("strips slashes at both ends, like a path typed from a file manager", () => {
		expect(parseExcludedFolders("/a/\n/b\nc/\n//d//")).toEqual(["a", "b", "c", "d"]);
	});

	it("accepts backslashes, as typed on Windows", () => {
		expect(parseExcludedFolders("Subject\\Maths\n\\Personal\\")).toEqual([
			"Subject/Maths",
			"Personal",
		]);
	});

	it("collapses repeated slashes inside a path", () => {
		expect(parseExcludedFolders("a//b///c")).toEqual(["a/b/c"]);
	});

	it("drops an entry that is only slashes: it would mean the vault root and exclude everything", () => {
		expect(parseExcludedFolders("/\n//\n\\\na")).toEqual(["a"]);
	});

	it("lists a repeated entry once, however it is written", () => {
		expect(parseExcludedFolders("a\n a \n/a/\na\\\nb")).toEqual(["a", "b"]);
	});

	it("keeps upper and lower case apart, as the vault does", () => {
		expect(parseExcludedFolders("Archive\narchive")).toEqual(["Archive", "archive"]);
	});
});

describe("sameFolderList", () => {
	it("is true for the same entries in any order", () => {
		expect(sameFolderList(["a", "b"], ["b", "a"])).toBe(true);
		expect(sameFolderList([], [])).toBe(true);
	});

	it("is false when an entry differs, is missing or is extra", () => {
		expect(sameFolderList(["a"], ["b"])).toBe(false);
		expect(sameFolderList(["a", "b"], ["a"])).toBe(false);
		expect(sameFolderList(["a"], ["a", "b"])).toBe(false);
	});
});

const baseSettings: TagFolderPluginSettings = {
	folderPathsToSkip: "",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

let vault: FakeVault | undefined;

afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

const notes: Record<string, FakeNote> = {
	"Projects/p.md": { frontmatter: { tags: ["a"] } },
	"Excluded/e.md": { frontmatter: { tags: ["secret"] } },
	"Excluded/Deep/d.md": { frontmatter: { tags: ["secret"] } },
	"Archive Old/o.md": { frontmatter: { tags: ["old"] } },
	"root.md": {},
};

async function build(folderPathsToSkip: string) {
	vault = createFakeVault(notes);
	return TreeRoot.create(vault.app, { ...baseSettings, folderPathsToSkip });
}

describe("what the tree skips with a setting as people type it", () => {
	it.each([
		["a plain path", "Excluded"],
		["a leading slash", "/Excluded"],
		["a trailing slash", "Excluded/"],
		["both slashes", "/Excluded/"],
		["a backslash form of a subfolder", "Excluded\\Deep"],
		["spaces around it", "   Excluded   "],
		["Windows line breaks", "Projects2\r\nExcluded\r\n"],
		["blank lines before and after", "\n\nExcluded\n\n"],
	])("%s", async (_name, setting) => {
		const tree = await build(setting);

		expect(tree.getNode("secret")?.getFiles().size ?? 0).toBe(setting.includes("Deep") ? 1 : 0);
		expect(tree.fileLeafRetriever("Excluded/Deep/d.md")).toBeNull();
		expect(tree.fileLeafRetriever("Projects/p.md")).not.toBeNull();
	});

	it("a folder name with a space inside works", async () => {
		const tree = await build("Archive Old");

		expect(tree.fileLeafRetriever("Archive Old/o.md")).toBeNull();
		expect(tree.getNode("old")).toBeNull();
	});

	it("an entry that is only a slash does not skip the whole vault", async () => {
		const tree = await build("/");

		expect(tree.getSkipFolderPath()).toEqual([]);
		expect(tree.getFilePathMap().size).toBe(Object.keys(notes).length);
		expect(tree.getNode("a")).not.toBeNull();
	});

	it("a note in the vault root is never skipped by a folder entry", async () => {
		const tree = await build("Excluded\nProjects");

		expect(tree.fileLeafRetriever("root.md")).not.toBeNull();
	});

	it("isExcludedFolder matches the folder itself and what is inside it, and nothing else (D-53)", async () => {
		const tree = await build("Subject/Maths");

		// the folder itself, so the notes directly in it are skipped
		expect(tree.isExcludedFolder("Subject/Maths")).toBe(true);
		// everything inside it starts with the entry and a slash
		expect(tree.isExcludedFolder("Subject/Maths/Algebra")).toBe(true);
		expect(tree.isExcludedFolder("Subject/Maths/Algebra/Old")).toBe(true);
		// a path that merely starts with the same letters is another folder
		expect(tree.isExcludedFolder("Subject/Maths2")).toBe(false);
		expect(tree.isExcludedFolder("Subject/Mathematics")).toBe(false);
		expect(tree.isExcludedFolder("Subject/Mat")).toBe(false);
		// the parent, a sibling, and the same name somewhere else
		expect(tree.isExcludedFolder("Subject")).toBe(false);
		expect(tree.isExcludedFolder("Subject/Physics")).toBe(false);
		expect(tree.isExcludedFolder("Other/Subject/Maths")).toBe(false);
		// the vault root is never skipped by a folder entry
		expect(tree.isExcludedFolder("/")).toBe(false);
		expect(tree.isExcludedFolder("")).toBe(false);
	});

	it("an entry typed with a trailing slash matches the same folders", async () => {
		const tree = await build("Subject/Maths/");

		expect(tree.isExcludedFolder("Subject/Maths")).toBe(true);
		expect(tree.isExcludedFolder("Subject/Maths/Algebra")).toBe(true);
		expect(tree.isExcludedFolder("Subject/Maths2")).toBe(false);
	});

	it("each of several entries matches by itself", async () => {
		const tree = await build("A/B\nC");

		expect(tree.isExcludedFolder("A/B/x")).toBe(true);
		expect(tree.isExcludedFolder("C")).toBe(true);
		expect(tree.isExcludedFolder("A")).toBe(false);
		expect(tree.isExcludedFolder("A/Bx")).toBe(false);
		expect(tree.isExcludedFolder("Cx")).toBe(false);
	});

	it("a folder that only shares the start of the name keeps its notes in the tree", async () => {
		vault = createFakeVault({
			"Subject/Maths/a.md": { frontmatter: { tags: ["gone"] } },
			"Subject/Maths/Algebra/b.md": { frontmatter: { tags: ["gone"] } },
			"Subject/Maths2/c.md": { frontmatter: { tags: ["kept"] } },
			"Subject/Mathematics/d.md": { frontmatter: { tags: ["kept"] } },
		});
		const tree = await TreeRoot.create(vault.app, {
			...baseSettings,
			folderPathsToSkip: "Subject/Maths",
		});

		expect(tree.fileLeafRetriever("Subject/Maths/a.md")).toBeNull();
		expect(tree.fileLeafRetriever("Subject/Maths/Algebra/b.md")).toBeNull();
		expect(tree.fileLeafRetriever("Subject/Maths2/c.md")).not.toBeNull();
		expect(tree.fileLeafRetriever("Subject/Mathematics/d.md")).not.toBeNull();
		expect(tree.getNode("gone")).toBeNull();
		expect(tree.getNode("kept")?.getFiles().size).toBe(2);
	});
});
