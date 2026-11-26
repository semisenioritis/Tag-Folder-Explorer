# A2-05 Logging

## Goal

No `console.*` noise in production. Errors and diagnostics go through one logger that is silent unless the user turns on debug logging.

## Findings addressed

- 45 `no-console` findings (`obsidianmd/rule-custom-message`). The rule allows `warn`, `error`, and `debug` (verified in `eslint-plugin-obsidianmd/dist/lib/index.js` lines 129 to 135); it flags only `console.log`. All 45 are in `.ts` files: `controllerInterface.ts` 1, `eventlistener.ts` 14, `fileEditor.ts` 8, `main.ts` 6, `orchestrator.ts` 16. Svelte files are not linted locally.
- 83 live `console.log` calls (45 in `.ts` files, 38 in Svelte files) and 162 live `console.error`/`console.warn` calls (147 error, 15 warn), counted by grep on the unmodified tree. Another 116 lines are commented-out `console.*` calls (A2-04). Per file counts are in [05_unreported_findings.md](../../01_current_state_analysis/04_obsidian_bot_report/05_unreported_findings.md).
- Object dumps: `main.ts:380` logs the whole tree; `orchestrator.ts:3318` logs a cloned list; Svelte logs of `fileButtonColors`, `filePinnedStatuses`, `result`, `textUriList`.
- Vault paths in logs: `eventlistener.ts:47, 64, 82, 100`.
- Debug strings: `"im hoping this went well"` (`orchestrator.ts:5882`), `"here?"` (6640), `"hi"` (`TagTreeView.svelte:215`), `"attempting to call orchestrator"` (`controllerInterface.ts:699`), `"__"` separators (`TagExplorer.svelte:143` and `:146`, around the logged `type` and `path` on 144 and 145).

## Design

`src/utils/logger.ts`:

```ts
export const logger = {
	debug(...args: unknown[]): void;   // only when settings.debugLogging is true
	warn(...args: unknown[]): void;    // always; uses console.warn
	error(message: string, error?: unknown): void; // always; uses console.error
};
export function configureLogger(getDebug: () => boolean): void;
```

Decided from the installed lint plugin: the `no-console` rule allows `warn`, `error`, and `debug` and flags `log`, `info`, and the rest. So `logger.debug` may call `console.debug` (the first draft said `console.debug` is flagged; it is not). Keep `console.error` for real failures and `console.warn` for recoverable issues.

A new setting `debugLogging` (default `false`) with the name "Enable debug logging" and a short description, in the settings tab.

## Steps

1. Add the logger and the setting (with default and validation, per `AGENTS.md`).
2. Delete every debug `console.log` that has no diagnostic value (the "hi", "here?", separators, whole-object dumps).
3. Turn the useful ones into `logger.debug(...)`, with no vault paths unless debug is on.
4. Replace `console.error(...)` in `catch` blocks with `logger.error(message, error)`.
5. Svelte files: use `logger` (import from `../utils/logger`) or remove.
6. Remove commented-out `console.log` lines too (A2-04).

## Acceptance

- `no-console` reports zero.
- With debug off, a normal session prints nothing in the developer console except real errors.
- With debug on, the event handler and sync traces appear.

## Behavior change

None for users (a new optional setting).

## Depends on

A2-04.
