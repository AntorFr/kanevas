# AD-battlemap-api-5 — Uploads: the screen's, one file per request

## Status

In force.

## Context

Decision of the battlemap tool about the battle map by token: the same actions as the screens, reached by a script with an API token. The rule it sets is stated in `docs/systemes/battlemap/api.md`; this record keeps the detail and the options that were rejected.

## Decision

*Rule*: `POST …/assets` and `POST …/direction/images` take the multipart of the screen (`fichier` first, then the fields; `nom`, `categorie`, `largeur`, `hauteur`, `vueDessus`, `tags`); a script that drops several images sends several requests, each refusal naming its file (`nommant`, E-25); `…/assets/depuis-fichier` and `…/direction/images/depuis-fichier` take a media-library file id, found by `GET …/assets/fichiers-disponibles`. The import scope's multipart limits (one file, 6 fields, 7 parts) already admit the six asset fields; the oversize and truncated-upload answers are the scope's (`erreurFichier`, 413 `fichier_trop_gros`), the type is sniffed from the bytes (AD-65, AD-66). A retired asset lists the maps it was placed on first (`GET …/assets/:aid/utilisation`) and `DELETE` retires without a confirmation of its own: the count is the script's to read (it is the screen's confirmation dialog, not a rule).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
