# Tech stack and commands

- TypeScript (strict; `noUnusedLocals` stays off until the lock refinement, D-17), Svelte 5 with runes, esbuild, Obsidian API.
- Package manager: npm. Do not add Node `fs`, `path` or `crypto` imports. Use `vault.adapter`, `normalizePath` and Web Crypto.
- Tests: Vitest with a mock of the `obsidian` module, fast-check for property tests, golden files in `src/__tests__/golden/`.
- Lint: ESLint with `eslint-plugin-obsidianmd` reproduces the Obsidian review scanner. Format with Prettier using tabs.

Scripts (target state): `npm run lint`, `npm run check` (includes `svelte-check`), `npm run test`, `npm run build`, and from Phase C `npm run check:ui` (`scripts/check-ui.mjs`, a dev tool outside the bundle, D-72; at C9 it reports no hits except the owner exceptions in `ALLOWED`, D-70).

Rules:
- Run `npm run test` without watch mode.
- Do not commit `node_modules/`, `main.js` or other build output.
- Use `this.register*` helpers for every listener and interval. Use `activeDocument` and `activeWindow` so popout windows work.
- Write tags and properties with `processFrontMatter`. Read tags with `vault.read` and `parseYaml`.
- Delete notes with `fileManager.trashFile`.
