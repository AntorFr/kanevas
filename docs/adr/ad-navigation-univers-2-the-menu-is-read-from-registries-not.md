# AD-navigation-univers-2 — The menu is read from registries, not written

Status: in force.

## Context

Decided in the framing of `kanevas-navigation-univers` (2026-12-10); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The menu is read from registries, not written. The left column is the universe's tools: the server's `GET /api/univers/:id/outils/entrees` (existing, AD-133; each entry gains a one-sentence `phrase` and a `groupe` `univers` \| `systeme`, declared by the module with its icon and visibility) plus the client's fixed tools (« Base de connaissance », « Cartes », « Sons »). The right column is a fixed list of functions with **today's conditions of display** (role, `horsModeJoueur`, instance group, `mjQuelquePart`). The old rule stays: a line shows only when `ecranEnregistre(chemin)` answers; never greyed. `items.ts` becomes `menu.ts` (same `Item`, plus `bloc`, `phrase`). **Prevents**: a second visibility rule; the menu knowing a tool by name. **Proof**: tests per role (GM, player, GM in Player mode, admin, admin with a role) list the same lines as today's sidebar plus the new tools; a disabled tool is absent.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
