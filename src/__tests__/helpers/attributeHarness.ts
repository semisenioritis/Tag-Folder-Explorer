import type { FolderMetaStore } from "../../io/folderMetaStore";
import { Orchestrator } from "../../orchestrator";
import type { TagFolderPluginSettings } from "../../settings";
import { TreeRoot } from "../../TreeRoot";
import { createFakeVault, type FakeNote, type FakeVault } from "./fakeVault";

// A7-03 harness: an Orchestrator over a fake vault, plus the generic "driver" the attribute
// scenario table talks to. B3 reuses the table in attributeScenarios.ts and only has to supply a
// driver for the new engine.

export const OWNED = "\u{1F3E0}/"; // 🏠/<tagPath>  an entry the user set
export const LOCKED = "\u{1F512}/ "; // 🔒/ <tagPath> a locked entry (note the space)
export const LEGEND_KEY = "\u{1F3F7}-Legend-"; // 🏷-Legend-<color>
export const PINNED_KEY = "\u{1F3F7}-Pinned";
export const BOOKMARK_KEY = "\u{1F3F7}-Bookmarked";

export type Kind = "legend" | "pinned" | "bookmark";
export type Target = "file" | "folder";
export type Op = "add" | "remove" | "cycle" | "update" | "lock" | "unlock";

export const COLORS = ["Red", "Orange", "Yellow", "Green", "Blue", "Purple"] as const;

export const TAG = "work";
export const FILE = "n.md";

