// Fails when manifest.json, package.json and versions.json disagree.
// With a tag argument (or GITHUB_REF_NAME) it also checks the tag equals the manifest version.
import { readFileSync } from "node:fs";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const manifest = read("manifest.json");
const pkg = read("package.json");
const versions = read("versions.json");
const tag = process.argv[2] ?? process.env.GITHUB_REF_NAME;

const problems = [];
if (pkg.version !== manifest.version) {
	problems.push(`package.json version ${pkg.version} differs from manifest.json ${manifest.version}`);
}
if (pkg.author !== manifest.author) {
	problems.push(`package.json author "${pkg.author}" differs from manifest.json "${manifest.author}"`);
}
if (pkg.description !== manifest.description) {
	problems.push("package.json description differs from manifest.json");
}
if (versions[manifest.version] !== manifest.minAppVersion) {
	problems.push(
		`versions.json maps ${manifest.version} to ${versions[manifest.version]}, expected ${manifest.minAppVersion}`,
	);
}
if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) {
	problems.push(`manifest.json version ${manifest.version} is not x.y.z`);
}
if ("fundingUrl" in manifest && !manifest.fundingUrl) {
	problems.push("manifest.json has an empty fundingUrl");
}
if (tag && tag !== manifest.version) {
	problems.push(`tag ${tag} differs from manifest.json version ${manifest.version}`);
}

if (problems.length > 0) {
	console.error(problems.map((p) => `- ${p}`).join("\n"));
	process.exit(1);
}
console.log(`Versions agree: ${manifest.version} (minAppVersion ${manifest.minAppVersion})`);
