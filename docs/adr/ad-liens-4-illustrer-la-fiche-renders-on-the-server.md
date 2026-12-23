# AD-liens-4 — « Illustrer la fiche » renders on the server and adds the file through the media library

## Status

Replaced by AD-image-astre-4: « Illustrer la fiche » records the body as the sheet's live illustration; it renders nothing and writes nothing in the media library.

## Context

Binds: AD-117, AD-142, AD-carte-2.

Prevents: a client-sent image, a second upload path, a file whose visibility the map decides.

## Decision

`POST …/astres/:cle/illustrer-fiche` (GM, outside Player mode; bodies only, a zone has no illustration): `illustrerFiche` (`services/swn/illustration.ts`) reads the body through `lireInterieur`, requires `fiche` not null (otherwise `non_liee`, invalide: « Ce corps n'est lié à aucune fiche. »), takes the **same bytes** the high-definition route would serve (`rendu`, the side of the dialog, off the request thread and under the concurrency limit of AD-142; a failure is `rendu_indisponible`, 503, the message of the dialog's error) and calls `ajouterFichier(db, acteur, universId, flux, nom, {ou: 'illustration', ficheId})` — nothing else writes the volume. The file name is the body's name (or its `cle`) with the extension of the served type. Its visibility is deduced by `ajouterFichier` from the sheet, as everywhere (AD-117), never from the map; the image shows what is already visible to every reader of the system, so nothing is disclosed. The answer is `{fichierId, ficheId, titre}` (the toast links to the sheet). The route does not anchor and writes no row of `swn_*`.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
