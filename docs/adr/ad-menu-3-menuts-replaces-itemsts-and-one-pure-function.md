# AD-menu-3 — menu.ts replaces items.ts, and one pure function computes the menu

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-menu` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

`menu.ts` replaces `items.ts`, and one pure function computes the menu. `frontend/src/menu.ts` holds `Ligne` (today's `Item` plus `cle`, `bloc: 'outils-univers' \| 'outils-systeme' \| 'univers' \| 'instance' \| 'barre' \| 'arbre' \| 'hors-univers' \| 'compte'` and `phrase?`; `lignesMenu` also takes `client`, the tool's client declaration), the fixed lines (`LIGNES_UNIVERS`: « Base de connaissance », « Cartes », « Médiathèque », « Membres », « Paramètres », « Accès par API », « Historique », « Systèmes de jeu », « Administration », and the search line `recherche`), the tree's lines (`lignesArbre(types)`: « Vue d'ensemble », « Comptes-rendus », the « Lore » types — today's `itemsLore`), the outside lines (`LIGNES_HORS_UNIVERS`: « Mes univers », « Systèmes de jeu », « Administration ») and, moved unchanged, the system spaces' items (`ITEMS_SYSTEME`…, AD-espace-systeme-1). `lignesMenu({ ref, role, mode, groupes, entrees, enregistre })` returns the blocks of E-42 in order, each filtered by today's conditions (`role`, `horsModeJoueur`, `groupe`, `ecranEnregistre`); the components only draw it. The account block is not data of the menu: it reuses today's account menu items (`Compte`). **Proof**: `menu.test.ts`, per role (GM, player, GM in Player mode, instance admin member; the admin with no role gets no menu): the lines, their blocks and order; a tool entry unknown to the client, or with `ligne`, is absent; a line without a registered screen is absent.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
