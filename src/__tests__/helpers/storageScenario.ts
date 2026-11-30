import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createAttrEnv } from "./attributeHarness";

/**
 * A fixed series of folder operations, and then every file in `.TagNodeMeta` and in
 * `.trash/TagNodeMetadata` as text (timestamps replaced). The golden file next to the tests was
 * produced by the code from before A5 (Node `fs`), so a test that compares with it proves the
 * adapter-based store writes the same file names, content, key order and formatting.
 */
export async function runStorageScenario(): Promise<string> {
	const env = await createAttrEnv({
		"n1.md": { frontmatter: { tags: ["a/x", "a/y"] } },
		"n2.md": { frontmatter: { tags: ["b"] } },
		"n3.md": { frontmatter: { tags: ["a"] } },
	});
	try {
		const o = env.orchestrator as unknown as Record<
			string,
			(...a: unknown[]) => Promise<{ success: boolean; error?: unknown }>
		>;
		const log: string[] = [];
		const step = async (name: string, ...args: unknown[]) => {
			// The orchestrator adds `modified` to the object it is given, so describe the call first.
			const call = `${name}(${args.map((a) => JSON.stringify(a)).join(", ")})`;
			const r = await o[name](...args);
			log.push(`${call} -> ${r.success}${r.success ? "" : " " + String(r.error)}`);
		};

		await step("createFolderInFolder", "a", "new");
		await step("updateFolderDescription", "a", { description: "desc a" });
		await step("updateFolderRaindropioLink", "a", { raindropLink: "https://app.raindrop.io/x" });
		await step("cycleLegendForFolder", "a");
		await step("cycleLegendForFolder", "a");
		await step("cyclePinnedOfFolder", "a");
		await step("addPinnedLockToFolder", "a");
		await step("cycleBookmarkOfFolder", "b");
		await step("cyclePinnedOfFolder", "b");
		await step("renameFolder", "a/new", "renamed");
		await step("duplicateFolder", "b");
		await step("moveFolderToFolder", "a", "b", "a/x");
		await step("recreateFolder", "a/y", "b");
		await step("removeFolderFromFolder", "b/y");
		// The same folder deleted twice: the second file replaces the first in the trash.
		await step("createFolderInFolder", "", "top");
		await step("removeFolderFromFolder", "top");
		await step("createFolderInFolder", "", "top");
		await step("removeFolderFromFolder", "top");

		// Background writes of the new code. The old code has nothing to wait for.
		const tree = env.tree as unknown as { getStore?: () => { whenIdle(): Promise<void> } };
		await tree.getStore?.().whenIdle();

		const norm = (t: string) => t.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "<ts>");
		const lines: string[] = [...log];
		for (const dir of [".TagNodeMeta", join(".trash", "TagNodeMetadata")]) {
			const abs = join(env.vault.basePath, dir);
			lines.push(`=== ${dir.replace(/\\/g, "/")}`);
			if (!existsSync(abs)) continue;
			for (const name of readdirSync(abs).sort()) {
				lines.push(`--- ${name}`, norm(readFileSync(join(abs, name), "utf-8")), "<end>");
			}
		}
		return lines.join("\n") + "\n";
	} finally {
		env.dispose();
	}
}
