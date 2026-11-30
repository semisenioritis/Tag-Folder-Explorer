# Obsidian-rule findings

| Finding | Location | Validated cause | Action |
|---|---|---|---|
| Hard-coded `.obsidian` config folder | `orchestrator.ts:65` | `".obsidian/plugins/Tag-Folder-Explorer/rollback-register.ndjson"`. Also the wrong case (`Tag-Folder-Explorer` vs manifest id `tag-folder-explorer`; on a case-sensitive file system that is a different folder) | `writeToRollbackRegister` has zero callers (grep over `src` and `svelte-components`). Delete it. If kept: `normalizePath(`${app.vault.configDir}/plugins/${plugin.manifest.id}/...`)` |
| `Vault.trash(file, true)` | `orchestrator.ts:1314` (`hardDeleteFile`) | The review prefers `FileManager.trashFile`, which respects the user's "Deleted files" setting | `await this.app.fileManager.trashFile(tFile)`. **Behavior change:** the `true` meant "system trash"; `trashFile` follows the user's setting |
| `setTimeout` | `orchestrator.ts:7272` | `await new Promise(resolve => setTimeout(resolve, 200))` after `leftSplit.expand()` | `window.setTimeout` (or drop the sleep and rely on `ensureSideLeaf`) |
| `document` instead of `activeDocument` | `main.ts:494, 516, 520` | `document.body.classList` in `onunload` and `applyObsMetadataVisibility`. The main window's body only; popout windows are not reached | `activeDocument.body.classList`; for popouts apply per window (for example from a `window-open` event). The lint message suggests `workspace.on("window-open", ...)` |
| `hasOwnProperty` | `fileEditor.ts:180` | `frontmatter.hasOwnProperty(key)` | `Object.hasOwn(fm, key)` or `key in fm` |
| Empty block | `orchestrator.ts:358-360` | `if (!currFileLeaf){ } else { ... }` in `syncExternalFileDelete` | Invert to `if (currFileLeaf) { ... }` |
| Unnecessary escapes | `fileEditor.ts:23, 108, 1119`; `orchestrator.ts:6906` | `/[\[\]#^|\\\/:\?]/g` has unneeded `\[`, `\/`, `\?`; line 1119 `/^[a-zA-Z0-9_\-\/]+$/` has an unneeded `\/` (and `\-` is unnecessary when last) | `/[[\]#^|\\/:?]/g` and `/^[a-zA-Z0-9_/-]+$/`. Line 6906 is `toSafeFileName`, a third copy of the sanitiser: collapse to one |
| `builtin-modules` | `package.json:24`, `esbuild.config.mjs:3` | `import builtins from "builtin-modules"` and `...builtins` in `external` | `import { builtinModules } from 'node:module'` and remove the dependency. `fs` and `crypto` stay external while they are used |
| Release manifest differs from repository manifest (minAppVersion, description) | `manifest.json` 1.0.1 / minAppVersion 1.7.2; `dist/manifest.json` 1.0.0 / 1.7.2; `versions.json` only `"1.0.0": "0.15.0"`; `package.json` 1.0.0 with a different description | The published release was most likely built from an earlier manifest (no `.github` folder, so releases were uploaded by hand). I cannot see the GitHub release | Sync all version files; build and release from CI; do not ship `dist/manifest.json` if stale. `versions.json` needs `"1.0.1": "1.7.2"` (and the `1.0.0` mapping should be corrected) |
| Missing GitHub artifact attestations (`main.js`, `styles.css`) | no workflow exists | Attestation requires assets built in CI | `.github/workflows/release.yml`: tag push (tag equals manifest version, no `v`), permissions `contents: write`, `id-token: write`, `attestations: write`, steps checkout, setup-node, `npm ci`, `npm run build`, `actions/attest-build-provenance` with `subject-path` for `main.js`, `manifest.json`, `styles.css`, then create the release (for example `gh release create`) |
| Direct Filesystem Access | `fs`, `path`, `crypto` use listed in [03_storage_and_model.md](../02_architecture_and_coupling/03_storage_and_model.md) | Node `fs` reaches any file on the system | Replace with `vault.adapter` and Web Crypto (A5). Layout and hash names unchanged |
| Clipboard Access | `orchestrator.ts:2983-2997` and `3040-3054` (write), `3090` (read) | `navigator.clipboard.write` with a `ClipboardItem` carrying JSON for copy and cut: `application/x-obsidian-tag-folder-explorer`, `application/json`, `text/plain` (joined file paths and tag paths). `navigator.clipboard.read()` uses only the custom MIME type | Document in the README. Validate the parsed JSON (A1-08, A4-05) |

## Notes on the `revealFileInNavigation` function (`orchestrator.ts` about L7254 to 7300)

1. Looks up the FileLeaf by path and gets its `TFile`; returns if missing or not a `TFile`.
2. Expands the left sidebar if collapsed, then waits 200 ms.
3. Gets file-explorer leaves; if none, calls `ensureSideLeaf('file-explorer', 'left', { reveal: true })` and fetches them again.
4. Warns and returns if there are still none.
5. `const explorer = leaves[0].view as any; leaves[0].setEphemeralState({ focus: true }); await explorer.revealInFolder(tFile);`

Unsafe calls at 7291 to 7295 are the `as any` view and `revealInFolder`, an undocumented API that can break in any Obsidian update. Define a minimal interface and guard with `typeof`; alternative: open the file and run the supported command `file-explorer:reveal-active-file`. `revealInFolder` is probably not a Promise, so its `await` can trip `await-thenable`.

## Lint rule facts for the scanner configuration

- Most rules are `warn` in the scanner; security rules stay `error`: `no-eval`, `no-unsanitized/method`, `no-unsanitized/property`, `obsidianmd/regex-lookbehind`, `obsidianmd/no-forbidden-elements`, implied eval.
- Rules disabled in the scanner: `no-undef`, `@typescript-eslint/no-unsafe-*` (older layers), `restrict-template-expressions`, `no-base-to-string`, `import/no-unresolved`, `validate-manifest` and `validate-license` (under their own globs), `commands/no-command-in-command-id`, `commands/no-plugin-id-in-command-id`, and the three sentence-case rules.
- The newest layer re-enables `no-unsafe-*` at `warn`, and sets to `error`: `settings-tab/no-manual-html-headings`, `settings-tab/no-problematic-settings-headings`, `sample-names`, `no-sample-code`, `platform`, `no-plugin-as-component`, `detach-leaves`, `no-static-styles-assignment`, `no-view-references-in-plugin`, `no-unsupported-api`.
- The `display()` method of a settings tab is allowed while `minAppVersion` is below 1.13.0; from 1.13.0 the call is reported next to `settings-tab/prefer-update-over-display`.
