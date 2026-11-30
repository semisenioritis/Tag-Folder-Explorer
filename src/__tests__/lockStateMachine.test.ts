import { afterEach, describe, expect, it } from "vitest";
import {
	createAttrEnv,
	FILE,
	LEGEND_KEY,
	LOCKED,
	OWNED,
	PINNED_KEY,
	TAG,
	orchestratorDriver,
	type AttrEnv,
	type Kind,
	type Op,
} from "./helpers/attributeHarness";

// A4-17 (D-48): every lock and unlock is a checked transition of a small state table, applied in
// one step. A call that does not fit the current state is refused with a message and writes
// nothing. No sequence of calls reaches a state that cannot be left. The lock has no UI yet; these
// tests are its only user.

let env: AttrEnv | undefined;
afterEach(() => {
	env?.dispose();
	env = undefined;
});

const O = `${OWNED}${TAG}`;
const L = `${LOCKED}${TAG}`;
const OTHER_O = `${OWNED}other`;
const OTHER_L = `${LOCKED}other`;
const COLORS = ["Red", "Orange", "Yellow", "Green", "Blue", "Purple"];

type Step = [Op, string?];

/** Runs set-up steps on a fresh vault and returns the driver. All set-up steps must succeed. */
async function arrive(kind: Kind, target: "file" | "folder", steps: Step[]) {
	const e = await createAttrEnv();
	env = e;
	const driver = orchestratorDriver(e, kind, target);
	for (const [op, color] of steps) {
		const result = await driver.run(op, color);
		expect(result.success, `set-up ${op} ${color ?? ""}`).toBe(true);
	}
	return { e, driver };
}

function noteFrontmatter(e: AttrEnv): Record<string, unknown> {
	return structuredClone(e.vault.frontmatter.get(FILE) ?? {});
}

interface Row {
	/** Name of the state the call starts from. */
	from: string;
	steps: Step[];
	op: Op;
	color?: string;
	/** Expected error text, or undefined when the call succeeds. */
	error?: string;
	/** The state after the call. */
	state: unknown;
}

async function check(kind: Kind, target: "file" | "folder", row: Row) {
	const { e, driver } = await arrive(kind, target, row.steps);
	const beforeNote = noteFrontmatter(e);
	const beforeFolder = e.folderJson();
	const writesBefore = e.vault.processFrontMatterCalls.length;
	const outcome = await driver.run(row.op, row.color);
	if (row.error === undefined) {
		expect(outcome.success, "call succeeds").toBe(true);
	} else {
		expect(outcome.success, "call is refused").toBe(false);
		expect(outcome.error).toBe(row.error);
		// a refused call writes nothing
		expect(noteFrontmatter(e)).toEqual(beforeNote);
		expect(e.folderJson()).toEqual(beforeFolder);
		expect(e.vault.processFrontMatterCalls.length).toBe(writesBefore);
	}
	expect(driver.state()).toEqual(row.state);
	expect(e.flag(), "flag released").toBe(false);
}

// ------------------------------------------------------------------------------------------
// Note legend: state per tag path is none, owned(c) or locked(c).

const ALREADY_LOCKED = `File already has locked tag path: ${L}`;
const noteLegendRows: Row[] = [
	{ from: "none", steps: [], op: "lock", color: "Blue", state: { Blue: [L] } },
	{
		from: "none",
		steps: [],
		op: "unlock",
		color: "Blue",
		error: "Legend doesn't exist",
		state: {},
	},
	{ from: "owned(Red)", steps: [["add", "Red"]], op: "lock", color: "Red", state: { Red: [L] } },
	// the color argument is only used when there is no entry yet: lock acts on the color it has
	{ from: "owned(Red)", steps: [["add", "Red"]], op: "lock", color: "Blue", state: { Red: [L] } },
	{
		from: "owned(Red)",
		steps: [["add", "Red"]],
		op: "unlock",
		color: "Red",
		error: "Legend is already unlocked",
		state: { Red: [O] },
	},
	{
		from: "owned(Red)",
		steps: [["add", "Red"]],
		op: "unlock",
		color: "Blue",
		error: "Legend is already unlocked",
		state: { Red: [O] },
	},
	{
		from: "locked(Red)",
		steps: [
			["add", "Red"],
			["lock", "Red"],
		],
		op: "lock",
		color: "Blue",
		error: ALREADY_LOCKED,
		state: { Red: [L] },
	},
	{
		from: "locked(Red)",
		steps: [
			["add", "Red"],
			["lock", "Red"],
		],
		op: "unlock",
		color: "Red",
		state: { Red: [O] },
	},
	{
		from: "locked(Red)",
		steps: [
			["add", "Red"],
			["lock", "Red"],
		],
		op: "unlock",
		color: "Blue",
		state: { Red: [O] },
	},
];

