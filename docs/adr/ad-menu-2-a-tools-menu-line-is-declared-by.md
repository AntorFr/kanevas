# AD-menu-2 — A tool's menu line is declared by its module, with its icon

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-menu` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

A tool's menu line is declared by its module, with its icon. `BaseOutil.ecran` (`src/outils/declaration.ts`) becomes `{ libelle, icone, phrase, groupe }`: `phrase` a string of 1 to 80 characters, `groupe` `'univers'` (left, « Outils de l'univers »), `'systeme'` (left, « Autres outils du système ») or `'fonction'` (right, « Pour l'univers »: a tool whose screen is a rare function — the asset library). Both are checked by the declaration's schema (a module without them does not register). `entreesOutils` (`services/outils.ts`) adds them to each entry; its filter is unchanged (enabled, accessible to the role, Player mode by `?mode=joueur`). Values of the existing tools: `swn/galaxie` univers « La carte de la galaxie et de ses systèmes »; `swn/vaisseaux` univers « Dessiner un vaisseau et chiffrer son coût »; `battlemap/cartes` univers « Composer une battle map et la jouer »; `battlemap/assets` **fonction**, `libelle` « Bibliothèque d'images » (B-159; `ecran.libelle` is read by the entries only), « Les assets de la battle map et sa direction artistique »; `battlemap/generation` fonction « Générer des assets dans le style de l'univers » (no client entry: absent, as today); trial `essai/a` univers, `essai/b` and `essai/g` systeme. On the client, `OutilClient.horsBarre` becomes `ligne?: string` (the menu line the tool belongs to: `'cartes'` for `swn/galaxie` and `battlemap/cartes`): such an entry is not a line of its own (today's `horsBarre`). **Binds**: every later module (« Sons » of `kanevas-sons` declares `univers`). **Prevents**: the menu naming a tool; a second visibility rule. **Proof**: route test of `GET /api/univers/:id/outils/entrees` (each entry has `phrase` and `groupe`; a disabled tool and a tool hidden from the role absent, for the GM, the player and the GM with `?mode=joueur`); declaration test: a module without `phrase` or with an unknown `groupe` is refused. *Rejected*: a fixed right-column line « Bibliothèque d'images » in `menu.ts` conditioned on the tool's entry (the menu would know a tool by name).

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
