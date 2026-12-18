# AD-outils-1 — Two files of tools, the tools only compose the writers, and the GM is the only role that has them

## Status

In force.

## Context

Binds: AD-146, AD-26, AD-27, AD-136, K-5.

Prevents: a second write path, a tool reaching a system a Player would not read.

## Decision

`src/outils/swn/assistant.ts` exports the `outilsAssistant` of the `swn/galaxie` declaration (the nine write tools are in `assistant-ecriture.ts`); each tool is `{nom, description, schema (zod strictObject), executer}` and closes over account, universe and role (never a parameter). Names are prefixed `swn_` like `swn_galaxie_trajet` (G-9): `swn_lire_systeme`, `swn_placer_astre`, `swn_deplacer_astre`, `swn_completer_astre`, `swn_tracer_formation`, `swn_placer_element`, `swn_completer_element`, `swn_masquer_systeme`, `swn_retirer`, `swn_ancrer_systeme`. Reads call `lireInterieur`; writes call `ecriture-systeme.ts` and `ecriture-elements.ts` (and the link functions of `-liens`) and nothing else: **no SQL in the file** (a source-scan test fails otherwise). A Player's catalogue holds `swn_lire_systeme` only; the write tools are given to a GM only, and a GM in Player mode does not exist for an actor `{compteId}` (as every assistant tool). The server picks the catalogue from the role read in `membres`; the tool is present only where the tool is `accessible` and the module active (`modulesActifs()`).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
