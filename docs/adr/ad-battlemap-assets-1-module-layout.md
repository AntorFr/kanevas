# AD-battlemap-assets-1 — Module layout

## Status

In force.

## Context

Decision of the battlemap tool about the asset library and the art direction. The rule it sets is stated in `docs/systemes/battlemap/assets.md`; this record keeps the detail and the options that were rejected.

## Decision

`src/outils/battlemap/` (`index.ts` declares the module, one `DeclarationAide` for `assets` with `donnees`, `outilsAssistant` carried by the tool (AD-battlemap-assistant-1); `routes.ts`), services `src/services/battlemap-assets.ts` and `battlemap-direction.ts` (the only readers/writers of `bm_assets`, `bm_direction`, `bm_direction_images`; no SQL in routes). The migration takes the next number at merge (AD-51). Routes in the guarded scope (C-5), under `/api/univers/:id/outils/battlemap/`: `GET assets` (filters category, search, tags), `POST assets` (one image per request, multipart, category of the drop) and `POST assets/depuis-fichier`, `PATCH assets` (a selection, one transaction), `GET assets/:aid/utilisation`, `DELETE assets` (a selection), `GET|PUT direction`, `POST|DELETE direction/images`. A role that may not use the tool gets `callNotFound`.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
