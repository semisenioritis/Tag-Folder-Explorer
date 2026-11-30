import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
	metadataAddNewProperty,
	metadataAppendToProperty,
	metadataRemoveSpecificProperty,
	metadataReplaceExistingProperty,
} from "../fileEditor";
import {
	createAttrEnv,
	orchestratorDriver,
	TAG,
	type AttrEnv,
	type Kind,
	type Op,
} from "./helpers/attributeHarness";

// A4-15 (D-45): `modified` in a folder's JSON means "the last time this folder's data changed".
// It is set in the lowest write layer (the metadata* functions of fileEditor), inside the same
// write, on every write that changes a value. A refused call, or one that would store what is
// already stored, writes nothing and leaves `modified` alone. `created` is never touched.

let env: AttrEnv | undefined;
afterEach(() => {
	env?.dispose();
	env = undefined;
});

const OLD = "2000-01-01T00:00:00.000Z";

function jsonPath(e: AttrEnv, tagPath = TAG): string {
	return join(
		e.vault.basePath,
		".TagNodeMeta",
		`${createHash("sha256").update(tagPath).digest("hex")}.json`,
	);
}

/** Sets `modified` (and `created`) of the folder JSON to a known old time. */
function stamp(e: AttrEnv, tagPath = TAG): void {
	const json = e.folderJson(tagPath)!;
	json.modified = OLD;
	json.created = OLD;
	writeFileSync(jsonPath(e, tagPath), JSON.stringify(json, null, 2), "utf-8");
}

const rawText = (e: AttrEnv, tagPath = TAG) => readFileSync(jsonPath(e, tagPath), "utf-8");

/** The folder JSON without `modified`. */
function content(e: AttrEnv, tagPath = TAG): string {
	const { modified: _modified, ...rest } = e.folderJson(tagPath)!;
	return JSON.stringify(rest);
}

const folderOps: [Kind, Op][] = [
	["legend", "add"],
	["legend", "remove"],
	["legend", "cycle"],
	["legend", "update"],
	["legend", "lock"],
	["legend", "unlock"],
	["pinned", "add"],
	["pinned", "remove"],
	["pinned", "cycle"],
	["pinned", "lock"],
	["pinned", "unlock"],
	["bookmark", "add"],
	["bookmark", "remove"],
	["bookmark", "cycle"],
];

describe("every folder attribute call", () => {
	// The rule, for every call from a folder with no value yet and from one that already has one:
	// the stored content changed <=> `modified` was refreshed. Nothing is written otherwise.
	it.each(folderOps)(
		"%s.%s on a folder with no value yet: refreshed exactly when the content changed",
		async (kind, op) => {
			env = await createAttrEnv();
			stamp(env);
			const before = content(env);
			const rawBefore = rawText(env);
			await orchestratorDriver(env, kind, "folder").run(op, "Blue");
			const changed = content(env) !== before;
			expect(env.folderJson()!.modified !== OLD, "modified refreshed").toBe(changed);
			if (!changed) expect(rawText(env), "nothing written").toBe(rawBefore);
			expect(env.folderJson()!.created).toBe(OLD);
		},
	);

	it.each(folderOps)(
		"%s.%s on a folder that already has the value: refreshed exactly when the content changed",
		async (kind, op) => {
			env = await createAttrEnv();
			const driver = orchestratorDriver(env, kind, "folder");
			await driver.run("add", "Red");
			stamp(env);
			const before = content(env);
			const rawBefore = rawText(env);
			await driver.run(op, "Blue");
			const changed = content(env) !== before;
			expect(env.folderJson()!.modified !== OLD, "modified refreshed").toBe(changed);
			if (!changed) expect(rawText(env), "nothing written").toBe(rawBefore);
			expect(env.folderJson()!.created).toBe(OLD);
		},
	);

	// The finding of A7-03: the first value of an attribute used to leave `modified` behind.
	it.each<[Kind, Op]>([
		["legend", "add"],
		["legend", "cycle"],
		["legend", "lock"],
		["pinned", "add"],
		["pinned", "cycle"],
		["pinned", "lock"],
		["bookmark", "add"],
		["bookmark", "cycle"],
	])("%s.%s refreshes modified even for the first value of the attribute", async (kind, op) => {
		env = await createAttrEnv();
		stamp(env);
		const result = await orchestratorDriver(env, kind, "folder").run(op, "Blue");
		expect(result.success).toBe(true);
		expect(env.folderJson()!.modified).not.toBe(OLD);
	});

	it("a refused call (already pinned) writes nothing", async () => {
		env = await createAttrEnv();
		const driver = orchestratorDriver(env, "pinned", "folder");
		await driver.run("add");
		stamp(env);
		const rawBefore = rawText(env);
		const result = await driver.run("add");
		expect(result.success).toBe(false);
		expect(rawText(env)).toBe(rawBefore);
	});
});

