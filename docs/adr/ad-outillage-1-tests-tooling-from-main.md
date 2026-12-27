# AD-outillage-1 — Only the scripts that judge are taken from `main`

## Status

In force.

## Context

Taking `package.json` from `main` over a branch's lock made `npm ci` fail (a dependency range of `main` on a branch locked at an older version).

## Decision

`tests.outillage: [scripts/tests-attestes.mjs, scripts/niveaux-tests.mjs, scripts/avancement-tests.mjs, scripts/rejouer-tests.mjs, scripts/playwright.mjs]`: only what judges the tests (the level driver, the choice of files, the progress reporter, the replay, the Playwright guard), never what installs or builds. `package.json` and the build scripts (`rust-wasm.sh`, `copier-wasm.mjs`) stay the branch's. The commands of `commande:`, `local:`, `ecrans:` and `fiche:` call the judges directly (`node scripts/tests-attestes.mjs [--local|--ecrans {base} --installe|--fiche {base}]`), not through `npm run tests:*`, which would read the `scripts` of the branch's `package.json`; the `tests:*` npm entries stay for hand use. `npm ci`, `npm run build:wasm`, `build` and `typecheck` are the branch's.

## Consequences

`src/scripts-tests/` fails if `outillage:` names `package.json`, a directory or a script that installs or builds, and if a declared command runs a `.mjs` under none of the named paths.
