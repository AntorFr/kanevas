# AD-edition-1 — One writer, one transaction, anchoring included

## Status

In force.

## Context

Binds: AD-141, `donnees.md`.

Prevents: a drawn system written by half, a second `INSERT INTO swn_astres`, a neighbour moving because a system was anchored with another draw.

## Decision

`src/services/swn/ecriture-systeme.ts` is the only writer of `swn_astres` and `swn_formations` (a source-scan test fails otherwise; `-atlas` and `-elements` call it, they never write these tables). Each function opens one transaction (`BEGIN IMMEDIATE`) that (1) applies the guard of the writes of this tool: no role or system not readable → `introuvable`; a reader who is not a GM, or a GM in Player mode → `refuse` (a hidden system stays `introuvable`, the same body as the read); (2) if the hexagon has no `swn_systemes` row, **anchors**: checks the token of the draw (below), calls `placerSysteme` (`ecriture-carte.ts`, E-21's promotion: `promu` true, `taille` and `couleur` from the star as the draw gives them, name from the call, default `Système (q, r)` — a row needs a name) and inserts the drawn `astres` and `formations` **as `tirer_systeme` returned them** (same `cle`, same values, `version` 1, `nom` null, `transition` null), so the neighbours' draw does not move (AD-138); a defined system skips this step; (3) applies the gesture; (4) `apresEcriture`. Exported: `ancrer`, `ajouterAstre`, `ajouterZone`, `modifierAstre`, `modifierZone`, `retirerAstre`, `retirerZone`, `poserTransition`. « Déplacer » is `modifierAstre` with `orbite` / `heure` alone; there is no second function. `ancrer` alone (the dialog's « Ancrer ») writes step 2 and nothing else; on a defined system it answers the system unchanged (idempotent, no error).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