describe("the metadata write functions", () => {
	async function setup() {
		env = await createAttrEnv();
		stamp(env);
		return env;
	}

	it("metadataAddNewProperty refreshes modified when it adds a key, and skips an existing key", async () => {
		const e = await setup();
		expect(metadataAddNewProperty(e.vault.app, TAG, { extra: "x" })).toBe(true);
		const afterAdd = e.folderJson()!;
		expect(afterAdd.extra).toBe("x");
		expect(afterAdd.modified).not.toBe(OLD);
		expect(afterAdd.created).toBe(OLD);

		stamp(e);
		const raw = rawText(e);
		expect(metadataAddNewProperty(e.vault.app, TAG, { extra: "different" })).toBe(true);
		expect(rawText(e)).toBe(raw);
	});

	it("metadataReplaceExistingProperty writes only when a value changes", async () => {
		const e = await setup();
		const raw = rawText(e);
		expect(metadataReplaceExistingProperty(e.vault.app, TAG, { description: "" })).toBe(true);
		expect(rawText(e), "same value: nothing written").toBe(raw);

		expect(metadataReplaceExistingProperty(e.vault.app, TAG, { description: "new" })).toBe(
			true,
		);
		expect(e.folderJson()!.description).toBe("new");
		expect(e.folderJson()!.modified).not.toBe(OLD);
		expect(e.folderJson()!.created).toBe(OLD);
	});

	it("a modified value passed together with other keys is ignored", async () => {
		const e = await setup();
		metadataReplaceExistingProperty(e.vault.app, TAG, {
			description: "new",
			modified: "1999-01-01T00:00:00.000Z",
		});
		const modified = String(e.folderJson()!.modified);
		expect(modified).not.toBe("1999-01-01T00:00:00.000Z");
		expect(modified).not.toBe(OLD);
	});

	it("a payload with only modified is a deliberate touch and refreshes it", async () => {
		const e = await setup();
		metadataReplaceExistingProperty(e.vault.app, TAG, { modified: "1999-01-01T00:00:00.000Z" });
		const modified = String(e.folderJson()!.modified);
		expect(modified).not.toBe(OLD);
		expect(modified).not.toBe("1999-01-01T00:00:00.000Z");
		expect(content(e)).toContain(`"created":"${OLD}"`);
	});

	it("metadataRemoveSpecificProperty writes only when the key exists", async () => {
		const e = await setup();
		const raw = rawText(e);
		expect(metadataRemoveSpecificProperty(e.vault.app, TAG, "nope")).toBe(true);
		expect(rawText(e)).toBe(raw);

		expect(metadataRemoveSpecificProperty(e.vault.app, TAG, "raindropLink")).toBe(true);
		expect(e.folderJson()!.raindropLink).toBeUndefined();
		expect(e.folderJson()!.modified).not.toBe(OLD);
	});

	it("metadataAppendToProperty refreshes modified", async () => {
		const e = await setup();
		expect(metadataAppendToProperty(e.vault.app, TAG, { list: ["a"] })).toBe(true);
		expect(e.folderJson()!.modified).not.toBe(OLD);
		expect(e.folderJson()!.created).toBe(OLD);
	});

	it("nothing is created or written for an empty payload on a missing file", async () => {
		const e = await setup();
		expect(metadataAddNewProperty(e.vault.app, "no-such-folder", {})).toBe(true);
		expect(e.folderJson("no-such-folder")).toBeNull();
	});
});

describe("write paths of the orchestrator", () => {
	it("updateFolderDescription refreshes modified for a new text, not for the same text", async () => {
		env = await createAttrEnv();
		stamp(env);
		await env.orchestrator.updateFolderDescription(TAG, { description: "hello" });
		expect(env.folderJson()!.description).toBe("hello");
		expect(env.folderJson()!.modified).not.toBe(OLD);

		stamp(env);
		const raw = rawText(env);
		await env.orchestrator.updateFolderDescription(TAG, { description: "hello" });
		expect(rawText(env)).toBe(raw);
	});

	it("updateFolderRaindropioLink refreshes modified", async () => {
		env = await createAttrEnv();
		stamp(env);
		await env.orchestrator.updateFolderRaindropioLink(TAG, {
			raindropLink: "https://app.raindrop.io/x",
		});
		expect(env.folderJson()!.raindropLink).toBe("https://app.raindrop.io/x");
		expect(env.folderJson()!.modified).not.toBe(OLD);
	});

	it("renameFolder keeps created and refreshes modified (path and name change)", async () => {
		env = await createAttrEnv();
		stamp(env);
		const result = await env.orchestrator.renameFolder(TAG, "renamed");
		expect(result.success).toBe(true);
		const renamed = env.folderJson("renamed")!;
		expect(renamed.path).toBe("renamed");
		expect(renamed.name).toBe("renamed");
		expect(renamed.created).toBe(OLD);
		expect(renamed.modified).not.toBe(OLD);
	});

	it("moving a folder refreshes modified of the folder, of its old parent and of its new parent", async () => {
		env = await createAttrEnv({
			"a.md": { frontmatter: { tags: ["top/work"] } },
			"b.md": { frontmatter: { tags: ["dest"] } },
		});
		for (const path of ["top", "top/work", "dest"]) stamp(env, path);
		const result = await env.orchestrator.moveFolderToFolder("top", "dest", "top/work");
		expect(result.success).toBe(true);
		expect(env.folderJson("top")!.modified).not.toBe(OLD);
		expect(env.folderJson("dest")!.modified).not.toBe(OLD);
		expect(env.folderJson("dest/work")!.modified).not.toBe(OLD);
		expect(env.folderJson("dest/work")!.created).toBe(OLD);
	});

	it("creating a tag folder writes the same instant to created and modified", async () => {
		env = await createAttrEnv();
		const result = await env.orchestrator.createFolderInFolder(TAG, "child");
		expect(result.success).toBe(true);
		const child = env.folderJson(`${TAG}/child`)!;
		expect(child.created).toBe(child.modified);
	});
});
