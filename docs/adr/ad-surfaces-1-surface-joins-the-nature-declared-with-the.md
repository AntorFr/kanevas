# AD-surfaces-1 — 'surface' joins the nature, declared with the screen or the tool's client

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-surfaces` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

`'surface'` joins the nature, declared with the screen or the tool's client. `nature` (AD-menu-1) gains `'surface'` in both forms; the function form receives the route's params **and the query** (`(p: Params, q: URLSearchParams)`), and `declarationDe` takes the location (pathname and search), so the ship designer is `surface` with `?fiche=` and `documents` without (its list). Declared: `carte.tsx` (E-11) and `battlemap-jeu.tsx` (E-29) by value; E-28 and E-22 by their tool's client (`OutilClient.nature`: `battlemap/cartes` → `'surface'`, `swn/vaisseaux` → `q.has('fiche') ? 'surface' : 'documents'`); `swn/galaxie` is `surface` once a galaxy is open (AD-cartes-rendu-1). A refusal page (« Page introuvable. », the generic tool error) is drawn in the documents frame whatever the screen declares. **Proof**: `registre.test.ts` registers a fake screen of each nature (`documents`, `surface`, `diffuser`) and finds its frame; the designer's two forms. *Rejected*: a surface frame for the ship list (a list is a document, B-162).

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
