# AD-agents-5 — Stub

## Status

In force.

## Context

The nested turn and the GM / player difference must be playable without a model.

## Decision

The stub universe « Essai Kanka » gets an added agent « Chef de faction » (`outils`: `chercher`, `creer_fiche`) imported `mj`, and an agent « Veilleur » (`outils`: `chercher`) imported `tous`, both created through `ajouterElement` / `importerElement`, never a raw `INSERT`. The stub transport has one more rule, « demande à l'agent « N » : M », which calls `demander_a_agent` when the tool is in the catalogue. A nested stub turn runs the keyword script with the filtered tools and answers `HORS_SCRIPT` otherwise; a `demande` starting with « panne » makes it throw a transport error quoting a fake token, which plays the failure path. `claude-agent.ts` is not modified.
