# AD-74 — Two catalogues, selected by the server

## Status

In force.

## Context

A player and a GM do not have the same assistant.

## Decision

Player: `chercher` (one or more words, within a type or across all types through the all-types search; at most 20 sheets, a cursor when more), `lire_fiche`, `lire_section`, `modifier_section`, `ajouter_a_section`. GM: those plus `creer_fiche` (AD-126), `proposer_mise_a_jour` (AD-80) and, when an image engine is available, `generer_image`. Adventures are found through `chercher` with the type « Aventure ». `lire_fiche` and `lire_section` return the reader's view (links resolved, no GM block for a non-GM). A player's `modifier_section` and `ajouter_a_section` are refused on a section holding a GM block. Account, universe and role are never parameters; the actor is the account alone, with no player mode: a GM in player mode keeps the GM catalogue. A refused tool returns the interface's words: « Introuvable. » for what is unreadable, « Vous ne pouvez pas modifier cette section. » for what is readable but not writable, « La section a changé depuis que vous l'avez lue. Relisez-la. » for a stale version, and adds no event. Reads return the section's `version`. The system instruction says that the assistant has exactly the person's permissions, answers in French, and on « Introuvable. » says it cannot find the item.

## Rejected options

A tool to create a sheet or set an audience for players; a tool for maps and graphs (read on screen, not through the assistant).

## Consequences

The base instruction is the delivered global instruction `base` (AD-agentique-2).
