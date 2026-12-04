

# Tag Folder Explorer for Obsidian



<img width="1920" height="1200" alt="Screenshot (550)" src="https://github.com/user-attachments/assets/2398bd61-27a6-4e31-92f7-6c912fd4b489" />



A tag folder-based explorer for Obsidian. It uses the nested tags feature of Obsidian to create virtual folders, allowing individual files to exist in multiple locations inside a single vault.

## The Problem

Obsidian is a great note taking software, but its default tag explorer can feel restrictive. While traditional file explorers exist at the OS level, they technically lock each file into a single directory. 

Generally, when I create new files, I tend to dump them all into a single folder (like "Downloads"). The benefit is that everything is sorted chronologically, but it's a mess. On the other hand, strictly sorting project specific files into deeply nested folders often leads to them becoming "out of sight, out of mind" and you end up forgetting those files even exist.

## The Solution

This project strikes a balance between both approaches. It provides a virtual, nested tag-based view so that each file can logically exist in multiple paths simultaneously. At the same time, the classic Obsidian sidebar can still provide you a chronological, flat view.

## Features




https://github.com/user-attachments/assets/70fd860d-619c-4ec1-9cb2-38775e2d6c08






- **Virtual Folders Representation**: Leverages Obsidian's nested tags (e.g., `#fruit/orange`, `#fruit/apple`) to create a familiar folder-like tree structure. (In the example, the parent folder is fruit which has two children folders orange and apple).

- **Multi-location Files**: By adding multiple nested tags to a single file, the file will identically appear in multiple "virtual" folders at the same time.

- **Sortable Tree Sidebar**: The left sidebar provides a nested view of your tags, allowing quick navigation and a bird's-eye view of your vault. Files are automatically organized based on their metadata tags. Untagged files are gathered under a separate "Untagged Files" folder.

- **Folder Descriptions**: Each virtual folder has an associated metadata file where you can manually document its context and purpose. This allows a folder to have an explanation for its existence and exact purpose. 

- **File/Folder Legends (Color Coding)**: In cases where you don't want to create subfolders for minor segregation, but still want to separate files and folders, within a parent, you can assign one of 6 legend colors to any file or folder. The meaning of these labels can be defined inside the parent folder's properties (e.g., "Red tags in the Math folder mean there's an upcoming deadline").

- **Pinned Files and Folders**: Pinning files and folders allows you to keep your most important items easily accessible at the top of the parent folder.

- **Intuitive GUI**: A familiar graphical user interface allows users to create, rename, and delete files and virtual Tag Folder visually. Thus, the user doesnt need to manually type the exact tag into the file's frontmatter, which can lead to accidental typos.

- **Drag & Drop**: Having a seamless drag and drop functionality allows the user to drag and drop files and folders between the tree sidebar and the main view to move them. Hold `Ctrl` (or `Cmd` on Mac) while dragging to assign the new tag while keeping the old one, making the file exist in both locations.

- **Easy Navigation**: By clicking on tag folders users can open them in the current view, or hold `Ctrl` to open them in a new background tab.

- **Data Portability**: Staying true to the philosophy of Obsidian, all the plugin's data is stored natively inside file's YAML metadata. This means your data is never locked behind the plugin's internal database. Every virtual folder has an associated `.json` file stored in the `.TagNodeMeta` folder at the root of your vault.
- **Follows Your Theme**: The explorer uses Obsidian's own colors, fonts, icons and controls, so it follows your active theme, accent color and font size, in light and dark mode.

## How it Works

Obsidian naturally implements a feature called nested tags to organize and allow granular branching of tags. For example, two tags named "orange" and "apple" can be grouped under the same parent tag as `#fruit/orange` and `#fruit/apple`.

This is a great concept from the perspective of organization, but Obsidian's default tag explorer view is quite basic and doesnt build on the potential of this feature. 

By utilizing nested tags as virtual folder paths, we can map multiple paths to a single file, allowing a single file to exist in multiple virtual folders. Since Obsidian doesn't natively feature a file explorer that utilizes this multi-path capability, this plugin bridges the gap. It creates a nested tag based file explorer, which attempts to maximize the utility of nested tags.


