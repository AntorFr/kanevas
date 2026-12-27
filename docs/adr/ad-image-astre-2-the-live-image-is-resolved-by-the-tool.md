# AD-image-astre-2 — The live image is resolved by the tool under the reader's guards, in one query per page, and exists only while the body stays linked to the sheet

## Status

In force.

## Context

Binds: AD-liens-2, AD-liens-3, AD-systeme-3, AD-carte-2, B-97.

Prevents: the picture of a hidden system reaching a reader through a sheet she reads, a disabled tool still drawing, a dangling or reused id showing a stranger body, N queries for a list of N sheets.

## Decision

`DeclarationOutil` gains an optional `illustrationsFiches?(db, acteur, universId, demandes: {ficheId, ref}[]): Map<number, {adresse: string, nom: string}>` (strict zod shape in `declaration.ts`); `src/outils/illustrations.ts` calls it for **the accessible tools** of `modulesActifs()` only, the way `src/outils/blocs.ts` collects `blocsFiche` (a disabled tool, or one hidden from the reader's role, resolves nothing). `illustrationVue` (`services/fiches.ts`, the only builder of `IllustrationVue`) asks it once for the sheet, and `listerFiches` once per page for the rows whose `illustration_outil` is set. `swn/galaxie` implements it in `src/services/swn/illustration-vivante.ts` (read only): the `swn_astres` rows whose `id` is the ref **and whose `fiche_id` is the asking sheet**, in a system the reader reads — `niveauLecture`, `FILTRE_SYSTEMES[niveau]` and `g.visible = 1` below the GM level, the predicate of `presenceDeFiche`, not rewritten — and gives `adresse` = the E-23 illustration route of the body (`/api/univers/:u/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/astres/:cle/illustration`, without `cote`) and `nom` = the body's name as E-23 reads it (« Astre sans nom » when it has none). A body unlinked, relinked to another sheet, removed, or in a system the reader may not read gives nothing. `IllustrationVue` gains a third form `{vivante: true, adresse, nom}`; the client adds `?cote=` for its size.

## Rejected options

storing the address in the sheet — it would outlive the guard and the body.

## Consequences

The decision binds the spatial map; its index is in `docs/systemes/carte-spatiale.md`.
