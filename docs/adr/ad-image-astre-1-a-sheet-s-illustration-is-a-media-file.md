# AD-image-astre-1 — A sheet's illustration is a media file or a tool's live image, never both; the sheet stores which, the tool resolves it

## Status

In force.

## Context

Binds: AD-111, AD-117, AD-liens-3, AD-liens-4.

Prevents: `fiches.ts` naming a module, a second illustration beside the first, a copy that stops following its body, the media library filling at each gesture.

## Decision

`fiches` gains `illustration_outil` (the tool's `cle`, e.g. `swn/galaxie`) and `illustration_ref` (an opaque text the tool reads; for `swn/galaxie` the decimal id of the `swn_astres` row), both null or both set, and never set together with `illustration_fichier_id` (`CHECK`s, migration of this slice, `docs/systemes/mediatheque/illustrations.md`). **`services/fichiers.ts` stays the only writer of a sheet's illustration**: its new `poserIllustrationVivante(db, acteur, ficheId, outil, ref)` (GM outside Player mode, the guard of `choisirIllustration`) sets the pair and clears `illustration_fichier_id`; every write of a file illustration — `choisirIllustration`, `retirerIllustration`, the upload `ajouterFichier(…, {ou: 'illustration'})`, the import's `poserIllustration` and the resolution of a waiting illustration key — clears the pair in the same statement. The import never writes a live illustration (its `illustration` is a file key, AD-104): a replay that names a file replaces the live image, a replay without `illustration` leaves it. A file once replaced stays in the media library, as for a replaced file today (nothing deleted).

## Rejected options

a flag on `swn_astres` (« this body illustrates its sheet ») — the header's « Remplacer » / « Retirer » would then have to reach into a module's table; copying the render once more at each change of the body — the media library fills, which is what Monsieur asked to stop.

## Consequences

The decision binds the spatial map; its index is in `docs/systemes/carte-spatiale.md`.
