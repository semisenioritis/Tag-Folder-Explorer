# 00 Context and decisions: overview

Purpose of this section: keep everything the owner said and everything that was decided, so no later task has to guess the intent behind the code.

## Contents

| File | Content |
|---|---|
| [01_owner_design_intent.md](01_owner_design_intent.md) | The owner's 14 explanations of why the code looks the way it does, and the plan's response to each |
| [02_decisions_log.md](02_decisions_log.md) | Every decision and open question, with its status |
| [03_environment_and_tooling.md](03_environment_and_tooling.md) | Installed versions, verified Obsidian API facts, the lint harness, baseline numbers |
| [04_conversation_record.md](04_conversation_record.md) | Chronological record of the requests and the answers that shaped the plan |

Phase C (UI and UX polish) lives in [05_phase_c_ui_ux](../05_phase_c_ui_ux/00_overview.md).

## Ground rules from the owner

1. **Analyze first, change nothing** until the plan is agreed. (Stated at the start; plan agreed; implementation has not started at the time of writing.)
2. **Priority order:** first fix the warnings and issues in place (Phase A), then polish the interface (Phase C, added later, D-56), then refactor (Phase B).
3. **The code base is a platform to build on.** It must be robust enough for future features, publishable to the Obsidian community directory, and free of spaghetti code.
4. **Respect the owner's intent.** Where a design decision had a valid reason, keep the reason and change only the implementation. See the intent file.
5. **Preferences:** tabs for indentation, camelCase file names (except `FileLeaf`, `TagNode`, `TreeRoot`), MIT license in the name `semisenioritis`, unit tests plus a manual test checklist.
6. **No automatic tests beyond what was agreed.** Tests are part of the agreed plan (task A7 and the per-task tests listed in Phase B).

## How to read the rest of the plan

- Every phase is a folder. Every sub-phase is a folder inside it. In each folder, file `00_overview.md` explains what the section achieves, and files `01_...` onward are the individual tasks.
- The root file [architecture_and_roadmap.md](../architecture_and_roadmap.md) shows the architecture before and after, and the task dependencies.
