# AD-ouverture-2 — Sheets come from the existing route, through one function

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-ouverture-rapide` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

Sheets come from the existing route, through one function. `chercherFiches(universId, saisie, {joueur, signal})` (in `ouverture.ts`) is E-44's only call to the server: `GET /api/univers/:id/fiches?q=<saisie>` (`&mode=joueur` for a GM in Player mode), through `lire` (`api.ts`), its first page kept to 8 sheets; the answer's `Fiche` type is E-17's (`ecrans/fiche/types.ts`). Asked 150 ms after the last keystroke; each new keystroke aborts the previous request (`AbortController`) and an older answer is dropped. **Binds**: AD-63 (one search, guards unchanged), AD-navigation-univers-3 (no new route, no count). **Prevents**: a palette-specific search route; a count of hidden sheets. **Proof**: a route-level test that `GET …/fiches?q=` with a GM-only sheet answers it to the GM and not to Léa (existing guard, re-asserted for E-44's query); a source-scan test that `frontend/src/ui/ouverture-rapide.tsx`, `frontend/src/cadre/OuvertureRapide.tsx` and `ouverture.ts` name no `/api/` path but `…/fiches?` and call no `fetch` (only `lire`).

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
