# AD-menu-6 — The registered addresses are a fixture

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-menu` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The registered addresses are a fixture. `frontend/src/registre-chemins.json` is the sorted list of `chemin` of `main` at the slice's start; `registre-chemins.test.ts` compares the registry to it. A later slice or epic that adds a screen adds its `chemin` there in the same commit (a removal is a product decision, AD-navigation-univers-10).

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