describe("note legend lock and unlock", () => {
	it.each(noteLegendRows.map((r) => [`${r.from}: ${r.op} ${r.color ?? ""}`, r] as const))(
		"%s",
		async (_name, row) => {
			await check("legend", "file", row);
		},
	);

	it("keeps the entries of other tag paths when it locks and unlocks", async () => {
		const { e, driver } = await arrive("legend", "file", [["add", "Red"]]);
		e.vault.frontmatter.get(FILE)![LEGEND_KEY + "Red"] = [OTHER_O, O, OTHER_L];
		expect((await driver.run("lock", "Red")).success).toBe(true);
		expect(e.vault.frontmatter.get(FILE)![LEGEND_KEY + "Red"]).toEqual([OTHER_O, OTHER_L, L]);
		expect((await driver.run("unlock", "Red")).success).toBe(true);
		expect(e.vault.frontmatter.get(FILE)![LEGEND_KEY + "Red"]).toEqual([OTHER_O, OTHER_L, O]);
	});

	it("repairs an owned entry left under two colors: lock leaves one locked entry", async () => {
		const { e, driver } = await arrive("legend", "file", []);
		const fm = e.vault.frontmatter.get(FILE)!;
		fm[LEGEND_KEY + "Red"] = [O];
		fm[LEGEND_KEY + "Blue"] = [O];
		expect((await driver.run("lock", "Green")).success).toBe(true);
		expect(driver.state()).toEqual({ Red: [L] });
	});

	it("never leaves an owned and a locked entry for one tag path after unlock", async () => {
		const { e, driver } = await arrive("legend", "file", []);
		const fm = e.vault.frontmatter.get(FILE)!;
		fm[LEGEND_KEY + "Red"] = [L];
		fm[LEGEND_KEY + "Blue"] = [O];
		expect((await driver.run("unlock", "Red")).success).toBe(true);
		expect(driver.state()).toEqual({ Blue: [O] });
	});
});

// ------------------------------------------------------------------------------------------
// Note pinned.

const pinnedRows: Row[] = [
	{ from: "none", steps: [], op: "lock", state: [L] },
	{ from: "none", steps: [], op: "unlock", error: "Pinned doesn't exist", state: [] },
	{ from: "owned", steps: [["add"]], op: "lock", state: [L] },
	{
		from: "owned",
		steps: [["add"]],
		op: "unlock",
		error: "Pinned is already unlocked",
		state: [O],
	},
	{
		from: "locked",
		steps: [["lock"]],
		op: "lock",
		error: ALREADY_LOCKED,
		state: [L],
	},
	{ from: "locked", steps: [["lock"]], op: "unlock", state: [O] },
];

describe("note pinned lock and unlock", () => {
	it.each(pinnedRows.map((r) => [`${r.from}: ${r.op}`, r] as const))("%s", async (_name, row) => {
		await check("pinned", "file", row);
	});

	it("keeps the entries of other tag paths", async () => {
		const { e, driver } = await arrive("pinned", "file", [["add"]]);
		e.vault.frontmatter.get(FILE)![PINNED_KEY] = [OTHER_O, O, OTHER_L];
		await driver.run("lock");
		expect(driver.state()).toEqual([OTHER_O, OTHER_L, L]);
		await driver.run("unlock");
		expect(driver.state()).toEqual([OTHER_O, OTHER_L, O]);
	});

	it("unlock does not add a second owned entry when one is already there", async () => {
		const { e, driver } = await arrive("pinned", "file", []);
		e.vault.frontmatter.get(FILE)![PINNED_KEY] = [O, L];
		expect((await driver.run("unlock")).success).toBe(true);
		expect(driver.state()).toEqual([O]);
	});
});

// ------------------------------------------------------------------------------------------
// Folder legend (SelfLegend) and folder pinned (Pinned).

const folderLegendRows: Row[] = [
	{
		from: "none",
		steps: [],
		op: "unlock",
		color: "Red",
		error: "SelfLegend is already unlocked",
		state: null,
	},
	{ from: "none", steps: [], op: "lock", color: "Red", state: { legend: "Red", locked: true } },
	{ from: "none", steps: [], op: "lock", state: { legend: "", locked: true } },
	{
		from: "unlocked(Red)",
		steps: [["add", "Red"]],
		op: "unlock",
		error: "SelfLegend is already unlocked",
		state: { legend: "Red", locked: false },
	},
	{
		from: "unlocked(Red)",
		steps: [["add", "Red"]],
		op: "lock",
		color: "Blue",
		state: { legend: "Red", locked: true },
	},
	{
		from: "locked(Red)",
		steps: [["lock", "Red"]],
		op: "lock",
		color: "Blue",
		error: "SelfLegend is already locked",
		state: { legend: "Red", locked: true },
	},
	{
		from: "locked(Red)",
		steps: [["lock", "Red"]],
		op: "unlock",
		color: "Blue",
		state: { legend: "Red", locked: false },
	},
];

