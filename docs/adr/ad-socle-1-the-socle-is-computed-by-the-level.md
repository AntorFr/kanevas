# AD-socle-1 — The socle is computed by the level `socle` of `scripts/niveaux-tests.mjs`

## Status

In force.

## Context

The chain's test socle (rule R37) needs the test files that `{base}..HEAD` can change the outcome of.

## Decision

`node scripts/niveaux-tests.mjs --liste socle <base>` (same CLI, same `git diff --name-only <base> HEAD` and `git ls-files` as `--liste ecrans`; `choisirSocle`, which `choisirNiveau` does not know) is the one computation. `socle_liste:` is `npm ci --ignore-scripts --loglevel=error >/dev/null && node scripts/niveaux-tests.mjs --liste socle {base}` (the form of `ecrans_liste:`: no build, no Wasm, no Playwright, no test played). Standard output holds only test file paths, one per line, sorted, each a tracked `*.test.ts` of `src/` or `frontend/src/`; anything else goes to standard error. A base that is no commit, or a file that cannot be read, exits non-zero (the chain then falls back to the fiche level).

## Rejected options

A new script `scripts/socle.mjs` (a second place for the choice, and AD-outillage-1 would need the new name declared and judged from `main` before it exists).

## Consequences

The choice lives in one script that `tests.outillage` already names.
