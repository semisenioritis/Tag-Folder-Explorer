import { describe, expect, it } from "vitest";
import { checkIfTagIsValid } from "../fileEditor";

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

// The A2-02 tests for the file name sanitiser (the regex, createNewFile and renameFile) were removed
// on purpose. Names are now checked, never changed (D-38 renaming, D-39 creating), so there is no
// sanitiser left to test. renameFile also used a parent path of "Dir/", which Obsidian never returns
// (a folder path has no trailing slash), and that hid a bug in how the new path was built. The new
// behavior is tested in renameFile.test.ts, createNewFile.test.ts and nameValidation.test.ts.
