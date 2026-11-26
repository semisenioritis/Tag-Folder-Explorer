# 04 Appendix: overview

Reference material that supports the plan without being a task.

| File | Content |
|---|---|
| [01_bot_report_instances_full.md](01_bot_report_instances_full.md) | The owner's Obsidian bot report, with every file:line instance, as provided |
| [02_local_lint_summary.md](02_local_lint_summary.md) | The local ESLint baseline (784 findings) by rule and by file, and a place to record later runs |
| [03_diagrams.md](03_diagrams.md) | Extra diagrams: layered target, import cycles today, lock protocol today versus target |

The main architecture diagrams are in [architecture_and_roadmap.md](../architecture_and_roadmap.md).

## Facts that could not be confirmed during the analysis (to verify when the owning task runs)

- Whether all `fileEditor.ts` exports are used (needs `knip` or `ts-prune`). Task: A4-09, B6-01.
- Whether changing settings triggers a tree recompute (no call found from `saveSettings`). Task: A4-08.
- Exact frontmatter key names for file pinned and bookmark entries. Task: B3-01.
- Whether the sample rollback files are git-tracked. Task: A0-04.
- The README after line 60. Task: A6-03.
- `isExcludedFolder` matching rules (exact path or prefix). Task: A4-08.
- Whether non-markdown file leaves are needed by any UI path. Task: A4-03, B6-05.
- The meaning of the `blind` parameter of `pasteFilesAndFolders`. Task: B4-04.
- Whether `revealInFolder` returns a Promise (typings do not declare it). Task: A1-06, B4-06.
- The setting named "Metadata fields" (`fieldsToSkip`) and what it does. Task: A6-05.
- Return values of `cycleLegendForFolder` and `cyclePinnedOfFolder` (the UI reads a color). Task: B3-04, B5-02.
- Whether the Raindrop feature sends any network request. Task: A6-03.
