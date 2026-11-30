import { createHash } from "node:crypto";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { BUSY_ERROR } from "../types/result";
import {
	COLORS,
	FILE,
	LEGEND_KEY,
	LOCKED,
	OWNED,
	PINNED_KEY,
	TAG,
	createAttrEnv,
	orchestratorDriver,
	type AttrEnv,
	type Kind,
	type Op,
} from "./helpers/attributeHarness";

// A7-03: everything around the attribute scenarios: the lock-flag protocol (the "owner" argument),
// the readers, the `modified` timestamp, and details of the stored values. The scenario table is
// in attributeScenarios.ts. "current behavior" marks something odd that is recorded on purpose.

let env: AttrEnv | undefined;

afterEach(() => {
	env?.dispose();
	env = undefined;
});

type Anyfn = (...args: unknown[]) => unknown;
const call = (e: AttrEnv, name: string, ...args: unknown[]) =>
	(e.orchestrator as unknown as Record<string, Anyfn>)[name](...args);

// ------------------------------------------------------------------------------------------
// The flag protocol of every attribute mutator.

type Target = "file" | "folder";
interface Mutator {
	name: string;
	target: Target;
	/** The arguments before `owner`, for a note path (or tag path) and a tag path. */
	args: (file: string, tag: string) => unknown[];
}
const m = (name: string, target: Target, args: Mutator["args"]): Mutator => ({
	name,
	target,
	args,
});
const fileColor = (name: string): Mutator => m(name, "file", (f, t) => ["Red", f, t]);
const fileOnly = (name: string): Mutator => m(name, "file", (f, t) => [f, t]);
const folderColor = (name: string): Mutator => m(name, "folder", (_f, t) => ["Red", t]);
const folderOnly = (name: string): Mutator => m(name, "folder", (_f, t) => [t]);

const mutators: Mutator[] = [
	fileColor("addLegendToFile"),
	fileColor("removeLegendFromFile"),
	fileOnly("cycleLegendOfFile"),
	fileColor("updateLegendOfFile"),
	fileColor("addLegendLockToFile"),
	fileColor("removeLegendLockFromFile"),
	fileOnly("addPinnedToFile"),
	fileOnly("removePinnedFromFile"),
	fileOnly("cyclePinnedOfFile"),
	fileOnly("addPinnedLockToFile"),
	fileOnly("removePinnedLockFromFile"),
	fileOnly("addBookmarkToFile"),
	fileOnly("removeBookmarkFromFile"),
	fileOnly("cycleBookmarkOfFile"),
	folderColor("addLegendToFolder"),
	folderOnly("removeLegendFromFolder"),
	folderOnly("cycleLegendForFolder"),
	folderColor("updateLegendForFolder"),
	folderColor("addLegendLockToFolder"),
	folderColor("removeLegendLockFromFolder"),
	folderOnly("addPinnedToFolder"),
	folderOnly("removePinnedFromFolder"),
	folderOnly("cyclePinnedOfFolder"),
	folderOnly("addPinnedLockToFolder"),
	folderOnly("removePinnedLockFromFolder"),
	folderOnly("addBookmarkToFolder"),
	folderOnly("removeBookmarkFromFolder"),
	folderOnly("cycleBookmarkOfFolder"),
];

describe.each(mutators)("$name: lock flag protocol", (mut) => {
	const run = (e: AttrEnv, file: string, tag: string, owner?: boolean) =>
		call(
			e,
			mut.name,
			...mut.args(file, tag),
			...(owner === undefined ? [] : [owner]),
		) as Promise<{
			success: boolean;
			error?: unknown;
		}>;

	it("takes the flag and releases it, on a valid target, whether the call succeeds or fails", async () => {
		env = await createAttrEnv();
		await run(env, FILE, TAG);
		await run(env, FILE, TAG); // second call hits the other branch (already set, or toggled back)
		expect(env.flagWrites).toEqual([true, false, true, false]);
		expect(env.flag()).toBe(false);
	});

	it("takes the flag and releases it when the target does not exist", async () => {
		env = await createAttrEnv();
		const result = await run(env, "missing.md", "nope");
		expect(result.success).toBe(false);
		expect(env.flagWrites).toEqual([true, false]);
	});

	it("is refused with the busy error when the flag is held, and leaves the flag as it was", async () => {
		env = await createAttrEnv();
		env.setFlag(true);
		const result = await run(env, FILE, TAG);
		expect(result).toEqual({ success: false, error: BUSY_ERROR });
		expect(env.flagWrites).toEqual([]);
		expect(env.flag()).toBe(true);
	});

	it("with owner = false runs while the flag is held and does not touch the flag", async () => {
		env = await createAttrEnv();
		env.setFlag(true);
		const result = await run(env, FILE, TAG, false);
		expect(result.error).not.toBe(BUSY_ERROR);
		expect(env.flagWrites).toEqual([]);
		expect(env.flag()).toBe(true);
	});
});

