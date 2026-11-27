# Rollback register samples

Reference data for the planned undo and redo feature. Nothing in the plugin reads these files.

- `sampleRollbackRegister.json` and `sampleRollbackRegister.ndjson` show the intended entry format: one entry per physical edit, grouped into batches by the `actionowner` flag.
- The `.ndjson` sample is pretty-printed over several lines, so it is **not** valid NDJSON. Real register entries must be written one per line.

The design write-up will live in `docs/rollback-design.md` (task A6-06 in `codebase_plan/`).
