# AD-fichiers-suppr-1 — A key deletes a media library file

## Status

In force.

## Context

A script that pushed a file, or one added on screen, must be able to remove it, with the same effect and the same right as a deletion on E-19.

## Decision

1. `DELETE /api/v1/univers/:u/fichiers/:cle` (and the `/api/import/v1` alias), `config.portee: 'contenu'`, in `routes/import.ts`; a `lecture` token gets 403 `lecture_seule`.
2. `:cle` is resolved like the bytes route: `fichiers.cle_origine`, else, when all digits, the file's id, so a file added on screen (no key) is deletable.
3. The service is `supprimerFichierImport(db, jeton, lotId, cle, maintenant)` in `services/fichiers.ts`; it **calls `effacerFichier`** (same GM right; same effect: row, `fichiers_sections` rows and illustrations in one write, bytes removed right after; `fichier:<id>` references in texts stay and read « supprimé »; a file used by the asset library stays refused, 409 `fichier_bibliotheque`) inside a write context of origin `import` carrying the token's id. No effect of its own.
4. The role is checked first: a token whose account is not a GM of the universe gets 403 `refuse` whatever the key; for a GM, an unknown key is 204, so a replay is harmless.
5. With `?lot=`: a closed batch answers 409 `lot_clos`; a deletion counts `fichiers.supprimees`.

## Rejected options

A `PATCH`-style « hide »; an MCP tool; `If-Match`.

## Consequences

One deletion with one effect, whichever door is used.
