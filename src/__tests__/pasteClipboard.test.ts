import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Notice } from "obsidian";
import { MAX_CLIPBOARD_ITEMS, CLIPBOARD_TYPE } from "../types/clipboard";
import { BUSY_ERROR, UserMessageError } from "../types/result";
import { reportPasteResult } from "../utils/notify";
import { createAttrEnv, type AttrEnv } from "./helpers/attributeHarness";

// A4-05: copy writes the payload, and paste reads it back without trusting it. An empty clipboard,
// text from another application, a damaged or oversized payload and items that no longer exist all
// end in a short message for the user, never in an exception. The notes below stand for a vault
// with the tag folders `src` and `dest`.

const notices = () => Notice as unknown as { shown: string[]; reset(): void };

/** A stand-in for the browser's ClipboardItem: it only needs `types` and `getType`. */
class FakeClipboardItem {
	constructor(public readonly data: Record<string, Blob>) {}
	get types(): string[] {
		return Object.keys(this.data);
	}
	getType(type: string): Promise<Blob> {
		const blob = this.data[type];
		return blob ? Promise.resolve(blob) : Promise.reject(new Error(`no ${type}`));
	}
}

const clipboard = {
	read: vi.fn<() => Promise<FakeClipboardItem[]>>(),
	write: vi.fn<(items: FakeClipboardItem[]) => Promise<void>>(),
};

const ownItem = (text: string) =>
	new FakeClipboardItem({ [CLIPBOARD_TYPE]: new Blob([text], { type: CLIPBOARD_TYPE }) });
const payloadItem = (payload: unknown) => ownItem(JSON.stringify(payload));
const textItem = (text: string) =>
	new FakeClipboardItem({ "text/plain": new Blob([text], { type: "text/plain" }) });

let env: AttrEnv | undefined;

beforeEach(() => {
	notices().reset();
	clipboard.read.mockReset();
	clipboard.write.mockReset();
	clipboard.write.mockResolvedValue(undefined);
	vi.stubGlobal("ClipboardItem", FakeClipboardItem);
	vi.stubGlobal("navigator", { clipboard });
});

afterEach(() => {
	vi.unstubAllGlobals();
	env?.dispose();
	env = undefined;
});

async function setup() {
	env = await createAttrEnv({
		"a.md": { frontmatter: { tags: ["src"] } },
		"b.md": { frontmatter: { tags: ["src"] } },
		"c.md": { frontmatter: { tags: ["dest"] } },
	});
	return env;
}

const tagsOf = (e: AttrEnv, path: string) =>
	e.tree.getAllInstancesOfFile(path.replace(/\.md$/, ""), path).sort();

function errorText(result: { success: boolean; error?: unknown }): string {
	expect(result.success).toBe(false);
	expect(result.error).toBeInstanceOf(UserMessageError);
	return (result.error as UserMessageError).message;
}

