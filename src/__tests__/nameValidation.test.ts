import { describe, expect, it } from "vitest";
import { checkIfTagIsValid } from "../fileEditor";
import {
	checkFileName,
	checkFolderName,
	FORBIDDEN_FILE_NAME_CHARACTERS,
	InvalidNameError,
} from "../utils/nameValidation";

// A name the user types for a rename is checked, never silently changed. A name that is not safe
// is rejected with a message that lists the problem characters.

const FILE_MESSAGE = 'These characters are not allowed in names: \\ / : * ? " < > | # ^ [ ]';

describe("checkFileName", () => {
	const accepted = [
		"note",
		"My note",
		"Résumé 2026",
		"日本語のノート",
		"emoji 🏠 note",
		"a.b",
		"a-b_c",
		"report (v2)",
		"it's",
		"a&b, c; d = e + f % g @ h ! i ~ j $ k",
		"{braces}",
	];
	it.each(accepted)("accepts %j", (name) => {
		expect(checkFileName(name)).toEqual({ valid: true, name });
	});

	it("trims the whitespace around a name and returns the trimmed name", () => {
		expect(checkFileName("  My note \t")).toEqual({ valid: true, name: "My note" });
	});

	it("lists every forbidden character", () => {
		expect(FORBIDDEN_FILE_NAME_CHARACTERS).toEqual([
			"\\",
			"/",
			":",
			"*",
			"?",
			'"',
			"<",
			">",
			"|",
			"#",
			"^",
			"[",
			"]",
		]);
	});

	it.each(FORBIDDEN_FILE_NAME_CHARACTERS.map((c) => [c]))(
		"rejects a name containing %s, with the full list in the message",
		(character) => {
			expect(checkFileName(`a${character}b`)).toEqual({ valid: false, message: FILE_MESSAGE });
		},
	);

	it("rejects a name made only of forbidden characters, such as ???", () => {
		expect(checkFileName("???")).toEqual({ valid: false, message: FILE_MESSAGE });
	});

	it("rejects an empty name and a name of only spaces", () => {
		expect(checkFileName("")).toEqual({ valid: false, message: "The name cannot be empty." });
		expect(checkFileName("   \t ")).toEqual({
			valid: false,
			message: "The name cannot be empty.",
		});
	});

	it("rejects a slash, which would move the note into another folder", () => {
		expect(checkFileName("other/name").valid).toBe(false);
	});
});

const FOLDER_RULE =
	'Folder names can only use the letters A to Z, numbers, "_" and "-". Spaces are turned into "_".';

