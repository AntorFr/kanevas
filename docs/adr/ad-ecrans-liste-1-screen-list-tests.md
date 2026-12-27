# AD-ecrans-liste-1 — `tests.ecrans_liste` names the screen tests without playing them

## Status

In force.

## Context

The chain replays the product's selection between two heads to know whether a new screen run is due; a commit that touches only documentation must select nothing.

## Decision

`tests.ecrans_liste` is `npm ci --ignore-scripts --loglevel=error >/dev/null && node scripts/niveaux-tests.mjs --liste ecrans {base}` and nothing else (npm's own output goes to `/dev/null`): the same `--liste` that `tests-attestes.mjs` runs as a subprocess for `ecrans:` and `fiche:`, so the two cannot drift apart. `tests-attestes.mjs` never imports `choisirNiveau`. It prints the chosen files, one per line, and nothing else on stdout (empty output means no screen test to play); errors go to stderr with a non-zero status, never a partial list.

## Rejected options

A new script next to `niveaux-tests.mjs` (a second copy of the rule that would drift). `npm run tests:ecrans -- --liste` (it needs `npm ci` and the `build` step of the wrapper). Having the chain re-derive the choice from the declared `// ecrans:` lines (the product holds its own rule).

## Consequences

A commit that touches only `docs/`, `README.md`, `ARCHITECTURE.md`, `CLAUDE.md` or `.agent/` selects nothing.
