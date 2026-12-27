# AD-sons-classement-1 — Classifying and searching: one query, FTS only for candidates, the rest filtered on the rows as read

## Status

In force.

## Context

Concerns B-122, B-125, B-127; applies AD-21, AD-63 and AD-sons-1/2.

Where it lives: `services/sons.ts` (`listerSons`, the one search, never a second; `modifierSon` common part with `version`, `modifierBibliotheque` library part, `remplacerFichier`), `services/cles.ts` (`changerCleSon`), `routes/sons.ts` (`GET /api/univers/:id/sons`, `PATCH …/sons/:cle` common part, `PATCH …/sons/:cle/bibliotheque` library part, `PUT …/sons/:cle/fichier`, session `GET /api/sons/tags`), `frontend/src/ecrans/sons.tsx`.

## Decision

FTS5 (`recherche_sons`, `recherche_sons_notes`) only delivers candidate ids for the free text; every other filter (type, source, loop, listened, since) is tested on the candidate rows in `listerSons`, and the tag filters (generic tags, own tags, « sans étiquette dans X ») on the sound as `vue()` reads it for this reader, after the SQL that picks the candidates of the two libraries, so the rules of reading (invariant 1) apply once, in that one function, and a hidden sound never reaches a filter; for a player the Notes index used is `notes_public`, a GM's is `notes`, chosen by the caller's role in the query, never in the browser. Values of one category are an `OR`, categories an `AND`; « sans étiquette dans X » keeps the sounds whose `etiquettes[X]` is empty. The list is sorted by name, not paginated. A write of the common part carries the `version` it read and a stale one is `son_modifie` with the current part in the body; the library part has no version: it is written field by field by one library's GMs, last write wins. A replaced file goes through the path of AD-sons-2 and resets « listened »; « Écouté » is part of the common part and bumps `version`. Notes go through `contenuPublic` and `rendreMarkdown` (AD-95, AD-114), the source is never sent to a player.

## Rejected options

Filtering in the browser (a hidden sound would leave the server); a second search function for the library; a version on the library part (it is one library's own text and a conflict would block a GM for a field no other library reads).

## Consequences

Proof: service tests on two libraries holding one sound (descriptions shared, Notes and own tags not), on each filter and on the player's Notes.
