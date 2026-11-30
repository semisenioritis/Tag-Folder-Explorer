import { Notice } from "obsidian";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUSY_ERROR, UserMessageError, type Result } from "../types/result";
import { MESSAGES } from "../utils/messages";
import { notifyError, notifyInfo, reportFailure, reportResult } from "../utils/notify";
import { InvalidNameError } from "../utils/nameValidation";

// A3-05: one policy for telling the user something.
// - A failure of something the user started shows a notice. A normal success shows nothing.
// - A message written for the user is shown as written.
// - The busy rejection says "Another action is still running."
// - Anything else is "Action failed: <reason>" and is also logged.

/** The Notice in the mock remembers what was shown; the real obsidian types do not know that. */
const notices = () => Notice as unknown as { shown: string[]; reset(): void };

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	notices().reset();
	consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
	vi.restoreAllMocks();
});

describe("notifyInfo", () => {
	it("shows the message and logs nothing", () => {
		notifyInfo("Open a note first.");
		expect(notices().shown).toEqual(["Open a note first."]);
		expect(consoleError).not.toHaveBeenCalled();
	});
});

describe("notifyError", () => {
	it("shows the message and logs the real error", () => {
		const cause = new Error("disk full");
		notifyError("Could not save the description.", cause);
		expect(notices().shown).toEqual(["Could not save the description."]);
		expect(consoleError).toHaveBeenCalledWith(
			"[Tag Folder Explorer]",
			"Could not save the description.",
			cause,
		);
	});

	it("works without an error value", () => {
		notifyError("Something failed.");
		expect(notices().shown).toEqual(["Something failed."]);
		expect(consoleError).toHaveBeenCalledWith("[Tag Folder Explorer]", "Something failed.");
	});
});

describe("reportFailure", () => {
	it("shows a message written for the user exactly as written, and does not log it as a fault", () => {
		reportFailure(new UserMessageError("Pick a different folder."));
		expect(notices().shown).toEqual(["Pick a different folder."]);
		expect(consoleError).not.toHaveBeenCalled();
	});

	it("treats an unsafe-name error the same way", () => {
		reportFailure(new InvalidNameError("These characters are not allowed in names: ?"));
		expect(notices().shown).toEqual(["These characters are not allowed in names: ?"]);
		expect(consoleError).not.toHaveBeenCalled();
	});

	it.each([
		["the busy text", BUSY_ERROR],
		["an Error carrying the busy text", new Error(BUSY_ERROR)],
	])("says another action is still running for %s, and does not log it as a fault", (_n, error) => {
		reportFailure(error);
		expect(notices().shown).toEqual([MESSAGES.busy]);
		expect(consoleError).not.toHaveBeenCalled();
	});

	it("shows 'Action failed: <reason>' for any other error, and logs it", () => {
		const cause = new Error("Failed to rename physical file");
		reportFailure(cause);
		expect(notices().shown).toEqual(["Action failed: Failed to rename physical file"]);
		expect(consoleError).toHaveBeenCalledTimes(1);
	});

	it.each([
		["a text", "FileLeaf not found for path: a.md", "Action failed: FileLeaf not found for path: a.md"],
		["an object", { code: 7 }, 'Action failed: {"code":7}'],
	])("shows readable text for %s", (_n, error, expected) => {
		reportFailure(error);
		expect(notices().shown).toEqual([expected]);
	});
});

describe("reportResult", () => {
	it("shows nothing for a success", () => {
		const plain: Result = { success: true };
		const withPath: Result<{ newPath: string }> = { success: true, newPath: "a/b" };
		reportResult(plain);
		reportResult(withPath);
		expect(notices().shown).toEqual([]);
		expect(consoleError).not.toHaveBeenCalled();
	});

	it("shows nothing when there is no result (the optional controller was missing)", () => {
		reportResult(undefined);
		expect(notices().shown).toEqual([]);
	});

	it("reports the error of a failed result", () => {
		reportResult({ success: false, error: BUSY_ERROR });
		reportResult({ success: false, error: "Failed to update folder metadata" });
		expect(notices().shown).toEqual([
			MESSAGES.busy,
			"Action failed: Failed to update folder metadata",
		]);
	});
});

describe("MESSAGES", () => {
	it("holds the wording for every notice the plugin shows", () => {
		expect(MESSAGES).toMatchObject({
			openNoteFirst: "Open a note first.",
			moveTagsFailed: "Could not move tags into properties.",
			openExplorerFailed: "Could not open the tag explorer.",
			buildTreeFailed: "Tag folder explorer could not build the tag tree.",
			busy: "Another action is still running. Try again in a moment.",
			invalidRaindropUrl: "Enter a link that starts with https://app.raindrop.io/",
			saveDescriptionFailed: "Could not save the description.",
			saveRaindropLinkFailed: "Could not save the Raindrop link.",
			saveLegendFailed: "Could not save the legend.",
		});
		expect(MESSAGES.actionFailed("x")).toBe("Action failed: x");
	});
});

describe("UserMessageError", () => {
	it("is an Error, and an unsafe-name error is one too", () => {
		const error = new UserMessageError("hello");
		expect(error).toBeInstanceOf(Error);
		expect(error.message).toBe("hello");
		expect(new InvalidNameError("x")).toBeInstanceOf(UserMessageError);
	});
});
