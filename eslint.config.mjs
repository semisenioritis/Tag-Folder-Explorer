import { defineConfig, globalIgnores } from "eslint/config";
import json from "@eslint/json";
import obsidianmd from "eslint-plugin-obsidianmd";
import svelte from "eslint-plugin-svelte";
import tseslint from "typescript-eslint";

// Mirrors the Obsidian community plugin scanner:
// https://github.com/obsidianmd/eslint-plugin/blob/master/docs/configuration.md
export default defineConfig([
	globalIgnores([
		"node_modules",
		"dist",
		"main.js",
		"esbuild.config.mjs",
		"version-bump.mjs",
		"scripts/**",
		"svelte.config.mjs",
		// Harness file. The scanner ignores config files, so it must not count.
		"eslint.config.mjs",
		".lint",
		"**/*.test.*",
		"**/__tests__/**",
		"**/__mocks__/**",
		"vitest.config.ts",
	]),
	...obsidianmd.configs.recommended,
	{
		languageOptions: {
			parserOptions: {
				projectService: true,
			},
		},
	},
	// Svelte components. Kept apart from the scanner mirror: the scanner does not lint
	// .svelte files, so findings here do not count towards the review bot total.
	...svelte.configs["flat/recommended"].map((config) => ({
		...config,
		files: config.files ?? ["**/*.svelte"],
	})),
	{
		files: ["**/*.svelte"],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: [".svelte"],
				parser: tseslint.parser,
			},
		},
	},
	// Project rule, not part of the scanner mirror (A5-02): no Node file system, path, crypto or
	// electron access in the plugin. Folder metadata goes through the vault adapter.
	{
		files: ["src/**/*.ts", "src/**/*.svelte"],
		rules: {
			"no-restricted-imports": [
				"error",
				{
					paths: ["fs", "path", "crypto", "electron"].flatMap((name) => [
						{ name, message: "Use the Obsidian API (vault.adapter) and Web Crypto instead." },
						{ name: `node:${name}`, message: "Use the Obsidian API (vault.adapter) and Web Crypto instead." },
					]),
				},
			],
		},
	},
	{
		files: ["manifest.json"],
		language: "json/json",
		plugins: { json, obsidianmd },
		rules: {
			"no-irregular-whitespace": "off",
			"obsidianmd/validate-manifest": "warn",
		},
	},
	{
		files: ["LICENSE", "LICENSE.md", "LICENSE.txt"],
		language: "obsidianmd/plain-text",
		plugins: { obsidianmd },
		rules: {
			"no-irregular-whitespace": "off",
			"obsidianmd/validate-license": "warn",
		},
	},
]);
