import { LOCKED, OWNED, TAG, type Kind, type Op, type Target } from "./attributeHarness";

// A7-03: the legend, pinned and bookmark behavior of today's Orchestrator, as data.
//
// Each scenario runs its steps in order on a fresh vault whose note `n.md` is tagged `work`, and
// checks the outcome and the normalized state after every step. The state is:
//   file legend    { <color>: [entries] }, colors with no entries left out
//   file pinned    [entries]            file bookmark [entries]
//   folder legend  { legend, locked } | null     (the SelfLegend value in the folder JSON)
//   folder pinned  { pinned, locked } | null     folder bookmark  boolean | null
// B3 reuses this table with a driver for the new attribute engine. A scenario whose name starts
// with "current behavior" records something odd on purpose (see the decisions log).

const O = `${OWNED}${TAG}`; // 🏠/work
const L = `${LOCKED}${TAG}`; // 🔒/ work

export interface Step {
	op: Op;
	color?: string;
	ok: boolean;
	/** Exact error text when the step fails. */
	error?: string;
	state: unknown;
}

export interface Scenario {
	name: string;
	kind: Kind;
	target: Target;
	steps: Step[];
}

const ok = (op: Op, state: unknown, color?: string): Step => ({ op, color, ok: true, state });
const no = (op: Op, error: string, state: unknown, color?: string): Step => ({
	op,
	color,
	ok: false,
	error,
	state,
});

const NOT_FOUND_OWNED = `File doesn't have prefixed tag path: ${O}`;
const ALREADY_OWNED = `File already has prefixed tag path: ${O}`;
const ALREADY_LOCKED = `File already has locked tag path: ${L}`;
const HAS_LOCKED = `File has locked tag path: ${L}`;

