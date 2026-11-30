import { afterEach, describe, expect, it } from "vitest";
import * as fileEditor from "../fileEditor";
import { shiftTagsFromBodyToMetadata } from "../fileEditor";
import { extractBodyTags } from "../utils/bodyTags";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// A4-09: the command "Pull all tags from body into metadata". It copies the tags written in the
// body into the `tags` property. It reads the note once and never writes the body.

let vault: FakeVault | undefined;
afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

function setup(frontmatter: Record<string, unknown>, content: string) {
	vault = createFakeVault({ "note.md": { frontmatter, content } });
	return { v: vault, file: vault.files.get("note.md")! };
}

/** The body of the note as it is on disk (everything after the properties block). */
function bodyOnDisk(v: FakeVault): string {
	const text = v.diskText("note.md");
	return text.startsWith("---\n") ? text.slice(text.indexOf("\n---\n", 3) + 5) : text;
}

describe("extractBodyTags", () => {
	it("finds tags at the start of a line and after a space, once each, in order", () => {
		expect(extractBodyTags("#a text #b/c more #a\n#d")).toEqual(["a", "b/c", "d"]);
	});

	it("skips fenced code blocks (backticks and tildes), including longer fences", () => {
		const text =
			"#before\n```\n#in-code\n```\n~~~js\n#in-tilde\n~~~\n````\n```\n#nested\n````\n#after";
		expect(extractBodyTags(text)).toEqual(["before", "after"]);
	});

	it("skips inline code", () => {
		expect(extractBodyTags("a `#code` b ``#also `x` code`` #real")).toEqual(["real"]);
	});

	it("does not treat headings as tags", () => {
		expect(extractBodyTags("# Heading\n## Another\n###### Six\n#tag")).toEqual(["tag"]);
	});

	it("ignores a # inside a word, a link or a url", () => {
		expect(extractBodyTags("a#b [x](#anchor) http://site.com/page#top")).toEqual([]);
	});

	it("ignores numbers such as #123", () => {
		expect(extractBodyTags("#123 #1/2 #v2")).toEqual(["v2"]);
	});

	it("stops a tag at punctuation", () => {
		expect(extractBodyTags("see #tag, #other. and #last!")).toEqual(["tag", "other", "last"]);
	});

	it("gives nothing for text without tags", () => {
		expect(extractBodyTags("just text")).toEqual([]);
		expect(extractBodyTags("")).toEqual([]);
	});
});

describe("shiftTagsFromBodyToMetadata", () => {
	it("adds body tags to the tags property and keeps the existing ones first", async () => {
		const { v, file } = setup({ tags: ["a"] }, "text #b and #c/d");
		expect(await shiftTagsFromBodyToMetadata(v.app, file)).toBe(true);
		expect(v.frontmatter.get("note.md")!.tags).toEqual(["a", "b", "c/d"]);
	});

	it("creates the tags property when the note has none", async () => {
		const { v, file } = setup({}, "#x");
		expect(await shiftTagsFromBodyToMetadata(v.app, file)).toBe(true);
		expect(v.frontmatter.get("note.md")!.tags).toEqual(["x"]);
	});

	it("does not add a tag that is already there, with or without #", async () => {
		const { v, file } = setup({ tags: ["#a", "b"] }, "#a #b #c");
		await shiftTagsFromBodyToMetadata(v.app, file);
		expect(v.frontmatter.get("note.md")!.tags).toEqual(["#a", "b", "c"]);
	});

	it("ignores tags inside code, headings and the properties block", async () => {
		const { v, file } = setup(
			{ tags: ["a"], other: "#not-a-tag" },
			"# Title\n`#inline`\n```\n#fenced\n```\n#real",
		);
		await shiftTagsFromBodyToMetadata(v.app, file);
		expect(v.frontmatter.get("note.md")!.tags).toEqual(["a", "real"]);
	});

	it("skips a tag the plugin cannot use and still adds the others", async () => {
		const { v, file } = setup({}, "#good #café #also-good");
		expect(await shiftTagsFromBodyToMetadata(v.app, file)).toBe(true);
		expect(v.frontmatter.get("note.md")!.tags).toEqual(["good", "also-good"]);
	});

	it("never changes the body, byte for byte", async () => {
		const body = "# Title\r\n\r\n#a  text\t#b\n```\n#c\n```\n\n\n  trailing  ";
		const { v, file } = setup({ tags: ["z"] }, body);
		await shiftTagsFromBodyToMetadata(v.app, file);
		expect(bodyOnDisk(v)).toBe(body);
	});

	it("writes nothing the second time, and nothing when there is nothing to add", async () => {
		const { v, file } = setup({}, "#a");
		await shiftTagsFromBodyToMetadata(v.app, file);
		expect(v.processFrontMatterCalls).toHaveLength(1);
		await shiftTagsFromBodyToMetadata(v.app, file);
		expect(v.processFrontMatterCalls).toHaveLength(1);
		expect(v.frontmatter.get("note.md")!.tags).toEqual(["a"]);

		const none = setup({ tags: ["a"] }, "no tags here");
		expect(await shiftTagsFromBodyToMetadata(none.v.app, none.file)).toBe(true);
		expect(none.v.processFrontMatterCalls).toHaveLength(0);
	});

	it("reads the note itself, not the metadata cache, so a stale cache cannot matter", async () => {
		const { v, file } = setup({}, "#fresh");
		v.staleCache();
		v.setRawText("note.md", "---\ntags: [old]\n---\n#fresh #newer");
		await shiftTagsFromBodyToMetadata(v.app, file);
		expect(v.readCalls).toContain("note.md");
		expect(v.frontmatter.get("note.md")!.tags).toEqual(["fresh", "newer"]);
	});

	it("returns false when the note cannot be read", async () => {
		const { v, file } = setup({}, "#a");
		v.app.vault.read = () => Promise.reject(new Error("disk"));
		expect(await shiftTagsFromBodyToMetadata(v.app, file)).toBe(false);
	});
});

describe("body tag code that was removed", () => {
	it("no function slices the note text with cached offsets", () => {
		const names = [
			"extractAllTagsFromFileBody",
			"removeTagFromFileBody",
			"removeTagFromFile",
			"replaceTagInFileBody",
			"replaceTagInFile",
			"convertBodyTagsToYaml",
			"readAllTagsFromFile",
			"hasTag",
			"hasTagAnywhere",
		];
		for (const name of names) {
			expect(name in fileEditor, name).toBe(false);
		}
	});
});
