# C9-01 Theme matrix pass

## Goal

Check every surface in every matrix theme, light and dark, with the accent changed once, a larger font size, a narrow window, and a popout window.

## Procedure

For each of T1 to T4 (C0-01), in light and dark:

1. Capture S1 to S14 using the same file naming as the baseline, in the local, git-ignored folder `docs/ui/after/` (D-66).
2. Run the review checklist below.
3. Note any defect with the theme, mode, and surface. Fix it in the owning task's file, not in a catch-all patch.

Extra passes (T1 only): changed accent color; **Appearance → Font size** larger; sidebars at minimum width; a popout window; Windows high-contrast mode on if available.

## Review checklist

- Text and glyph contrast is readable on every background: panel, main, hover, selected.
- Folder and note glyphs differ clearly.
- All six legend colors are distinguishable from each other and from the background.
- Selected, hover, focus-visible, and drop-target states are distinct.
- No double borders, no clipped text, no horizontal scrollbar except in the details table.
- The path bar shows the current folder for the 7-level path.
- Dialogs, menu, tooltips, and notices look native.
- Nothing from the plugin leaks into Obsidian's own UI (open a core dialog and the file explorer with the plugin on).
- `npm run check:ui` is at zero for every rule.

## Acceptance

- The checklist passes for T1 to T4 in light and dark, or each exception has an owner decision in the log.

## Depends on

C8.