export const scenarios: Scenario[] = [
	// ---------- file legend ----------
	{
		name: "add, repeat and remove",
		kind: "legend",
		target: "file",
		steps: [
			ok("add", { Red: [O] }, "Red"),
			no("add", "This note's legend is already Red", { Red: [O] }, "Red"),
			ok("remove", {}, "Red"),
			no("remove", NOT_FOUND_OWNED, {}, "Red"),
		],
	},
	{
		name: "adding a second color replaces the first, so a note has one color per tag (A4-13)",
		kind: "legend",
		target: "file",
		steps: [
			ok("add", { Red: [O] }, "Red"),
			ok("add", { Blue: [O] }, "Blue"),
			no("add", "This note's legend is already Blue", { Blue: [O] }, "Blue"),
			ok("add", { Red: [O] }, "Red"),
		],
	},
	{
		name: "cycle goes Red, Orange, Yellow, Green, Blue, Purple, none, and wraps",
		kind: "legend",
		target: "file",
		steps: [
			ok("cycle", { Red: [O] }),
			ok("cycle", { Orange: [O] }),
			ok("cycle", { Yellow: [O] }),
			ok("cycle", { Green: [O] }),
			ok("cycle", { Blue: [O] }),
			ok("cycle", { Purple: [O] }),
			ok("cycle", {}),
			ok("cycle", { Red: [O] }),
		],
	},
	{
		name: "update moves the entry to the new color, and an empty color clears it",
		kind: "legend",
		target: "file",
		steps: [
			ok("update", { Blue: [O] }, "Blue"),
			ok("update", { Green: [O] }, "Green"),
			ok("update", {}, ""),
		],
	},
	{
		name: "lock blocks add, remove, cycle and update; unlock restores the owned entry",
		kind: "legend",
		target: "file",
		steps: [
			ok("add", { Red: [O] }, "Red"),
			ok("lock", { Red: [L] }, "Red"),
			no("lock", ALREADY_LOCKED, { Red: [L] }, "Red"),
			no("add", ALREADY_LOCKED, { Red: [L] }, "Red"),
			// a locked entry under any color refuses a set (A4-13)
			no("add", ALREADY_LOCKED, { Red: [L] }, "Blue"),
			no("remove", HAS_LOCKED, { Red: [L] }, "Red"),
			// current behavior (fixed in A4-14): this message is a plain string, so the placeholder is not filled in
			no("cycle", "File has locked tag path: ${lockedTagPath}", { Red: [L] }),
			no("update", "File has locked tag path: ${lockedTagPath}", { Red: [L] }, "Blue"),
			ok("unlock", { Red: [O] }, "Red"),
			no("unlock", "Legend is already unlocked", { Red: [O] }, "Red"),
			ok("remove", {}, "Red"),
			no("unlock", "Legend doesn't exist", {}, "Red"),
		],
	},
	{
		name: "lock works without an owned entry and adds the locked one",
		kind: "legend",
		target: "file",
		steps: [ok("lock", { Blue: [L] }, "Blue")],
	},

	// ---------- file pinned ----------
	{
		name: "add, repeat, remove and cycle",
		kind: "pinned",
		target: "file",
		steps: [
			ok("add", [O]),
			no("add", ALREADY_OWNED, [O]),
			ok("remove", []),
			no("remove", NOT_FOUND_OWNED, []),
			ok("cycle", [O]),
			ok("cycle", []),
		],
	},
	{
		name: "lock blocks add, remove and cycle; unlock restores the owned entry",
		kind: "pinned",
		target: "file",
		steps: [
			ok("add", [O]),
			ok("lock", [L]),
			no("lock", ALREADY_LOCKED, [L]),
			no("add", HAS_LOCKED, [L]),
			no("remove", HAS_LOCKED, [L]),
			no("cycle", `File is locked, cannot toggle: ${L}`, [L]),
			ok("unlock", [O]),
			no("unlock", "Pinned is already unlocked", [O]),
			ok("remove", []),
			no("unlock", "Pinned doesn't exist", []),
		],
	},
	{
		name: "lock works without an owned entry and adds the locked one",
		kind: "pinned",
		target: "file",
		steps: [ok("lock", [L])],
	},

	// ---------- file bookmark ----------
	{
		name: "add, repeat, remove and cycle",
		kind: "bookmark",
		target: "file",
		steps: [
			ok("add", [O]),
			no("add", ALREADY_OWNED, [O]),
			ok("remove", []),
			no("remove", NOT_FOUND_OWNED, []),
			ok("cycle", [O]),
			ok("cycle", []),
		],
	},

	// ---------- folder legend ----------
	{
		name: "add sets the color on a folder without one",
		kind: "legend",
		target: "folder",
		steps: [ok("add", { legend: "Red", locked: false }, "Red")],
	},
	{
		name: "cycle goes Red, Orange, Yellow, Green, Blue, Purple, none, and wraps",
		kind: "legend",
		target: "folder",
		steps: [
			ok("cycle", { legend: "Red", locked: false }),
			ok("cycle", { legend: "Orange", locked: false }),
			ok("cycle", { legend: "Yellow", locked: false }),
			ok("cycle", { legend: "Green", locked: false }),
			ok("cycle", { legend: "Blue", locked: false }),
			ok("cycle", { legend: "Purple", locked: false }),
			ok("cycle", { legend: "", locked: false }),
			ok("cycle", { legend: "Red", locked: false }),
		],
	},
	{
		name: "update sets the color, and replaces an earlier one",
		kind: "legend",
		target: "folder",
		steps: [
			ok("update", { legend: "Blue", locked: false }, "Blue"),
			ok("update", { legend: "Green", locked: false }, "Green"),
		],
	},
	{
		name: "set replaces the color, the same color is refused, clear removes it, clearing again is refused (A4-12)",
		kind: "legend",
		target: "folder",
		steps: [
			ok("add", { legend: "Red", locked: false }, "Red"),
			ok("add", { legend: "Blue", locked: false }, "Blue"),
			no(
				"add",
				"This folder's legend is already Blue",
				{ legend: "Blue", locked: false },
				"Blue",
			),
			ok("remove", { legend: "", locked: false }),
			no("remove", "This folder has no legend color to remove", {
				legend: "",
				locked: false,
			}),
			ok("add", { legend: "Green", locked: false }, "Green"),
		],
	},
	{
		name: "clear on a folder with no legend is refused and writes nothing (A4-12)",
		kind: "legend",
		target: "folder",
		steps: [no("remove", "This folder has no legend color to remove", null)],
	},
	{
		name: "a locked legend refuses add, remove, cycle, update and a second lock",
		kind: "legend",
		target: "folder",
		steps: [
			ok("lock", { legend: "Red", locked: true }, "Red"),
			no("lock", "SelfLegend is already locked", { legend: "Red", locked: true }, "Red"),
			no("add", "SelfLegend is locked", { legend: "Red", locked: true }, "Blue"),
			no("remove", "SelfLegend is locked", { legend: "Red", locked: true }),
			no("cycle", "SelfLegend is locked", { legend: "Red", locked: true }),
			no("update", "SelfLegend is locked", { legend: "Red", locked: true }, "Blue"),
		],
	},
	{
		name: "lock keeps the stored color and unlock gives it back; each is refused in the wrong state (A4-12)",
		kind: "legend",
		target: "folder",
		steps: [
			no("unlock", "SelfLegend is already unlocked", null, "Green"),
			ok("add", { legend: "Red", locked: false }, "Red"),
			no(
				"unlock",
				"SelfLegend is already unlocked",
				{ legend: "Red", locked: false },
				"Green",
			),
			// the color argument is only used when there is no legend yet
			ok("lock", { legend: "Red", locked: true }, "Blue"),
			no("lock", "SelfLegend is already locked", { legend: "Red", locked: true }, "Blue"),
			ok("unlock", { legend: "Red", locked: false }, "Green"),
			ok("lock", { legend: "Red", locked: true }, "Red"),
		],
	},
	// ---------- folder pinned ----------
	{
		name: "add, repeat, remove and cycle",
		kind: "pinned",
		target: "folder",
		steps: [
			ok("add", { pinned: true, locked: false }),
			no("add", "Folder is already pinned", { pinned: true, locked: false }),
			ok("remove", { pinned: false, locked: false }),
			ok("remove", { pinned: false, locked: false }),
			ok("cycle", { pinned: true, locked: false }),
			ok("cycle", { pinned: false, locked: false }),
		],
	},
	{
		name: "lock pins the folder and blocks remove and cycle; unlock keeps it pinned",
		kind: "pinned",
		target: "folder",
		steps: [
			ok("lock", { pinned: true, locked: true }),
			no("lock", "Folder is already locked", { pinned: true, locked: true }),
			no("add", "Folder is already pinned", { pinned: true, locked: true }),
			no("remove", "Folder pin is locked", { pinned: true, locked: true }),
			no("cycle", "Cannot toggle, folder is locked", { pinned: true, locked: true }),
			ok("unlock", { pinned: true, locked: false }),
			no("unlock", "Folder is already unlocked", { pinned: true, locked: false }),
		],
	},
	{
		name: "current behavior: unlock on a folder that was never pinned pins it",
		kind: "pinned",
		target: "folder",
		steps: [ok("unlock", { pinned: true, locked: false })],
	},
	{
		name: "remove on a folder with no pin state writes an unpinned state",
		kind: "pinned",
		target: "folder",
		steps: [ok("remove", { pinned: false, locked: false })],
	},

	// ---------- folder bookmark ----------
	{
		name: "add, repeat, remove and cycle",
		kind: "bookmark",
		target: "folder",
		steps: [
			// current behavior: the call is refused, but a false value is written to the folder anyway
			no("remove", "Bookmarked is already false", false),
			ok("add", true),
			no("add", "Bookmarked is already true", true),
			ok("remove", false),
			no("remove", "Bookmarked is already false", false),
			ok("cycle", true),
			ok("cycle", false),
			ok("cycle", true),
		],
	},
];
