# A1-02 `processFrontMatter` callbacks (RC1)

## Goal

Every `processFrontMatter` callback has a typed parameter and uses typed helpers. Clears the unsafe-* findings caused by the `any` parameter.

## Cause

Obsidian types the callback as `fn: (frontmatter: any) => void` (`obsidian.d.ts:2499`). Member access, assignment, and calls on it trip no-unsafe-member-access, no-unsafe-assignment, no-unsafe-call, and no-unsafe-argument.

## Sites

- `FileLeaf.ts`: 142 to 146 (`retrieveAllTagPaths`), 174 (`fileMetadata`).
- `fileEditor.ts`: 56, 58 (`createTagsFrontMatter`); 149 to 155 (`readAllFileYaml`); 176 to 181 (`readSpecificYamlSection`); 208 to 212 (`extractAllTagsFromYaml`); 389 to 405; 551 to 568 (`addTagToFileYaml`); 610 to 623 (`replaceTagInFileYaml`); 783 to 798 (`shiftTagsFromBodyToMetadata` area); 870 to 872 (`deleteAllYaml`, `deleteSpecificYaml`); 900; 921 to 955 (`addNewMetadataSection`); 984 to 998 (`replaceMetadataSection`); 1020 to 1049 (`appendMetadataSection`); 1075 to 1091.
- `orchestrator.ts`: the `processFrontMatter` callbacks in the attribute methods (for example 4325 to 4345 in `cyclePinnedOfFile`). These clear indirectly in A1-03 if the values are typed; annotate the callback parameter here too.

## Steps

1. Annotate every callback: `(fm: Frontmatter) => { ... }`.
2. Replace the repeated tags logic with `getTags(fm)`: array or string, strip a leading `#`, drop non-string members. Use it in `FileLeaf.retrieveAllTagPaths`, `extractAllTagsFromYaml`, and the sites at 389, 551, 610, 783, 1075.
3. Where a callback writes `fm.tags = [...]`, build a `string[]` first and assign it.
4. `frontmatter.hasOwnProperty(key)` (`fileEditor.ts:180`) becomes `Object.hasOwn(fm, key)` (clears `no-prototype-builtins` and the unsafe call on that line).
5. Replace `.some((t: string) => ...)` and `.map((t: string) => ...)` on unknown values with a filter type guard: `.filter((t): t is string => typeof t === 'string')`.
6. `delete fm[key]` and `Object.keys(fm)` need no change on a `Record<string, unknown>`.
7. Keep the exact write semantics: do not change which keys are written or the order, because `processFrontMatter` serializes YAML and users see the diff in their notes.

## Acceptance

- No `no-unsafe-*` finding on the sites listed (except those cleared only by A1-03).
- The unit tests for `getTags` pass; a characterization test in A7 covers `addTagToFileYaml` on a fake `fileManager`.

## Risks

- Subtle change in tag normalization (for example `#tag` versus `tag`, array versus string). Mitigation: unit-test `getTags` against the current behavior of `extractAllTagsFromYaml` and `FileLeaf.retrieveAllTagPaths` first.

## Behavior change

None intended.

## Depends on

A1-01.
