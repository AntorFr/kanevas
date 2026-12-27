# AD-sorties-3 — The route colours are four tokens read by CSS class; the halo is an SVG gradient

## Status

In force.

## Context

Binds: AD-rendu-6, the charte.

Prevents: a hex literal in a component, a colour lost in the dark theme, a canvas redraw for a theme switch.

## Decision

`tokens.css` declares `--route-public`, `--route-private`, `--route-pirate`, `--route-autre` in both themes (values and contrasts: the gardien's verdict, `docs/charte.md`); the arrow of a jump point is a button (`.cs-sortie`, above the canvas, with an SVG arrow inside) filled by the class `public | private | pirate | autre` (`typeDeRoute`), so a theme switch needs no redraw; `getComputedStyle` is read only by a canvas that would draw a route (the galaxy's, `-zones-routes`, if it moves routes to canvas — AD-rendu-6 stays as written). The transition halo is a `<circle>` filled by a `radialGradient` whose stops take their colour from `--accent` by CSS; legend and arrow labels enter `placerEtiquettes` as labels, the arrows and the halo's ring as `obstacles` (AD-rendu-1).

*Amended:* the whirl is the `.cs-sortie` button; the arrow and its subtitle take the hex colour of `COULEUR_ROUTE` (dashed when private), not the `--route-*` tokens. The arrow names do not enter `placerEtiquettes`; the transition legend enters it as a centred label, placed whatever the obstacles.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
