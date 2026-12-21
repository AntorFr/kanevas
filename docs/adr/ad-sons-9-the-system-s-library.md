# AD-sons-9 — The system's library: one service, two doors, a part never crossed

## Status

In force.

## Context

Concerns B-121, B-122, B-130; the « Sons » entry of the system's sidebar, E-31, E-32; refines AD-sons-1, AD-sons-8, AD-155.

Where it lives: `services/sons.ts` (every read and write takes a space `{univers}` or `{systeme}`; no second function for the system), `routes/sons.ts` (`/api/systemes/:sid/sons…`, session twin, by id), `services/droits.ts` (`membres` of the system's space only; `lectureSysteme` is not used for sounds), `frontend/src/ecrans/sons.tsx`.

## Decision

The system's door admits **a GM of the system** (invariant 10 of `docs/systemes/sons.md`); a reader of an attached universe reads the system's sounds through his universe's door and the exception of AD-sons-1, never through the system's, which answers `introuvable` like an unknown id. A write that names the **library part** of a system's sound through the universe's door is refused whole, `refuse` / `bibliotheque_systeme`, before any write (a test per route); the common part goes through the same service whatever the door. A section of a system's space accepts only sounds of that system's library: `section_systeme`, checked in `poserSonsDeSection`, never in the route.

## Rejected options

A second service for systems (two guards that drift apart); a silent ignore of the library part sent by a universe's GM (the script would believe it wrote it); reading the system's library to every member of its universes through the system's door (AD-152 keeps that level for sheets only).

## Consequences

Proof: one test per role (system's GM, universe's GM, player, foreign GM, admin non-GM) on the same sound through both doors; the sidebar entry shown to the first only.