// ------------------------------------------------------------------------------------------
// A flag leak outside the attribute methods, fixed in A4-10 (more cases in flagRelease.test.ts).

describe("flag release outside the attribute methods", () => {
	it("removeFileFromFolder releases the flag when the TFile is missing (A4-10)", async () => {
		env = await createAttrEnv();
		env.tree.fileLeafRetriever(FILE)!.setTFile({} as never);

		const result = await env.orchestrator.removeFileFromFolder(TAG, FILE);

		expect(result).toEqual({ success: false, error: `TFile not found at path: ${FILE}` });
		expect(env.flag()).toBe(false);
		expect(env.flagWrites).toEqual([true, false]);
	});
});

// ------------------------------------------------------------------------------------------
// Readers.

describe("readers of note attributes", () => {
	it("read legend: none, owned, locked and the color that is found first", async () => {
		env = await createAttrEnv();
		const read = () => env!.orchestrator.readLegendStatusOfFile(FILE, TAG);
		expect(await read()).toEqual({ color: "", status: "notlocked" });
		await env.orchestrator.addLegendToFile("Green", FILE, TAG);
		expect(await read()).toEqual({ color: "Green", status: "notlocked" });
		await env.orchestrator.addLegendLockToFile("Green", FILE, TAG);
		expect(await read()).toEqual({ color: "Green", status: "locked" });
		// a locked entry refuses a new color under any color (A4-13), so unlock first
		await env.orchestrator.removeLegendLockFromFile("Green", FILE, TAG);
		await env.orchestrator.addLegendToFile("Blue", FILE, TAG);
		await env.orchestrator.addLegendToFile("Orange", FILE, TAG);
		expect((await read()).color).toBe("Orange");
		// current behavior: a note an older version left with two colors reports the first in the
		// order Red..Purple (the next set or cycle repairs it, see legendOneColor.test.ts)
		const fm = env.vault.frontmatter.get(FILE)!;
		fm[LEGEND_KEY + "Red"] = [fm[LEGEND_KEY + "Orange"] as string[]][0];
		expect((await read()).color).toBe("Red");
	});

	it("read legend: defaults for an unknown note, and a held flag does not change the answer (A4-16)", async () => {
		env = await createAttrEnv();
		await env.orchestrator.addLegendToFile("Red", FILE, TAG);
		expect(await env.orchestrator.readLegendStatusOfFile("missing.md", TAG)).toEqual({
			color: "",
			status: "notlocked",
		});
		env.setFlag(true);
		expect(await env.orchestrator.readLegendStatusOfFile(FILE, TAG)).toEqual({
			color: "Red",
			status: "notlocked",
		});
		expect(await env.orchestrator.readLegendStatusOfFile(FILE, TAG, true)).toEqual({
			color: "Red",
			status: "notlocked",
		});
	});

	it("read pinned: none, owned, locked, and other tag paths are separate", async () => {
		env = await createAttrEnv();
		const read = (tag = TAG) => env!.orchestrator.readPinnedStatusOfFile(FILE, tag);
		expect(await read()).toEqual({ pinned: false });
		await env.orchestrator.addPinnedToFile(FILE, TAG);
		expect(await read()).toEqual({ pinned: true, status: "notlocked" });
		expect(await read("other")).toEqual({ pinned: false });
		await env.orchestrator.addPinnedLockToFile(FILE, TAG);
		expect(await read()).toEqual({ pinned: true, status: "locked" });
	});

	it("read pinned: unknown note gives pinned false, and a held flag does not change the answer (A4-16)", async () => {
		env = await createAttrEnv();
		await env.orchestrator.addPinnedToFile(FILE, TAG);
		expect(await env.orchestrator.readPinnedStatusOfFile("missing.md", TAG)).toEqual({
			pinned: false,
		});
		env.setFlag(true);
		expect(await env.orchestrator.readPinnedStatusOfFile(FILE, TAG)).toEqual({
			pinned: true,
			status: "notlocked",
		});
		expect(await env.orchestrator.readPinnedStatusOfFile(FILE, TAG, true)).toEqual({
			pinned: true,
			status: "notlocked",
		});
	});

	it("read bookmark: none, set, and other tag paths are separate", async () => {
		env = await createAttrEnv();
		const read = (tag = TAG) => env!.orchestrator.readBookmarkStatusOfFile(FILE, tag);
		expect(await read()).toEqual({ bookmarked: false });
		await env.orchestrator.addBookmarkToFile(FILE, TAG);
		expect(await read()).toEqual({ bookmarked: true });
		expect(await read("other")).toEqual({ bookmarked: false });
		expect(await env.orchestrator.readBookmarkStatusOfFile("missing.md", TAG)).toEqual({
			bookmarked: false,
		});
	});

	it("no reader touches the flag, with or without the owner argument (A4-16)", async () => {
		env = await createAttrEnv();
		const o = env.orchestrator;
		for (const owner of [undefined, true, false]) {
			await o.readLegendStatusOfFile(FILE, TAG, owner);
			await o.readPinnedStatusOfFile(FILE, TAG, owner);
			await o.readBookmarkStatusOfFile(FILE, TAG, owner);
			await o.readLegendStatusOfFile("missing.md", TAG, owner);
			await o.readPinnedStatusOfFile("missing.md", TAG, owner);
			await o.readBookmarkStatusOfFile("missing.md", TAG, owner);
			o.readLegendStatusOfFolder(TAG, owner);
			o.readPinnedStatusOfFolder(TAG, owner);
			o.readBookmarkStatusOfFolder(TAG, owner);
			o.readLegendStatusOfFolder("nope", owner);
			o.readPinnedStatusOfFolder("nope", owner);
			o.readBookmarkStatusOfFolder("nope", owner);
		}
		expect(env.flagWrites).toEqual([]);
	});

	it("a reader never changes the flag that a running action holds (A4-16)", async () => {
		env = await createAttrEnv();
		env.setFlag(true);
		await env.orchestrator.readLegendStatusOfFile(FILE, TAG, true);
		await env.orchestrator.readPinnedStatusOfFile(FILE, TAG, true);
		await env.orchestrator.readBookmarkStatusOfFile(FILE, TAG, true);
		expect(env.flag()).toBe(true);
		expect(env.flagWrites).toEqual([]);
	});

	it("readers started together, as MainView does with Promise.all, all answer for their own note (A4-16)", async () => {
		env = await createAttrEnv({
			"a.md": {
				frontmatter: {
					tags: [TAG],
					[PINNED_KEY]: [`${OWNED}${TAG}`],
					[LEGEND_KEY + "Red"]: [`${OWNED}${TAG}`],
				},
			},
			"b.md": {
				frontmatter: {
					tags: [TAG],
					[PINNED_KEY]: [`${OWNED}${TAG}`],
					[LEGEND_KEY + "Blue"]: [`${LOCKED}${TAG}`],
				},
			},
			"c.md": { frontmatter: { tags: [TAG], [PINNED_KEY]: [`${OWNED}${TAG}`] } },
			"d.md": { frontmatter: { tags: [TAG] } },
		});
		const o = env.orchestrator;
		const pinned = await Promise.all(
			["a.md", "b.md", "c.md", "d.md"].map((p) => o.readPinnedStatusOfFile(p, TAG)),
		);
		expect(pinned).toEqual([
			{ pinned: true, status: "notlocked" },
			{ pinned: true, status: "notlocked" },
			{ pinned: true, status: "notlocked" },
			{ pinned: false },
		]);
		const legends = await Promise.all(
			["a.md", "b.md", "d.md"].map((p) => o.readLegendStatusOfFile(p, TAG)),
		);
		expect(legends).toEqual([
			{ color: "Red", status: "notlocked" },
			{ color: "Blue", status: "locked" },
			{ color: "", status: "notlocked" },
		]);
		expect(env.flagWrites).toEqual([]);
	});

	it("reading the statuses of 50 notes at once gives 50 real answers (A4-16)", async () => {
		const notes: Record<string, { frontmatter: Record<string, unknown> }> = {};
		for (let i = 0; i < 50; i++) {
			notes[`n${i}.md`] = {
				frontmatter: { tags: [TAG], [PINNED_KEY]: [`${OWNED}${TAG}`] },
			};
		}
		env = await createAttrEnv(notes);
		const o = env.orchestrator;
		const results = await Promise.all(
			Object.keys(notes).map((path) => o.readPinnedStatusOfFile(path, TAG)),
		);
		expect(results).toHaveLength(50);
		expect(results.every((r) => r.pinned && r.status === "notlocked")).toBe(true);
	});

	it("a read during a running write gives the old or the new value, never a blank or the busy text (A4-16)", async () => {
		env = await createAttrEnv();
		const o = env.orchestrator;
		const write = o.addPinnedToFile(FILE, TAG);
		expect(env.flag(), "the write holds the flag").toBe(true);
		const duringPinned = await o.readPinnedStatusOfFile(FILE, TAG);
		expect(typeof duringPinned.pinned).toBe("boolean");
		const legendWrite = o.addLegendToFile("Red", FILE, TAG);
		const duringLegend = await o.readLegendStatusOfFile(FILE, TAG);
		expect(duringLegend.status).not.toBe(BUSY_ERROR);
		expect(["", "Red"]).toContain(duringLegend.color);
		await write;
		await legendWrite;
		expect(await o.readPinnedStatusOfFile(FILE, TAG)).toEqual({
			pinned: true,
			status: "notlocked",
		});
	});

	it("a read while the flag is held gives the stored bookmark (A4-16)", async () => {
		env = await createAttrEnv();
		await env.orchestrator.addBookmarkToFile(FILE, TAG);
		env.setFlag(true);
		expect(await env.orchestrator.readBookmarkStatusOfFile(FILE, TAG, true)).toEqual({
			bookmarked: true,
		});
	});
});