describe("paste: what is on the clipboard", () => {
	it("an empty clipboard says there is nothing to paste", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(errorText(result)).toBe("Nothing to paste.");
		expect(e.flagWrites).toEqual([true, false]);
	});

	it("text copied in another application says there is nothing to paste", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([textItem("some words\nfrom a web page")]);

		expect(errorText(await e.orchestrator.pasteFilesAndFolders("dest"))).toBe(
			"Nothing to paste.",
		);
	});

	it("uses the item that has the plugin's type when the clipboard holds several", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([
			textItem("other"),
			payloadItem({ mode: "copy", files: ["a.md"], folders: [], parent: "src" }),
		]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(result.success).toBe(true);
		expect(tagsOf(e, "a.md")).toEqual(["dest", "src"]);
	});

	it.each([
		["text that is not JSON", "a.md\nb.md"],
		["an empty string", ""],
		["JSON that is not an object", "[1,2,3]"],
		["an object that is missing fields", '{"files":["a.md"]}'],
		["fields of the wrong type", '{"mode":"copy","files":"a.md","folders":[],"parent":""}'],
		["a mode the plugin does not write", '{"mode":"move","files":[],"folders":[],"parent":""}'],
	])("%s under the plugin's type says it is not tag folder items", async (_name, text) => {
		const e = await setup();
		clipboard.read.mockResolvedValue([ownItem(text)]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(errorText(result)).toBe("The clipboard does not contain tag folder items.");
		expect(e.flagWrites).toEqual([true, false]);
		expect(tagsOf(e, "a.md")).toEqual(["src"]);
	});

	it("an item whose content cannot be read says it is not tag folder items", async () => {
		const e = await setup();
		const broken = new FakeClipboardItem({ [CLIPBOARD_TYPE]: new Blob(["x"]) });
		broken.getType = () => Promise.reject(new Error("gone"));
		clipboard.read.mockResolvedValue([broken]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(errorText(result)).toBe("The clipboard does not contain tag folder items.");
	});

	it("a clipboard that cannot be read (no permission, window not focused) gives its own message", async () => {
		const error = vi.spyOn(console, "warn").mockImplementation(() => undefined);
		const e = await setup();
		clipboard.read.mockRejectedValue(
			new DOMException("Document is not focused", "NotAllowedError"),
		);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(errorText(result)).toBe("Could not read the clipboard.");
		expect(e.flagWrites).toEqual([true, false]);
		error.mockRestore();
	});

	it("a payload with no items says there is nothing to paste", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([
			payloadItem({ mode: "copy", files: [], folders: [], parent: "src" }),
		]);

		expect(errorText(await e.orchestrator.pasteFilesAndFolders("dest"))).toBe(
			"Nothing to paste.",
		);
	});
});

describe("paste: the size limit", () => {
	const many = (n: number) => Array.from({ length: n }, (_, i) => `gone ${i}.md`);

	it("refuses more than the limit, before looking at any item", async () => {
		const e = await setup();
		const leafLookups = vi.spyOn(e.tree, "fileLeafRetriever");
		clipboard.read.mockResolvedValue([
			payloadItem({
				mode: "copy",
				files: many(MAX_CLIPBOARD_ITEMS + 1),
				folders: [],
				parent: "src",
			}),
		]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(errorText(result)).toBe("Too many items to paste. The limit is 10,000.");
		expect(leafLookups).not.toHaveBeenCalled();
		expect(e.flagWrites).toEqual([true, false]);
	});

	it("counts files and folders together", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([
			payloadItem({
				mode: "copy",
				files: many(MAX_CLIPBOARD_ITEMS),
				folders: ["one more"],
				parent: "src",
			}),
		]);

		expect(errorText(await e.orchestrator.pasteFilesAndFolders("dest"))).toBe(
			"Too many items to paste. The limit is 10,000.",
		);
	});

	it("accepts exactly the limit", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([
			payloadItem({
				mode: "copy",
				files: many(MAX_CLIPBOARD_ITEMS),
				folders: [],
				parent: "src",
			}),
		]);

		// past the size check, and then none of the made-up notes exists
		expect(errorText(await e.orchestrator.pasteFilesAndFolders("dest"))).toBe(
			"None of the copied items can be pasted here.",
		);
	});
});