const settings: TagFolderPluginSettings = {
	folderPathsToSkip: "",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

export interface AttrEnv {
	vault: FakeVault;
	tree: TreeRoot;
	/** The folder metadata store the tree and the orchestrator use. */
	store: FolderMetaStore;
	orchestrator: Orchestrator;
	/** Every value written to the shared flag, in order. */
	flagWrites: boolean[];
	flag(): boolean;
	setFlag(value: boolean): void;
	/** The parsed `.TagNodeMeta` JSON of a tag folder, or null when there is none. */
	folderJson(tagPath?: string): Record<string, unknown> | null;
	dispose(): void;
}

/** A vault with one note `n.md` tagged `work`, so the tag folder `work` exists. */
export async function createAttrEnv(
	notes: Record<string, FakeNote> = { [FILE]: { frontmatter: { tags: [TAG] } } },
	/** Runs before the tree is built, for example to put files in `.TagNodeMeta`. */
	seed?: (vault: FakeVault) => void,
): Promise<AttrEnv> {
	const vault = createFakeVault(notes);
	seed?.(vault);
	const tree = await TreeRoot.create(vault.app, settings);
	let flag = false;
	const flagWrites: boolean[] = [];
	const plugin = {
		getTagExplorerInconsistentStateFlag: () => flag,
		setTagExplorerInconsistentStateFlag: (v: boolean) => {
			flag = v;
			flagWrites.push(v);
		},
		broadcastTreeUpdate: () => {},
	};
	const orchestrator = new Orchestrator(vault.app, tree, plugin as never);
	return {
		vault,
		tree,
		store: tree.getStore(),
		orchestrator,
		flagWrites,
		flag: () => flag,
		setFlag: (v) => {
			flag = v;
		},
		// What the store holds. After an awaited operation this is also what is on disk.
		folderJson: (tagPath = TAG) =>
			(tree.getStore().get(tagPath) as Record<string, unknown> | undefined) ?? null,
		dispose: () => vault.dispose(),
	};
}

export interface Outcome {
	success: boolean;
	error?: unknown;
}

/** What a scenario step needs from an implementation of the attributes. */
export interface AttributeDriver {
	run(op: Op, color?: string): Promise<Outcome>;
	/** Normalized state, see `attributeScenarios.ts`. */
	state(): unknown;
}

const asOutcome = (r: { success: boolean; error?: unknown }): Outcome =>
	r.success ? { success: true } : { success: false, error: r.error };

type Fn = (...args: never[]) => Promise<{ success: boolean; error?: unknown }>;

/** The driver for today's Orchestrator. */
export function orchestratorDriver(env: AttrEnv, kind: Kind, target: Target): AttributeDriver {
	const o = env.orchestrator as unknown as Record<string, Fn>;
	const call = (name: string, ...args: unknown[]) =>
		(o[name] as unknown as (...a: unknown[]) => Promise<Outcome>)(...args).then(asOutcome);

	const unsupported = (op: Op) => Promise.reject(new Error(`${kind}/${target} has no ${op}`));

	if (target === "file") {
		const fileState = (key: string) => {
			const fm = env.vault.frontmatter.get(FILE) ?? {};
			const v = fm[key];
			return Array.isArray(v) ? (v as string[]) : v === undefined ? [] : [v as string];
		};
		if (kind === "legend") {
			return {
				run: (op, color = "") => {
					switch (op) {
						case "add":
							return call("addLegendToFile", color, FILE, TAG);
						case "remove":
							return call("removeLegendFromFile", color, FILE, TAG);
						case "cycle":
							return call("cycleLegendOfFile", FILE, TAG);
						case "update":
							return call("updateLegendOfFile", color, FILE, TAG);
						case "lock":
							return call("addLegendLockToFile", color, FILE, TAG);
						case "unlock":
							return call("removeLegendLockFromFile", color, FILE, TAG);
					}
				},
				// color -> entries, colors with no entries left out
				state: () => {
					const out: Record<string, string[]> = {};
					for (const c of COLORS) {
						const list = fileState(LEGEND_KEY + c);
						if (list.length) out[c] = list;
					}
					return out;
				},
			};
		}
		const key = kind === "pinned" ? PINNED_KEY : BOOKMARK_KEY;
		const name = kind === "pinned" ? "Pinned" : "Bookmark";
		return {
			run: (op) => {
				switch (op) {
					case "add":
						return call(`add${name}ToFile`, FILE, TAG);
					case "remove":
						return call(`remove${name}FromFile`, FILE, TAG);
					case "cycle":
						return call(`cycle${name}OfFile`, FILE, TAG);
					case "lock":
						return kind === "pinned"
							? call("addPinnedLockToFile", FILE, TAG)
							: unsupported(op);
					case "unlock":
						return kind === "pinned"
							? call("removePinnedLockFromFile", FILE, TAG)
							: unsupported(op);
					default:
						return unsupported(op);
				}
			},
			state: () => fileState(key),
		};
	}

	// folder
	if (kind === "legend") {
		return {
			run: (op, color = "") => {
				switch (op) {
					case "add":
						return call("addLegendToFolder", color, TAG);
					case "remove":
						return call("removeLegendFromFolder", TAG);
					case "cycle":
						return call("cycleLegendForFolder", TAG);
					case "update":
						return call("updateLegendForFolder", color, TAG);
					case "lock":
						return call("addLegendLockToFolder", color, TAG);
					case "unlock":
						return call("removeLegendLockFromFolder", color, TAG);
				}
			},
			state: () => env.folderJson()?.SelfLegend ?? null,
		};
	}
	if (kind === "pinned") {
		return {
			run: (op) => {
				switch (op) {
					case "add":
						return call("addPinnedToFolder", TAG);
					case "remove":
						return call("removePinnedFromFolder", TAG);
					case "cycle":
						return call("cyclePinnedOfFolder", TAG);
					case "lock":
						return call("addPinnedLockToFolder", TAG);
					case "unlock":
						return call("removePinnedLockFromFolder", TAG);
					default:
						return unsupported(op);
				}
			},
			state: () => env.folderJson()?.Pinned ?? null,
		};
	}
	return {
		run: (op) => {
			switch (op) {
				case "add":
					return call("addBookmarkToFolder", TAG);
				case "remove":
					return call("removeBookmarkFromFolder", TAG);
				case "cycle":
					return call("cycleBookmarkOfFolder", TAG);
				default:
					return unsupported(op);
			}
		},
		state: () => env.folderJson()?.Bookmarked ?? null,
	};
}
