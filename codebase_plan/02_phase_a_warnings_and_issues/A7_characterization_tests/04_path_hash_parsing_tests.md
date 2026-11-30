# A7-04 Path, hash, and parsing tests

## Goal

Pin the small pure functions whose output is persisted or user visible.

## Functions and cases

| Function | Cases |
|---|---|
| `hashTagPath(path)` (from the `hashPath` copies) | SHA-256 hex of a known string equals a known value; leading `#` stripped before hashing in `metadataRecomputeName` but not in `TagNode.getMetadataFilePath`: **record the difference** (this matters because both define the file name; they agree only if the stored path never has a leading `#`) |
| `metadataRecomputeName(app, tagPath)` | Invalid tag path returns `''`; `#a/b` and `a/b` give the same file name; the folder is `.TagNodeMeta` |
| `TagNode.getMetadataFilePath()` | Same name as above for `a/b` |
| `TreeRoot.extractTagPathFromFilename` | A valid file whose name equals the hash of its `path` property returns the path (leading `#` stripped); a file with a mismatching hash, a non-object JSON, or a missing `path` returns `''` |
| `checkIfTagIsValid(tag)` | Allowed characters `[a-zA-Z0-9_/-]` after the regex fix (A2-02); empty string, spaces, unicode, trailing slash, leading `#`. Same results before and after the regex change |
| `checkFileName` | Done in `nameValidation.test.ts` (D-38, D-39): every forbidden character, empty and whitespace-only names, trimming. The old `sanitizeFileName` no longer exists |
| `checkFolderName` | Done in `nameValidation.test.ts`: allowed set, the characters named in the message, and parity with `checkIfTagIsValid`. The old `toHashtagSafe` no longer exists |
| `getTags(fm)` | Array, string, `#`-prefixed, mixed, non-string members, missing |
| `toStringList` | string, string[], undefined, other types |
| `parseJsonRecord` | valid object, array, primitive, invalid JSON |
| `isClipboardPayload` | valid, missing fields, wrong types, extra fields |
| `getNearestExistingPath` (from `TagExplorer.svelte`; extract into a plain TS function if needed for testing) | trims slashes; walks up to the nearest existing path; returns `''` |

## Steps

1. Write tests against the **current** implementation (before the A2-04 collapse) to record behavior, then keep them while the helpers are unified so the unification is proven neutral.
2. For the `.TagNodeMeta` file name, add a test that computes the name for several paths and compares with a checked-in list of expected hashes. If a vault with real data exists, copy a few real file names into the test as fixtures (names only, no user content).

## Acceptance

- Tests pass; the helper unification in A2-04 keeps them green.

## Depends on

A0-05; A2-04 may precede or follow (the tests are valid on both sides).
