# A1-01 Types module layout

## Goal

Create the shared type definitions that the following A1 tasks use, with no behavior change.

## Definitions to create

```ts
// types/frontmatter.ts
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type MetaRecord = Record<string, JsonValue>;
export type Frontmatter = Record<string, unknown>;      // processFrontMatter callback parameter

export function getTags(fm: Frontmatter): string[];       // array or string -> string[] without '#'
export function toStringList(v: unknown): string[];       // string | string[] | undefined -> string[]
export function parseJsonRecord(text: string): MetaRecord; // JSON.parse to unknown, guard, {} on failure
```

```ts
// types/metadata.ts
export interface SelfLegend { legend: string; locked: boolean }
export interface PinnedState { pinned: boolean; locked: boolean }
export interface FolderMetadata {
	path?: string; name?: string; created?: string; modified?: string;
	description?: string;
	legend?: Record<string, string>;        // Red, Orange, Yellow, Green, Blue, Purple
	raindropLink?: string;
	SelfLegend?: SelfLegend;
	Pinned?: PinnedState;
	Bookmarked?: boolean;
	[key: string]: JsonValue | SelfLegend | PinnedState | undefined; // verify with the real files before finalizing
}
export type FileMetadata = Record<string, string | string[] | undefined>; // keys such as 🏷-Legend-<color>
```

```ts
// types/result.ts
export type Result<T extends object = Record<never, never>> =
	| ({ success: true } & T)
	| { success: false; error: unknown };
```

## Steps

1. Read the real folder metadata JSON files in a test vault (and `src/sampleRollbackRegister.json` for the intended shape) and `TagNode.createNewMeta` to fix the `FolderMetadata` fields. The index signature must stay because users or older versions may have written extra keys.
2. Read all uses of `fileMetadata()` in `orchestrator.ts` to confirm the value shape is always `string | string[]`.
3. Create the files, with unit tests for `getTags`, `toStringList`, and `parseJsonRecord` (A0-05 harness): arrays, a single string, a leading `#`, non-string members, invalid JSON, JSON that is an array or primitive.
4. Do not change any existing signature yet.

## Acceptance

- New files compile; tests pass.
- `npx eslint .` count unchanged or lower.

## Risks

- A too-narrow `FolderMetadata` makes later tasks fight the compiler. Keep the index signature and tighten in B6.

## Depends on

A0-05.