## Optimization

 Since the application has multiple moving parts, the initial priority while building this project, was correctness and feature completeness  which later was followed by systematic performance tuning across the codebase .

Below are the optimizations which were implemented, what was improved, and their impact.


### 1. Root Node Child Lookup Optimization

**Problem:**  
Unlike standard `TagNode` instances, which stored children in a map/record for O(1) lookup, the root node was implemented as a lightweight proxy and did not maintain the same structure. As a result, child lookups at the root level were falling back to O(n) traversal.

**Improvement:**  
The root node was upgraded to use a proper keyed record structure for its children, aligning it with the rest of the tree implementation.

**Result:**
- Time complexity of a tree recompute improved from **O(n) to O(1)**
- Load performance improved from **1018.90ms to 672.70ms**
- Overall improvement: **~1.5x faster loading**


### 2. File Retrieval Optimization in Tag Nodes

**Problem:**  
File retrieval within a `TagNode` was implemented using an O(n) search, iterating through file lists to locate matches.

**Improvement:**  
Instead of performing repeated linear searches, the existing global file map was leveraged. File identity validation was then done using direct reference comparison, which is an O(1) operation.

**Result:**
- Time complexity improved from **O(n) to O(1)**
- Sidebar file detail load time reduced from **7.10ms to 4.90ms**
- Overall improvement: **~1.4x faster retrieval**


### 3. Tag Extraction and Frontmatter Sync Optimization

**Problem:**  
The process for extracting tags from the body and syncing them into frontmatter suffered from multiple inefficiencies:
- Files were being opened and closed repeatedly per tag (N+1 I/O issue)
- Duplicate handling used nested iteration, resulting in O(n^2) complexity

**Improvement:**  
- Eliminated repeated file I/O by batching operations
- Replaced nested deduplication with conversion to sets:
	- Merge lists
	- Convert to `Set`
	- Convert back to array

**Result:**
- Time reduced from **13489.40ms to 1.10ms**
- Eliminated N+1 I/O issue
- Reduced merge complexity from O(n^2) to near O(n)

## Installation

> ⚠️ **Warning**
> This plugin is under development. Keep a backup copy of your vault before you try it. The chance of the plugin corrupting your files is very low, but it is never zero.

The plugin works on desktop only. It does not load on mobile.

### From the Community plugins list

After the plugin is approved for the community directory:

1. Go to **Settings → Community plugins** and turn off Restricted mode.
2. Select **Browse**, search for **Tag Folder Explorer**, and select **Install**.
3. Select **Enable**.

### From a release

1. Go to the **Releases** page and download `main.js`, `manifest.json` and `styles.css` from the assets.
2. In your vault, create the folder `.obsidian/plugins/tag-folder-explorer/`.
3. Move the three files into that folder.
4. Go to **Settings → Community plugins**, turn off Restricted mode, and enable **Tag Folder Explorer**.

### From source

1. Clone or download this repository.
2. Run `npm install`, then `npm run build`. This creates `main.js` in the repository root.
3. Copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/tag-folder-explorer/`.
4. Enable the plugin under **Settings → Community plugins**.

## Usage

- Open the explorer with the ribbon icon (**Open tag explorer**) or the command **Launch tag file explorer**. Each time you open it, it opens in a new tab.
- **Left sidebar:** the tag tree, plus lists of untagged files, empty folders, all files and all folders.
- **Main view:** the contents of the selected folder, shown as blocks, a list, or a details table.
- **Right sidebar:** the description, legend colors and Raindrop.io link of the selected folder, and the properties of the selected note.
- **Context menu:** right-click a file or folder to pin it, copy or move it, reveal it in the file explorer, rename it, or remove it from the folder. "Remove" takes the folder's tag off the note. It does not delete the note.
- **Drag and drop:** drag items between the tree and the main view. Hold `Ctrl` (`Cmd` on Mac) to keep the old tag as well.
- **Legend colors:** each file or folder can have one of six colors (Red, Orange, Yellow, Green, Blue, Purple). The meaning of each color is yours to define in the parent folder's properties.

## Settings

Open **Settings → Tag Folder Explorer**.

| Setting | What it does |
|---|---|
| **Folders to skip in tree** | Folders in your vault that are left out of the tree. Enter one path per line, for example `Subject/Maths`. An entry skips that folder and everything inside it. Changes apply a moment after you stop typing. |
| **Show metadata created by Obsidian** | When off, the properties that start with `🏷-` (the plugin's own legend, pin and bookmark entries) are hidden in the Properties view. |
| **Metadata fields to skip while rendering sidebar** | Property names, one per line, that the right sidebar does not show. |
| **Enable debug logging** | Writes diagnostic messages to the developer console. Leave it off unless you are troubleshooting. |

## Which tags are used

Only tags in a note's YAML properties (`tags`) are used. Inline `#tags` in the note body are ignored, so a note whose only tags are inline appears as untagged.

