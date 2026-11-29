# Manual test checklist

Run this checklist in a clean test vault before every release and after risky changes. The content is written in task A7-05 (see `codebase_plan/02_phase_a_warnings_and_issues/A7_characterization_tests/05_manual_test_checklist.md`).

## Startup and view

## Tags and tree

## File and folder operations

## Attributes

## Folder metadata storage

## UI and accessibility

## Notices (A3-05)
A failure of something you started shows a notice. A normal success shows none. Run each item and read the notice.
- Run **Pull all tags from body into metadata** with no note open: "Open a note first."
- Run it on a note whose body has an inline tag the plugin does not accept, such as `#café` (tags are limited to A-Z, numbers, `_`, `-` and `/`): "Could not move tags into properties."
- Rename a note to `???`, to `a/b` and to an empty name: the dialog stays open and the notice names the problem. Rename it to a name that already exists: no notice, the new note gets `name 1`.
- Rename or create a folder with `my folder?`: the notice lists `?`. With `my  folder`: no notice, the folder is `my_folder`.
- Start an action while another one is running (for example drag a folder with many notes, then pin a note straight away): "Another action is still running. Try again in a moment." Nothing else changes.
- Drag a note onto a folder while a long action runs, and pin a note, change a legend color, duplicate a folder: the same busy notice appears for each, and none of them fails silently.
- Enter `https://example.com` as a Raindrop link: "Enter a link that starts with https://app.raindrop.io/" and the field is cleared.
- Do a rename, a move, a pin, a legend change and a description edit that all work: no notice at all.
- Not testable by hand, covered by unit tests: a failed tree build ("Tag folder explorer could not build the tag tree.") and a metadata save that throws ("Could not save the description.", "...legend.", "...Raindrop link.").
## Release

## Run record

| Date | Obsidian version | Plugin version | Result | Notes |
| ---- | ---------------- | -------------- | ------ | ----- |
