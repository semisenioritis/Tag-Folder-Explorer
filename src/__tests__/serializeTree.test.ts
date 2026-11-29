import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TagFolderPluginSettings } from "../settings";
import { TreeRoot } from "../TreeRoot";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// Golden-output tests for TreeRoot.getSortedTree (serializeTree). They were first run against the
// code before A1-05 typed the serializer, so they prove typing changed nothing observable.
// Snapshot: src/__tests__/__snapshots__/serializeTree.test.ts.snap

const settings: TagFolderPluginSettings = {
	folderPathsToSkip: "",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

let vault: FakeVault | undefined;

afterEach(() => {
	vault?.dispose();
	vault = undefined;
});

/** A vault with nested tags, a file under several tags, untagged and non-markdown files, and an
 *  empty tag folder that exists only as a `.TagNodeMeta` file. */
async function buildTree(): Promise<TreeRoot> {
	vault = createFakeVault({
		"n1.md": { frontmatter: { tags: ["work/plan", "hobby"] } },
		"n2.md": { frontmatter: { tags: ["work"] } },
		"Zed/n3.md": { frontmatter: { tags: "work/plan/deep" } },
		"Alpha/loose.md": {},
		"zeta.md": {},
		"img.png": {},
	});
	const metaDir = join(vault.basePath, ".TagNodeMeta");
	mkdirSync(metaDir, { recursive: true });
	const emptyPath = "archive/old";
	const name = createHash("sha256").update(emptyPath).digest("hex");
	writeFileSync(join(metaDir, `${name}.json`), JSON.stringify({ path: emptyPath }), "utf-8");
	return TreeRoot.create(vault.app, settings);
}

describe("TreeRoot.getSortedTree", () => {
	it("serializes the tree in ascending order", async () => {
		const tree = await buildTree();
		expect(tree.getSortedTree(true)).toMatchSnapshot();
	});

	it("serializes the tree in descending order", async () => {
		const tree = await buildTree();
		expect(tree.getSortedTree(false)).toMatchSnapshot();
	});

	it("counts files in descendant tags in totalFileCount", async () => {
		const tree = await buildTree();
		const data = tree.getSortedTree(true)!;
		const work = data.rootTags.find((t) => t.name === "work")!;
		// n2 directly, n1 under work/plan, n3 under work/plan/deep
		expect(work.totalFileCount).toBe(3);
	});
});
