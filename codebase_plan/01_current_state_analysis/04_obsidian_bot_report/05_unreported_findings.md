# Findings the bot did not list that the scanner will probably flag

Found by a sub-agent that scanned `src/**/*.ts` and `src/svelte-components/*.svelte` for categories beyond the reported ones.

## `console` usage

- About 90 live `console.log/debug/info` calls. Per file: `TagExplorer.svelte` 23, `orchestrator.ts` 16, `eventlistener.ts` 14, `fileEditor.ts` 8, `MetadataView.svelte` 7, `main.ts` 6, `MainView.svelte` 4, `TagTreeView.svelte` 4, `controllerInterface.ts` 1. Many more are commented out (for example `modelInterface.ts:55-81`, `fileEditor.ts:992-994`).
- About 160 `console.error`/`console.warn`: `orchestrator.ts` 76, `fileEditor.ts` 43, `TreeRoot.ts` 16, `TagNode.ts` 14, Svelte files 3 to 4 each, `FileLeaf.ts` 3.
- Calls that log whole objects: `main.ts:380` logs `this.treeRoot`; `orchestrator.ts:3318` logs `structuredClone(fileStatusList)`; `MainView.svelte:559` logs `fileButtonColors`, `:569` logs `filePinnedStatuses`; `MetadataView.svelte:221` logs `result`; `fileEditor.ts:933` logs `content`; `TagExplorer.svelte:144-145` and `397-399` log type, path, parentpath; `TagTreeView.svelte:211` logs `textUriList`.
- Calls that log vault paths: `eventlistener.ts:47, 64, 82, 100` log `file.path`.
- Debug junk strings: `orchestrator.ts:5882` "im hoping this went well", `orchestrator.ts:6640` "here?", `TagTreeView.svelte:215` "hi".
- Local lint: 45 `no-console` findings through `obsidianmd/rule-custom-message`.

## Type escapes

- `@ts-ignore`: 2 uses, `fileEditor.ts:927` and `983`, both above `app.metadataTypeManager?.properties`.
- `as any` and `any` annotations (loose count): `orchestrator.ts` 114, `controllerInterface.ts` 56, `fileEditor.ts` 14, `TreeRoot.ts` 5, `interfaces.ts` 3, `TagNode.ts` 3, `FileLeaf.ts` 2, `TagExplorer.svelte` 2, `MainView.svelte` 2, `MetadataView.svelte` 1, `main.ts` 1, `windows.ts` 1.
- `as unknown as`: 1, in `TreeRoot.ts` (the `rootTagNode = null as unknown as ITagNode` cast).
- Non-null `!` (rough regex): `MainView.svelte` 16, `TagExplorer.svelte` 11, `TagTreeView.svelte` 3, `TagNode.ts` 1.
- About 136 `catch (error)` clauses without annotation: `orchestrator.ts` 65, `fileEditor.ts` 36, `TagNode.ts` 10, `TreeRoot.ts` 8, `MainView.svelte` 7, `TagTreeView.svelte` 4, `FileLeaf.ts` 3, `MetadataView.svelte` 3. The errors only go to `console.error` and are never narrowed.
- `tsconfig.json` has only `noImplicitAny` and `strictNullChecks`, not `strict`.

## HTML and style

- `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`{@html}`: no live uses. Only commented-out `descEl.innerHTML` at `settings.ts:47` and `97`. Live code uses `descEl.empty()` and `createEl("br")`.
- Inline `style=` in Svelte: `MainView.svelte` 35, `TagExplorer.svelte` 31, `MetadataView.svelte` 1, about 67 in total. Dynamic ones are `style="background-color: {...}"` on legend buttons (`MainView.svelte:939, 973, 1014, 1049, 1087`); static ones are `style="opacity: 70%;"` on SVGs (`MainView.svelte:943, 977`). Static styles move to CSS classes; dynamic colors use a CSS variable (`style:--legend-color`) or a class per color.
- TS: no live `.style.` or `cssText`; one commented line at `modals.ts:37`. `modals.ts:187` has `attr: { style: "margin-bottom: 15px;" }`.
- Hard-coded colors that break theming: `MetadataView.svelte` 571 to 572 (`#1c82ae29`, `#3e95bb`), 739 (`#333`); `TagExplorer.svelte` 1116 (`#e84545` hover), 275 to 282 (legend colors `#ff0000`, `#00ff00`, `#0000ff`, `#ffff00`, `#ff8800`, `#800080`), 631 (`style="color: var(--color-base-60);"`), stray `;;` at 1043 and 1127; icon strokes in `MainView` and `BottomStatusBar` (`#c1acec`, `#ffffffB0`, `#e84545`, `#3cb44a`). `#ffffffB0` is nearly invisible on light themes.
- `styles.css` (58 lines): global rules with unprefixed class names (`.modal-input`, `.setting-item-control-wide`, `.modal-left-button`) that can collide with Obsidian or other plugins; template boilerplate comment and two commented-out debug rules remain.

