# A7-05 Manual test checklist

## Goal

A written checklist that someone can run in a test vault before every release and after risky changes. Owner decision D-15: unit tests plus a manual checklist.

## Location

`docs/manual-test-checklist.md` (skeleton created in A0-05).

## Test vault

A small vault committed under `test-vault/` is optional (the scanner ignores `test-vault`); otherwise document how to build one: about 30 notes, tags at three nesting levels, an `Excluded` folder, notes with no tags, a non-markdown file, a note with an inline `#tag` in the body only, a hidden `.TagNodeMeta` folder with a few JSON files (including one empty tag folder).

## Checklist sections and items

### Startup and view
- Enable the plugin; the ribbon icon and commands appear.
- Open the explorer; the tree builds; no console errors with debug off.
- Reload the plugin with a view open: the view comes back, navigation (current path, back and forward) restored.
- Open the explorer in two tabs; both stay in sync after an action in one.
- Pop out a tab into a new window; resize handles work in the popout; body class for hidden metadata applies in the popout.
- Close and reopen Obsidian with the view open (layout restore).
- Open a view before the tree is ready (just after launch): a loading or empty state, not an exception.

### Tags and tree
- A note with `tags: [a/b]` appears under `a/b`; a note with an inline `#tag` only appears as untagged (YAML-only scope).
- Edit tags in a note outside the plugin: the tree updates (without a second action).
- Rename a note in the file explorer: the tree updates, tags unchanged.
- Move a note into and out of an excluded folder.
- Delete a note: removed from every tag folder.
- Edit settings: folders to skip; behavior after change (record whether it needs a reload; expected today: yes).

### File and folder operations (through the plugin UI)
- Create a file in a tag folder; create a tag folder; rename each; delete each (and the deletion setting is respected after A4-01).
- Move and copy a file between tag folders; drag with and without Ctrl (including the odd case: Ctrl with an empty source parent; record behavior, flagged in the notes).
- Move, copy (recreate), duplicate a tag folder with nested children.
- Remove a file from a folder (tag removed, note not deleted).
- Hard delete a file.
- Copy, cut, and paste several items; paste with an empty or unrelated clipboard shows a Notice (A4-05).
- Rename a note to an existing name; rename to an invalid name; error Notice appears and the dialog stays open (A3-04).

### Attributes
- Pin and unpin a file; pin and unpin a folder; same for bookmark; cycle legend colors for file and folder.
- Locked item: lock a pinned file; try to unpin; expect refusal. Lock a legend; try to change; expect refusal.
- Raindrop link and description editing in the right panel; values persist after reload.

### Folder metadata storage
- After creating a tag folder, `.TagNodeMeta/<hash>.json` exists.
- Delete a tag folder: its JSON moves to `.trash/TagNodeMetadata/`; restore it and the folder metadata returns (the undo design).
- Existing metadata files from before A5 load unchanged (A5).

### UI and accessibility
- Light and dark themes: icons and legend colors readable (after B7).
- Keyboard: Tab to the tree, arrow keys, Enter and Space, context menu (after B7).
- Resize both sidebars; collapse and expand; the sizes persist as designed.

### Release
- `manifest.json`, `package.json`, `versions.json` agree; `npm run build` produces `main.js`; the plugin loads from `.obsidian/plugins/tag-folder-explorer/`.

## Process

1. Run the checklist in a clean test vault with Obsidian's developer console open.
2. Record date, Obsidian version, plugin version, result per item, and notes at the bottom of the file.
3. A failing item blocks the release.

## Acceptance

- The file exists with all the sections above, and the first run is recorded.

## Depends on

A7-01 to A7-04 (for the parity between automated and manual coverage).
