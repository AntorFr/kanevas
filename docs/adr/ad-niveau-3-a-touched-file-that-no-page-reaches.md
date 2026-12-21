# AD-niveau-3 — A touched file that no page reaches touches every screen unless declared off-screen

## Status

In force.

## Context

When the graph cannot place a file, playing too much costs time; playing too little hides a break.

## Decision

A touched file that no page reaches touches every screen, unless a product rule declares it off-screen (« when in doubt, we play »). The rules are the single list `HORS_ECRAN` in `scripts/niveaux-tests.mjs`, matched by path: `docs/`, `README.md`, `ARCHITECTURE.md`, `CLAUDE.md`, `.agent/`, `.github/`, `scripts/` (the scripts have tests of their own, off-screen), `rust/` only when no `wasm:*` node of the graph links it (AD-touches-5 decides first), `frontend/src/wasm/essai/` (the Wasm proof page), `src/**` that no page reaches and that is not `src/e2e/` (server code: its off-screen tests play at the `fiche:` level; a screen sees it only through the API, which the epic's whole suite plays), and every `*.test.ts` other than a screen test. The harness `src/e2e/harnais*.ts` and its `fixtures/` touch every screen. Unknown paths touch every screen.

## Rejected options

Treating `src/**` as touching every screen (a server-only change would always play them all).

## Consequences

A change to `.sdlc.yaml` is an unknown path and selects every screen test.
