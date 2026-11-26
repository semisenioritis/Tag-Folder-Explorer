# 04 Obsidian bot report: overview

The owner provided the Obsidian review bot's output: **697 warnings** with labels and file:line instances, plus findings without instances. Four sub-agents and direct reads validated every cited location against the code. Line numbers matched the current files, so the report is not stale.

The full instance lists, verbatim, are in [04_appendix/01_bot_report_instances_full.md](../../04_appendix/01_bot_report_instances_full.md).

## Headline counts (bot versus local reproduction)

| Rule or label | Bot | Local ESLint |
|---|---|---|
| `no-unsafe-member-access` | 212 | 212 |
| `no-explicit-any` | 200 | 200 |
| `no-unsafe-assignment` | 164 | 164 |
| `no-unsafe-call` | 32 | 32 |
| `no-unsafe-argument` | 25 | 25 |
| Promise-returning function where void expected (`no-misused-promises`) | 12 | 12 |
| `no-floating-promises` | 10 | 10 |
| `await-thenable` | 9 | 9 |
| `no-unsafe-return` | 8 | 8 |
| Unnecessary escapes (`\/` 4, `\[` 3, `\?` 3) | 10 | 10 (`no-useless-escape`) |
| `prefer-active-doc` | 3 | 3 |
| `no-require-imports` (require) | 2 | covered by unsafe-* and other rules |
| `any` overrides union (`no-redundant-type-constituents`) | 2 | 2 |
| Other (unused variables and imports) | 35 | 32 `no-unused-vars` locally |

## Files in this sub-phase

| File | Content |
|---|---|
| [01_root_causes.md](01_root_causes.md) | The 10 root causes (RC1 to RC10) and how many warnings each explains |
| [02_promise_findings.md](02_promise_findings.md) | Floating, misused, and thenable promise findings, with the real bug behind them |
| [03_obsidian_rule_findings.md](03_obsidian_rule_findings.md) | Obsidian-specific rule findings (`configDir`, `trashFile`, timers, `document`, manifest, filesystem, clipboard, attestations) |
| [04_other_warnings_and_unused.md](04_other_warnings_and_unused.md) | The 35 "Other" warnings: delete or decide |
| [05_unreported_findings.md](05_unreported_findings.md) | Findings the bot did not list but the scanner will probably flag next |
| [06_local_lint_reproduction.md](06_local_lint_reproduction.md) | The local ESLint run, with findings the bot report did not list |

## Where each finding is fixed

| Finding group | Task |
|---|---|
| RC1 to RC8 (type safety) | [A1](../../02_phase_a_warnings_and_issues/A1_shared_types/00_overview.md) |
| RC9, unused code, escapes, API substitutions | [A2](../../02_phase_a_warnings_and_issues/A2_mechanical_fixes/00_overview.md) |
| Promise findings | [A3](../../02_phase_a_warnings_and_issues/A3_promise_correctness/00_overview.md) |
| Behavior-affecting items | [A4](../../02_phase_a_warnings_and_issues/A4_behavior_affecting_fixes/00_overview.md) |
| Direct filesystem access | [A5](../../02_phase_a_warnings_and_issues/A5_storage_via_adapter/00_overview.md) |
| Manifest, license, attestations, README | [A6](../../02_phase_a_warnings_and_issues/A6_release_readiness/00_overview.md) |
| RC10 (duplicate families) | [B3](../../03_phase_b_refactor/B3_attribute_engine/00_overview.md) |
