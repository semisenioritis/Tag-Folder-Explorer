import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";

export default defineConfig({
	// Compiles .svelte files for component tests. Those test files opt in to the jsdom
	// environment with `// @vitest-environment jsdom`; all other tests stay on node.
	plugins: [svelte()],
	test: {
		environment: "node",
		include: ["src/**/*.test.ts"],
	},
	resolve: {
		// Svelte must resolve to its client build so mount() and effects run under jsdom.
		conditions: ["browser"],
		alias: {
			// The real "obsidian" package ships types only, so tests import this mock.
			obsidian: fileURLToPath(new URL("./src/__mocks__/obsidian.ts", import.meta.url)),
		},
	},
});
