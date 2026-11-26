# A2-01 Unused imports and variables

## Goal

Zero `no-unused-vars`, then enable `noUnusedLocals`.

## Findings addressed

The 35 "Other" bot warnings and the 32 local `no-unused-vars`. Classification is in [04_other_warnings_and_unused.md](../../01_current_state_analysis/04_obsidian_bot_report/04_other_warnings_and_unused.md).

## Part 1: delete now (pure dead code)

| Item | Location | Note |
|---|---|---|
| `Editor`, `MarkdownView` | `main.ts:1` | unused imports |
| `TFile`, `TFolder` | `TagNode.ts:1` | unused imports; keep `App` |
| `FileLeaf` | `TagNode.ts:5` | used only in comments; the class uses `IFileLeaf` |
| `TFile`, `ITagNode`, `metadataReadAllFrontmatter` | `modelInterface.ts:2, 3, 5` | line 5 also removes a needless dependency on `fileEditor` |
| `metadata` | `FileLeaf.ts:222` | `getFileCache` result never used |
| `modalTitle` | `modals.ts:33` | keep the bare `contentEl.createEl(...)` call (A2-03 moves to `setTitle`) |
| `showObsMetaData` (local binding) | `settings.ts:70` | the `const` binding only; the property uses stay |
| `properties` | `fileEditor.ts:984` | unused in `replaceMetadataSection` (the one at 928 is used) |
| `crypto` | `TreeRoot.ts:1074` | with its `require('crypto')` |
| `nodesToProcess` | `orchestrator.ts:757` | `currentLevelNodes` does the work |
| `prefixedTagPath`, `lockedTagPath` | `orchestrator.ts:1143, 1144` | clean-up delegated to helper methods (see D-17: lock-related; see Part 2) |
| `fileMetadata2` | `orchestrator.ts:3450` | also remove its metadata read; it is only used in commented-out logs |
| `lockStatus` | `orchestrator.ts:4323` | in `cyclePinnedOfFile`; assigned but never read |
| `colorList` | `orchestrator.ts:5957` | verify `cycleLegendForFolder` does not rely on the same list |

## Part 2: gated by decision D-17 (lock-related)

Owner statement: "locking was intended so that if certain files are pinned or have a legend in a folder then they should not be unpinned or have their legend data changed. Keep it for now and we will refine it later."

Unused strings that look like lock plumbing in move, duplicate, and recreate:

| Item | Location |
|---|---|
| `prefixedOldTagPath`, `lockedOldTagPath` | `orchestrator.ts:1549, 1550` (`moveFolderToFolder`), `2342, 2343` (`duplicateFolder`), `2694, 2695` (`recreateFolder`) |
| `prefixedSourcePath`, `lockedSourcePath` | `orchestrator.ts:1780, 1781` (`moveFileToFolder`) |
| `prefixedTagPath`, `lockedTagPath` | `orchestrator.ts:1143, 1144` (`removeFileFromFolder`'s folder removal) |

Also undecided (possible unfinished logic): `sourceTagNode` (3156), `fileName` (3167, 3200), `currLegendColor` (5969), `metadata` (6141: the lock methods overwrite `SelfLegend` without reading the existing value).

**Until D-17 is answered:**
- Do not delete these. Mark each with a one-line comment `// lock plumbing, kept until lock refinement (see codebase_plan D-17)` only if lint allows (a plain comment is not a disable directive, so the finding remains). They stay as known findings in the A2 overview with their count (11 or so).
- Recommended resolution when the owner agrees: delete the declarations, write the intent into `docs/lock-design.md` (A6-06) and rely on git history. No behavior change either way, because nothing reads the variables.
- The existing lock behavior (🔒 entries blocking legend and pinned cycling) is untouched.

## Part 3: enable `noUnusedLocals`

After Part 1, set `noUnusedLocals: true` in `tsconfig.json`. Part 2 items would fail `tsc` while gated; in that case enable the flag only after D-17 is resolved, or exclude the file temporarily (not recommended). Record the decision in the sub-phase overview.

## Acceptance

- Zero `no-unused-vars` outside gated items.
- `npm run check` and `npm run build` pass.
- Behavior unchanged.

## Depends on

A1.
