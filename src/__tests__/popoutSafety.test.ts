import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// A4-06: the Svelte components cannot be rendered in these tests, so this guards what they must
// never do again. In a popout window, `window` and `document` are the main window's. A listener
// or timer put there never sees the popout's events, and a drag that listens there does not work.
// Use the element the event came from (pointer capture on the handle), `activeWindow`, or
// `openDocuments`.

const src = fileURLToPath(new URL("..", import.meta.url));

const FORBIDDEN_IN_COMPONENTS: [string, RegExp][] = [
	["a listener on window", /\bwindow\.(add|remove)EventListener\b/],
	["a listener on document", /(^|[^\w.])document\.(add|remove)EventListener\b/],
	["a timer on window", /\bwindow\.(set|clear)(Timeout|Interval)\b/],
	[
		"the main window's document",
		/(^|[^\w.$])document\.(body|documentElement|querySelector|getElementById)/,
	],
	["the mouse events that a popout's drag never delivers to window", /\bonmousedown=/],
	[
		"activeDocument for something that must reach every window",
		/\bactiveDocument\.body\.classList/,
	],
];

function componentFiles(): string[] {
	const dir = join(src, "svelte-components");
	return readdirSync(dir)
		.filter((name) => name.endsWith(".svelte"))
		.map((name) => join(dir, name));
}

function withoutComments(text: string): string {
	return text
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/^\s*\/\/.*$/gm, "");
}

describe("the guard looks at the right files", () => {
	it("finds every Svelte component", () => {
		const names = componentFiles().map((f) => f.split(/[\\/]/).pop());
		expect(names).toEqual(
			expect.arrayContaining([
				"BottomStatusBar.svelte",
				"MainView.svelte",
				"MetadataView.svelte",
				"TagExplorer.svelte",
				"TagTreeView.svelte",
			]),
		);
	});

	it.each([
		["window.addEventListener('mousemove', f)", "a listener on window"],
		["document.removeEventListener('mouseup', f)", "a listener on document"],
		["x = window.setTimeout(f, 10)", "a timer on window"],
		["document.body.classList.add('x')", "the main window's document"],
		[
			"<div onmousedown={start}></div>",
			"the mouse events that a popout's drag never delivers to window",
		],
		[
			"activeDocument.body.classList.add('x')",
			"activeDocument for something that must reach every window",
		],
	])("the patterns catch %s", (sample, label) => {
		const rule = FORBIDDEN_IN_COMPONENTS.find(([name]) => name === label)!;
		expect(rule[1].test(sample)).toBe(true);
	});

	it("the patterns leave the allowed forms alone", () => {
		const allowed = [
			"activeWindow.setTimeout(f, 10)",
			"setWindowTimeout(activeWindow, f, 250)",
			"startPointerDrag(handle, event, options)",
			"handle.addEventListener('pointermove', f)",
			"<div onpointerdown={start}></div>",
		];
		for (const sample of allowed) {
			for (const [, pattern] of FORBIDDEN_IN_COMPONENTS) {
				expect(pattern.test(sample), `${sample} matched ${pattern}`).toBe(false);
			}
		}
	});
});

describe("Svelte components in a popout window", () => {
	for (const [label, pattern] of FORBIDDEN_IN_COMPONENTS) {
		it(`do not use ${label}`, () => {
			const offenders = componentFiles()
				.filter((file) => pattern.test(withoutComments(readFileSync(file, "utf8"))))
				.map((file) => file.split(/[\\/]/).pop());
			expect(offenders).toEqual([]);
		});
	}
});

describe("main.ts", () => {
	const main = withoutComments(readFileSync(join(src, "main.ts"), "utf8"));

	it("puts the hide-metadata class on every window, not on activeDocument", () => {
		expect(main).not.toMatch(/\bactiveDocument\b/);
		expect(main).toMatch(/openDocuments\(this\.app\.workspace\)/);
	});

	it("learns about popouts that open later", () => {
		expect(main).toMatch(/workspace\.on\(\s*"window-open"/);
	});
});
