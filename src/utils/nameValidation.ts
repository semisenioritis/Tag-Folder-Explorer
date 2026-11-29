/**
 * Checks for the names a user types when renaming a note or a tag folder.
 *
 * A name is checked, not cleaned. If it contains a character that is not allowed, the rename or
 * create does not start, the dialog stays open and the user is told which characters are not
 * allowed. Two things are done to a name without asking: the whitespace around it is trimmed, and in
 * a tag folder name a run of spaces becomes one underscore (a tag cannot contain a space).
 */

import { UserMessageError } from "../types/result";

/** The result of checking a name. `name` is the name to use: trimmed, and for a folder name with spaces turned into underscores. */
export type NameCheck = { valid: true; name: string } | { valid: false; message: string };

/**
 * The error for a name that is not allowed. It is a `UserMessageError`: its message is written for
 * the user and a dialog shows it as it is, without an "Action failed" prefix.
 */
export class InvalidNameError extends UserMessageError {
	constructor(message: string) {
		super(message);
		this.name = "InvalidNameError";
	}
}

/**
 * Characters that may not appear in a note's file name. The first nine are not allowed in file names
 * by Windows or by Obsidian. `#`, `^`, `[` and `]` would break links to the note.
 */
export const FORBIDDEN_FILE_NAME_CHARACTERS = [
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
] as const;

const EMPTY_NAME_MESSAGE = "The name cannot be empty.";

/** Check a name for a note. */
export function checkFileName(input: string): NameCheck {
	const name = input.trim();
	if (name === "") {
		return { valid: false, message: EMPTY_NAME_MESSAGE };
	}
	if (FORBIDDEN_FILE_NAME_CHARACTERS.some((character) => name.includes(character))) {
		return {
			valid: false,
			message: `These characters are not allowed in names: ${FORBIDDEN_FILE_NAME_CHARACTERS.join(" ")}`,
		};
	}
	return { valid: true, name };
}

/**
 * Characters a tag folder name may use. A folder name becomes one segment of a tag, and the code that
 * writes tags into notes (`checkIfTagIsValid`) accepts only these. A name that passed here but not
 * there would remove the old tag from a note and then fail to add the new one.
 */
const ALLOWED_FOLDER_NAME = /^[A-Za-z0-9_-]+$/;
// The "u" flag makes a character outside the basic plane (an emoji) one match, not two broken halves.
const NOT_ALLOWED_IN_FOLDER_NAME = /[^A-Za-z0-9_-]/gu;

const FOLDER_RULE =
	'Folder names can only use the letters A to Z, numbers, "_" and "-". Spaces are turned into "_".';

/** How a character is shown in a message. A character that cannot be seen is shown as its code. */
function describeCharacter(character: string): string {
	if (/[\p{Cc}\p{Cf}]/u.test(character)) {
		return `U+${(character.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;
	}
	return character;
}

/**
 * Check a name for a tag folder.
 *
 * Spaces become an underscore, so `my folder` is used as `my_folder`. A run of spaces becomes one
 * underscore: `a   b` is used as `a_b`. That covers any whitespace character (a tab or a non-breaking
 * space too), and a run of mixed whitespace is one underscore as well. Underscores that were typed
 * are kept as they are and are not merged. The whitespace around the name is trimmed first, so it
 * never turns into underscores, and a name of only spaces counts as empty.
 *
 * Any other character that is not allowed refuses the name.
 */
export function checkFolderName(input: string): NameCheck {
	const trimmed = input.trim();
	if (trimmed === "") {
		return { valid: false, message: EMPTY_NAME_MESSAGE };
	}
	const name = trimmed.replace(/\s+/g, "_");
	if (!ALLOWED_FOLDER_NAME.test(name)) {
		const found = [...new Set(name.match(NOT_ALLOWED_IN_FOLDER_NAME) ?? [])].map(describeCharacter);
		return {
			valid: false,
			message: `These characters are not allowed in names: ${found.join(" ")}. ${FOLDER_RULE}`,
		};
	}
	return { valid: true, name };
}
