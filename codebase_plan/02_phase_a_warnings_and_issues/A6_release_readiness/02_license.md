# A6-02 License

## Goal

`LICENSE` is the standard MIT license, simple and default, in the name `semisenioritis`, year 2026.

## Owner instruction

"Make the MIT license contents simplistic and default. Keep it in the name semisenioritis." And later: "Ensure that the author name is semisenioritis."

## Current state

`LICENSE` is the 0BSD-style Obsidian sample text, "Copyright (C) 2020-2025 by Dynalist Inc.". `package.json` says `"license": "MIT"`. The lint rule `obsidianmd/validate-license` reports the stale year (2025 should be the current year) and the holder.

## Exact content to write

```
MIT License

Copyright (c) 2026 semisenioritis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Steps

1. Replace the file content with the text above (no other additions).
2. `package.json`: `"license": "MIT"` (already), `"author": "semisenioritis"`.
3. Check `npx eslint .` for `validate-license`; adjust only if the rule asks for a different year format.
4. Mention the license in the README (A6-03).

## Note about the spelling

The owner wrote `semisenioritis` in the requests, and the current manifest author is `semisemioritis` (one letter different). The owner's final instruction is explicit, so `semisenioritis` is used everywhere (decision D-08), including the manifest. If the owner later says the manifest spelling was intended, change all four places (manifest, package, license, README) together.

## Acceptance

- `LICENSE` equals the text above; lint passes.

## Depends on

None.
