# AD-mcp-2 — Two doors, one catalogue

## Status

In force.

## Context

The assistant and an outside agent need the same tools with different sets.

## Decision

`catalogueDe(db, compteId, universId, {porte, niveau, images})`; each tool declares the doors that offer it (`assistant`, `mcp`). `mcp` offers `chercher`, `chercher_texte`, `lire_fiche`, `lire_section`, `mentions` and, for a GM account, `lire_historique`; with level `ecriture`: `creer_fiche`, `modifier_entete`, `ecrire_section`, `supprimer_section`, `relier`, `modifier_relation`, `retirer_relation`. Never on `mcp`: `generer_image`, `proposer_mise_a_jour`, `modifier_section`, `ajouter_a_section`. A `lecture` token does not list the write tools and a call by name answers `lecture_seule`. Account, universe, role and level are closed over; the token is not read by the catalogue: the route's guard holds it and stamps it on the history context of a write. When both doors offer a name with another behaviour, the door picks its own definition. A sheet is addressed by `fiche`: its key (`lieu:ormevane`, a former key included) or its numeric id; the assistant's tools take the same field.
