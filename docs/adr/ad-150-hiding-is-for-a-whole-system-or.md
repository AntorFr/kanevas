# AD-150 — Hiding is for a whole system or a non-celestial element, never for a celestial body

## Status

In force.

## Context

Binds: B-96, B-97, `lireSysteme`, E-21 (galaxy read), the tools.

Prevents: inference of a hidden body from its moons or its absence, a hidden system leaking through a route, a count or a name.

## Decision

`swn_systemes.secret` (existing) hides a system, drawn or defined — hiding a drawn system anchors it, so the hidden state is stored on its row (the cheapest to undo: one boolean, no second table); the galaxy read (E-21) returns for a Player no star, name, panel or route for it (a route is readable only if both ends are, the existing rule of AD-64's family), and `lireSysteme` answers `introuvable`. Non-celestial elements are the rows of `swn_elements` (kinds `vaisseau`, `ville`, `station`, `base`, `autre`, a closed list of the core), placed at an orbit and an hour or on a body (`astre_id`, then they follow it and go with it), with their own `secret`, link and `version`; they are written only by `services/swn/` and the tools of AD-146 (and the import, AD-145: the nature `elements`, delivered with the elements slice). Writing an element on a drawn system anchors it first.

## Rejected options

a secret per body with a cascade (lune → planète → étoile) — Monsieur: everything the draw produces is visible; a table of masks beside the drawn systems — a second state to keep in step with the row; hiding by deleting the star — it would move the draw.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
