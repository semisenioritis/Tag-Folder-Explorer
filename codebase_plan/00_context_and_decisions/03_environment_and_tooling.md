# Environment and tooling

## Machine and workspace

- OS: Windows, shell PowerShell. Node v24.16.0, npm 11.13.0 (npm 12.2.3 available, not installed).
- Workspace root: `c:\My_Files\Projects\Understanding Tag Fodler\Tag-Folder-Explorer`.
- Current date used in the plan: 2026-11-27 (license year 2026).

## Installed during the analysis

1. `npm install` completed: 239 packages; `node_modules` did not exist before. The git tree was unchanged afterwards.
2. ESLint was added (the owner said "install eslint as well if you require"):
   - Removed: `@typescript-eslint/eslint-plugin` 5.29.0 and `@typescript-eslint/parser` 5.29.0 (cannot work with ESLint 9 or 10).
   - Added as dev dependencies: `eslint` 10.15.0, `typescript-eslint` (8.x), `eslint-plugin-obsidianmd` 0.6.0, `@eslint/json`, `globals`.
   - npm prints `ERESOLVE overriding peer dependency` warnings with ESLint 10 because three bundled plugins do not declare ESLint 10 support. The plugin's README says linting works anyway. ESLint 9 was installed first and is deprecated, so 10 was chosen.
3. New file: `eslint.config.mjs`, modeled on the scanner configuration (see below).
4. Changed files: `package.json`, `package-lock.json`. No source files were changed.
5. The lint JSON report went to `%TEMP%\tfe-lint.json`, outside the repository.

## Installed versions that matter

| Package | Version |
|---|---|
| obsidian (typings) | 1.10.3 (`package.json` says `latest`; to be pinned in A0-02) |
| svelte | 5.44.0 |
| typescript | 5.0.4 |
| eslint | 10.15.0 |
| eslint-plugin-obsidianmd | 0.6.0 (requires Node 20.19+, 22.13+ or 24+; ESLint 9.19+; typescript-eslint 8.35.1+; recommends 8.70.1+) |

`npx tsc --noEmit -skipLibCheck` passes with zero errors. All 697 reported warnings come from the bot's type-aware lint rules, not from the compiler.

## Verified Obsidian and Svelte API facts (checked against the installed typings)

| Claim | Result |
|---|---|
| `workspace.revealLeaf(leaf)` returns `Promise<void>` | Confirmed (`obsidian.d.ts:6840`); `main.ts:409` is a real floating promise |
| Svelte `unmount()` returns `Promise<void>` | Confirmed; `main.ts:158, 231, 266` |
| `WorkspaceSidedock.expand()` returns `void` | Confirmed (`obsidian.d.ts:7166, 7229`); `windows.ts:64` awaits a non-Promise |
| `fileManager.trashFile(file)` exists and takes no system-trash option | Confirmed (`:2465`); behavior differs from `vault.trash(file, true)` |
| `processFrontMatter` callback parameter is typed `any` | Confirmed (`:2499`); can only be annotated, not fixed upstream |
| `revealInFolder` on the file-explorer view | Not in the typings; private API |
| `metadataTypeManager` | Not in the typings; private API (two `@ts-ignore` in `fileEditor.ts`) |
| `activeDocument`, `activeWindow` | Exist (`:262, 267`) |
| `Modal.setTitle()` | Exists |
| `vault.configDir`, `plugin.manifest` | Exist (`:6144`, `:4556`) |
| `metadataCache.on('changed', (file, data, cache))` | Exists (`:4082`); fires after re-parse |
| `metadataCache.on('resolved')` | Exists (`:4100`) |
| `vault.getMarkdownFiles()` | Exists (`:6344`) |
| `getFrontMatterInfo(content)`, `parseYaml(yaml)` | Exist (`:2963`, `:4461`); parse YAML from raw text without the cache |
| `getAllTags(cache)` | Exists (`:2951`) |
| `adapter.rename/mkdir/list/exists/read/write/remove` | Exist; work on hidden dot-folders |
| `FileSystemAdapter.getBasePath()` | Exists (`:2578`); only on the desktop adapter |

## Lint harness (`eslint.config.mjs`)

Modeled on the community plugin scanner configuration published in the plugin's docs (`docs/configuration.md`).

- Uses `defineConfig` and `globalIgnores`, then `...obsidianmd.configs.recommended`.
- `parserOptions.projectService.allowDefaultProject: ["eslint.config.*"]`.
- Ignored: `node_modules`, `dist`, `main.js`, `esbuild.config.mjs`, `version-bump.mjs`, `svelte.config.js`, `**/*.test.*`, `**/__tests__/**`, `mainold.ts.txt`.
- Extra blocks: `manifest.json` with the JSON language and `obsidianmd/validate-manifest`; `LICENSE` with the plain-text language and `obsidianmd/validate-license`.
- Run from the project root: `npx eslint .` (scoping to `src` skips the manifest and license checks).
- The scanner's own configuration: most rules at `warn`; security rules at `error` (`no-eval`, `no-unsanitized/*`, `regex-lookbehind`, `no-forbidden-elements`, implied eval); `no-unsafe-*` rules are disabled for older submissions and back at `warn` for the newest layer; sentence-case rules disabled in the scanner. Test files and tool configs are ignored.
- One known harness finding: `import/no-extraneous-dependencies` reports `@eslint/json` in `eslint.config.mjs`. The scanner ignores config files, so it does not count.
- `.eslintrc` and `.eslintignore` are dead under ESLint 10 (it prints "ESLintIgnoreWarning") and are removed in A0-01.

## Local baseline (before any fix)

`npx eslint .`: **784 findings** (537 errors and 248 warnings by local severity). The scanner downgrades most to warnings, so severity does not map one-to-one to the bot's "697 warnings". Counts for the rules in the bot report match exactly. Details: [04_appendix/02_local_lint_summary.md](../04_appendix/02_local_lint_summary.md).

## Commands used and to use

| Purpose | Command |
|---|---|
| Install | `npm install` |
| Typecheck | `npx tsc --noEmit -skipLibCheck` |
| Lint | `npx eslint .` |
| Lint to JSON | `npx eslint . -f json -o $env:TEMP\tfe-lint.json` |
| Build | `npm run build` (currently `tsc -noEmit -skipLibCheck && node esbuild.config.mjs production`) |
| Dev | `npm run dev` (long-running; run manually in a terminal) |
