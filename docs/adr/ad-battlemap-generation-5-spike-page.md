# AD-battlemap-generation-5 — Engine trial page

## Status

In force.

## Context

Decision of the battlemap tool about batch generation of assets with the image engine. The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

`docs/battlemap-moteur-image.md` records the manual trial on the real engine (outside CI; script `scripts/essai-moteur-alpha.ts` generating two assets per category through the production prompt and printing, for each, the `alphaPng` answer and the size): the engine's version, the date, whether the PNG carries an alpha channel with transparent pixels, whether the engine accepted reference images. Without an engine (`choisirAdaptateur()` is `aucun`) the script prints « non joué : pas de moteur dans ce pod ». The keying path stays the safety net, tested on a fixture whatever the answer.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
