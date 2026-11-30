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

## Decision (D-30, owner): keep the command

The command **Pull all tags from body into metadata** (pull-tags-into-frontmatter) stays. The owner: it is not heavily tied to the other body-tag functions, it adds the body tags to the metadata without modifying the body, and it is a handy function.

So the task reimplements it safely instead of removing it:

- Read the note's content once (ault.read) and find the tags in the **same string**: skip the frontmatter (getFrontMatterInfo(content)), fenced code blocks, inline code and headings that start with #, and collect #tag tokens that checkIfTagIsValid accepts.
- Write the missing ones to the 	ags property with processFrontMatter (add only tags that are not there yet, keep the existing order).
- **Never write the body.** No ault.process, no offsets, no slicing. The note body is byte-identical before and after. This is what makes it safe, and it is a test.
- Tags the plugin does not accept are skipped, and the existing notice ("Could not move tags into properties.") stays for a failed write.
- The command name says "Pull ... into metadata" and keeps its id. The owner's description is the spec: it copies, it does not move. Check what the current code does with the body when the task starts. If it removes the tags from the body today, that is a behavior change and is recorded as one (the owner described it as not modifying the body).

The other functions in the table are deleted.

## Steps

1. Usage check: `knip` or `ts-prune`, plus a search over `src/` for each function name.
2. Delete the unused ones (all of the table except the one the command needs, and only until the command no longer uses it).
3. Reimplement the command as described above, test first (the new tests must fail on the old function if it edits the body).
4. README (A6-03): "Only tags in the note's YAML properties are used. Inline `#tags` in the note body are ignored."
5. Manual checklist items: a note with both YAML tags and inline tags shows only the YAML tags; the command copies inline tags into the properties, leaves the body exactly as it was, and does nothing the second time it is run on the same note.

## Acceptance

- No function slices text with cached offsets.
- A test of the new `shiftTagsFromBodyToMetadata` with fenced code, inline code, headings starting with `#`, tags in the frontmatter, a note with no body tags, a second run, and a byte-for-byte check that the body is unchanged.

## Behavior change

Removal of unsafe code. The command keeps working and no longer touches the body.

## Depends on

A7, A4-02.

## Result (done)
- Deleted from `fileEditor.ts`: `extractAllTagsFromFileBody`, `removeTagFromFileBody`, `removeTagFromFile`, `replaceTagInFileBody`, `replaceTagInFile`, `convertBodyTagsToYaml`. Also deleted `readAllTagsFromFile`, `hasTag` and `hasTagAnywhere`: no caller anywhere (usage check), and `readAllTagsFromFile` mixed in body tags, which D-02 rules out.
- `shiftTagsFromBodyToMetadata` was already copy-only (it never wrote the body). It now reads the note once with `vault.read` (not the metadata cache), finds tags with the new pure parser `utils/bodyTags.ts` (skips the properties block, fenced code, inline code, headings, numbers), and writes only through `processFrontMatter`. It does not write when there is nothing to add.
- Behavior change: a body tag the plugin cannot use (for example `#café`) used to abort the whole command with the failure notice. It is now skipped and the other tags are added.
- Tests: `src/__tests__/pullTags.test.ts` (18 tests, 9 fail on the old code). Manual checklist items updated. README text (YAML-only scope) is still due in A6-03.
