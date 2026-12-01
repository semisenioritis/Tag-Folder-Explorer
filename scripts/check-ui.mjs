// UI guard for Phase C. Counts breaches of the design language (docs/ui-design-language.md).
//
//   node scripts/check-ui.mjs            fails if any count is higher than scripts/ui-check.baseline.json
//   node scripts/check-ui.mjs --strict   fails if any count is above zero (the Phase C target)
//   node scripts/check-ui.mjs --update   rewrites the baseline with today's counts
//   node scripts/check-ui.mjs --verbose  also lists every hit
//
// A dev tool only. It is not part of the plugin bundle.
import { readFileSync, readdirSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const baselinePath = join(root, "scripts", "ui-check.baseline.json");
const args = new Set(process.argv.slice(2));

const RULES = [
	"no-color-literal",
	"no-pasted-svg",
	"no-static-style",
	"no-title-tooltip",
	"no-px-font",
	"no-unprefixed-global",
	"no-obsidian-class-rule",
];

function walk(dir, out = []) {
	for (const name of readdirSync(dir)) {
		const full = join(dir, name);
		if (name === "__tests__" || name === "__mocks__") continue;
		if (statSync(full).isDirectory()) walk(full, out);
		else out.push(full);
	}
	return out;
}

const files = [
	join(root, "styles.css"),
	join(root, "src", "modals.ts"),
	join(root, "src", "settings.ts"),
	...walk(join(root, "src", "svelte-components")).filter((f) => f.endsWith(".svelte")),
].filter((f) => existsSync(f));

/** Blank out comments but keep every newline, so line numbers stay correct. */
function stripComments(text, file) {
	const blank = (m) => m.replace(/[^\n]/g, " ");
	let out = text.replace(/\/\*[\s\S]*?\*\//g, blank);
	if (file.endsWith(".svelte")) out = out.replace(/<!--[\s\S]*?-->/g, blank);
	if (!file.endsWith(".css")) out = out.replace(/^[ \t]*\/\/.*$/gm, blank);
	return out;
}

const lineOf = (text, index) => text.slice(0, index).split("\n").length;
const hits = {};
const add = (file, rule, line, note) => {
	const key = relative(root, file).replace(/\\/g, "/");
	((hits[key] ??= {})[rule] ??= []).push({ line, note });
};

function scanRegex(file, text, rule, regex, skip) {
	for (const m of text.matchAll(regex)) {
		if (skip?.(m)) continue;
		add(file, rule, lineOf(text, m.index), m[0].trim().slice(0, 60));
	}
}

for (const file of files) {
	const raw = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
	const text = stripComments(raw, file);
	const isCss = file.endsWith(".css");
	const isSvelte = file.endsWith(".svelte");

	// Color literals. `#` followed by hex digits only counts as a color.
	scanRegex(
		file,
		text,
		"no-color-literal",
		/#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|\b(?:rgb|rgba|hsl|hsla)\(/g,
		(m) => {
			const before = text[m.index - 1];
			return before === "&" || (before !== undefined && /[\w-]/.test(before));
		},
	);

	if (isSvelte) {
		scanRegex(file, text, "no-pasted-svg", /<svg\b/g);
		// A style attribute with no {expression} is static.
		scanRegex(file, text, "no-static-style", /\sstyle="([^"{]*)"/g);
		scanRegex(file, text, "no-title-tooltip", /\stitle=(?:"|\{)/g);
	}

	if (isCss || isSvelte) scanRegex(file, text, "no-px-font", /font-size:\s*[\d.]+px/g);

	if (isCss) {
		// Walk rule selectors (text before each "{" that is not an at-rule).
		for (const m of text.matchAll(/([^{}]+)\{/g)) {
			const selector = m[1].trim();
			if (!selector || selector.startsWith("@") || /^[\d.]+%$|^from$|^to$/.test(selector))
				continue;
			const line = lineOf(text, m.index + m[0].indexOf(selector));
			for (const part of selector.split(",").map((s) => s.trim())) {
				// The one allowed rule that targets Obsidian's Properties UI (a feature, not plugin UI).
				if (part.startsWith("body.tag-folder-")) continue;
				const classes = [...part.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((c) => c[1]);
				const bad = classes.filter(
					(c) => !c.startsWith("tag-folder-") && c !== "tag-folder-explorer",
				);
				if (bad.length) add(file, "no-unprefixed-global", line, part.slice(0, 60));
				if (/^\.(modal-|setting-item|nav-|tree-item)/.test(part)) {
					add(file, "no-obsidian-class-rule", line, part.slice(0, 60));
				}
			}
		}
	}
}

const counts = {};
for (const [file, rules] of Object.entries(hits)) {
	counts[file] = {};
	for (const [rule, list] of Object.entries(rules)) counts[file][rule] = list.length;
}

if (args.has("--update")) {
	writeFileSync(baselinePath, JSON.stringify(counts, null, "\t") + "\n");
	console.log(`Baseline written to ${relative(root, baselinePath)}`);
}

const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : {};
const strict = args.has("--strict");
const problems = [];
const improved = [];

const totals = Object.fromEntries(RULES.map((r) => [r, 0]));
for (const rules of Object.values(counts))
	for (const [r, n] of Object.entries(rules)) totals[r] += n;

const fileNames = new Set([...Object.keys(counts), ...Object.keys(baseline)]);
for (const file of fileNames) {
	for (const rule of RULES) {
		const now = counts[file]?.[rule] ?? 0;
		const was = baseline[file]?.[rule] ?? 0;
		if (strict ? now > 0 : now > was)
			problems.push(`${file}  ${rule}: ${now}${strict ? "" : ` (baseline ${was})`}`);
		else if (!strict && now < was) improved.push(`${file}  ${rule}: ${now} (baseline ${was})`);
	}
}

console.log("UI check totals");
for (const rule of RULES) console.log(`  ${rule.padEnd(24)} ${totals[rule]}`);

if (args.has("--verbose")) {
	for (const [file, rules] of Object.entries(hits)) {
		for (const [rule, list] of Object.entries(rules)) {
			for (const h of list) console.log(`${file}:${h.line}  ${rule}  ${h.note}`);
		}
	}
}

if (improved.length) {
	console.log("\nBelow baseline (run with --update to lock in the improvement):");
	for (const line of improved) console.log("  " + line);
}
if (problems.length) {
	console.error(`\nUI check failed${strict ? " (strict)" : ""}:`);
	for (const line of problems) console.error("  " + line);
	process.exit(1);
}
console.log("\nUI check passed.");
