# AD-menu-7 — « Nothing is lost » is a fixture of the old lines

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-menu` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

« Nothing is lost » is a fixture of the old lines. `frontend/src/cadre/lignes-avant.json` holds, per role (GM, player, GM in Player mode, instance admin member, instance admin with no role), the labels and addresses today's sidebar, account menu and universe selector showed for one test world (types enabled, tools « Galaxie », « Concepteur de vaisseaux », the battle map enabled); `menu.test.ts` finds each one in `lignesMenu` ∪ `lignesArbre` ∪ the bar's search ∪ the account block ∪ « Changer d'univers » (by address; « Bibliothèque » is found as « Bibliothèque d'images », same address), and for the admin with no role in the outside lines. **Proof**: the test itself; it fails if a line of the fixture has no address in the new sets.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
