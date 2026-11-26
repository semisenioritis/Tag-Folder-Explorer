# A6-03 README

## Goal

The README tells a user what the plugin does, how to install and use it, and what it touches on their machine.

## Current state

Features, how it works, screenshots on user-attachments links, a section named "Optimization"; appears truncated after about line 60 (not fully read). Missing: install, usage, settings, desktop-only note, disclosures.

## Sections

1. **What it does:** virtual folders from nested tags, one note in several folders. Screenshots kept.
2. **Install:** from Community plugins (after approval) and manual install (copy `main.js`, `manifest.json`, `styles.css` into `<vault>/.obsidian/plugins/tag-folder-explorer/`; enable under **Settings → Community plugins**).
3. **Usage:** open the explorer (ribbon icon, command **Launch tag file explorer**), the left tree, the middle view modes (blocks, list, details), the right panel (description, legend, Raindrop link), drag and drop (with Ctrl), context menus, pin, bookmark, legend colors, copy, cut, paste.
4. **Settings:** folders to skip (one path per line), hide metadata created by Obsidian, debug logging (A2-05), and the others in `settings.ts`.
5. **Which tags are used:** only tags in the note's YAML properties (`tags`). Inline `#tags` in the note body are ignored, so a note whose only tags are inline shows as untagged (D-02). Explain the command **Pull all tags from body into metadata** (or its removal, see A4-09).
6. **Desktop only:** `isDesktopOnly` is true.
7. **Files the plugin creates:**
   - `.TagNodeMeta/` in the vault root: one JSON file per tag folder (description, legend colors, pinned, bookmark, Raindrop link), file names are a SHA-256 hash of the tag path. Why a hidden folder: keeps the vault clean and makes deletion and undo easy.
   - On deleting a tag folder, its JSON is moved to `.trash/TagNodeMetadata/`; to undo, move it back to `.TagNodeMeta/` and reload the plugin.
   - `data.json` for plugin settings.
   - Properties the plugin writes into notes: `tags`, and keys that start with `🏷-` (legend, pinned, bookmark entries). The setting "hide metadata created by the plugin" hides these in the properties view (verify the exact setting name and what it hides).
8. **Clipboard:** copy, cut, and paste write and read a JSON payload with tag paths and note paths using the system clipboard, plus a plain-text list. Only the custom type is read on paste. Nothing is sent over the network.
9. **Network:** none by default. The Raindrop link feature opens a link the user typed in a web view (`openRaindropInSidebar`, uses the core Web viewer view type); no data is sent by the plugin. Verify and state exactly.
10. **Known limits:** desktop only, YAML-only tags, large vault startup note, folder metadata edited outside Obsidian needs a reload.
11. **Development:** `npm install`, `npm run dev`, `npm run build`, `npm run check`, `npm test`, `npm run lint`; how to run the manual checklist.
12. **License:** MIT, link to `LICENSE`. Author `semisenioritis`.
13. **Support / funding:** only if a valid URL exists.

## Steps

1. Read the whole current README (the first pass saw about 60 lines).
2. Rewrite using the sections above; keep existing screenshots and wording where accurate.
3. Verify each factual claim against the code (setting names, command names, file names, what is hidden).
4. Check that the sentence-case and style guidance from `AGENTS.md` is followed (sentence case headings, **bold** for UI labels, arrow notation for navigation).

## Acceptance

- Every disclosure in the bot report (filesystem, clipboard) has a matching README paragraph.
- A new user can install and use the plugin from the README alone.

## Depends on

A4-09, A5, A2-05 (for accurate content).
