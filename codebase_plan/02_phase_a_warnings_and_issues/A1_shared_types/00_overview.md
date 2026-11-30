# A1 Shared types: overview

## Goal

Replace every untyped source with a named type, so the type-aware lint rules and the compiler can see real shapes. No behavior change. This clears root causes RC1 to RC8, about 450 of the 784 local findings.

## Why one sub-phase

Almost all the warnings share a few `any` sources. Fixing the source clears the warnings downstream. Fixing warnings one line at a time would produce hundreds of casts and no safety.

## The new `src/types/` module (initial layout)

```
src/types/
  frontmatter.ts   Frontmatter, JsonValue, MetaRecord, getTags, toStringList, parseJsonRecord
  metadata.ts      FolderMetadata, FileMetadata, SelfLegend, PinnedState
  result.ts        Result<T>, ok(), fail()
  clipboard.ts     ClipboardPayload, isClipboardPayload
  navigation.ts    NavState, isNavState
  obsidianShims.ts MetadataTypeManager, FileExplorerView, helpers to read private APIs safely
  tree.ts          (kept from interfaces.ts for now) serialized tree view-models
```

These files sit beside the existing code. Phase B merges and renames as needed (B6-04). Do not move `interfaces.ts` in A1.

## Tasks

| # | Task | Root cause | Est. cleared |
|---|---|---|---|
| 01 | [Types module layout](01_types_module_layout.md) | foundation | 0 |
| 02 | [`processFrontMatter` callbacks](02_processfrontmatter_callbacks.md) | RC1 | 90 to 110 |
| 03 | [Metadata types and JSON parsing](03_metadata_types_and_json.md) | RC2 | 250 to 300 |
| 04 | [Result envelope](04_result_envelope.md) | RC3 | about 105 |
| 05 | [`serializeTree` typing](05_serialize_tree_typing.md) | RC4 | about 25 |
| 06 | [Private API shims](06_private_api_shims.md) | RC5 | about 15 |
| 07 | [Svelte declaration and `setState`](07_svelte_declaration_and_setstate.md) | RC6, RC7 | about 16 |
| 08 | [Clipboard payload typing](08_clipboard_payload_typing.md) | RC8 | about 25 |

Counts overlap: one typed source clears findings listed under several rules.

## Exit criteria

- `@typescript-eslint/no-unsafe-*`, `no-explicit-any`, and `no-redundant-type-constituents` report zero (or only documented exceptions with a type comment explaining why).
- `strict: true` is enabled in `tsconfig.json` and `tsc` passes.
- Behavior unchanged: `npm run build` passes, manual smoke test in a test vault.

## Depends on

A0 (lint harness, tsconfig prepared).

## Notes

- Do not use `as` casts to silence warnings. Use type guards, `unknown` plus narrowing, or typed helpers.
- `processFrontMatter` callback parameters are `any` in Obsidian's typings. Annotating the parameter in our code is allowed and is the intended fix.
- If a suppression comment is unavoidable, it must carry a description (`eslint-comments/require-description` is at warn or error depending on the scanner layer) and be listed in the A1 overview.
