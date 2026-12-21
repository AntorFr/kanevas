# AD-systeme-5 — E-23 is a list until `-carte`

## Status

In force.

## Context

Binds: B-88, B-91, E-23, AD-150.

## Decision

the screen is `frontend/src/outils/swn/galaxie/Systeme.tsx` (one screen of the tool, the address above). Header: name or « Système sans nom (q, r) », the mark « Tiré »/« Défini » (`Pastille`), « Hexagone q, r » (both coordinates, B-91), « ← Galaxie ». Then « Corps (n) » and « Zones (n) » as lists of rows: name (non-empty) or « Astre sans nom » / « Zone sans nom » (a name is never a per-body secret), type (label of the type; « Lune · Rocheux » for a moon, shown right under its planet, indented), place « Orbite 4 · 7 h » (numbers to two decimals at most, French comma: « Orbite 2,03 · 6,1 h »; a ring « Orbite 2,9 à 3,3 »; a cloud « Orbite 5,2 · 4 h »). Existing components only (the screen itself imports `Pastille` and `EtatVide`; loading, error, refusal and the « Connexion perdue. » banner are those of the tool frame, `ecrans/outil.tsx`): the gardien returned no verdict (no `design_system` block in `.sdlc.yaml`, noted in the discussion) and nothing here needs a new component. The list stays under the canvas as its text alternative in `-carte`. E-21: the panel of a star, drawn or defined and readable, gains « Ouvrir le système » (a link to the address, for everyone who reads the panel).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
