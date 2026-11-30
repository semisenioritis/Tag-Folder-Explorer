# C8 Interaction states and motion: overview

## Goal

After C3 to C7 each surface has its own states. C8 is the sweep that makes them one system: the same hover, focus, pressed, disabled, busy, and error treatment everywhere, and the same short motion.

## Findings addressed

UI-26, UI-27, UI-30, UI-46, and anything C3 to C7 left inconsistent.

## Tasks

| # | Task |
|---|---|
| 01 | [Interaction states](01_interaction_states.md) |
| 02 | [Motion and feedback states](02_motion_and_feedback.md) |

## Exit criteria

- One focus ring, one hover fill, one pressed fill, one disabled look across the plugin.
- Every transition uses `--tf-duration` and `--tf-ease`, and none runs under `prefers-reduced-motion: reduce`.
- Busy, empty, and error states look related.

## Depends on

C3 to C7.
