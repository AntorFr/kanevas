# AD-battlemap-assistant-5 — Skills

## Status

In force.

## Context

Decision of the battlemap tool about the assistant tools and skills of the battle map. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

Three Markdown documents `src/outils/battlemap/competences/{direction-artistique,lot-d-assets,composition-de-carte}.md`, copied into `dist/` by the build like the migrations (a `dist/` built without that step reads the same files from `src/` beside it), read once at first use. `bm_competence({nom})` returns one (unknown name: the list of the three); the tool descriptions list the names and say « chargez la compétence avant d'écrire ». Content, written in French (the assistant's language): *direction*: what the fields are, how to write palette / light / material / what to avoid in ≤ 5 000 characters, read first, never lose the existing text; *lot*: one line = a name, a category, a footprint in cells, a hint; at most 20 lines; read the direction and the library first, do not duplicate an asset the library has; say that the GM starts the batch; *composition*: the cell conventions (x, y in cells, origin top-left, a wall on a cell edge), the layer order (Sol, Murs, Objets), the closed list of commands with one example each, pick assets by category and footprint, never invent an id, create then read the layer ids, apply in batches, read the map back, retouching is the GM's. A test fails if a skill names a command that is not in the core's list (AD-battlemap-editeur-3).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
