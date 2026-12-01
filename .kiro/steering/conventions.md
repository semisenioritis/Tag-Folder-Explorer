# Conventions

- Indent with tabs.
- TypeScript file names are camelCase, except `FileLeaf`, `TagNode` and `TreeRoot`. Svelte component files are PascalCase.
- Rename files with a two-step `git mv` (case-only renames on Windows).
- Mutations return `Result<T>`. Do not return `{ success, error }` or use `error?: any`.
- No `any`. Prefer type guards or `unknown` narrowing over `as`. Any suppression comment needs a description.
- Route logging through `utils/logger`. No direct `console` calls.
- User-facing strings use sentence case. Show a `Notice` when an operation fails. Create notices only in `utils/notify.ts` (`notifyInfo`, `notifyError`, `reportFailure`, `reportResult`) and keep the wording in `utils/messages.ts` (`MESSAGES`). Operations do not notify; the caller that started the action does. Throw `UserMessageError` for text that is shown as written.
- Await or explicitly handle every promise.
- Names typed by the user are checked, never silently cleaned (D-38, D-39). Use utils/nameValidation.ts (checkFileName, checkFolderName, InvalidNameError). An unsafe name is refused before anything is changed, the dialog stays open and a notice says why. The only conversion is whitespace runs in folder names, which become one `_`. A blank name means `Untitled` in the create prompts.
- Define an interface in `types/` only when there are two implementations or a test double.
- Use Obsidian CSS variables, prefix global CSS classes, and make interactive elements keyboard accessible.
- Keep `src/orchestrator.ts` unformatted until it is deleted (D-29).
- Read `docs/ui-design-language.md` before adding or changing any interface element. It is the published form of the Phase C design language: use its tokens, patterns and wording rules, and do not add a color or a token without a stated reason.
- UI styling (Phase C, D-58 to D-72): no hex, rgb or hsl values in plugin CSS or markup. The one exception is the Raindrop button in `MetadataView.svelte` (`#3e95bb`, `#1c82ae29` and its 12 px label), which the owner keeps as designed (D-70) and `scripts/check-ui.mjs` lists in `ALLOWED`. Use `--tf-*` tokens defined on `.tag-folder-explorer` (not `body` or `:root`) that map to Obsidian variables; `color-mix()` over variables is allowed. Component styles stay scoped; global classes use the `tag-folder-` prefix.
- Icons come from the one `Icon` component on `setIcon` (no pasted `<svg>`, no icon packs). Tooltips use `setTooltip`, never `title=`. No static `style=` attributes; dynamic values go through CSS variables. Hover, selection and drag states must not change an element's size. Motion uses one duration and easing and respects `prefers-reduced-motion`.
- Legend colors come from --color-red, --color-orange, --color-yellow, --color-green, --color-blue, --color-purple. The stored color names do not change.
- Phase C tasks are visual only. A task that needs a script change keeps it to presentation wiring and lists it under "Script touch". New UI content or behavior needs a decision in the log first. The only decided exception is D-69 (clickable path segments, a trial kept in its own commit). Say "file", not "note", in user-facing text (D-65). Do not commit screenshots or `docs/ui/` (D-66).
