# A0-04 Repository hygiene

## Goal

The repository contains only source, configuration, documentation, and release metadata. Nothing generated, nothing stale, nothing unrelated.

## Findings addressed

- `dist/manifest.json` and `dist/styles.css` are tracked and stale (version 1.0.0).
- `mainold.ts.txt` (the sample plugin template, importing a nonexistent component) is tracked.
- `src/sampleRollbackRegister.json` and `.ndjson` are unreferenced; the `.ndjson` is pretty-printed JSON, not valid NDJSON.
- `.gitignore` does not ignore `dist/`.
- Template boilerplate in `styles.css` ("If your plugin does not need CSS, delete this file") and two commented-out debug rules.

## Steps

1. Check what is tracked: `git ls-files dist mainold.ts.txt src/sampleRollbackRegister.json src/sampleRollbackRegister.ndjson`.
2. `git rm --cached` and delete `dist/manifest.json`, `dist/styles.css`. Add `dist/` to `.gitignore`.
3. Delete `mainold.ts.txt` (its content is the public Obsidian sample plugin; nothing project-specific). Remove it from the lint ignore list afterwards.
4. Move the two sample rollback files to `docs/rollback-design/` (`git mv`) as reference data for the future undo and redo feature. Do not delete them: they document the intended register format. Add a short `docs/rollback-design/README.md` pointing to [A6-06](../A6_release_readiness/06_design_docs.md) and noting the `.ndjson` sample is multi-line JSON, not NDJSON.
5. Clean `styles.css`: remove the template boilerplate comment and the commented-out debug rules (content that is not used). Prefixing class names is a B7 task; do not rename classes here.
6. Verify `.gitignore` covers: `node_modules`, `main.js`, `*.map`, `data.json`, `dist/`, `.lint/` (if used), OS and editor files.
7. Check for other stray files in the root: `AGENTS.md` stays (project rules).

## Acceptance

- `git ls-files` shows none of the removed files.
- The plugin builds and loads; `styles.css` still contains all the rules the UI uses.
- `docs/rollback-design/` holds the two sample files.

## Risks

- Deleting something that was still referenced. Mitigation: search for each file name across the repository before deleting.

## Depends on

A0-03 (so that `dist/` handling is settled).
