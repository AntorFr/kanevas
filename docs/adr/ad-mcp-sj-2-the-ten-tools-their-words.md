# AD-mcp-sj-2 — The ten tools, their words

## Status

In force.

## Context

AD-159 names ten tools; their schemas and refusals need one rule.

## Decision

Readers `systeme_chercher`, `systeme_lire_fiche`, `systeme_lire_section`; writers `systeme_creer_fiche`, `systeme_modifier_entete`, `systeme_ecrire_section`, `systeme_supprimer_section`, `systeme_supprimer_fiche`; `personnaliser_fiche` and `revenir_au_systeme`. Same schemas, fingerprints and answers as the sheet tools of `docs/systemes/assistant.md`, without a `parent`, relation or alias parameter. A `fiche` is an id or key within the system; another space is `introuvable`. Descriptions say « élément du système » and name the system. Refusals: `introuvable` (one silence), `section_modifiee`, `lecture_seule` (a token with a row at `lecture`; `introuvable` for one without a row).

## Rejected options

A `systeme` argument on `lire_fiche`/`chercher` (a model confuses the spaces); a `portee` parameter.

## Consequences

The words are those of the sheet tools.
