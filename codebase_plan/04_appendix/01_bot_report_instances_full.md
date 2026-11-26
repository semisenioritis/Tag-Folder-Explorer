# Obsidian bot report: full instance lists (as provided by the owner)

This is the report as provided, reformatted into one section per label. Line numbers refer to the files at the time of the report; validation against the code found them accurate. A repeated number (for example `1175 x4`) means the same line is reported several times (one per column or call on that line); the number after `x` is the count of repeats. Ranges such as `398-401` are kept as given.

**Totals at the top of the report: Warnings 697.**

## 1. Unsafe member access on an error or any typed value: 212

Rule: `@typescript-eslint/no-unsafe-member-access`

- `src/FileLeaf.ts`: 142, 143, 144, 145, 146
- `src/TagNode.ts`: 348
- `src/TreeRoot.ts`: 1169, 1175 x4, 1198 x4, 1209 x4, 1210 x4, 1211 x4
- `src/fileEditor.ts`: 56, 58, 180, 181, 208, 209, 210, 211, 212, 389, 390, 398 x2, 404, 405, 551, 552, 556, 557 x2, 561, 568, 610, 615, 616 x2, 620 x2, 783, 784, 787, 788 x2, 791, 798, 872, 900, 928, 944 x2, 949, 955, 984, 998, 1029, 1035, 1037, 1042, 1044, 1049, 1075, 1080, 1087, 1091, 1268, 1277 x3, 1480, 1546, 1587, 1631, 1676, 1679 x2, 1681 x2, 1686 x2, 1688 x2, 1693
- `src/main.ts`: 137, 138, 139, 149, 150, 151
- `src/orchestrator.ts`: 1669, 3151, 3152, 3543, 3592, 3593, 3594, 3595, 3596, 3600, 3602, 3610, 3611, 3612, 3613, 3614, 3620, 3626, 3627, 3628, 3629, 3630, 3634, 3636, 3739, 3785, 3786, 3787, 3788, 3789, 3793, 3795, 3803, 3804, 3805, 3806, 3807, 3813, 3819, 3820, 3821, 3822, 3823, 3827, 3829, 4327, 4328, 4329, 4330, 4331, 4351, 4601, 4622, 4624, 4644 x2, 4646, 4716, 4738, 4740, 4767 x2, 4769, 4837, 4862, 4868 x2, 4870, 4891 x2, 4958, 4986, 5010 x2, 5078, 5102, 5124, 5377, 5378, 5379, 5380, 5381, 5393, 5439, 5521, 5605, 5696, 5699, 5765, 5768, 5840, 5845, 5885, 5964, 5969, 6003, 6074, 6077, 6488, 6493, 6495, 6539, 6547, 6548, 6593, 7295
- `src/windows.ts`: 6

## 2. Unexpected any. Specify a different type: 200

Rule: `@typescript-eslint/no-explicit-any`

- `src/FileLeaf.ts`: 168, 170
- `src/TagNode.ts`: 348, 373, 487
- `src/TreeRoot.ts`: 456, 1159, 1161, 1162, 1164
- `src/controllerInterface.ts`: 33, 49, 64, 80, 97, 117, 137, 151, 163, 179, 199, 200, 213, 214, 227, 228, 244, 245, 257, 271, 287, 303, 321, 340, 358, 375, 393, 411, 427, 443, 459, 475, 491, 505, 519, 533, 547, 561, 577, 593, 609, 624, 638, 652, 669, 683, 698, 715, 731, 832, 851, 870, 889, 911, 932, 953
- `src/fileEditor.ts`: 149, 151, 176, 178, 921, 978, 1020, 1154, 1268, 1429, 1466, 1569, 1612, 1657
- `src/interfaces.ts`: 138, 335, 385
- `src/main.ts`: 146 x2
- `src/orchestrator.ts`: 62, 63, 408, 454, 534, 582, 633, 716, 806, 820, 948, 1015, 1083, 1205, 1287, 1322, 1389, 1484, 1669, 1729, 1823, 1898, 1949, 2007, 2009, 2066, 2068, 2129, 2131, 2192, 2194, 2266, 2481, 2517, 2604, 2833, 2869, 2966, 3023, 3083, 3092, 3259, 3322, 3366, 3438, 3490, 3686, 3880, 3941, 3987, 4039, 4093, 4149, 4191, 4251, 4294, 4382, 4440, 4482, 4532, 4584, 4605, 4625, 4651, 4699, 4720, 4745, 4774, 4820, 4841, 4871, 4892, 4941, 4963, 4988, 5011, 5061, 5082, 5103, 5158, 5206, 5248, 5302, 5345, 5422, 5444, 5461, 5504, 5524, 5588, 5608, 5679, 5702, 5748, 5771, 5817, 5865, 5889, 5941, 5983, 6007, 6057, 6080, 6128, 6147, 6631, 6676, 6732, 6810, 6923, 6998, 7087, 7178, 7291
- `src/windows.ts`: 6

