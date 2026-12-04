# Multiple Drop Target Highlights Fix Bugfix Design

## Overview

The sidebar tree currently identifies an ordinary drag destination with `${level}_${index}`. Because sibling indexes and nesting levels repeat in separate branches, one drag-enter event can make several unrelated folder rows satisfy the same styling condition. The correction will replace positional identity with one authoritative destination identity based on the actual destination: an ordinary folder's full path, the root Tags destination, the Untagged files destination, or no destination.

The change is intentionally limited to drag-target state and event handling in `src/svelte-components/TagTreeView.svelte`. It will not alter drop-operation arguments, tree construction, selection, expansion, sorting, filtering, or destination eligibility. Ordinary folder rows and file rows that represent their containing folder will activate the same branch-unique folder destination. Every transition will replace or clear the single active destination, preventing simultaneous highlights across destination types.

## Glossary

- **Bug_Condition (C)**: A drag is over a valid ordinary folder destination whose current `${level}_${index}` identity is shared by another rendered branch, causing more than one row to receive drop-target styling.
- **Property (P)**: Exactly the valid destination represented by the row under the pointer is active and highlighted, using a branch-unique identity.
- **Preservation**: Existing root, untagged, ordinary-folder, and file-row drop semantics, plus non-drag tree behavior, remain unchanged.
- **Destination identity**: A discriminated value that uniquely represents `root`, `untagged`, or an ordinary folder's full path.
- **Ordinary folder destination**: A tag-folder row addressed by `TagNodeData.path`, excluding the special root Tags and Untagged files destinations.
- **File-row destination**: A file row whose valid drop destination is its containing ordinary folder, or Untagged files for an untagged file row.
- **Active destination**: The single destination identity currently responsible for `tag-folder-drop-target` styling.
- **`TagTreeView.svelte`**: The recursive sidebar tree component that renders destinations and manages drag-enter, drag-leave, drop, selection, and expansion interactions.

## Bug Details

### Bug Condition

The bug manifests when a drag enters an ordinary folder or one of its file rows and another rendered ordinary folder in a different branch has the same sibling index and nesting level. `handleDragEnter` stores only those repeated positional values, and each ordinary folder compares them to its own repeated `${level}_${index}` key. Consequently, unrelated rows can receive `tag-folder-drop-target` simultaneously.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type DragTargetObservation
  OUTPUT: boolean

  RETURN input.dragInProgress
         AND input.destination.type = "folder"
         AND input.destination.isValid
         AND EXISTS renderedFolder IN input.renderedFolders WHERE
               renderedFolder.path != input.destination.path
               AND renderedFolder.level = input.destination.level
               AND renderedFolder.siblingIndex = input.destination.siblingIndex
               AND renderedFolder.isHighlighted