describe("readers of folder attributes", () => {
	it("read legend: defaults, then the stored value", async () => {
		env = await createAttrEnv();
		expect(env.orchestrator.readLegendStatusOfFolder(TAG)).toEqual({
			legend: "",
			locked: false,
		});
		await env.orchestrator.addLegendLockToFolder("Blue", TAG);
		expect(env.orchestrator.readLegendStatusOfFolder(TAG)).toEqual({
			legend: "Blue",
			locked: true,
		});
	});

	it("read pinned: defaults, then the stored value; anything but true reads as false", async () => {
		env = await createAttrEnv();
		expect(env.orchestrator.readPinnedStatusOfFolder(TAG)).toEqual({
			pinned: false,
			locked: false,
		});
		await env.orchestrator.addPinnedLockToFolder(TAG);
		expect(env.orchestrator.readPinnedStatusOfFolder(TAG)).toEqual({
			pinned: true,
			locked: true,
		});
	});

	it("read bookmark: defaults, then the stored value", async () => {
		env = await createAttrEnv();
		expect(env.orchestrator.readBookmarkStatusOfFolder(TAG)).toEqual({ bookmarked: false });
		await env.orchestrator.addBookmarkToFolder(TAG);
		expect(env.orchestrator.readBookmarkStatusOfFolder(TAG)).toEqual({ bookmarked: true });
	});

	it("unknown folders read as the defaults", async () => {
		env = await createAttrEnv();
		expect(env.orchestrator.readLegendStatusOfFolder("nope")).toEqual({
			legend: "",
			locked: false,
		});
		expect(env.orchestrator.readPinnedStatusOfFolder("nope")).toEqual({
			pinned: false,
			locked: false,
		});
		expect(env.orchestrator.readBookmarkStatusOfFolder("nope")).toEqual({ bookmarked: false });
	});

	it("while the flag is held, every folder reader still reads the stored value (A4-16)", async () => {
		env = await createAttrEnv();
		await env.orchestrator.addPinnedToFolder(TAG);
		await env.orchestrator.addBookmarkToFolder(TAG);
		await env.orchestrator.addLegendToFolder("Green", TAG);
		env.setFlag(true);
		for (const owner of [undefined, true, false]) {
			expect(env.orchestrator.readPinnedStatusOfFolder(TAG, owner)).toEqual({
				pinned: true,
				locked: false,
			});
			expect(env.orchestrator.readBookmarkStatusOfFolder(TAG, owner)).toEqual({
				bookmarked: true,
			});
			expect(env.orchestrator.readLegendStatusOfFolder(TAG, owner)).toEqual({
				legend: "Green",
				locked: false,
			});
		}
	});
});

