# AD-battlemap-assistant-4 — A map is built from assets that exist

## Status

In force.

## Context

Decision of the battlemap tool about the assistant tools and skills of the battle map. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

`bm_appliquer_commandes` rejects, **before** the core runs, any command whose `asset_id` is not an asset of the universe visible in the library, with the missing thing named: « L'asset <id> n'existe pas dans la bibliothèque. Listez-la avec bm_lister_assets. » ; the assistant is told by the skill to name, in its answer, any asset it needed and did not find (« Il manque un asset de cuisine ») and to build the rest without it. Invalid commands are refused whole with the core's sentence, made actionable (« Le mur sort de la carte (30 × 20). »): the tool maps the codes of the core's refusals (read from the core's validation, AD-153/AD-163; the list is not copied here) to French sentences, once, in the tool module, a test failing for any code of the core's list without a sentence; a code outside the table yields a generic sentence and never the raw code. The out-of-map refusal of the core is the one that carries « Le mur sort de la carte (L × H). » with the map's size. A batch holds at most 200 commands (above: « Envoyez les commandes par paquets de 200 au plus. »). The map is **created hidden from players** (`visible = false`, whatever the service's default) and the tool has no way to show it: showing a map is the GM's gesture (E-10).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
