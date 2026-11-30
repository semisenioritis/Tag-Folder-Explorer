import { afterEach, describe, expect, it } from "vitest";
import {
	createAttrEnv,
	FILE,
	LEGEND_KEY,
	LOCKED,
	OWNED,
	TAG,
	type AttrEnv,
} from "./helpers/attributeHarness";

// A4-13 (D-43): a note has at most one legend color per tag path. Setting a color replaces the old
// one in one write, the same color is refused, and a note that an older version left with two colors
// is repaired by the next set or cycle (never at load time).

let env: AttrEnv | undefined;
afterEach(() => {
	env?.dispose();
	env = undefined;
});

const O = `${OWNED}${TAG}`;
const L = `${LOCKED}${TAG}`;
const OTHER = `${OWNED}other`;

async function setup(frontmatter: Record<string, unknown>) {
	env = await createAttrEnv({
		[FILE]: { frontmatter: { tags: [TAG], ...frontmatter } },
		"o.md": { frontmatter: { tags: ["dest"] } },
	});
	return env;
}

/** Color -> entries, colors with no entries left out. */
function colors(e: AttrEnv): Record<string, string[]> {
	const fm = e.vault.frontmatter.get(FILE) ?? {};
	const out: Record<string, string[]> = {};
	for (const color of ["Red", "Orange", "Yellow", "Green", "Blue", "Purple"]) {
		const value = fm[LEGEND_KEY + color];
		if (Array.isArray(value) && value.length > 0) out[color] = value as string[];
	}
	return out;
}

describe("addLegendToFile", () => {
	it("replaces the old color in one write", async () => {
		const e = await setup({ [LEGEND_KEY + "Red"]: [O] });
		const result = await e.orchestrator.addLegendToFile("Blue", FILE, TAG);
		expect(result.success).toBe(true);
		expect(colors(e)).toEqual({ Blue: [O] });
		expect(e.vault.processFrontMatterCalls).toHaveLength(1);
	});

	it("keeps the entries of other tag paths in every list", async () => {
		const e = await setup({ [LEGEND_KEY + "Red"]: [OTHER, O], [LEGEND_KEY + "Blue"]: [OTHER] });
		await e.orchestrator.addLegendToFile("Green", FILE, TAG);
		expect(colors(e)).toEqual({ Red: [OTHER], Blue: [OTHER], Green: [O] });
	});

	it("refuses the color the note already has, and writes nothing", async () => {
		const e = await setup({ [LEGEND_KEY + "Red"]: [O] });
		const result = await e.orchestrator.addLegendToFile("Red", FILE, TAG);
		expect(result).toEqual({ success: false, error: "This note's legend is already Red" });
		expect(e.vault.processFrontMatterCalls).toHaveLength(0);
	});

	it("refuses when the locked entry is in another color, and writes nothing", async () => {
		const e = await setup({ [LEGEND_KEY + "Red"]: [L] });
		const result = await e.orchestrator.addLegendToFile("Blue", FILE, TAG);
		expect(result).toEqual({
			success: false,
			error: `File already has locked tag path: ${L}`,
		});
		expect(colors(e)).toEqual({ Red: [L] });
		expect(e.vault.processFrontMatterCalls).toHaveLength(0);
	});

	it("sets a first color on a note with no legend", async () => {
		const e = await setup({});
		expect((await e.orchestrator.addLegendToFile("Purple", FILE, TAG)).success).toBe(true);
		expect(colors(e)).toEqual({ Purple: [O] });
	});

	it("releases the flag on every outcome", async () => {
		const e = await setup({ [LEGEND_KEY + "Red"]: [O] });
		await e.orchestrator.addLegendToFile("Red", FILE, TAG);
		await e.orchestrator.addLegendToFile("Blue", FILE, TAG);
		expect(e.flag()).toBe(false);
	});
});

describe("a note that an older version left with two colors", () => {
	const legacy = { [LEGEND_KEY + "Red"]: [O], [LEGEND_KEY + "Blue"]: [O] };

	it("is repaired by the next set of a different color", async () => {
		const e = await setup(legacy);
		await e.orchestrator.addLegendToFile("Green", FILE, TAG);
		expect(colors(e)).toEqual({ Green: [O] });
	});

	it("is repaired by the next cycle", async () => {
		const e = await setup(legacy);
		const result = await e.orchestrator.cycleLegendOfFile(FILE, TAG);
		expect(result.success).toBe(true);
		expect(Object.keys(colors(e))).toHaveLength(1);
	});

	it("is repaired by the next update", async () => {
		const e = await setup(legacy);
		await e.orchestrator.updateLegendOfFile("Yellow", FILE, TAG);
		expect(colors(e)).toEqual({ Yellow: [O] });
	});

	it("is not rewritten when nothing changes it", async () => {
		const e = await setup(legacy);
		await e.orchestrator.readLegendStatusOfFile(FILE, TAG);
		expect(e.vault.processFrontMatterCalls).toHaveLength(0);
		expect(colors(e)).toEqual({ Red: [O], Blue: [O] });
	});
});

// The folder operations carry a note's legend to the new tag path with addLegendToFile (file-level
// move and copy do not touch it). With one color per tag path, the note ends up with exactly one
// color for each tag path it has.
describe("callers that carry a legend to a new tag path", () => {
	/** For each entry, the colors that hold it. */
	function colorsPerEntry(e: AttrEnv): Record<string, string[]> {
		const out: Record<string, string[]> = {};
		for (const [color, entries] of Object.entries(colors(e))) {
			for (const entry of entries) (out[entry] ??= []).push(color);
		}
		return out;
	}

	it("recreateFolder gives the copy's tag path the same color, once", async () => {
		const e = await setup({});
		await e.orchestrator.addLegendToFile("Red", FILE, TAG);
		const result = await e.orchestrator.recreateFolder(TAG, "dest");
		expect(result.success).toBe(true);
		expect(colorsPerEntry(e)).toEqual({
			[O]: ["Red"],
			[`${OWNED}dest/${TAG}`]: ["Red"],
		});
	});

	it("moveFolderToFolder leaves one color for each tag path of the note", async () => {
		const e = await setup({});
		await e.orchestrator.addLegendToFile("Red", FILE, TAG);
		const result = await e.orchestrator.moveFolderToFolder("", "dest", TAG);
		expect(result.success).toBe(true);
		const perEntry = colorsPerEntry(e);
		expect(perEntry[`${OWNED}dest/${TAG}`]).toEqual(["Red"]);
		for (const owners of Object.values(perEntry)) expect(owners).toHaveLength(1);
	});
});
