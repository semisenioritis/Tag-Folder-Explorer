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