describe("paste: items that no longer exist", () => {
	it("pastes the notes that exist, skips the others, and lists the skipped ones", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([
			payloadItem({
				mode: "copy",
				files: ["a.md", "deleted.md", "b.md"],
				folders: [],
				parent: "src",
			}),
		]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(result).toEqual({ success: true, invalidFiles: ["deleted.md"], invalidFolders: [] });
		expect(tagsOf(e, "a.md")).toEqual(["dest", "src"]);
		expect(tagsOf(e, "b.md")).toEqual(["dest", "src"]);
		expect(e.flagWrites).toEqual([true, false]);
	});

	it("a paste where everything exists reports no skipped items", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([
			payloadItem({ mode: "copy", files: ["a.md"], folders: [], parent: "src" }),
		]);

		expect(await e.orchestrator.pasteFilesAndFolders("dest")).toEqual({ success: true });
	});

	it("fails when none of the items can be pasted, and changes nothing", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([
			payloadItem({ mode: "cut", files: ["x.md"], folders: ["nope"], parent: "src" }),
		]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(errorText(result)).toBe("None of the copied items can be pasted here.");
		expect(result).toMatchObject({ invalidFiles: ["x.md"], invalidFolders: ["nope"] });
		expect(e.flagWrites).toEqual([true, false]);
	});

	it("skips a folder that is the destination or contains it", async () => {
		const e = await setup();
		const recreate = vi
			.spyOn(e.orchestrator, "recreateFolder")
			.mockResolvedValue({ success: true });
		clipboard.read.mockResolvedValue([
			payloadItem({ mode: "copy", files: ["a.md"], folders: ["dest", "src"], parent: "" }),
		]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		// "dest" is the destination itself; "src" does not contain "dest", so it is pasted
		expect(result).toEqual({ success: true, invalidFiles: [], invalidFolders: ["dest"] });
		expect(recreate).toHaveBeenCalledTimes(1);
		expect(recreate).toHaveBeenCalledWith("src", "dest", false);
	});

	it("skips a folder that would be pasted into its own subfolder", async () => {
		const e = await setup();
		await e.orchestrator.createFolderInFolder("src", "inner");
		const move = vi
			.spyOn(e.orchestrator, "moveFolderToFolder")
			.mockResolvedValue({ success: true });
		clipboard.read.mockResolvedValue([
			payloadItem({ mode: "cut", files: [], folders: ["src"], parent: "" }),
		]);

		const result = await e.orchestrator.pasteFilesAndFolders("src/inner");

		expect(errorText(result)).toBe("None of the copied items can be pasted here.");
		expect(move).not.toHaveBeenCalled();
	});
});

