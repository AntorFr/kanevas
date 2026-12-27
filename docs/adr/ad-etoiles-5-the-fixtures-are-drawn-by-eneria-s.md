# AD-etoiles-5 — The fixtures are drawn by Éneria's own generator on a neutral seed; no Éneria data enters

## Status

In force.

## Context

Binds: AD-138, AD-131.

## Decision

a script `scripts/fixtures-generation.mjs` is **not** committed with Éneria's code; the pod plays `carte-interactive/generateur.js` (read from the private mirror, outside the repository, in a temporary directory) with a script of its own written for the task, over a neutral seed (`"kanevas-neutre-1"`), fake data (no `lore`, no canon but the throw-away ones below) and writes `rust/modules/coeur/tests/fixtures/generation-galaxie.json`: `{ graine, bloc: 5, densites: { defaut, zones: [{ nom, densite, hexagones: [[q, r]…] }] }, systemes_definis: [{ q, r, promu }…], litteraux: { hash32: [{ chaine, valeur }…], rng: [{ graine, suite: [reals] }…] }, blocs: [{ bx, by, etoile: null | { q, r, taille, lettre, x, y } }…] }`, over at least 20 × 20 blocks (400 blocks, a few hundred stars) with: the default density; one zone of a lower density (to prove « lowest wins » is the caller's, the core receiving per-candidate densities); a handful of throw-away defined systems (one on a drawn star's hexagon, two next to one, one alone) which the test turns into `exclus` the way the service does. Only that JSON is committed — no line of `generateur.js`, no atlas, no seed of Éneria. The Rust test reads it, rebuilds `densites` and `exclus` per block, and compares the star of each block: `q`, `r` and `lettre` equal, `taille`, `x`, `y` to 1e-9. The Node and browser tests read the same file, compare the core's stars to it (same tolerances), and compare the exact JSON string the core returns for a few blocks to `rust/modules/coeur/tests/fixtures/generation-sortie-coeur.json`, written once by the bindings task from the Node binding (one `.wasm`, so the two bindings must give the same bytes). The old test that pinned SHA-256 positions (`regles/generation.test.ts`, the literal positions of `lecture.test.ts` and the e2e tests naming generated hexagons) is rewritten to the fixtures or to hexagons read from them.

## Rejected options

hand-computed expected values — they would test the port against itself; the real seed — AD-131.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
