import { afterEach, describe, expect, it } from "vitest";
import {
	addTagToFileYaml,
	normalizeFrontmatter,
	removeTagFromFileYaml,
	replaceTagInFileYaml,
} from "../fileEditor";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// Characterization tests for the note YAML tag editors. They record what the code does, including
// quirks, and were first run against the code before A1-02 typed the callbacks, so they prove
// that typing changed nothing observable. `undefined` in an expected frontmatter means "no tags key".

let vault: FakeVault | undefined;

afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

type Edit = (
	app: FakeVault["app"],
	file: FakeVault["files"] extends Map<string, infer F> ? F : never,
) => Promise<boolean>;

async function run(frontmatter: Record<string, unknown>, edit: Edit) {
	vault = createFakeVault({ "note.md": { frontmatter } });
	const file = vault.files.get("note.md")!;
	const result = await edit(vault.app, file);
	return { result, fm: vault.frontmatter.get("note.md")! };
}

describe("addTagToFileYaml", () => {
	it.each([
		["no tags key", {}, ["x/y"]],
		["empty list", { tags: [] }, ["x/y"]],
		["a list", { tags: ["a"] }, ["a", "x/y"]],
		["a scalar string becomes a list", { tags: "a" }, ["a", "x/y"]],
		["tag already there", { tags: ["x/y"] }, ["x/y"]],
		["tag already there with a leading #", { tags: ["#x/y"] }, ["#x/y"]],
	])("%s", async (_name, frontmatter, expected) => {
		const { result, fm } = await run(frontmatter, (app, file) =>
			addTagToFileYaml(app, file, "x/y"),
		);
		expect(result).toBe(true);
		expect(fm.tags).toEqual(expected);
	});

	it("strips a leading # from the tag it adds", async () => {
		const { fm } = await run({ tags: ["a"] }, (app, file) => addTagToFileYaml(app, file, "#x"));
		expect(fm.tags).toEqual(["a", "x"]);
	});

	it("refuses an invalid tag and leaves the note alone", async () => {
		const { result, fm } = await run({ tags: ["a"] }, (app, file) =>
			addTagToFileYaml(app, file, "not valid!"),
		);
		expect(result).toBe(false);
		expect(fm.tags).toEqual(["a"]);
	});
});

// Behavior change in A1-02: a non-string member inside `tags` (for example a bare number in YAML)
// used to make add, replace and normalize throw, so the operation failed and returned false. It is
// now kept as it is and the edit goes ahead.
describe("non-string members inside tags", () => {
	it("addTagToFileYaml still adds the tag and keeps the odd member", async () => {
		const { result, fm } = await run({ tags: ["a", 5] }, (app, file) =>
			addTagToFileYaml(app, file, "x"),
		);
		expect(result).toBe(true);
		expect(fm.tags).toEqual(["a", 5, "x"]);
	});

	it("replaceTagInFileYaml still replaces and keeps the odd member", async () => {
		const { result, fm } = await run({ tags: ["a", 5] }, (app, file) =>
			replaceTagInFileYaml(app, file, "a", "c"),
		);
		expect(result).toBe(true);
		expect(fm.tags).toEqual(["c", 5]);
	});
});

describe("removeTagFromFileYaml", () => {
	it.each([
		["one of two", { tags: ["a", "b"] }, ["b"]],
		["the last one deletes the key", { tags: ["a"] }, undefined],
		["a scalar match deletes the key", { tags: "a" }, undefined],
		["a scalar without a match becomes a list", { tags: "b" }, ["b"]],
		["a leading # still matches", { tags: ["#a", "b"] }, ["b"]],
		["tag not present", { tags: ["b"] }, ["b"]],
		["no tags key", {}, undefined],
	])("%s", async (_name, frontmatter, expected) => {
		const { result, fm } = await run(frontmatter, (app, file) =>
			removeTagFromFileYaml(app, file, "a"),
		);
		expect(result).toBe(true);
		expect(fm.tags).toEqual(expected);
	});

	it("treats the empty tag as a no-op success", async () => {
		const { result, fm } = await run({ tags: ["a"] }, (app, file) =>
			removeTagFromFileYaml(app, file, ""),
		);
		expect(result).toBe(true);
		expect(fm.tags).toEqual(["a"]);
	});
});

describe("replaceTagInFileYaml", () => {
	it.each([
		["a list", { tags: ["a", "b"] }, ["c", "b"]],
		["a leading # on the old tag", { tags: ["#a", "b"] }, ["c", "b"]],
		["a scalar becomes a list", { tags: "a" }, ["c"]],
		["old tag not present", { tags: ["b"] }, ["b"]],
		["no tags key", {}, undefined],
	])("%s", async (_name, frontmatter, expected) => {
		const { result, fm } = await run(frontmatter, (app, file) =>
			replaceTagInFileYaml(app, file, "a", "c"),
		);
		expect(result).toBe(true);
		expect(fm.tags).toEqual(expected);
	});
});

describe("normalizeFrontmatter", () => {
	it.each([
		["removes # and duplicates", { tags: ["#a", "a", "b"] }, ["a", "b"]],
		["a scalar becomes a list", { tags: "#a" }, ["a"]],
		["already clean", { tags: ["a", "b"] }, ["a", "b"]],
		["no tags key", {}, undefined],
	])("%s", async (_name, frontmatter, expected) => {
		const { result, fm } = await run(frontmatter, (app, file) =>
			normalizeFrontmatter(app, file),
		);
		expect(result).toBe(true);
		expect(fm.tags).toEqual(expected);
	});
});
