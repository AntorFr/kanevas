# AD-117 — The media library: its functions and routes

## Status

In force.

## Context

AD-111 sets the rules; two upload functions that each compute a visibility, or a read right written in two places, would break them.

## Decision

1. **One upload function**, `ajouterFichier(db, acteur, universId, flux, nom, cible)` in `services/fichiers.ts`. `cible` is `{ou:'mediatheque'}` (GM only, visibility `joueurs`), `{ou:'section', sectionId, maniere:'joint'|'texte', dansBlocMj?}` or `{ou:'illustration', ficheId}` (GM only). The visibility is **never** a client parameter: the service deduces it from where the file is added; `dansBlocMj` is accepted only from a GM outside player mode. The right is checked before the stream is read and again inside the writing transaction; a failure leaves no row, no byte, no reference. `maniere:'texte'` creates the file and returns the `fichier:<id>` reference the editor inserts; `fichiers_sections` is filled when the section is saved, in the same transaction as the content; a file inserted then abandoned stays in the library, « unused ».
2. **One read function**, `fichierLisible(db, acteur, fichier)`: GM outside player mode → everything; otherwise `visibilite = 'joueurs'` or `ajoute_par = compte`. The bytes route, the list, the panel, « Utilisé dans », the reader's view and the illustration all call it; the usages additionally pass through the container guard.
3. **Refusal of the 101st attachment**: code `limite_pieces` (409 `conflit` for a GM, « Cette section porte déjà 100 fichiers joints. »; 403 `refuse` for a non-GM, « Cette section ne peut pas recevoir d'autre fichier. »).
4. **Routes** (session, under `/api/univers/:id`): `GET /fichiers?nature=&visibilite=&usage=&q=&tri=&apres=` (100 per page, cursor; `total` = the files the reader reads, without filters), `POST /fichiers` (multipart; fields `section`, `maniere`, `blocMj`, `fiche`), `GET /fichiers/:fid` (bytes, `?v=`), `GET /fichiers/:fid/detail` (`?apresUsage=`: 10 usages then the rest), `GET /fichiers/:fid/impact?action=reserver|supprimer` (the usages the GM loses), `PATCH /fichiers/:fid` (name, visibility; GM), `DELETE /fichiers/:fid` (GM), `POST /fiches/:fid/sections/:sid/fichiers` `{fichierId}`, `DELETE /fiches/:fid/sections/:sid/fichiers/:fichierId`, `PUT /fiches/:fid/illustration` and `DELETE …/illustration`.
5. **Deletion**: one transaction (row, references cascaded, illustrations set to null), the bytes afterwards.
6. **The assistant's generated image**: `ajouterFichier` is callable with just `{compteId}`; the GM catalogue's `generer_image` (AD-89) calls it with no other guard (a deposit check first, to refuse before spending the engine); the image is joined to the section, its visibility following the section.
7. **The import** writes files through `assurerFichier` (`PUT /fichiers/:cle`, AD-104), the only other writer; its visibility comes from the script.

## Rejected options

A visibility chosen by the client (a lying client would open a file); a per-file, per-account rights table; filtering « Utilisé dans » in the browser; keeping attachment routes beside these (two write paths for one file).

## Consequences

Only `services/` writes `fichiers*`; a second hand-written read `WHERE` is a defect.
