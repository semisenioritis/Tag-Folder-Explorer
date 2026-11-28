import { afterEach, describe, expect, it } from "vitest";
import { addNewMetadataSection } from "../fileEditor";
import type { MetaRecord } from "../types/frontmatter";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// Characterization tests for addNewMetadataSection, which checks new note properties against the
// property types Obsidian already knows (app.metadataTypeManager, a private API).

let vault: FakeVault | undefined;

afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

async function add(
	frontmatter: Record<string, unknown>,
	content: MetaRecord,
	properties?: Record<string, { widget?: string }>,
) {
	vault = createFakeVault({ "note.md": { frontmatter } });
	if (properties) Object.assign(vault.app, { metadataTypeManager: { properties } });
	const file = vault.files.get("note.md")!;
	const result = await addNewMetadataSection(vault.app, file, content);
	return { result, fm: vault.frontmatter.get("note.md")! };
}

describe("addNewMetadataSection with the property types available", () => {
	it("adds a key Obsidian does not know yet", async () => {
		const { result, fm } = await add({}, { fresh: "x" }, {});
		expect(result).toBe(true);
		expect(fm.fresh).toBe("x");
	});

	it("does not overwrite a key the note already has", async () => {
		const { fm } = await add({ fresh: "old" }, { fresh: "new" }, {});
		expect(fm.fresh).toBe("old");
	});

	it("adds a known key whose type is compatible", async () => {
		const { fm } = await add({}, { status: "x" }, { status: { widget: "text" } });
		expect(fm.status).toBe("x");
	});

	it("uses text when a known key has no widget", async () => {
		const { fm } = await add({}, { status: "x" }, { status: {} });
		expect(fm.status).toBe("x");
	});
});

// Behavior change in A1-06: with no `metadataTypeManager` (it is not public API) the old code threw
// on `key in undefined`, so adding any key failed and returned false. It now treats every key as new.
describe("addNewMetadataSection without a property type manager", () => {
	it("adds the key", async () => {
		const { result, fm } = await add({}, { fresh: "x" });
		expect(result).toBe(true);
		expect(fm.fresh).toBe("x");
	});
});
