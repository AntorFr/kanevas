# AD-zonesroutes-3 — One table for the tint of a zone and one for the stroke of a route, both pure, both in tokens

## Status

In force.

## Context

Binds: AD-rendu-6, T-4, AD-sorties-2 and -3, the charte.

Prevents: a zone that is blue whatever its `couleur`, a route type compared by hand in two screens, a hex literal in the component.

## Decision

`frontend/src/outils/swn/galaxie/zones-style.ts` holds `STYLE_ZONE` (each of the six palette names of `COULEURS` → the token pair of its fill and its outline; any other text → `neutre`) and `STYLE_ROUTE` (`public`, `private`, `pirate`, `autre` → colour token `--route-<type>` and dash pattern: solid, dotted `2 5`, long dash `10 6`, solid thin; a route that is not public (`publique: false`, a GM-only route) keeps its own mark, **a dash-dot `10 4 2 4` and the word « MJ seul » on the route, never « Privée »**, so the type « private » (a free label) and the visibility (GM only) are two different words); the type of a route is `typeDeRoute(type_lien)` of `-habillage-sorties` (`type-route.ts`), not a second matching. The drawing sets the classes `gx-c-<couleur>` and `gx-t-<type>` and the CSS (`galaxie.css`) reads the tokens: **every one of the six names sets fill and outline** (today three of them set the outline only), so a pirate zone is red and an Ancients zone is neutral. Colours and contrasts are the gardien's verdict (`docs/charte.md`); this ADR names no value. The type is never carried by hue alone: the stroke pattern differs, the `<title>` of the route carries the type, and the legend lists the four types.

*Amended:* the galaxy is drawn on a canvas by `ciel-galaxie.ts`, with its own constants: `TEINTES_ZONE` (one tint per name of `COULEURS`, filled and stroked) and `COULEUR_ROUTE` (hex, the same in both themes; private dashed, pirate wider). No `--route-*` token and no table of `zones-style.ts` draws the map, a route that is not public has no mark of its own, a secret zone none either, and there is no legend; the type of a route is its `<title>`.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