const UNPINNED = { pinned: false, locked: false };
const PINNED = { pinned: true, locked: false };
const PIN_LOCKED = { pinned: true, locked: true };
const folderPinnedRows: Row[] = [
	{ from: "none", steps: [], op: "lock", state: PIN_LOCKED },
	{
		from: "none",
		steps: [],
		op: "unlock",
		error: "Folder is already unlocked",
		state: null,
	},
	{ from: "unpinned", steps: [["add"], ["remove"]], op: "lock", state: PIN_LOCKED },
	{
		from: "unpinned",
		steps: [["add"], ["remove"]],
		op: "unlock",
		error: "Folder is already unlocked",
		state: UNPINNED,
	},
	{ from: "pinned", steps: [["add"]], op: "lock", state: PIN_LOCKED },
	{
		from: "pinned",
		steps: [["add"]],
		op: "unlock",
		error: "Folder is already unlocked",
		state: PINNED,
	},
	{
		from: "locked",
		steps: [["lock"]],
		op: "lock",
		error: "Folder is already locked",
		state: PIN_LOCKED,
	},
	{ from: "locked", steps: [["lock"]], op: "unlock", state: PINNED },
];

describe("folder legend lock and unlock", () => {
	it.each(folderLegendRows.map((r) => [`${r.from}: ${r.op} ${r.color ?? ""}`, r] as const))(
		"%s",
		async (_name, row) => {
			await check("legend", "folder", row);
		},
	);
});

describe("folder pinned lock and unlock", () => {
	it.each(folderPinnedRows.map((r) => [`${r.from}: ${r.op}`, r] as const))(
		"%s",
		async (_name, row) => {
			await check("pinned", "folder", row);
		},
	);

	it("a refused lock does not refresh modified", async () => {
		const { e, driver } = await arrive("pinned", "folder", [["lock"]]);
		const json = e.folderJson()!;
		json.modified = "2000-01-01T00:00:00.000Z";
		const { writeFileSync } = await import("node:fs");
		const { createHash } = await import("node:crypto");
		const { join } = await import("node:path");
		writeFileSync(
			join(
				e.vault.basePath,
				".TagNodeMeta",
				`${createHash("sha256").update(TAG).digest("hex")}.json`,
			),
			JSON.stringify(json, null, 2),
			"utf-8",
		);
		// The store answers from memory, so read the edited file in.
		await e.store.load();
		await driver.run("lock");
		expect(e.folderJson()!.modified).toBe("2000-01-01T00:00:00.000Z");
	});
});

// ------------------------------------------------------------------------------------------
// Lock then unlock returns to the previous state, color included.

describe("lock then unlock", () => {
	it.each(COLORS)("a note's legend %s is back to owned", async (color) => {
		const { driver } = await arrive("legend", "file", [["add", color]]);
		const before = driver.state();
		await driver.run("lock", color);
		await driver.run("unlock", color);
		expect(driver.state()).toEqual(before);
	});

	it("a note's pin is back to owned", async () => {
		const { driver } = await arrive("pinned", "file", [["add"]]);
		const before = driver.state();
		await driver.run("lock");
		await driver.run("unlock");
		expect(driver.state()).toEqual(before);
	});

	it.each(COLORS)("a folder's legend %s keeps its color", async (color) => {
		const { driver } = await arrive("legend", "folder", [["add", color]]);
		const before = driver.state();
		await driver.run("lock", "Red");
		await driver.run("unlock", "Red");
		expect(driver.state()).toEqual(before);
	});

	it("a pinned folder is back to pinned", async () => {
		const { driver } = await arrive("pinned", "folder", [["add"]]);
		const before = driver.state();
		await driver.run("lock");
		await driver.run("unlock");
		expect(driver.state()).toEqual(before);
	});
});

// ------------------------------------------------------------------------------------------
// Check and write happen in one step: two changes to the same note, started without waiting for
// each other, must both survive.

