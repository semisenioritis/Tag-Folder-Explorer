# Bugfix Requirements Document

## Introduction

After the Tag Explorer view renders, it is sometimes not fresh. Legend colors are missing, file and folder icons are not shown, and names from the previously opened folder remain on screen. The investigation found that the tree object (TreeRoot, TagNode, FileLeaf) is internally consistent and is not the main cause. The defects are in how the view layer reads, caches and refreshes data: some data is loaded asynchronously with no protection against out-of-date results, some panels have no refresh trigger, some refresh paths are skipped or can be ignored, and an error in one reactive effect can stop other rendering. One narrower model-side gap exists: external file changes that arrive while a plugin action is running are dropped, so the tree can differ from the vault until that note changes again.

Clauses 1.3 and 1.9 describe mechanisms found by reading the code. They should be confirmed with a failing test before the fix.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the main view moves to another folder or re-reads its data, and the legend and pinned status of the files are still loading THEN the system keeps showing the statuses of the previous folder, and files whose status is not loaded yet appear in neither the pinned group nor the unpinned group

1.2 WHEN two loads of file legend and pinned status overlap (quick navigation, or a refresh during a load) THEN the system lets an older load finish last and overwrite the result of the newer one, so legend colors and pinned state belong to the wrong folder

1.3 WHEN the main view has increased its own refresh counter (after a legend or pin action) and the explorer then increases its counter to the same number THEN the system does not re-read the current folder, so the main view stays out of date

1.4 WHEN the item shown in the metadata panel is changed by an action elsewhere, or the tree changes (rename, move, legend, description) THEN the system keeps showing the old name and metadata in the metadata panel until the user selects a different item

1.5 WHEN a legend, pin or description change is made while a Tag Explorer tab is hidden THEN the system does not refresh that tab when it is shown again, because the tree version did not change

1.6 WHEN reading a note's legend or pinned status fails (for example invalid YAML) THEN the system treats it as "no color" and "not pinned" without telling the user

1.7 WHEN rebuilding the tree fails or is still running THEN the system leaves the views showing the old tree on failure, or an empty or partial tree during the rebuild, and does not tell the views when the rebuild fails

1.8 WHEN an external file change (create, rename, modify, delete) arrives while a plugin action is running THEN the system drops the change, and the tree no longer matches the vault until that note changes again

1.9 WHEN the folder the main view is showing no longer exists in the tree THEN the system throws an error in a reactive effect, which leaves the main view empty and can stop other rendering, including icons

### Expected Behavior (Correct)

2.1 WHEN the main view moves to another folder or re-reads its data THEN the system SHALL show only statuses that belong to the current folder, and SHALL place every file in the pinned or unpinned group (using "not pinned" until its status is known)

2.2 WHEN two loads of file legend and pinned status overlap THEN the system SHALL ignore the result of any load that is no longer the latest, so the displayed statuses always belong to the current folder

2.3 WHEN the explorer asks the main view to refresh, whatever the main view has done locally THEN the system SHALL re-read the current folder

2.4 WHEN the item shown in the metadata panel is changed, or the tree changes THEN the system SHALL re-read the metadata of the selected item and show its current name and values

2.5 WHEN a legend, pin or description change is made while a Tag Explorer tab is hidden THEN the system SHALL refresh that tab when it is shown again

2.6 WHEN reading a note's legend or pinned status fails THEN the system SHALL show the neutral state and SHALL report the failure through a log entry or notice

2.7 WHEN rebuilding the tree fails or is still running THEN the system SHALL tell the views, so they show a consistent state (a busy indicator while running, the previous tree plus an error notice on failure) and never a half-built tree

2.8 WHEN an external file change arrives while a plugin action is running THEN the system SHALL apply it after the action ends, so the tree matches the vault

2.9 WHEN the folder the main view is showing no longer exists THEN the system SHALL move to the nearest existing folder, and no reactive effect SHALL throw

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the user opens a folder, goes back, goes forward or goes to the parent THEN the system SHALL CONTINUE TO show that folder's sub-folders and files with the correct names

3.2 WHEN the user cycles the legend color or the pin of a folder or file THEN the system SHALL CONTINUE TO write the change to the note or folder metadata and show it

3.3 WHEN the tree has not changed THEN the system SHALL CONTINUE TO reuse the serialized tree instead of serializing it again

3.4 WHEN several notes are modified in a burst THEN the system SHALL CONTINUE TO group them by debounce and refresh the views once

3.5 WHEN no plugin action is running THEN the system SHALL CONTINUE TO apply external file changes at once (create, rename, delete) or after the debounce (modify)

3.6 WHEN the user changes the sort order or the tree view mode THEN the system SHALL CONTINUE TO re-sort and re-display the tree and the main view

3.7 WHEN the user reloads Obsidian or restores the layout THEN the system SHALL CONTINUE TO restore the current path and the back and forward history

3.8 WHEN a plugin action is already running and the user starts another THEN the system SHALL CONTINUE TO refuse the second action with the busy message, unless a queue is introduced as a separate decision
