# AD-143 — Instance settings

## Status

In force.

## Context

A limit that needs a release to change cannot be tuned by the admin.

## Decision

Instance settings live in the table `reglages_instance` (key, value). The one setting is `fichiers_max_mo`, from 1 to 500, 75 by default, read at each upload of a file, a sound or a map background, by the screens and by the import; over it the answer is 413 (`fichier_trop_lourd`, `fond_trop_lourd`) with the limit. The import route's multipart limit follows the same setting. The admin changes it on E-5 (« Limites »); `GET|PUT /api/instance/reglages` answer the instance admin only.

## Rejected options

An environment variable (the admin could not change it from E-5).

## Consequences

No buffering middleware stands in front of the application, so the setting is the only limit. The deployment is described in `socle/exploitation.md`.