The command **Pull all tags from body into metadata** copies the inline tags of the active note into its `tags` property. It does not change the body of the note, and running it again adds nothing new.

## Files the plugin creates

- **`.TagNodeMeta/`** in the vault root. It holds one JSON file per tag folder with the folder's description, legend colors, pin, bookmark and Raindrop.io link. File names are the SHA-256 hash of the tag path, for example `<hash>.json`. The folder is hidden so the vault stays clean, and each folder has its own file so it can be deleted and restored on its own.
- **`.trash/TagNodeMetadata/`**. When you delete a tag folder, its JSON file moves here. To undo, move the file back into `.TagNodeMeta/` and reload the plugin. If you delete a folder with the same name twice, the trash keeps only the newest file.
- **Properties in your notes.** The plugin writes `tags`, and for legend, pin and bookmark it writes properties that start with `🏷-`: `🏷-Legend-<Color>`, `🏷-Pinned` and `🏷-Bookmarked`. The list values contain the tag paths they apply to.
- **`data.json`** in the plugin folder, for the settings above.

The plugin reads the contents of `.TagNodeMeta/` when it loads. If you edit those files outside Obsidian, reload the plugin afterwards.

## Clipboard

The plugin can copy, cut and paste tag folder items through the system clipboard. No menu or button calls these actions yet, so you cannot trigger them from the interface today. When they are used, they work as follows. Copy and cut write a JSON payload with the tag paths and note paths of the selected items under the type `application/x-obsidian-tag-folder-explorer`, and a plain-text list of the same paths. Paste reads only that custom type, checks it, and skips items that no longer exist. Nothing is sent over the network.

## Network use

The plugin makes no network requests of its own. The Raindrop.io link field only opens the link you typed in Obsidian's core Web viewer.

## Known limits

- Desktop only.
- Only YAML tags are used (see above).
- On a very large vault, the first build of the tree takes a moment after Obsidian starts. Until it is ready, the explorer shows "Building tag tree...".
- Changes to `.TagNodeMeta/` made outside Obsidian need a plugin reload.

## Development

1. Clone this repository into your vault's plugins folder (`<Vault>/.obsidian/plugins/tag-folder-explorer/`).
2. Run `npm install`.
3. Run `npm run dev` for watch mode, or `npm run build` for a production build.
4. Run the checks:
   - `npm run lint` runs ESLint with the Obsidian plugin rules.
   - `npm run check` runs the TypeScript and Svelte type checks.
   - `npm test` runs the unit tests.
   - `npm run check:ui` checks the interface rules in [docs/ui-design-language.md](docs/ui-design-language.md). It must report no hits, apart from the Raindrop button exception listed in `scripts/check-ui.mjs`.
   - `npm run check:versions` checks that `manifest.json`, `package.json` and `versions.json` agree.
5. Before a release, run through [docs/manual-test-checklist.md](docs/manual-test-checklist.md) in a test vault.
6. (Optional) Use the [Hot-Reload plugin](https://github.com/pjeby/hot-reload) to refresh Obsidian when the source changes.

Design notes: [architecture](docs/architecture.md), [UI design language](docs/ui-design-language.md), [lock design](docs/lock-design.md) and [rollback design](docs/rollback-design.md).

## License

MIT License. See [LICENSE](LICENSE) for more details. Author: semisenioritis.