END FUNCTION
```

### Examples

- Dragging over `projects/client` at level 2, index 0 highlights both `projects/client` and `archive/2024` when the latter is also at level 2, index 0. Expected: only `projects/client` is highlighted.
- Dragging over a file row contained by `work/active` updates the repeated positional key and can highlight an unrelated folder at the same level and sibling index. Expected: only the `work/active` folder destination is active.
- Moving directly from `area/one` to `area/two` can involve nested enter/leave events that update separate booleans and the positional key. Expected: the active destination is atomically replaced with `area/two`.
- Leaving the active destination for a non-destination area, dropping, ending the drag, or cancelling it can leave stale state under fragmented cleanup. Expected: the active destination becomes `none`, and no row remains highlighted.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- The root Tags row remains the only root destination highlight and retains its existing supported folder-drop behavior.
- The Untagged files row remains the only untagged destination highlight and retains its existing supported file-drop behavior.
- Ordinary folder rows continue to pass their existing target folder path and target parent path to `onItemDrop`.
- File rows continue to use their containing folder as the destination and pass the same target folder and target parent paths as before.
- Invalid or disabled source-target combinations continue to show no highlight and perform no drop.
- Folder and file selection, current-folder activation, expansion, sorting, and filtering remain independent of drag-target state.
- Equal names, sibling positions, and nesting depths do not merge nodes with different full paths.

**Scope:**
All behavior outside active drag-target identity and cleanup must remain unaffected. This includes:
- Root, untagged, ordinary-folder, and file-row drop-operation routing and payloads
- Mouse and keyboard selection and activation
- Expansion and collapse
- Tree ordering and filtering
- Rendering when no drag is in progress

## Hypothesized Root Cause

The observed implementation supports a direct root-cause diagnosis:

1. **Non-unique ordinary-folder identity**: `handleDragEnter(index, level)` stores `${level}_${index}` in `activeIndex`.
   - Recursive branches reuse sibling indexes starting at zero.
   - Different branches commonly contain nodes at the same nesting level and sibling index.

2. **Repeated style predicate**: Every ordinary folder row applies `tag-folder-drop-target` when its own `${level}_${index}` equals `activeIndex`.
   - The predicate identifies a relative render position rather than a destination.
   - Multiple rows can therefore satisfy it at once.

3. **File-row positional capture**: Ordinary file rows call the same positional `handleDragEnter(index, level)` from the surrounding recursive render.
   - The captured values describe the surrounding iteration position, not an explicit target folder identity.
   - The row already has access to the actual containing destination through `node.path`.

4. **Fragmented active state and cleanup**: `activeIndex`, `isRootActive`, and `isUntaggedActive` independently represent mutually exclusive destinations.
   - Enter handlers do not atomically clear the other destination categories.
   - Drop handlers repeat cleanup, while no single drag-end/cancellation path owns reset behavior.
   - Leave handlers can clear shared state without confirming that the destination being left is still active.

## Correctness Properties

Property 1: Bug Condition - Exactly One Branch-Unique Destination Highlights

_For any_ valid drag input where an ordinary folder destination is under the pointer, including trees with folders that share a name, sibling index, or nesting depth, the fixed component SHALL identify the destination by its full folder path and apply drop-target styling to exactly that destination; an ordinary file row SHALL activate its containing folder destination.

**Validates: Requirements 2.1, 2.2**

Property 2: Preservation - Existing Destination and Tree Behavior

_For any_ input where the duplicate ordinary-folder highlight bug condition does not hold, the fixed component SHALL preserve the original valid root, untagged, ordinary-folder, and file-row drop routing and arguments, invalid-drop behavior, and non-drag selection, expansion, sorting, and filtering behavior.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6**

Property 3: Active Destination Lifecycle - Replace or Clear Atomically

_For any_ sequence of drag-enter, drag-leave, drop, drag-end, or cancellation events, the fixed component SHALL represent at most one active valid destination, replace it when another valid destination becomes active, and clear it when the active destination is left without a replacement or the drag terminates.

**Validates: Requirements 2.2, 2.3**

## Fix Implementation

### Changes Required

Assuming the root-cause analysis is correct:

**File**: `src/svelte-components/TagTreeView.svelte`

**Functions and bindings**: Drag-target state, ordinary/root/untagged enter and leave handlers, drop cleanup, drag termination cleanup, and `tag-folder-drop-target` class predicates.

**Specific Changes**:
1. **Introduce one destination model**: Replace `activeIndex`, `isRootActive`, and `isUntaggedActive` with one nullable discriminated destination value.
   - Represent ordinary folders as `{ type: "folder", path: node.path }`.
   - Represent special destinations as `{ type: "root" }` and `{ type: "untagged" }`.
   - Keep `null` as no active destination.

2. **Activate actual destinations**: Change ordinary drag-enter handling to accept the full destination path instead of `index` and `level`.
   - Folder rows activate `node.path`.
   - Ordinary file rows activate their containing `node.path`.
   - Untagged file rows activate the special untagged destination.
   - Root and untagged rows replace the same shared state rather than toggling independent booleans.

3. **Use destination-specific styling predicates**: Apply `tag-folder-drop-target` only when the shared active destination has the expected type and identity.
   - An ordinary folder compares the active folder path with `node.path`.
   - Root and untagged rows compare the discriminant only.
   - No ordinary file row receives a new highlight class; it continues to activate the containing destination row.

4. **Centralize cleanup**: Add a small reset helper and use it after every drop and when a drag ends or is cancelled.
   - Register drag-end cleanup on draggable folder and file rows for internal drags.
   - Use an appropriate component/document drag termination path if needed to cover external drags that do not originate from a rendered row, while ensuring listener cleanup follows the component lifecycle.
   - Keep cleanup idempotent.

5. **Make leave cleanup identity-aware**: Retain the containment check that ignores movement within a row, then clear only if the destination being left is still the active destination.
   - This prevents a delayed leave from an old row clearing a newer destination.
   - Entering another valid destination replaces the old value in one assignment.

6. **Do not alter drop semantics**: Keep `handleDrop`, `handleRootDrop`, `handleUntaggedDrop`, `getDragPayload`, and `onItemDrop` argument construction behavior unchanged except for calling centralized state cleanup.
   - Preserve existing target path and target parent path values.
   - Preserve source eligibility and disabled-drop handling.

7. **Do not alter unrelated tree behavior**: Leave selection classes, current-path activation, expansion state, recursive order, sorting, and filtering inputs untouched.

**Expected behavior predicate:**
```
FUNCTION expectedBehavior(result)
  INPUT: result of type DragTargetRenderResult
  OUTPUT: boolean

  IF result.pointerDestination = none THEN
    RETURN result.highlightedDestinations.count = 0
  END IF

  RETURN result.activeDestination = result.pointerDestination.identity
         AND result.highlightedDestinations.count = 1
         AND result.highlightedDestinations.only.identity = result.pointerDestination.identity
         AND result.dropArguments = result.preFixDropArguments
