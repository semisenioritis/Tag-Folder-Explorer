import { afterEach, describe, expect, it } from "vitest";
import { extractAllTagsFromYaml } from "../fileEditor";
import { FileLeaf } from "../FileLeaf";
import { getTags } from "../types/frontmatter";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// getTags replaces two existing readers in A1-02. These tests run the real readers and getTags on
// the same frontmatter, so the swap is proven neutral where the readers agree and the one
// intended difference is recorded.

let vault: FakeVault | undefined;

afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

async function readWithOldReaders(frontmatter: Record<string, unknown>) {
	vault = createFakeVault({ "note.md": { frontmatter } });
	const file = vault.files.get("note.md")!;
	const leaf = new FileLeaf("note", "note.md", vault.app);
	return {
		fromLeaf: await leaf.retrieveAllTagPaths(),
		fromEditor: await extractAllTagsFromYaml(vault.app, file),
	};
}

describe("getTags matches the readers it replaces", () => {
	const agreeing: [string, Record<string, unknown>][] = [
		["a list", { tags: ["a", "b/c"] }],
		["a single string", { tags: "a/b" }],
		["a leading #", { tags: ["#a", "b"] }],
		["a single # string", { tags: "#a/b" }],
		["a doubled #", { tags: ["##a"] }],
		["an empty list", { tags: [] }],
		["an empty string", { tags: "" }],
		["no tags property", { title: "x" }],
		["an empty string inside a list", { tags: ["", "a"] }],
		["a comma separated string", { tags: "a, b" }],
	];

	it.each(agreeing)("%s", async (_name, frontmatter) => {
		const { fromLeaf, fromEditor } = await readWithOldReaders(frontmatter);
		expect(getTags(frontmatter)).toEqual(fromLeaf);
		expect(getTags(frontmatter)).toEqual(fromEditor);
	});

	it("differs only for non-string list members (intended)", async () => {
		const frontmatter = { tags: ["a", 5, "b"] };
		const { fromLeaf, fromEditor } = await readWithOldReaders(frontmatter);

		// Current behavior: the old readers throw on the number, catch it, and report no tags,
		// so a note with one odd member vanishes from every tag folder.
		expect(fromLeaf).toEqual([]);
		expect(fromEditor).toEqual([]);
		// getTags keeps the usable tags. Reported as a behavior change in A1-02.
		expect(getTags(frontmatter)).toEqual(["a", "b"]);
	});
});
