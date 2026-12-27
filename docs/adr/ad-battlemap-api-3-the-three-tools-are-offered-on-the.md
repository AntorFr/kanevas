# AD-battlemap-api-3 — The three tools are offered on the token screens

## Status

In force.

## Context

Decision of the battlemap tool about the battle map by token: the same actions as the screens, reached by a script with an API token. The rule it sets is stated in `docs/systemes/battlemap/api.md`; this record keeps the detail and the options that were rejected.

## Decision

*Ties*: `outils/declaration.ts`, `services/jetons.ts` (`proposables`), E-23, E-5 (no change to their layout). *Rule*: a tool declaration has `parJeton?: true` (« carried by a token without a catalogue nor an importation », a script-door tool); `proposables` offers `catalogue \|\| importation \|\| parJeton`, still `applicable` to the universe's system and filtered by `disponible()` (the generation is not offered when `choisirAdaptateur()` says `aucun`; a token that already carries it keeps it, its routes answer `callNotFound`, AD-battlemap-api-2). The three tools of `battlemap` set it; no other tool does. The label and type shown on E-23 are those of the declaration (« Bibliothèque », « Génération », « Cartes »): the screens need no edit. No `jetons_outils` change, no batch nature: a battlemap tool opens no `?lot=` (nothing is counted in a batch, writes are not replays).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
