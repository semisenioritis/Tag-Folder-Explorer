# Manual test checklist

Run this checklist in a clean test vault before every release and after risky changes. The unit tests cover the tree, the sync diff, the attribute logic and the helpers. This list covers what they cannot: the real Obsidian UI, drag and drop, dialogs, windows, and what the user sees.

How to use it:

1. Build the test vault below, open it in Obsidian with the developer console open (**Ctrl+Shift+I**), and enable the plugin.
2. Go through each section. Tick an item only when the result matches. Write what you saw for any item that does not.
3. Add a row to **Run record** at the bottom. A failing item blocks a release.

Items marked **(after A4-xx)** or **(after B7)** describe behavior a later task changes. Before that task, record what you see and mark the item "not yet". Items marked **current behavior** record something odd on purpose. If it changes, the change must be intentional and this file updated.

## Test vault

Create a vault named `tfe-test` with about 30 notes. Use frontmatter properties, not inline tags.

| Notes | Content |
|---|---|
| `Work plan.md`, `Work todo.md` | `tags: [work, work/plan]` and `tags: [work]` |
| `Deep.md`, `Deep two.md` | `tags: [work/plan/deep]` and `tags: [work/plan/deep, home]` |
| `Home.md`, `Garden.md` | `tags: [home]` and `tags: [home/garden, hobby]` |
| 5 more notes | spread over `hobby`, `hobby/music`, `hobby/music/guitar` (three nesting levels) |
| `Plain 1.md`, `Plain 2.md` | no `tags` property (untagged) |
| `Empty tags.md` | `tags: []` |
| `Inline only.md` | no property, and `#inline/tag` in the body (YAML-only scope: this note must show as untagged) |
| `Excluded/Secret.md` | `tags: [secret]`, with `Excluded` listed in **Folders to skip in tree** |
| `image.png` | any picture (must not appear in the tree) |
| 10 filler notes | a mix of tags, so lists scroll |

Add one empty tag folder from the plugin (create it, leave it empty) so a `.TagNodeMeta` file exists for it. Keep a copy of the vault folder so you can start clean again.

## UI test data

Used by the UI and UX work (Phase C) to judge layout. Add these to the same `tfe-test` vault. Pinning and legend colors are set from the plugin itself.

| Case | How to create it | What it stresses |
|---|---|---|
| Long names | A note titled with 90 characters, and one with a 60-character name and no spaces | Wrapping and truncation in cards, rows, the table, and the tree |
| Deep path | Notes tagged `alpha-long-segment/bravo-long-segment/charlie/delta/echo/foxtrot/golf` (7 levels) | Path bar overflow, tree indentation |
| Big folder | 200 short notes tagged `bulk/many` (a script or a templater run) | Scrolling, table header, hover performance |
| Pinned set | Pin 6 folders and 6 notes in one folder | The pinned section and its divider |
| Legend set | In one folder, give one item each of the six legend colors, and leave one without | Legend dots in every state, on folders and on notes |
| Tag counts | Notes with 0, 1, and 12 tags; one note with a long `description` property | Metadata panel layout |
| Empty folder | A tag folder with no notes | Empty state |

## Theme matrix

Check each surface in light and dark where the theme supports both.

| ID | Theme | Why |
|---|---|---|
| T1 | Default | Baseline |
| T2 | Minimal | Restyles buttons, inputs, and the file explorer heavily |
| T3 | Things | Popular, retuned colors and radii |
| T4 | Catppuccin | Popular pastel palette; tests legend colors and the accent |

Also vary once, in T1: the accent color (**Settings → Appearance**), a larger font size, the narrowest sidebar widths, and a popout window.

Capture file names: `ui-<surface>-<theme>-<light|dark>-<state>.png`, for example `ui-main-grid-t1-dark-pinned.png`. Captures stay local (not committed).
## Startup and view

