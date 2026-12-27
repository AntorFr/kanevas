# AD-zones-illustrations-1 — The illustration of a formation is a pure list of drawn primitives, composed in the browser from the formation, and painted as SVG by a thin component

## Status

In force.

## Context

Binds: B-119, AD-rendu-4, AD-rendu-9, AD-atlas-format-1, AD-carte-3.

Prevents: a route or a column for an illustration, a bound of `voile`/`lentille` copied or clamped in TypeScript, a drawing that cannot be measured without a browser, a second panel for formations.

## Decision

in `frontend/src/outils/swn/galaxie/`, `illustration-formation.ts` is pure and has three exports: `familleDe(formation)` → `'ceinture' | 'nebuleuse' | 'anomalie'` (ring; cloud; cloud whose `parametres.lentille` is an object), `reglagesDe(formation)` → `{voile, lentille}` reading the `parametres` with the defaults of the « Atlas format » table (a missing or non-finite value takes the default; nothing is clamped: the core is the owner of the bounds, AD-atlas-format-1), and `primitivesDe(formation, cote)` → a list of `{k: 'grain' | 'nappe' | 'etoile' | 'anneau' | 'disque', x, y, r, couleur, opacite}` (`anneau` adds `epaisseur`) drawn from `flux` seeded by `<cle>:illustration` (`carte-geometrie.ts`: same formation, same list); `IllustrationFormation.tsx` is the only code that paints them, as SVG `<circle>`s. A veil's `couleur` and `force` set the colour and the alpha of the nebula's layers; a lens `force` moves each background star away from the centre by `K_LENTILLE × force × rayon² ÷ (distance + rayon)` (a pure function `deplacementLentille`), and its `couleur` is the `anneau`'s. `formationAuPoint(zones, point, plan)` (pure, in `carte-geometrie.ts`) is the geometric hit of the canvas. The frame is the existing `.cs-illustration`; `PanneauFormation` takes it, the panel is not duplicated. No route, no migration, no new column: the formation's `parametres` already ride in `lireInterieur`, under the guard of the system (AD-masquer-1). The tests measure the primitives (tint, displacement, edge colour); a screen test proves the click and the label only.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