## Vault API and deletion

- `vault.adapter` uses: `fileEditor.ts:29` `adapter.exists`; `fileEditor.ts:1268` casts to `any` for `basePath`; `orchestrator.ts:71, 75, 78` (`exists`, `write`, `append`, the rollback register); `TagNode.ts:348` and `:609`, and `TreeRoot.ts:1001` cast to `FileSystemAdapter` for `getBasePath()`.
- Prefer `vault.getAbstractFileByPath`, `vault.create`, `vault.process`, or `fileManager`. `fileEditor.createNewFile` uses `adapter.exists` in a loop; `getAbstractFileByPath` is cheaper and case-aware.
- No `vault.delete` and no `fileManager.trashFile` found; one `vault.trash(tFile, true)` (`orchestrator.ts:1314`).
- `window.app`: only `windows.ts:6`.

## Popout windows and cleanup

- `window.addEventListener('mousemove' | 'mouseup', ...)` in `MainView.svelte:837-838` (removed at 858 to 859 and in `onDestroy` at 863 to 864; clean) and `TagExplorer.svelte:247-248` (removed at 269 to 270 in `stopResize`; **no `onDestroy` fallback**, so a listener leaks if the component unmounts mid-drag). Both use the global `window`, so in a popout window the drag is not seen.
- `window.setTimeout` for click versus double-click debounce: `MainView.svelte:336, 364`. It is not confirmed that `clickTimeout` is cleared on destroy. Commented-out `setTimeout` at `MainView.svelte:428, 492`.
- `modals.ts:50` adds a `keydown` listener on `inputEl`; the element is destroyed with the modal, so low risk.
- `onunload` removes the body class; events use `registerEvent`.
- No `<svelte:window>` or `<svelte:document>` use.

## Settings and UI strings

- Sentence case: `Launch Tag File Explorer` (`main.ts:358`), `Show the Metadata Created by Obsidian ` (trailing space, `settings.ts:71`), placeholder `Folder Paths` (`settings.ts:33`). Fine: `Pull all tags from body into metadata` (`main.ts:341`), `Folders to skip in tree` (`settings.ts:31`), `Metadata fields` (placeholder, `settings.ts:83`).
- Modal titles use `contentEl.createEl("h2")` at `modals.ts:33, 108, 182`; use `this.setTitle()`.
- `new Notice(...)`: zero uses. Failures reach only the console; `main.ts:346` logs "No active file" where a Notice belongs. `fileEditor.createNewFile` failure (L38 to 40) and rename failure (L135) are silent.
- Settings heading uses: `settings.ts` has 3 `new Setting(...)` calls (30, 70, 80), no `setHeading()` and no `createEl('h2'/'h3')`, so no plugin-name heading problem.
- No default hotkeys. Command ids: `pull-tags-into-frontmatter` and `launch-tag-file-explorer`; neither contains the plugin id.

## Module load and mobile

- `require('crypto')` is inside functions (not loaded at startup). Top-level `import * as fs from 'fs'` and `import * as path from 'path'` in `fileEditor.ts:2-3`, `TagNode.ts:6-7`, `TreeRoot.ts:7-8`. These break mobile and `isDesktopOnly: false`; the manifest already says `true`.

## Size

`orchestrator.ts` (7,000+ lines) and `fileEditor.ts` (1,700+) are far over the 200 to 300 line guideline in `AGENTS.md`. Many `let` declarations should be `const`. The `async` callback in `onLayoutReady` (`main.ts:317`) could trip `no-misused-promises`.
