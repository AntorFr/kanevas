# AD-mcp-5 — Writes

## Status

In force.

## Context

An agent writes under the precondition of what it read.

## Decision

Each write tool composes the targeted-write services under the precondition contract (AD-ecriture-1) and requires the fingerprint it read (AD-140): the section's for `ecrire_section` and `supprimer_section`, the header's for `modifier_entete`, the relation's for `modifier_relation` and `retirer_relation`; `creer_fiche` and `relier` take none. Any other call without it is `invalide` (`champ: empreinte`). `lire_fiche` returns `empreinte` and `empreinteEnTete`, each relation it lists carries its own, `lire_section` the section's. A refusal comes back as the tool's error result with the interface's words and the code (`section_modifiee`, `lecture_seule`, `section_geree`…): « relisez » is the agent's cue. The history context of the call is `origine: mcp` with the token's id (AD-147), set around the executor by the door, never by the tool. A successful write returns an `evenement` as text in the result (AD-76).