// ------------------------------------------------------------------------------------------
// Details of what is stored.

describe("stored values", () => {
	it("a note keeps separate entries per tag path in one list", async () => {
		env = await createAttrEnv();
		await env.orchestrator.addPinnedToFile(FILE, "work");
		await env.orchestrator.addPinnedToFile(FILE, "work/plan");
		expect(env.vault.frontmatter.get(FILE)![PINNED_KEY]).toEqual([
			`${OWNED}work`,
			`${OWNED}work/plan`,
		]);
	});

	it("locking replaces the owned entry in place of keeping both, and unlocking appends the owned one at the end", async () => {
		env = await createAttrEnv();
		await env.orchestrator.addPinnedToFile(FILE, "a");
		await env.orchestrator.addPinnedToFile(FILE, "b");
		await env.orchestrator.addPinnedLockToFile(FILE, "a");
		expect(env.vault.frontmatter.get(FILE)![PINNED_KEY]).toEqual([`${OWNED}b`, `${LOCKED}a`]);
		await env.orchestrator.removePinnedLockFromFile(FILE, "a");
		expect(env.vault.frontmatter.get(FILE)![PINNED_KEY]).toEqual([`${OWNED}b`, `${OWNED}a`]);
	});

	it("current behavior: removing the last entry leaves an empty list in the note", async () => {
		env = await createAttrEnv();
		await env.orchestrator.addPinnedToFile(FILE, TAG);
		await env.orchestrator.removePinnedFromFile(FILE, TAG);
		expect(env.vault.frontmatter.get(FILE)![PINNED_KEY]).toEqual([]);
	});

	it("current behavior: cycling a legend past the last color leaves empty lists for the colors it passed", async () => {
		env = await createAttrEnv();
		for (let i = 0; i < COLORS.length + 1; i++)
			await env.orchestrator.cycleLegendOfFile(FILE, TAG);
		const fm = env.vault.frontmatter.get(FILE)!;
		for (const c of COLORS) expect(fm[LEGEND_KEY + c]).toEqual([]);
	});

	it("the colored entries of two tag paths on one note do not interfere", async () => {
		env = await createAttrEnv();
		await env.orchestrator.addLegendToFile("Red", FILE, "work");
		await env.orchestrator.addLegendToFile("Blue", FILE, "home");
		await env.orchestrator.cycleLegendOfFile(FILE, "work");
		const fm = env.vault.frontmatter.get(FILE)!;
		expect(fm[LEGEND_KEY + "Red"]).toEqual([]);
		expect(fm[LEGEND_KEY + "Orange"]).toEqual([`${OWNED}work`]);
		expect(fm[LEGEND_KEY + "Blue"]).toEqual([`${OWNED}home`]);
	});

	it("the note's tags are left alone by attribute writes", async () => {
		env = await createAttrEnv();
		await env.orchestrator.addPinnedToFile(FILE, TAG);
		await env.orchestrator.cycleBookmarkOfFile(FILE, TAG);
		expect(env.vault.frontmatter.get(FILE)!.tags).toEqual([TAG]);
	});

	it("a folder value written for one tag folder does not show on another", async () => {
		env = await createAttrEnv({
			"a.md": { frontmatter: { tags: ["work"] } },
			"b.md": { frontmatter: { tags: ["home"] } },
		});
		await env.orchestrator.addPinnedToFolder("work");
		expect(env.folderJson("work")!.Pinned).toEqual({ pinned: true, locked: false });
		expect(env.folderJson("home")!.Pinned).toBeUndefined();
	});

	it("a metadata file that holds only a path accepts the first bookmark", async () => {
		env = await createAttrEnv();
		const file = join(
			env.vault.basePath,
			".TagNodeMeta",
			`${createHash("sha256").update(TAG).digest("hex")}.json`,
		);
		writeFileSync(file, JSON.stringify({ path: TAG }), "utf-8");
		const result = await env.orchestrator.addBookmarkToFolder(TAG);
		expect(result).toEqual({ success: true });
		expect(env.folderJson()!.Bookmarked).toBe(true);
	});
});

// ------------------------------------------------------------------------------------------
// The `modified` timestamp of a folder is tested in folderModified.test.ts (A4-15).