## 3. Unsafe assignment of an error or any typed value: 164

Rule: `@typescript-eslint/no-unsafe-assignment`

- `src/FileLeaf.ts`: 174
- `src/TagNode.ts`: 348, 386
- `src/TreeRoot.ts`: 1074, 1169, 1170, 1186, 1198, 1209, 1210, 1211
- `src/fileEditor.ts`: 154, 155, 181, 390, 398-401, 561-564, 620-623, 791-793, 795, 928, 944, 949, 955, 984, 998, 1029, 1030, 1035 x2, 1037, 1042, 1049, 1080, 1268, 1274, 1447, 1472, 1537, 1576, 1584, 1587, 1619, 1628, 1631, 1664, 1672, 1679 x2, 1681, 1686, 1693
- `src/main.ts`: 129-133, 137, 138, 139, 149, 150, 151
- `src/orchestrator.ts`: 2476, 2480, 2484, 2487, 2490, 2493, 2496, 2828, 2832, 2836, 2839, 2842, 2845, 2848, 3099, 3110, 3151, 3152, 3287, 3289, 3394, 3396, 3543, 3550, 3594, 3602, 3612, 3614, 3628, 3636, 3739, 3746, 3787, 3795, 3805, 3807, 3821, 3829, 3908, 3910, 4015, 4017, 4121, 4219, 4329, 4410, 4510, 4597, 4601, 4626-4629, 4652-4656, 4712, 4716, 4746-4749, 4775-4779, 4833, 4837, 4872-4876, 4893-4897, 4954, 4958, 4964-4968, 4989-4993, 5012-5016, 5074, 5078, 5104-5108, 5186, 5276, 5379, 5435, 5439, 5517, 5521, 5601, 5605, 5692, 5696, 5761, 5765, 5836, 5840, 5845, 5960, 5964, 5969, 6070, 6074, 6141, 6243, 6251, 6330, 6340, 6417, 6485, 6488, 6493, 6495, 6498 x2, 6536, 6539, 6590, 6593, 7291

## 4. Unsafe call of an error or any typed value: 32

Rule: `@typescript-eslint/no-unsafe-call`

- `src/FileLeaf.ts`: 144
- `src/TagNode.ts`: 348
- `src/TreeRoot.ts`: 1175 x2, 1198 x2, 1209 x2, 1210 x2, 1211 x2
- `src/fileEditor.ts`: 180, 398, 561, 568, 620, 791, 1087, 1277 x3
- `src/main.ts`: 129, 220, 221
- `src/orchestrator.ts`: 3151, 3152, 3600, 3634, 3793, 3827, 7295

## 5. Passes unsafe values into typed parameters: 25

Rule: `@typescript-eslint/no-unsafe-argument`

- `src/FileLeaf.ts`: 144, 146
- `src/TagNode.ts`: 358
- `src/fileEditor.ts`: 210, 212, 870, 948, 1087-1089, 1284
- `src/main.ts`: 154
- `src/orchestrator.ts`: 3116, 3118, 3128, 3133, 3135, 3156, 3164, 3171, 3173, 3187, 3189, 3197, 3203, 3205, 3219

## 6. Promise-returning function provided to property where a void return was expected: 12

- `src/orchestrator.ts`: 6752, 6773, 6823, 6851, 6936, 6957, 7025, 7048, 7115, 7138, 7203, 7227

## 7. Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the void operator: 10

- `src/main.ts`: 158, 231, 266, 350, 360, 409
- `src/orchestrator.ts`: 203, 207, 265, 269

## 8. Unexpected await of a non-Promise (non-"Thenable") value: 9

- `src/orchestrator.ts`: 1460, 1474, 2532, 2545, 2558, 2898, 2911, 2924
- `src/windows.ts`: 64

## 9. Returns unsafe values from typed code: 8

Rule: `@typescript-eslint/no-unsafe-return`

- `src/TagNode.ts`: 388
- `src/TreeRoot.ts`: 1169, 1175, 1198, 1209, 1210, 1211
- `src/fileEditor.ts`: 1277

## 10. Unnecessary escape characters

- `\/`: 4. `src/fileEditor.ts`: 23, 108, 1119; `src/orchestrator.ts`: 6906
- `\[`: 3. `src/fileEditor.ts`: 23, 108; `src/orchestrator.ts`: 6906
- `\?`: 3. `src/fileEditor.ts`: 23, 108; `src/orchestrator.ts`: 6906