- [ ] Enable the plugin: the ribbon icon **Open tag explorer** and the commands **Launch tag file explorer** and **Pull all tags from body into metadata** appear.
- [ ] Run **Launch tag file explorer**: the view opens and the tree builds. With **Enable debug logging** off, the console shows no errors and no plugin output.
- [ ] Run **Launch tag file explorer** (or click the ribbon icon) while a view is open: it opens another tab each time, and the first one is not changed. This is intended (D-52).
- [ ] Turn **Enable debug logging** on: the console shows diagnostic lines. Turn it off again.
- [ ] Open the view right after launching Obsidian, before the tree is built: it shows "Building tag tree..." and then the tree, never an exception **(after A4-03)**. With a large vault this is easiest to see by opening the view from the ribbon as soon as the workspace appears.
- [ ] Start Obsidian with the view already open in the layout (restore): the message first, then the tree, with the same open folder and back and forward history **(after A4-03)**.
- [ ] After startup the tree is complete: compare the number of root tag folders and a few note counts with what you expect from the vault **(after A4-03)**.
- [ ] A note you edited outside Obsidian while it was closed (add a tag in another editor, then start Obsidian): the tree shows the new tag shortly after startup, without touching the note **(after A4-04)**.
- [ ] Disable and enable the plugin with a view open: the view comes back, with the open folder, back and forward history restored.
- [ ] Close and reopen Obsidian with the view open (layout restore): the same.
- [ ] Open the explorer in two tabs. Pin a note in one: the other updates without a reload.
- [ ] Pop a tab with the explorer out into its own window (right-click the tab, or drag it out). In the popout, drag the two sidebar handles: they resize, also when the pointer leaves the window while you hold the button **(after A4-06)**.
- [ ] In the popout, switch the main view to the details table and drag a column edge: the column resizes **(after A4-06)**.
- [ ] In the popout, click a folder once and double-click another: a single click focuses after a short delay, a double click opens without also running the single click **(after A4-06)**.
- [ ] Start dragging a sidebar handle, then close the tab (or the popout) before you let go: no error in the console, and a new explorer tab resizes normally **(after A4-06)**.
- [ ] Open a note in the popout and turn **Show metadata created by Obsidian** off and on in the plugin settings: the plugin's own properties (the ones starting with the tag icon) hide and show in the note in **both** windows **(after A4-06)**.
- [ ] Pop out a window after the setting is already off: the plugin's properties are hidden in the new window at once **(after A4-06)**.
- [ ] Disable the plugin with a popout open: the plugin's properties show again in both windows **(after A4-06)**.
- [ ] Back in the main window, repeat the sidebar and column drags and the single versus double click: they behave as before **(after A4-06)**.
- [ ] Collapse and expand both sidebars; resize them. Record whether the sizes persist after a reload.

## Tags and tree

