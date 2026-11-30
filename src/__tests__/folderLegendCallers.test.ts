import { afterEach, describe, expect, it } from "vitest";
import { createAttrEnv, FILE, TAG, type AttrEnv } from "./helpers/attributeHarness";

// A4-12: removeLegendLockFromFolder and removeLegendFromFolder used to do nothing once a folder had
// a legend. Move, duplicate and recreate call them to reset a folder's color, so those calls now
// take effect. This pins what each caller causes (D-17: the lock code is kept, only confirmed):
//  - recreate: the NEW folder loses its color and lock, the original keeps both.
//  - move: the moved folder loses its color and lock (its pin is already reset the same way).

let env: AttrEnv | undefined;
afterEach(() => {
	env?.dispose();
	env = undefined;
});

const OTHER_FILE = "o.md";

async function setup() {
	env = await createAttrEnv({
		[FILE]: { frontmatter: { tags: [TAG] } },
		[OTHER_FILE]: { frontmatter: { tags: ["dest"] } },
	});
	return env;
}

const legendOf = (e: AttrEnv, tagPath: string) => e.folderJson(tagPath)?.SelfLegend ?? null;

describe.each([
	["unlocked color", false],
	["locked color", true],
])("a folder with a %s", (_name, locked) => {
	async function prepared() {
		const e = await setup();
		await e.orchestrator.addLegendToFolder("Red", TAG);
		if (locked) await e.orchestrator.addLegendLockToFolder("Red", TAG);
		expect(legendOf(e, TAG)).toEqual({ legend: "Red", locked });
		return e;
	}

	it("recreateFolder clears the color and lock of the copy and keeps the original's", async () => {
		const e = await prepared();
		const result = await e.orchestrator.recreateFolder(TAG, "dest");
		expect(result.success).toBe(true);
		const copy = result.success ? result.newPath : undefined;
		expect(copy).toBeTruthy();
		expect(legendOf(e, copy!)).toEqual({ legend: "", locked: false });
		expect(legendOf(e, TAG)).toEqual({ legend: "Red", locked });
		expect(e.flag()).toBe(false);
	});

	it("moveFolderToFolder clears the color and lock of the moved folder", async () => {
		const e = await prepared();
		const result = await e.orchestrator.moveFolderToFolder("", "dest", TAG);
		expect(result.success).toBe(true);
		const moved = result.success ? result.newPath : undefined;
		expect(moved).toBe(`dest/${TAG}`);
		expect(legendOf(e, moved!)).toEqual({ legend: "", locked: false });
		expect(e.flag()).toBe(false);
	});
});

describe("a folder without a color", () => {
	it("recreate and move still succeed, and the clean-up is not called", async () => {
		const e = await setup();
		const refusals: string[] = [];
		const original = e.orchestrator.removeLegendFromFolder.bind(e.orchestrator);
		e.orchestrator.removeLegendFromFolder = async (...args) => {
			const result = await original(...args);
			if (!result.success) refusals.push(String(result.error));
			return result;
		};
		expect((await e.orchestrator.recreateFolder(TAG, "dest")).success).toBe(true);
		expect((await e.orchestrator.moveFolderToFolder("", "dest", TAG)).success).toBe(true);
		// the callers only clean up a folder that has a color, so a refusal never happens
		expect(refusals).toEqual([]);
	});
});