END FUNCTION
```

## Testing Strategy

### Validation Approach

Testing will first capture the counterexample on the unfixed component, then verify branch-unique matching and lifecycle cleanup after the correction. Preservation tests will lock down destination routing and unrelated tree interactions so the implementation remains limited to highlight identity and cleanup.

### Exploratory Bug Condition Checking

**Goal**: Surface duplicate-highlight counterexamples before implementation and confirm that `${level}_${index}` collision is sufficient to reproduce the defect.

**Test Plan**: Render `TagTreeView.svelte` with two expanded branches whose children share a nesting level and sibling index. Dispatch drag-enter events to ordinary folder and file rows and inspect rows carrying `tag-folder-drop-target`. Run these tests against the unfixed code first.

**Test Cases**:
1. **Cross-branch folder collision**: Drag over the first child in one branch while another branch also has a first child at the same depth; expect the unfixed component to highlight both.
2. **File-row destination collision**: Drag over a file row whose containing folder shares the repeated positional key with another branch; expect the unfixed component to activate multiple folder rows or the wrong folder identity.
3. **Destination replacement**: Enter one ordinary folder and then another branch's folder; inspect whether exactly the second destination remains active.
4. **Termination cleanup**: Activate a destination and then dispatch leave-to-outside, drop, and drag-end/cancellation variants; inspect for stale highlight state.

**Expected Counterexamples**:
- Two or more ordinary folder rows carry `tag-folder-drop-target` after one destination is entered.
- A file-row enter identifies a render position rather than its containing folder path.
- Fragmented ordinary, root, and untagged state can fail to express one authoritative destination.

### Fix Checking

**Goal**: Verify that every input satisfying the bug condition produces one branch-unique active destination and one corresponding highlight.

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  result := renderAndDispatch_fixed(input)
  ASSERT expectedBehavior(result)
END FOR
```

Test full paths that differ while names, sibling indexes, and depths are equal. Include ordinary folder-row and containing file-row entry. Confirm that moving between destinations replaces the active identity and that leaving or terminating clears it.

### Preservation Checking

**Goal**: Verify that inputs outside the duplicate-highlight condition retain their existing behavior and drop-operation arguments.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT observableBehavior_original(input) = observableBehavior_fixed(input)
END FOR
```

**Testing Approach**: Record observable behavior on unfixed code for special destinations, drop callback arguments, invalid targets, and non-drag tree interactions. Compare those observations after the fix, excluding the intentionally corrected active-destination representation and duplicate highlight.

**Test Plan**: Use component-level tests with deterministic tree fixtures and callback spies. Exercise root, untagged, ordinary folder, and file-row destinations, then exercise selection, activation, expansion, sorted input, and filtered input without a drag.

**Test Cases**:
1. **Root preservation**: Verify only root highlights and the supported root drop callback arguments remain unchanged.
2. **Untagged preservation**: Verify only Untagged files highlights and its supported file-drop callback arguments remain unchanged.
3. **Ordinary and file-row routing preservation**: Verify target folder path and target parent path remain identical for drops on folder rows and their contained file rows.
4. **Invalid destination preservation**: Verify disabled or invalid drops show no highlight and invoke no drop callback.
5. **Tree interaction preservation**: Verify selection, current-folder activation, expansion, sorting, and filtering produce the same observable results without a drag.

### Unit Tests

- Test destination identity equality for ordinary full paths and distinct special destination types.
- Test identity-aware leave cleanup, including internal child transitions and stale leave events after another destination becomes active.
- Test idempotent cleanup after ordinary, root, and untagged drops and drag termination.
- Test that ordinary file rows resolve to their containing folder path.

### Property-Based Tests

- Generate trees with multiple branches, repeated names, repeated sibling indexes, and repeated depths; for every valid ordinary destination, assert exactly its full path is highlighted.
- Generate drag event sequences across ordinary, root, untagged, and outside destinations; assert the active destination count never exceeds one and the final state matches the latest valid transition.
- Generate valid source/destination combinations and compare pre-fix and post-fix `onItemDrop` arguments for all cases outside the corrected duplicate-highlight observation.

### Integration Tests

- Render an expanded multi-branch sidebar and verify drag movement among folder rows and contained file rows yields one highlight at every step.
- Verify full root, untagged, ordinary-folder, and file-row drop flows invoke the existing operation with unchanged paths and clear highlighting afterward.
- Verify drag end or cancellation clears highlighting, then confirm selection, expansion, sorted rendering, and filtered rendering still work in the same mounted component.