## 11. Use 'activeDocument' instead of 'document' for popout window compatibility: 3

- `src/main.ts`: 494, 516, 520

## 12. A require() style import is forbidden: 2

- `src/TreeRoot.ts`: 1074
- `src/fileEditor.ts`: 1274

## 13. 'any' overrides all other types in this union type: 2

- `src/fileEditor.ts`: 1429, 1466

## 14. Findings without a count or with a single instance

- **Release manifest differs from repository manifest:** `minAppVersion`, `description`.
- **Direct Filesystem Access:** Uses the Node.js `fs` module to access the filesystem outside of the Obsidian vault API. Can read and write any file on the system.
- **"builtin-modules" should be replaced with an alternative package:** `package.json:24`. (Learn more link in the report.)
- **Do not access Object.prototype method 'hasOwnProperty' from target object:** `src/fileEditor.ts:180`.
- **Obsidian's configuration folder is not necessarily .obsidian, it can be configured by the user. Use Vault#configDir to get the current value:** `src/orchestrator.ts:65`.
- **Empty block statement:** `src/orchestrator.ts:358-360`.
- **Use 'FileManager.trashFile()' instead of 'Vault.trash()' to respect the user's file deletion preference:** `src/orchestrator.ts:1314`.
- **Use 'window.setTimeout()' instead of 'setTimeout()' for popout window compatibility:** `src/orchestrator.ts:7272`.

## 15. Other: 35

- `'prefixedOldTagPath'` is assigned a value but never used: 3. `src/orchestrator.ts`: 1549, 2342, 2694
- `'lockedOldTagPath'` is assigned a value but never used: 3. `src/orchestrator.ts`: 1550, 2343, 2695
- **Missing GitHub artifact attestations for release assets: 2.** Artifact attestations let users cryptographically verify the provenance of the release assets, proving they were built from the source repository. Assets: `main.js`, `styles.css`. (Learn more link in the report.)
- `'metadata'` is assigned a value but never used: 2. `src/FileLeaf.ts`: 222; `src/orchestrator.ts`: 6141
- `'TFile'` is defined but never used: 2. `src/TagNode.ts`: 1; `src/modelInterface.ts`: 2
- `'fileName'` is assigned a value but never used: 2. `src/orchestrator.ts`: 3167, 3200
- **Clipboard Access:** Reads or writes the system clipboard. May expose content copied from outside Obsidian.
- `'TFolder'` is defined but never used: `src/TagNode.ts`: 1
- `'FileLeaf'` is defined but never used: `src/TagNode.ts`: 5
- `'crypto'` is assigned a value but never used: `src/TreeRoot.ts`: 1074
- `'properties'` is assigned a value but never used: `src/fileEditor.ts`: 984
- `'Editor'` is defined but never used: `src/main.ts`: 1
- `'MarkdownView'` is defined but never used: `src/main.ts`: 1
- `'modalTitle'` is assigned a value but never used: `src/modals.ts`: 33
- `'ITagNode'` is defined but never used: `src/modelInterface.ts`: 3
- `'metadataReadAllFrontmatter'` is defined but never used: `src/modelInterface.ts`: 5
- `'nodesToProcess'` is assigned a value but never used: `src/orchestrator.ts`: 757
- `'prefixedTagPath'` is assigned a value but never used: `src/orchestrator.ts`: 1143
- `'lockedTagPath'` is assigned a value but never used: `src/orchestrator.ts`: 1144
- `'prefixedSourcePath'` is assigned a value but never used: `src/orchestrator.ts`: 1780
- `'lockedSourcePath'` is assigned a value but never used: `src/orchestrator.ts`: 1781
- `'sourceTagNode'` is assigned a value but never used: `src/orchestrator.ts`: 3156
- `'fileMetadata2'` is assigned a value but never used: `src/orchestrator.ts`: 3450
- `'lockStatus'` is assigned a value but never used: `src/orchestrator.ts`: 4323
- `'colorList'` is assigned a value but never used: `src/orchestrator.ts`: 5957
- `'currLegendColor'` is assigned a value but never used: `src/orchestrator.ts`: 5969
- `'showObsMetaData'` is assigned a value but never used: `src/settings.ts`: 70

## Validation summary

Validated by reading each cited location and by a local ESLint run that reproduced the per-rule counts (see [02_local_lint_summary.md](02_local_lint_summary.md)). Root-cause grouping and fixes: [01_root_causes.md](../01_current_state_analysis/04_obsidian_bot_report/01_root_causes.md) and the A1 to A6 tasks.
