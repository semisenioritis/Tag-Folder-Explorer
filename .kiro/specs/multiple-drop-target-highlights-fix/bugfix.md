# Bugfix Requirements Document

## Introduction

While a file or folder is dragged over the left sidebar tree, the visual drop-target state does not uniquely identify the destination under the pointer. The tree currently represents an ordinary folder target with a key made from only its sibling index and nesting level. Those values repeat in different branches, so every rendered folder with the same level-and-index pair receives the `tag-folder-drop-target` class and its selected-background and accent-outline styling. Drag events from nested rows can also update shared target state without identifying the destination by its full path. The fix must track one valid destination by a branch-unique identity, use that same identity when deciding which row receives drop-target styling, and clear or replace the identity as the pointer moves or the drag ends.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a dragged file or folder enters an ordinary folder whose sibling index and nesting level are also used by folders in other branches THEN the system highlights all rendered folders with that same sibling-index-and-level pair instead of only the destination under the pointer

1.2 WHEN a dragged item moves among nested folder or file rows and their drag events update the shared target state THEN the system can represent the active destination with positional values that do not uniquely identify a tree node

1.3 WHEN the active ordinary-folder target changes or the drop completes THEN the system manages ordinary-folder, root, and untagged highlight state separately, which can leave the visual state without one authoritative active destination

### Expected Behavior (Correct)

2.1 WHEN a dragged file or folder enters a valid ordinary folder destination THEN the system SHALL identify the destination with a branch-unique identity, such as its full folder path, and SHALL apply drop-target styling to exactly that folder row

2.2 WHEN a dragged item moves among nested folder or file rows THEN the system SHALL resolve the row under the pointer to its actual valid destination and SHALL replace the active destination atomically so no sibling-relative index or nesting level can cause another branch to match

2.3 WHEN the active destination changes, the pointer leaves the active destination without entering another valid destination, the item is dropped, or the drag ends or is cancelled THEN the system SHALL clear or replace the authoritative active destination so at most one valid destination remains highlighted

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a dragged item is over the root Tags destination and the drop is valid there THEN the system SHALL CONTINUE TO highlight only the root Tags row and accept the existing supported root drop behavior

3.2 WHEN a dragged file is over the Untagged files destination and the drop is valid there THEN the system SHALL CONTINUE TO highlight only the Untagged files row and accept the existing supported untagged drop behavior

3.3 WHEN a dragged item is dropped on an ordinary folder or on a file row that represents its containing folder as the destination THEN the system SHALL CONTINUE TO pass the correct target folder path and target parent path to the existing drop operation

3.4 WHEN the pointer is not over a valid destination or dropping is disabled for the source and target combination THEN the system SHALL CONTINUE TO show no drop-target highlight and SHALL not perform a drop operation

3.5 WHEN folder selection, current-folder activation, expansion, sorting, or tree-view filtering is used without a drag in progress THEN the system SHALL CONTINUE TO render and behave independently of the drop-target highlight

3.6 WHEN two folders have the same name, sibling position, or nesting depth but different full paths THEN the system SHALL CONTINUE TO treat them as distinct tree nodes for selection and drop behavior
