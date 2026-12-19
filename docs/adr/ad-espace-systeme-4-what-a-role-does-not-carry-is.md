# AD-espace-systeme-4 — What a role does not carry is absent, never disabled

## Status

In force.

## Context

The bar and pages must show each role only what it may use.

## Decision

Entries are filtered where the data say and the route answers `introuvable` to anyone it hides from. The bar is fed by `GET /api/systemes/:sid`; it shows type entries only when `fiches` is present, so the admin with no link sees « Membres » alone. « Paramètres » shows for the GM of the system and for a GM of an attached universe outside `?mode=joueur`, never for a player; « Vos univers » when `mesUnivers` is not empty. **Player mode** is read by the page and the bar only and is no guard: each route answers by the account's own right (AD-152). A GM of the system with no GM role in an attached universe has « Paramètres » with the type switches only. `?type=mj` for a non-admin is « Page introuvable. ». « Sons » is an entry of the fixed top group for the GM of the system, not a tab.

## Rejected options

Greyed entries; a route reading the mode.

## Consequences

No route is added for the bar.
