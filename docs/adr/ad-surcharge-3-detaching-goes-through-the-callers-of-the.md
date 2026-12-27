# AD-surcharge-3 — Detaching goes through the callers of the disappearance, in their transaction

## Status

In force.

## Context

When an original goes (AD-158), copies must become ordinary sheets without orphans.

## Decision

`supprimerFiche` calls `detacherCopiesDe` for a sheet of a space (before the delete, same transaction; the acting account is the one who deletes). `PUT …/systeme` with `null` or another id and `systeme-nouveau` on an attached universe call `detacherCopiesDeUnivers` in `changerSysteme`, the single writer of `univers.systeme_id`. `supprimerUnivers` deletes the copies with the universe. The bilan counts « fiches devenues ordinaires », never deleted.

## Consequences

Binds AD-158, AD-99, AD-119.