describe("paste: copy and cut", () => {
	it("copy adds the destination tag and keeps the old one", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([
			payloadItem({ mode: "copy", files: ["a.md", "b.md"], folders: [], parent: "src" }),
		]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(result).toEqual({ success: true });
		expect(tagsOf(e, "a.md")).toEqual(["dest", "src"]);
		expect(tagsOf(e, "b.md")).toEqual(["dest", "src"]);
	});

	it("cut moves the notes to the destination", async () => {
		const e = await setup();
		clipboard.read.mockResolvedValue([
			payloadItem({ mode: "cut", files: ["a.md"], folders: [], parent: "src" }),
		]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(result).toEqual({ success: true });
		expect(tagsOf(e, "a.md")).toEqual(["dest"]);
		expect(tagsOf(e, "b.md")).toEqual(["src"]);
	});

	it("cut moves folders and copy recreates them", async () => {
		const e = await setup();
		const move = vi
			.spyOn(e.orchestrator, "moveFolderToFolder")
			.mockResolvedValue({ success: true });
		const recreate = vi
			.spyOn(e.orchestrator, "recreateFolder")
			.mockResolvedValue({ success: true });

		clipboard.read.mockResolvedValue([
			payloadItem({ mode: "cut", files: [], folders: ["src"], parent: "" }),
		]);
		await e.orchestrator.pasteFilesAndFolders("dest");
		clipboard.read.mockResolvedValue([
			payloadItem({ mode: "copy", files: [], folders: ["src"], parent: "" }),
		]);
		await e.orchestrator.pasteFilesAndFolders("dest");

		expect(move).toHaveBeenCalledWith("", "dest", "src", false);
		expect(recreate).toHaveBeenCalledWith("src", "dest", false);
	});

	it("refreshes the views once, and takes and releases the flag", async () => {
		const e = await setup();
		const version = e.tree.getTreeVersion();
		clipboard.read.mockResolvedValue([
			payloadItem({ mode: "copy", files: ["a.md"], folders: [], parent: "src" }),
		]);

		await e.orchestrator.pasteFilesAndFolders("dest");

		expect(e.flagWrites).toEqual([true, false]);
		expect(e.tree.getTreeVersion()).toBeGreaterThan(version);
	});

	it("is refused while another action runs, without reading the clipboard", async () => {
		const e = await setup();
		e.setFlag(true);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(result).toEqual({ success: false, error: BUSY_ERROR });
		expect(clipboard.read).not.toHaveBeenCalled();
	});
});

describe("copy and cut write the clipboard", () => {
	async function written() {
		const items = clipboard.write.mock.calls[0][0];
		const data = (items[0] as unknown as { data: Record<string, Blob> }).data;
		const text = async (type: string) => data[type].text();
		return { types: Object.keys(data).sort(), text };
	}

	it("copy writes the plugin's payload, the same JSON as application/json, and the paths as text", async () => {
		const e = await setup();

		const result = await e.orchestrator.copyFilesAndFolders(["a.md", "b.md"], ["src/x"], "src");

		expect(result).toEqual({ success: true });
		const w = await written();
		expect(w.types).toEqual(["application/json", CLIPBOARD_TYPE, "text/plain"].sort());
		const payload = JSON.parse(await w.text(CLIPBOARD_TYPE));
		expect(payload).toEqual({
			mode: "copy",
			files: ["a.md", "b.md"],
			folders: ["src/x"],
			parent: "src",
		});
		expect(await w.text("application/json")).toBe(await w.text(CLIPBOARD_TYPE));
		expect(await w.text("text/plain")).toBe("a.md\nb.md\nsrc/x");
	});

	it("cut writes the same with mode cut", async () => {
		const e = await setup();

		await e.orchestrator.cutFilesAndFolders(["a.md"], [], "src");

		const w = await written();
		expect(JSON.parse(await w.text(CLIPBOARD_TYPE))).toMatchObject({
			mode: "cut",
			files: ["a.md"],
		});
	});

	it("what copy writes is what paste accepts", async () => {
		const e = await setup();
		await e.orchestrator.copyFilesAndFolders(["a.md"], [], "src");
		const w = await written();
		clipboard.read.mockResolvedValue([ownItem(await w.text(CLIPBOARD_TYPE))]);

		const result = await e.orchestrator.pasteFilesAndFolders("dest");

		expect(result).toEqual({ success: true });
		expect(tagsOf(e, "a.md")).toEqual(["dest", "src"]);
	});

	it("a refused write (no permission) is a failed result, not an exception", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
		const e = await setup();
		clipboard.write.mockRejectedValue(new DOMException("denied", "NotAllowedError"));

		const result = await e.orchestrator.copyFilesAndFolders(["a.md"], [], "src");

		expect(result.success).toBe(false);
		error.mockRestore();
	});
});

describe("reportPasteResult", () => {
	it("shows nothing for a clean success", () => {
		reportPasteResult({ success: true });
		expect(notices().shown).toEqual([]);
	});

	it("shows the message of a failure written for the user", () => {
		reportPasteResult({ success: false, error: new UserMessageError("Nothing to paste.") });
		expect(notices().shown).toEqual(["Nothing to paste."]);
	});

	it("shows a one-line summary when items were skipped", () => {
		reportPasteResult({ success: true, invalidFiles: ["a.md", "b.md"], invalidFolders: ["x"] });
		expect(notices().shown).toEqual([
			"Skipped 3 items that no longer exist or cannot be pasted here.",
		]);
	});

	it("says item, not items, for one", () => {
		reportPasteResult({ success: true, invalidFiles: [], invalidFolders: ["x"] });
		expect(notices().shown).toEqual([
			"Skipped 1 item that no longer exists or cannot be pasted here.",
		]);
	});

	it("shows the busy text for a refused paste", () => {
		reportPasteResult({ success: false, error: BUSY_ERROR });
		expect(notices().shown).toEqual([
			"Another action is still running. Try again in a moment.",
		]);
	});

	it("ignores a missing result", () => {
		reportPasteResult(undefined);
		expect(notices().shown).toEqual([]);
	});
});
