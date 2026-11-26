# B1-05 Cycle check and CI guard

## Goal

Import cycles cannot return. The layering rules are checked automatically.

## Rules to enforce

| Rule | Check |
|---|---|
| No import cycles | `madge --circular --extensions ts,svelte src` (run once as a dev tool via `npx`; or `eslint-plugin-import` `import/no-cycle`) |
| `domain/` imports nothing from `app/`, `operations/`, `io/`, `ui/`, nor `obsidian` (types excluded if truly needed, prefer none) | `no-restricted-imports` patterns per folder in `eslint.config.mjs` |
| `io/` imports only `types/`, `utils/`, `obsidian` | same |
| `operations/` does not import `ui/` or `app/uiApi` | same |
| `app/` does not import `ui/` or `svelte` | same |
| `ui/` does not import `io/` or `domain/` (it uses `UiApi` and `TreeQueries` types) | same (types from `types/` only) |
| No `fs`, `path`, `crypto`, `electron` imports in `src/` outside tests | `no-restricted-imports` |
| No `window.app`, `(window as any)` | custom `no-restricted-syntax` selectors |

## Steps

1. Add the restricted-import patterns to `eslint.config.mjs` as a separate block for `src/**` (the scanner configuration is separate; local rules do not change the scanner mirror: place them in a block clearly named "project rules" and keep the scanner mirror unchanged).
2. Add `"cycles": "madge --circular --extensions ts src"` as a script (via `npx madge`, not as a dependency, or as a dev dependency if the owner prefers).
3. Add both to CI (A6-04): `npm run lint` and `npm run cycles`.
4. Document the layer rules in `docs/architecture.md` (B8-03).

## Acceptance

- A deliberate test import that violates a rule fails lint; reverted afterwards.
- CI fails on a cycle.

## Depends on

B1-01 through B1-04; the folder structure for B4 and B6 may not exist yet. Add each rule when its folder exists (B4, B6, B7 each add theirs).
