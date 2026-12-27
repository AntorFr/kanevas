# AD-rendu-9 — The galaxy draws stars by their class, defined systems by their record

## Status

In force.

## Context

Binds: B-117, AD-etoiles-6.

## Decision

`lireBlocsGeneres` keeps its answer and **gains `taille` and `classe` per drawn star** (the core's `generation` already computes them, AD-etoiles-1; **amends AD-etoiles-6**'s « not yet shown on E-21 »); the browser draws a disc of that size and class colour. A defined system is drawn **as a drawn star of its `classe`**, at its continuous `taille`; with no `classe`, the class is drawn from its key and its size by the core's draw (never one default); its free `couleur` (data) takes precedence over the class colour; Vortexis is a class and a colour, no class of its own. **Reads that carry the new fields (no new route):** `GET …/blocs` gains `classe` and a continuous `taille` per defined system (it already carries `couleur`, now free and nullable); `affichage_defaut` per zone is read by the zone slice (`-zones-routes`), not by this one; `GET …/systemes/:cle` (the panel) gains `classe`, `taille` and `couleur` as stored; `lireInterieur` is to gain the system's `voile`, the formations' `parametres` (`voile`, `lentille`) and the star's `disparue` through its `aspect` — **not built by this slice** (the columns exist, nothing reads or writes `voile` yet); each read under the guard of what it describes, never for a system or zone the reader does not read. **Amends** the format of the atlas (AD-rendu-8: `classe`, `taille`, `couleur` optional) and the six colours / three sizes of `swn_systemes` (****). The opening view fits the bounding box of the known zone (defined systems plus the zones' hexagons) **as the reader reads it** — computed on the systems and zones that reader may read (AD-masquer-1), never on the full set, so that the framing reveals nothing of a hidden system — never the whole plane; the route is the existing `GET …/blocs` (`lireBlocsGeneres`, whose answer gains `taille` and `classe` per drawn star, under its own guard); the zoom range widens from 0.5×–4× to what the fit needs, and **amends** that range by name. Names collapse at the zoom-out by priority (defined first), as AD-carte-4's pass does for a system.

*Amended:* the galaxy draws each star as a glow of its class colour and size, not a disc; the opening view is that of AD-galaxie-systemes-3 as amended; a defined system's name is not collapsed by priority, and a drawn star has none.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