describe("two changes to one note started together", () => {
	it("locking two tag paths of the same pinned list keeps both locks", async () => {
		env = await createAttrEnv();
		const o = env.orchestrator;
		const fm = env.vault.frontmatter.get(FILE)!;
		fm[PINNED_KEY] = [O, OTHER_O];
		// owner = false: both run at once, as nested calls of one action would
		await Promise.all([
			o.addPinnedLockToFile(FILE, TAG, false),
			o.addPinnedLockToFile(FILE, "other", false),
		]);
		expect(fm[PINNED_KEY]).toEqual([L, OTHER_L]);
	});

	it("an unlock and a lock on the same legend color keep both results", async () => {
		env = await createAttrEnv();
		const o = env.orchestrator;
		const fm = env.vault.frontmatter.get(FILE)!;
		fm[LEGEND_KEY + "Red"] = [L, OTHER_O];
		await Promise.all([
			o.removeLegendLockFromFile("Red", FILE, TAG, false),
			o.addLegendLockToFile("Red", FILE, "other", false),
		]);
		expect(new Set(fm[LEGEND_KEY + "Red"] as string[])).toEqual(new Set([O, OTHER_L]));
	});
});

// ------------------------------------------------------------------------------------------
// A long random sequence with a fixed seed keeps the invariants.

function mulberry32(seed: number): () => number {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

describe("invariants over a random sequence (fixed seed)", () => {
	const ops: Op[] = ["add", "remove", "cycle", "update", "lock", "unlock"];

	function entriesPerPath(fm: Record<string, unknown>, keys: string[]): Map<string, string[]> {
		const out = new Map<string, string[]>();
		for (const key of keys) {
			const list = fm[key];
			if (!Array.isArray(list)) continue;
			for (const entry of list as string[]) {
				if (typeof entry !== "string") continue;
				const path = entry.replace(OWNED, "").replace(LOCKED, "");
				(out.get(path) ?? out.set(path, []).get(path)!).push(entry);
			}
		}
		return out;
	}

	it("a note's legend: one entry per tag path, a refused call writes nothing", async () => {
		env = await createAttrEnv();
		const rand = mulberry32(17);
		const driver = orchestratorDriver(env, "legend", "file");
		const keys = COLORS.map((c) => LEGEND_KEY + c);
		for (let i = 0; i < 300; i++) {
			const op = ops[Math.floor(rand() * ops.length)];
			const color = COLORS[Math.floor(rand() * COLORS.length)];
			const before = noteFrontmatter(env);
			const outcome = await driver.run(op, color);
			if (!outcome.success)
				expect(noteFrontmatter(env), `step ${i} ${op} refused`).toEqual(before);
			for (const entries of entriesPerPath(noteFrontmatter(env), keys).values()) {
				expect(entries, `step ${i} after ${op} ${color}`).toHaveLength(1);
			}
			expect(env.flag()).toBe(false);
		}
	});

	it("a note's pin: never owned and locked at once, no repeats", async () => {
		env = await createAttrEnv();
		const rand = mulberry32(23);
		const driver = orchestratorDriver(env, "pinned", "file");
		for (let i = 0; i < 300; i++) {
			const op = ops[Math.floor(rand() * ops.length)];
			if (op === "update") continue;
			const before = noteFrontmatter(env);
			const outcome = await driver.run(op);
			if (!outcome.success)
				expect(noteFrontmatter(env), `step ${i} ${op} refused`).toEqual(before);
			for (const entries of entriesPerPath(noteFrontmatter(env), [PINNED_KEY]).values()) {
				expect(entries, `step ${i} after ${op}`).toHaveLength(1);
			}
		}
	});

	it("a folder's pin: locked always means pinned, and a refused call leaves the file alone", async () => {
		env = await createAttrEnv();
		const rand = mulberry32(31);
		const driver = orchestratorDriver(env, "pinned", "folder");
		for (let i = 0; i < 300; i++) {
			const op = ops[Math.floor(rand() * ops.length)];
			if (op === "update") continue;
			const before = env.folderJson();
			const outcome = await driver.run(op);
			if (!outcome.success)
				expect(env.folderJson(), `step ${i} ${op} refused`).toEqual(before);
			const state = driver.state() as { pinned: boolean; locked: boolean } | null;
			if (state?.locked) expect(state.pinned, `step ${i} after ${op}`).toBe(true);
		}
	});

	it("a folder's legend: locked blocks every change until unlocked", async () => {
		env = await createAttrEnv();
		const rand = mulberry32(47);
		const driver = orchestratorDriver(env, "legend", "folder");
		for (let i = 0; i < 300; i++) {
			const op = ops[Math.floor(rand() * ops.length)];
			const color = COLORS[Math.floor(rand() * COLORS.length)];
			const before = env.folderJson();
			const stateBefore = driver.state() as { legend: string; locked: boolean } | null;
			const outcome = await driver.run(op, color);
			if (!outcome.success)
				expect(env.folderJson(), `step ${i} ${op} refused`).toEqual(before);
			if (stateBefore?.locked && op !== "unlock") {
				expect(driver.state(), `step ${i}: ${op} while locked`).toEqual(stateBefore);
			}
		}
	});
});
