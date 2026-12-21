# AD-menu-4 — The shell names no address

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-menu` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The shell names no address. `Cadre.tsx`, `Barre.tsx` and `App.tsx` carry no route literal: the breadcrumb (`maillons` and its helpers, unchanged but for the universe crumb, now the button) moves to `frontend/src/cadre/ariane.ts`; the address parsing (`refUniversDeLAdresse`, `sidDeLAdresse`, `adresseUnivers`…) lives in `adresse-univers.ts`; every link target comes from `menu.ts`; the `/` key and the search button read the line `recherche`. The menu, the bar and the tree are components of `frontend/src/cadre/` (`MenuUnivers.tsx`, `BarreHaute.tsx`, `Arbre.tsx`); `Barre.tsx` is the outside frame only, and no file of `frontend/src` keeps the universe's sidebar (`ITEMS_UNIVERS`, `itemsLore`, the `Contenu` inside branch are deleted). **Proof**: `cadre-sources.test.ts` scans the three shell files for a string or template literal beginning with `/` (imports excluded) and finds none, and finds no `items.ts`, `ITEMS_UNIVERS` nor `itemsLore` under `frontend/src`.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
