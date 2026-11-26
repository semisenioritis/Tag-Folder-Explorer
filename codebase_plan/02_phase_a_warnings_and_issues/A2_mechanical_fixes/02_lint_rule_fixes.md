# A2-02 Lint rule fixes

## Goal

Fix the rule findings that have an obvious local fix.

## Items

### `no-useless-escape` (10)

Locations: `fileEditor.ts:23, 108, 1119`; `orchestrator.ts:6906`.

- `/[\[\]#^|\\\/:\?]/g` has unneeded `\[`, `\/`, `\?`. Replace with `/[[\]#^|\\/:?]/g`. This regex is the filename sanitiser. It exists three times (`fileEditor.ts:23`, `108`, `orchestrator.ts:6906` in `toSafeFileName`). Define one helper `sanitizeFileName(name)` in `utils/` and use it in all three places (also in [A2-04](04_dead_code_and_duplicates.md)).
- `fileEditor.ts:1119`: `/^[a-zA-Z0-9_\-\/]+$/` becomes `/^[a-zA-Z0-9_/-]+$/`. This is `checkIfTagIsValid`; add a unit test with valid and invalid tags before and after.

### `no-useless-assignment` (4)

`TreeRoot.ts:591, 735, 933, 1122` (`currentNode`, `parentNode`, `rootTag` assigned a value that is overwritten before use). Remove the initial assignment (for example `let rootTag: ITagNode | null = null; rootTag = this.getRootTagByName(...)` becomes `let rootTag = this.getRootTagByName(...)`).

### `no-empty` (1)

`orchestrator.ts:358-360`, in `syncExternalFileDelete`: `if (!currFileLeaf){ } else { ... }`. Invert to `if (currFileLeaf) { ... }`. Remove the second `this.treeRoot.getUntaggedFiles().delete(currFileLeaf)` only if a test proves it redundant (the code deletes from untagged both inside the branch and after it); otherwise leave it.

### `no-prototype-builtins` (1)

`fileEditor.ts:180` becomes `Object.hasOwn(fm, key)` (done in A1-02 if already typed).

### `await-thenable` (9)

`orchestrator.ts:1460, 1474, 2532, 2545, 2558, 2898, 2911, 2924` and `windows.ts:64`. Remove the `await` in front of the synchronous `readLegendStatusOfFolder`, `readPinnedStatusOfFolder`, `readBookmarkStatusOfFolder` calls and `rightSplit.expand()`. Check each callee signature first; if a callee is `async`, the lint rule would not flag it.

### `require` (2)

`TreeRoot.ts:1074` (deleted in A2-01) and `fileEditor.ts:1274` (`const crypto = require('crypto')`). Replace the second with `import { createHash } from 'crypto'` (temporary; A5 replaces hashing with Web Crypto and removes the import).

### `import type` (partial step toward breaking cycles)

Change to `import type` where the class is only used as a type:

- `orchestrator.ts:7`: `import TagFolderPlugin from "./main"` becomes `import type TagFolderPlugin from "./main"`.
- `settings.ts:2`: same.
- `eventlistener.ts:4`: `Orchestrator`.
- `controllerInterface.ts:2`: `Orchestrator`.
- `main.ts`: `TreeRoot` is used only as a type.

With `verbatimModuleSyntax` already on, this removes the runtime edges. Confirm with the bundler output or a cycle check.

## Acceptance

- Each rule listed reports zero.
- `checkIfTagIsValid` and `sanitizeFileName` have unit tests with the same results before and after.
- `tsc` and `npm run build` pass.

## Risks

- Changing the sanitiser regex by mistake. Mitigation: test the character set explicitly: `[ ] # ^ | \ / : ?` are all removed.

## Depends on

A1.