describe("checkFolderName", () => {
	it.each(["work", "a_b-1", "A1", "x", "Project_2026-Q1", "_", "-"])("accepts %j", (name) => {
		expect(checkFolderName(name)).toEqual({ valid: true, name });
	});

	it("trims the whitespace around a name", () => {
		expect(checkFolderName("  work ")).toEqual({ valid: true, name: "work" });
	});

	it.each(["", " ", "   ", "\t", " \t ", "\u00a0\u00a0", "\u2003"])(
		"treats %j as empty, never as a row of underscores",
		(name) => {
			expect(checkFolderName(name)).toEqual({
				valid: false,
				message: "The name cannot be empty.",
			});
		},
	);

	describe("spaces become underscores", () => {
		const cases: [string, string][] = [
			["my folder", "my_folder"],
			["a b c", "a_b_c"],
			["Project 2026-Q1", "Project_2026-Q1"],
			// a run of spaces becomes one underscore
			["a  b", "a_b"],
			["a   b", "a_b"],
			["a          b", "a_b"],
			// a run of mixed whitespace is one underscore too
			["a \t b", "a_b"],
			["a\u00a0 \u2003b", "a_b"],
			// each run is merged on its own
			["my  big   folder", "my_big_folder"],
			// whitespace around the name is trimmed first, so it never becomes underscores
			["  my folder  ", "my_folder"],
			[" work", "work"],
			["work ", "work"],
			// other whitespace characters count as spaces: a tab, a non-breaking space, an em space
			["my\tfolder", "my_folder"],
			["my\u00a0folder", "my_folder"],
			["my\u2003folder", "my_folder"],
			// underscores that were typed are kept, and are not merged with the one made from a space
			["my_ folder", "my__folder"],
			["my__folder", "my__folder"],
			["a _ b", "a___b"],
		];
		it.each(cases)("%j becomes %j", (typed, expected) => {
			expect(checkFolderName(typed)).toEqual({ valid: true, name: expected });
		});

		it("gives a name the tag writer accepts, so the rename cannot fail halfway", () => {
			for (const [typed] of cases) {
				const result = checkFolderName(typed);
				expect(result.valid, JSON.stringify(typed)).toBe(true);
				if (result.valid) {
					expect(checkIfTagIsValid(result.name), JSON.stringify(typed)).toBe(true);
					expect(result.name.includes("/")).toBe(false);
				}
			}
		});
	});

	it("still refuses a name that has a space and a character that is not allowed", () => {
		expect(checkFolderName("my folder?")).toEqual({
			valid: false,
			message: `These characters are not allowed in names: ?. ${FOLDER_RULE}`,
		});
		expect(checkFolderName("my / folder")).toEqual({
			valid: false,
			message: `These characters are not allowed in names: /. ${FOLDER_RULE}`,
		});
	});

	it("does not list a space as a problem character", () => {
		const result = checkFolderName("a b#c d?");
		expect(result.valid).toBe(false);
		if (!result.valid) {
			expect(result.message.startsWith("These characters are not allowed in names: # ?.")).toBe(
				true,
			);
			expect(result.message).not.toContain("space ");
		}
	});

	it("shows an emoji whole in the message, not as two broken halves", () => {
		expect(checkFolderName("a🏠b")).toEqual({
			valid: false,
			message: `These characters are not allowed in names: 🏠. ${FOLDER_RULE}`,
		});
	});

	it("shows an invisible character as its code, so the message is readable", () => {
		const result = checkFolderName("a\u200bb");
		expect(result).toEqual({
			valid: false,
			message: `These characters are not allowed in names: U+200B. ${FOLDER_RULE}`,
		});
	});

	it("names the characters that are not allowed, in the order they appear", () => {
		expect(checkFolderName("a?b#c")).toEqual({
			valid: false,
			message: `These characters are not allowed in names: ? #. ${FOLDER_RULE}`,
		});
		expect(checkFolderName("???")).toEqual({
			valid: false,
			message: `These characters are not allowed in names: ?. ${FOLDER_RULE}`,
		});
	});

	it("lists each problem character once", () => {
		expect(checkFolderName("a?b?c#?")).toEqual({
			valid: false,
			message: `These characters are not allowed in names: ? #. ${FOLDER_RULE}`,
		});
	});

	it.each(["a/b", "a.b", "#a", "a\\b", "é", "日本語", "emoji🏠", "a:b"])("rejects %j", (name) => {
		expect(checkFolderName(name).valid).toBe(false);
	});

	it("accepts exactly what the tag writer accepts, so a rename cannot fail halfway", () => {
		// addTagToFileYaml refuses any tag that checkIfTagIsValid refuses. A folder name that passed
		// here but not there would remove the old tag from a note and then fail to add the new one.
		const candidates: string[] = [];
		for (let code = 32; code < 127; code++) {
			const c = String.fromCharCode(code);
			candidates.push(`a${c}b`, `${c}x`.replace(/^#/, "x#"));
		}
		candidates.push("é", "日本語", "🏠", "a", "_", "-", "a-b_c", "A1");
		for (const name of candidates) {
			// names with a space are converted first; they are covered by the test above
			if (/\s/.test(name)) continue;
			const tagWriterAccepts = !name.includes("/") && checkIfTagIsValid(name);
			expect(checkFolderName(name).valid, JSON.stringify(name)).toBe(tagWriterAccepts);
		}
	});
});

describe("InvalidNameError", () => {
	it("is an Error that carries the message to show to the user", () => {
		const error = new InvalidNameError("bad name");
		expect(error).toBeInstanceOf(Error);
		expect(error).toBeInstanceOf(InvalidNameError);
		expect(error.message).toBe("bad name");
		expect(error.name).toBe("InvalidNameError");
	});
});
