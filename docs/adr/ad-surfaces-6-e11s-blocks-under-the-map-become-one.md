# AD-surfaces-6 — E-11's blocks under the map become one panel, nothing is dropped

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-surfaces` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

E-11's blocks under the map become one panel, nothing is dropped. « Sur la carte » / « Liens », the map's text (`TexteCarte`) and its properties (key, visibility, attached sheet: `RattacheCarte`) become tabs of the right panel, in that order, with the same components and rights; the title's rename becomes a secondary command opening today's form in a small dialog (`BoiteDialogue`-like form already used for « Renommer »). E-11's map is fitted to the surface (`object-fit: contain` box), positions in % unchanged. **Proof**: the existing E-11 tests stay green with their texts; a screen test finds « Sur la carte », « Texte » in the panel.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