- [ ] A note with `tags: [work/plan]` appears under `work` then `plan`. A note with several tags appears under each.
- [ ] `tags: [a, a/b]` and `tags: "#a/b"` (string, leading #) both work.
- [ ] `Plain 1`, `Empty tags` and `Inline only` appear as untagged. `image.png` and `Secret.md` appear nowhere.
- [ ] Edit a note's tags in the Obsidian editor: the tree updates about half a second after you stop typing, without another action, and not on every keystroke **(after A4-04)**.
- [ ] Add a tag, then add a second one within a second: the tree shows both, after one update **(after A4-04)**.
- [ ] Change the tags of about 20 notes at once (find and replace across the vault, or a git pull): the tree and an open view update once, without a long freeze **(after A4-04)**.
- [ ] Edit a note's tags and delete the note within a second: it does not reappear in the tree as untagged **(after A4-04)**.
- [ ] Pin a note and watch the view: it settles after the pin. One quiet refresh a moment later is expected. Record what you see **(after A4-04)**.
- [ ] Disable the plugin right after editing a note: no error in the console **(after A4-04)**.
- [ ] Change a note's tags from the Properties panel: same.
- [ ] Rename a note in Obsidian's file explorer: the tree updates, the tags are unchanged.
- [ ] Create a note in Obsidian with `tags: [new/branch]`: it appears and the folders are created.
- [ ] Delete a note in Obsidian: it disappears from every tag folder it was in. The now-empty tag folders stay (**current behavior**).
- [ ] Move a note into `Excluded` in Obsidian's file explorer. **Current behavior (D-37):** it stays in the tree. After the D-37 fix it disappears.
- [ ] Remove the last tag from a note: it moves to untagged, the old tag folder stays as an empty folder (**current behavior**).
- [ ] Tag a note `my tag` (with a space) in the property editor. **Current behavior (D-41):** the note is filed as untagged or missing, and an empty `my_tag` folder may appear. Record what you see.
- [ ] Type `Excluded` into **Folders to skip in tree** with the explorer open, and stop typing: about a second later the notes of that folder leave the tree, without reloading anything **(after A4-08)**. Delete the text: they come back.
- [ ] Type the path slowly, one letter at a time: the tree does not flicker per letter, and changes once, after you stop **(after A4-08)**.
- [ ] Type `Excluded` and then `Nope` on a second line: one notice says `Nope` is not a folder in the vault, and `Excluded` is still skipped **(after A4-08)**. Type only existing folders: no notice.
- [ ] Type the folders as you would in a file manager: `/Excluded/`, `Excluded\` and `  Excluded  ` each skip the folder. A line with only `/` skips nothing **(after A4-08)**.
- [ ] Save the same list again with different spacing, blank lines or line breaks: the tree does not rebuild (it stays as it is, no flicker) **(after A4-08)**.
- [ ] Start a long action (move a folder with many notes) and change the setting during it: the tree updates after the action ends, without a notice **(after A4-08)**.
- [ ] After the change, the tag folders that only had notes in the skipped folder are still listed, empty (their saved folder data is kept). Record what you see **(after A4-08)**.
- [ ] With the explorer open on a tag folder, skip a folder so that tag folder loses its notes: the main view is empty or shows the folder as empty, and no error appears in the console **(after A4-08)**.
- [ ] In **Folders to skip in tree**, put `Excluded` on one line. A folder called `Excluded` and its subfolders are skipped. A folder called `ExcludedToo` is **not** skipped, and neither is a folder called `Excl` **(after A4-08, D-53)**. Put `Subject/Maths` and check that `Subject/Maths2` keeps its notes and `Subject/Maths/Algebra` loses them.
- [ ] Reading never edits notes **(after A4-02)**: note the modified time of five notes, restart Obsidian with the view open, scroll the tree and open each note's details. No note's modified time or content changed (with a synced vault or git, no file shows as changed).
- [ ] Unusual properties read the same as before **(after A4-02)**: a note with `tags:` written as a block list, as `[a, b]`, as one string, with a leading `#`, with quotes, and one with Windows line endings. Each shows under the right tag folders, and the right panel shows its other properties unchanged.
- [ ] A note whose properties block is damaged (for example `tags: [a`) shows as untagged and the plugin keeps working.
- [ ] Pin a note, and at once open its details: the pin shows without waiting **(after A4-02)**.
- [ ] Startup is the only build that trusts Obsidian's cache **(after A4-02)**: there is no UI that recomputes the tree yet, so this is covered by `freshRead.test.ts`. When a refresh control is added, edit a note's tags, refresh at once, and check the tree shows the new tags.
- [ ] Toggle **Show metadata created by Obsidian** and edit **Metadata fields to skip while rendering sidebar**: the right panel shows or hides those fields.

## File and folder operations

Use the row menus (right-click, or the row's menu button) and the toolbar buttons **New File**, **New Folder**, **Rename File/Folder!** and **Delete Selected**.

- [ ] **New File** inside a tag folder: the note is created in the vault root with that tag. Leave the name empty: the note is called `Untitled`. A name already in use gets a number (`name 1`).
- [ ] **New Folder** inside a tag folder: the tag folder appears, and `.TagNodeMeta` gets a new file.
- [ ] **Rename File**: the note is renamed in the vault, tags unchanged. **Rename Folder**: every note under it changes its tag. Try a subfolder too.
- [ ] **Rename Folder** to its own name: record the result. Today it becomes `name_1` **(after A4-11: nothing happens)**.
- [ ] **Remove File**: the tag is removed from the note, the note is not deleted, and it shows under its other tags or untagged.
- [ ] **Delete Folder** on a folder with notes: confirmation first, then the tag is removed from the notes and the folder's metadata file moves to `.trash`.
- [ ] **Move File To...** and **Copy File To...**: a move changes the tag, a copy adds the second one.
- [ ] **Move Folder To...**, **Copy Folder To...** and **Dulpicate Folder** (sic, the label has a typo) on a folder with nested children: the whole subtree moves or copies, notes are re-tagged, legend, pinned and bookmark state follow as before.
- [ ] Drag a note onto a folder: moved. Drag it with **Ctrl**: copied (it stays in its old folder). Drag a folder with Ctrl: recreated (copied).
- [ ] Ctrl-drag an untagged note onto a folder: **current behavior (D-34):** it is moved, not copied. Record it.
- [ ] Drag a note onto the root (empty path) of the left tree: the tag is removed.
- [ ] Drag a note from Obsidian's own file explorer onto a tag folder: the tag is added.
- [ ] Reveal: the **Reveal File** menu item shows the note in Obsidian's file explorer.
- [ ] **Pull all tags from body into metadata** on a note with inline tags **(A4-09)**: they are added to the `tags` property after the tags already there. The body is exactly as it was (compare with File recovery or a copy). Tags inside code blocks, inline code and headings are not added. Run it a second time: nothing changes and the file is not rewritten. Tags that the plugin does not accept (such as `#café`) are skipped and the others are still added.
- [ ] Not reachable from the UI today, so not tested by hand: copy, cut and paste of items, and hard delete of a file (it now uses the Obsidian deletion setting, A4-01, and is covered by `hardDeleteFile.test.ts`). The unit tests cover the clipboard (`pasteClipboard.test.ts`, A4-05). When a hard-delete control is added, test it once with each **Files and links → Deleted files** setting. When copy, cut and paste controls are added, test paste with an empty clipboard ("Nothing to paste."), with text copied from another application ("Nothing to paste."), after copying notes and then deleting one of them (the others are pasted, and one notice says an item was skipped), and with a note copied in one vault and pasted in another (the notes do not exist there: "None of the copied items can be pasted here.").

## Naming and dialogs

- [ ] Rename a note to `???`, to `a/b` and to an empty name: the dialog stays open and the notice names the problem.
- [ ] Rename or create a folder named `my folder?`: the notice lists `?`. Named `my  folder` (two spaces): the folder is `my_folder`.
- [ ] Rename a note to an existing name: no notice, the new note gets `name 1`.
- [ ] Press **Escape** in every dialog: nothing changes.
- [ ] Rename while another action is running: see the busy item under **Notices**.

## Attributes

- [ ] **Toggle Pin** on a note and on a folder: the pin shows and persists after a reload. Toggle again: it goes away.
- [ ] Bookmark a note and a folder the same way, if the control is present.
- [ ] Cycle the legend color of a note and of a folder: Red, Orange, Yellow, Green, Blue, Purple, none, and around.
- [ ] After opening a folder with several pinned or colored notes, **every** row shows its pin or color, not only the first **(after A4-16)**. Before it, record how many rows show.
- [ ] A note with a legend color under two tag folders keeps a separate color per folder.
- [ ] A note has one legend color per tag folder **(A4-13)**. If the context menu or a button sets a color directly, setting another color replaces the first and setting the same color shows "This note's legend is already <color>". Cycling still goes through the colors one at a time. Open the note's properties: only one `Legend-<color>` list holds that folder.
- [ ] Description: edit a folder's and a note's description in the right panel. The value persists after a reload.
- [ ] Raindrop link: enter `https://app.raindrop.io/...`: saved. Enter `https://example.com`: the notice and the field is cleared.
- [ ] The **Modified** time of a folder moves forward when its data changes **(A4-15)**: pin it, bookmark it, change its legend color, edit its description or Raindrop link, rename it, or move a folder into it or out of it. The first pin, bookmark or color on a folder counts too. A call that changes nothing (for example saving the same description) leaves it alone, and **Created** never changes. Sorting by **Modified** follows.
- [ ] Lock, unlock, and the direct color choice for folders have no UI yet and are not tested by hand. The unit tests cover them (A4-12, A4-17).
- [ ] Cycle a folder to a color, then **Copy** it into another folder (paste or the copy dialog): the copy has no color and the original keeps its color **(A4-12)**. **Move** a colored folder into another folder: it arrives without a color, as its pin does.

## Folder metadata storage

Show hidden folders in your file manager to look inside the vault.

- [ ] After creating a tag folder, `.TagNodeMeta/<64 hex characters>.json` exists with the folder's path, name, dates, description, legend and Raindrop link.
- [ ] Rename a tag folder: the old file is gone and a new one exists under the new hash, with the metadata kept.
- [ ] Delete a tag folder: its JSON moves to `.trash/TagNodeMetadata/` in the vault. Move it back and reload: the folder and its metadata return.
- [ ] Delete, recreate and delete the same folder again: the trash holds one file for it, the newer one (D-31).
- [ ] Copy a vault made before A5 into the test setup. Before you open Obsidian, note the size and modified time of every file in `.TagNodeMeta` (or keep a copy of the folder). Open the vault, open the explorer and only look around (open folders, select items, the right panel). Close Obsidian: every file has the same size and modified time, so nothing was rewritten at startup **(after A5)**.
- [ ] Vault with no `.TagNodeMeta` folder at all: the plugin starts and creates it.
- [ ] Set a description, a legend color, a pin and a bookmark on a folder, then reload the plugin (**Settings → Community plugins**, switch it off and on): every value is still there.
- [ ] Delete a tag folder, move its file from `.trash/TagNodeMetadata/` back to `.TagNodeMeta/`, reload the plugin: the folder is back with its description, legend and pin.
- [ ] Make one file in `.TagNodeMeta` unreadable (for example rename it so its name no longer matches its content) and reload: the plugin starts, the folder shows without its metadata, and the file is not overwritten. If the whole folder cannot be read, one notice appears: "Some folder metadata could not be read ..." **(A5-04)**.
- [ ] Large vault: note how long the explorer takes to show the tree after start, with and without many folders. Record it in the run record **(A5-05)**.

## UI and accessibility

- [ ] Themes: in T1 to T4, light and dark, icons, selection, hover and legend colors are readable, and the six legend colors differ from each other and from the background.
- [ ] Accent: change the accent color once (T1). Selection, focus rings, pins and tag folder glyphs follow it.
- [ ] Font size: set **Settings ? Appearance ? Font size** larger. Nothing is clipped, and rows and cards keep their alignment.
- [ ] Narrow layout: narrow both sidebars to their minimum, and shrink the window. Nothing overlaps, and only the details table scrolls sideways.
- [ ] Popout window: open the explorer in a popout window. Tooltips, the context menu and dialogs appear and look the same.
- [ ] Selection: select a card, a list row and a details row. The selected fill is visible in every theme, and it differs from hover, focus and the drop target.
- [ ] Markers: Tab reaches the pin and legend markers in a card, a row and a details row. Each shows a focus ring and opens with Enter or Space. Pinned items keep a visible pin.
- [ ] Focus rings: Tab through the toolbar, path bar, tree, main view and metadata panel. Every control shows a ring on keyboard focus, and none shows one after a mouse click.
- [ ] Dialogs: rename, create, move, copy, add legend and the two delete dialogs. The input is focused, Enter confirms, Escape cancels, and the confirm button is accented. The delete confirm button is red. Titles are in sentence case with no emoji.
- [ ] Context menu: groups are separated, Pin or Unpin matches the item's state, and Remove file and Delete folder show in the warning color.
- [ ] Path bar: with the 7-level tag path open, the bar shows the current folder, and each segment navigates to its folder.
- [ ] Reduced motion: turn on the OS setting for reduced motion. No hover, chevron, sidebar or overlay animation runs, and the spinners are still.
- [ ] Nothing leaks: with the plugin on, open a core dialog, the file explorer and Settings. They look the same as with the plugin off.
- [ ] Keyboard: Tab to the tree, arrow keys move, Enter and Space open, the context menu opens without a mouse **(after B7)**. Before it, record what works.
- [ ] Resize the window narrow: nothing overlaps or is cut off.
- [ ] Back, forward, parent, home and refresh buttons work, and the back and forward history survives switching between the two views.
- [ ] Sort order buttons flip the tree and the main list.

## Notices (A3-05)

A failure of something you started shows a notice. A normal success shows none. Run each item and read the notice.

- Run **Pull all tags from body into metadata** with no note open: "Open a note first."
- Run it on a note whose body has an inline tag the plugin does not accept, such as `#café`: no notice. The tag is skipped and the other tags are added (A4-09). "Could not move tags into properties." appears only when the note cannot be read or written.
- Rename a note to `???`, to `a/b` and to an empty name: the dialog stays open and the notice names the problem. Rename it to a name that already exists: no notice, the new note gets `name 1`.
- Rename or create a folder with `my folder?`: the notice lists `?`. With `my  folder`: no notice, the folder is `my_folder`.
- Start an action while another one is running (for example drag a folder with many notes, then pin a note straight away): "Another action is still running. Try again in a moment." Nothing else changes.
- Drag a note onto a folder while a long action runs, and pin a note, change a legend color, duplicate a folder: the same busy notice appears for each, and none of them fails silently.
- Enter `https://example.com` as a Raindrop link: "Enter a link that starts with https://app.raindrop.io/" and the field is cleared.
- Do a rename, a move, a pin, a legend change and a description edit that all work: no notice at all.
- Not testable by hand, covered by unit tests: a failed tree build ("Tag folder explorer could not build the tag tree.") and a metadata save that throws ("Could not save the description.", "...legend.", "...Raindrop link.").

## Release

- [ ] `manifest.json`, `package.json` and `versions.json` agree on the version, and `minAppVersion` is the lowest the code needs **(after A6-01)**.
- [ ] `npm run build` produces `main.js`. Copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/tag-folder-explorer/`: the plugin loads after a reload.
- [ ] `npm test`, `npm run lint` and `npm run check` pass.
- [ ] The README states that the plugin is desktop only, that only frontmatter tags are read, and which folder it creates.
- [ ] The Obsidian developer console shows no errors during the whole run.

## Run record

Record the date, the Obsidian version, the plugin version, the result per section and anything that differed. A first run is required before A4 starts.

| Date | Obsidian version | Plugin version | Result | Notes |
| ---- | ---------------- | -------------- | ------ | ----- |
