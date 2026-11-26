# A4-02 Fresh read strategy

## Goal

Reading a note's tags and properties is fast at startup and never stale after a write, without using the read-modify-write API as a reader.

## Owner context (point 1)

Owner: "`metadataCache.getFileCache()` and `getAllTags()` are faster, but they read from the cache. When the tag of a file is updated, this is not instantly reflected in the cache unless the cache is refreshed, so using the cache leads to stale reads. For the initial read while building the virtual tree for the first time it is valid to use either of these functions."

## Findings addressed

- `processFrontMatter` is used as a reader in `FileLeaf.retrieveAllTagPaths` (L128 to 152), `FileLeaf.fileMetadata` (L168 to 180), `fileEditor.readAllFileYaml` (146 to 170), `readSpecificYamlSection` (172), `extractAllTagsFromYaml` (198), `hasFrontMatter` (76 to 90). It is a read-modify-write API: it can reformat YAML and triggers `modify` events; at startup it runs serially, once per note.
- `syncExternalFileModify` reads tags right after a `modify` event, possibly before the cache re-parsed.

## Design

Two readers behind one small interface (in `FileLeaf` for now; moved to `io/noteEditor` in B6):

| Situation | Reader |
|---|---|
| Initial tree build (`recomputeTree`) | `metadataCache.getFileCache(file)?.frontmatter` if present; if the cache has no entry for the file, fall back to the fresh reader |
| After a plugin write (the plugin knows the cache may be stale) | Fresh reader: `await vault.read(file)` (or `cachedRead` if the content is known to be current), then `getFrontMatterInfo(content)` to find the YAML block, then `parseYaml(info.frontmatter)` |
| In a sync handler triggered by `metadataCache 'changed'` | The `cache` argument passed by the event (fresh) |
| In a sync handler triggered by `vault 'modify'` | Fresh reader |

Writes keep using `processFrontMatter` (the correct API for writes).

`parseYaml` and `getFrontMatterInfo` are exported by `obsidian` (`obsidian.d.ts:4461`, `2963`).

## Steps

1. Add `readFrontmatterFresh(app, file): Promise<Frontmatter>` and `readFrontmatterCached(app, file): Frontmatter | null` in `utils/frontmatter.ts` (moved to `io/` in B6). `Frontmatter` is the A1 type.
2. `FileLeaf.retrieveAllTagPaths(mode: 'cached' | 'fresh')`, `fileMetadata(mode)`. Default for callers that follow a write: fresh. Default for the initial build: cached with fresh fallback.
3. `TreeRoot.processFile` uses cached.
4. Orchestrator methods that read file metadata and then write (attribute methods) use fresh reads before computing the new value, then write via `processFrontMatter`. Better: do the read and the write in a single `processFrontMatter` callback where the logic allows it (as `cyclePinnedOfFile` already does), so the read-modify-write is atomic.
5. Remove `processFrontMatter` from the read helpers in `fileEditor.ts` (`readAllFileYaml`, `readSpecificYamlSection`, `extractAllTagsFromYaml`, `hasFrontMatter`) or delegate them to the new readers.
6. Characterization tests: a fake `metadataCache` that returns stale data and a fake vault with fresh content; assert the fresh reader returns the new tags and the cached reader the old ones (documents the owner's concern as a test).

## Acceptance

- No `processFrontMatter` call whose callback only reads.
- Startup does not read note files for notes that have a cache entry.
- After editing tags through the plugin, a subsequent read sees the new tags immediately.
- Characterization tests pass.

## Risks

- `parseYaml` differences from Obsidian's own frontmatter parser for exotic YAML. Mitigation: compare the output of the fresh reader against `processFrontMatter` on a sample set of notes in a test vault (once, manually).
- Notes without frontmatter: `getFrontMatterInfo` returns `exists: false`; treat as `{}`.

## Behavior change

Reads no longer write to files. Reads after writes are fresh.

## Depends on

A7, A1-02.
