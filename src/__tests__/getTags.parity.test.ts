import { afterEach, describe, expect, it } from "vitest";
import { extractAllTagsFromYaml } from "../fileEditor";
import { FileLeaf } from "../FileLeaf";
import { getTags } from "../types/frontmatter";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// getTags replaced the two readers' own tag parsing in A1-02. The cases below were first run
// against the original readers (written in A1-01) and agreed with getTags everywhere except the
// one intended difference at the end. They now guard the readers against drifting from getTags.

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

	it("keeps the usable tags when a list has non-string members (behavior change in A1-02)", async () => {
		const frontmatter = { tags: ["a", 5, "b"] };
		const { fromLeaf, fromEditor } = await readWithOldReaders(frontmatter);

		// Before A1-02 both readers threw on the number, caught it and reported no tags, so a
		// note with one odd member vanished from every tag folder. Both now use getTags.
		expect(fromLeaf).toEqual(["a", "b"]);
		expect(fromEditor).toEqual(["a", "b"]);
		expect(getTags(frontmatter)).toEqual(["a", "b"]);
	});
});
