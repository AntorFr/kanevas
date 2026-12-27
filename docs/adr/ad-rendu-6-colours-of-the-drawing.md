# AD-rendu-6 — Colours of the drawing: tokens for the interface and the types, data for what the GM sets

## Status

In force.

## Context

Binds: E-23's « sky colours as tokens », T-4, the charte (the gardien's verdict).

Prevents: a hex literal in a component, a colour lost in the dark theme.

## Decision

the colour and stroke of a route by `type_lien` (`public`, `private`, `pirate`; one neutral for any other text) are tokens `--route-<type>` and `--route-autre` in `tokens.css`, read by the canvas through `getComputedStyle` at theme change; the sky stays `--ciel*`; **the tint of a zone, the `voile` and the colours of a body are data** (the GM's `couleur`, `voile`, the aspect) and are not tokens, as the colours of bodies already are. The new tokens and the contrasts measured in both themes are the gardien's verdict (`gardien-design-system`, at the design of the slice); this ADR does not name their values. **Amends** E-23's rule « the sky colours are tokens only » (the sky still is; data colours are added) and T-4 (a route has no colour per type: now by type, through the tokens above).

*Amended:* the canvas draws routes and zones with constants of `ciel-galaxie.ts` (`COULEUR_ROUTE`, `TEINTES_ZONE`), not with tokens; the sky takes the night palette of the map (`--nuit-*`). The `--route-*` tokens colour the swatch of the jump point's card.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
