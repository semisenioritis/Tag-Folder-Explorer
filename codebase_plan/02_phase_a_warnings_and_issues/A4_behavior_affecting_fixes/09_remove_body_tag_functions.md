# A4-09 Remove body-tag functions

## Goal

Delete the code that edits tags in the note body by slicing text with possibly stale cache offsets, and document the YAML-only scope.

## Owner context (point 5)

Owner: "The exact issue that you have highlighted was the one I came across. Due to it, I avoided handling tags within the body completely and only focused on tags present in the file YAML metadata. Initially it was planned that all tags throughout the file would be used." Decision D-02: YAML-only.

## Functions (all in `fileEditor.ts`, each with a warning comment about stale offsets)

| Function | Approx. line | Notes |
|---|---|---|
| `extractAllTagsFromFileBody` | 235 | reads `metadataCache` tag positions |
| `removeTagFromFileBody` | 427 | slices by offsets inside `vault.process`; the offset math (`start.offset - 1`) is also suspect |
| `removeTagFromFile` | 491 | marked "DEPRECATED"; calls body then YAML removal |
| `replaceTagInFileBody`, `replaceTagInFile` | about 644, 717 | same offset hazard |
| `convertBodyTagsToYaml` | 820 | used by `shiftTagsFromBodyToMetadata` (756)? verify |
| `shiftTagsFromBodyToMetadata` | 756 | **used by the command `pull-tags-into-frontmatter`**: do not delete without a decision |

## Decision needed within this task

The command "Pull all tags from body into metadata" calls `shiftTagsFromBodyToMetadata`. It reads body tags and moves them into YAML. That is the one body-related function that is exposed to users. Options:

- (a) Keep the command, and reimplement it safely: `vault.process(file, content => ...)` computing tag positions from the **same content string** it edits (find `#tag` tokens outside code blocks and frontmatter using the parsed cache **of that content** is not possible, so use `getFrontMatterInfo(content)` plus a conservative regex excluding fenced code and inline code), then update YAML in the same `process` call. This is safe because offsets come from the content being edited.
- (b) Remove the command and the function, document that body tags are not supported.

Plan default: (a), if the owner wants the command; otherwise (b). Ask the owner at the start of this task. The rest of the functions are deleted either way.

## Steps

1. Usage check: `knip` or `ts-prune`, plus a search over `src/` for each function name.
2. Delete the unused ones.
3. Implement (a) or (b) for the command.
4. README (A6-03): "Only tags in the note's YAML properties are used. Inline `#tags` in the note body are ignored."
5. Manual checklist items: a note with both YAML tags and inline tags shows only the YAML tags; the command (if kept) moves inline tags without corrupting the file, including when run twice in a row.

## Acceptance

- No function slices text with cached offsets.
- A test of the new `shiftTagsFromBodyToMetadata` (if kept) with fenced code, inline code, headings starting with `#`, and tags in the frontmatter.

## Behavior change

Removal of unsafe code; possible change in the command.

## Depends on

A7, A4-02.
