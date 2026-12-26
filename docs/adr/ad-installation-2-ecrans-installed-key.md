# AD-installation-2 — `ecrans:` and `rejouer:` pass `--installe`

## Status

In force.

## Context

Once the installation is played in the extraction, the two levels must not build the Wasm again.

## Decision

`ecrans:` (`node scripts/tests-attestes.mjs --ecrans {base} --installe`) and `rejouer:` (`node scripts/rejouer-tests.mjs --rapport resultats.tap {tests} --installe`) pass `--installe` after their positional argument (`tests-attestes.mjs` reads the base right after `--ecrans`). Its one effect is to skip the `build:wasm` step; `build` and Playwright stay, and nothing is decided from a leftover `dist/`. Without the flag the scripts run `build:wasm` themselves: `rejouer:` only for files under `src/e2e/` or `src/wasm/`. `ecrans_liste:` builds nothing (its command only installs with `npm ci --ignore-scripts`).

## Consequences

The two levels cost one Wasm build per extraction, not one per command.
