# C1-01 Root class and scoping

## Goal

Give the plugin one root element that carries the tokens, so the plugin's styles cannot leak and work in popout windows.

## Findings

The view's `contentEl` has no plugin class. Component styles are Svelte-scoped, but anything global lives in `styles.css` without a common prefix (UI-23). Tokens cannot be defined on `body` or `:root` without leaking into the rest of Obsidian.

## Design

- `TagExplorerView.onOpen` adds the class `tag-folder-explorer` to `contentEl`. The "tree is being built" placeholder (`pane-empty`) is inside the same element, so it inherits the tokens.
- The root fills the pane (`height: 100%`, `display: flex` as needed). Checked in C0-02: the plugin's `.view-content` has `padding: 12px 12px 32px`. `contentEl` is that element, so the root rule sets `padding: 0` and the panes fill the tab edge to edge (a visible change: the 12 px inset and the 32 px bottom gap disappear).
- Tokens are set on `.tag-folder-explorer` (C1-02). Popout windows copy the plugin stylesheet, so the same selector works there.
- The `body.tag-folder-hide-metadata` rule (hides plugin metadata in Obsidian's Properties UI) stays as it is. It is a behavior feature and is outside the plugin's own UI.

## Script touch

`src/main.ts` `TagExplorerView`: one `this.contentEl.addClass("tag-folder-explorer")`. No logic change.

## Steps

1. Add the class in `onOpen` (and where the view re-renders after `contentEl.empty()`, if the class would be lost; `empty()` does not remove classes on `contentEl`).
2. Add the root rule to `styles.css`.
3. In DevTools, confirm the class is on the element and that `body` has no `--tf-*` values.

## Acceptance

- Class present in a normal window and a popout window.
- No `--tf-*` variable is visible on `body`.

## Depends on

C0-02.
