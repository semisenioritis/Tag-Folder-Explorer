import { afterEach, describe, expect, it } from "vitest";
import { TreeRoot } from "../TreeRoot";
import type { TagFolderPluginSettings } from "../settings";
import { createFakeVault, type FakeVault } from "./helpers/fakeVault";

// Declared here (not imported from ../settings) so the smoke test does not pull in the plugin class.
const settings: TagFolderPluginSettings = {
	folderPathsToSkip: "",
	showObsMetaData: false,
	fieldsToSkip: "",
	debugLogging: false,
};

describe("test harness smoke test", () => {
	let vault: FakeVault | undefined;

	afterEach(() => {
		vault?.dispose();
		vault = undefined;
	});

	it("builds an empty tree from an empty vault", async () => {
		vault = createFakeVault();
		const tree = await TreeRoot.create(vault.app, settings);

		expect(tree.getRootTags().size).toBe(0);
		expect(tree.getUntaggedFiles().size).toBe(0);
	});

	it("puts a tagged note under its tag and an untagged note in the untagged set", async () => {
		vault = createFakeVault({
			"plan.md": { frontmatter: { tags: ["work/plan"] } },
			"loose.md": {},
		});
		const tree = await TreeRoot.create(vault.app, settings);

		expect([...tree.getRootTags()].map((node) => node.getName())).toEqual(["work"]);
		expect([...tree.getUntaggedFiles()].map((leaf) => leaf.getPath())).toEqual(["loose.md"]);
	});
});
