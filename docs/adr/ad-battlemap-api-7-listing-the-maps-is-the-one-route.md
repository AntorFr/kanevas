# AD-battlemap-api-7 — Listing the maps is the one route added

## Status

In force.

## Context

Decision of the battlemap tool about the battle map by token: the same actions as the screens, reached by a script with an API token. The rule it sets is stated in `docs/systemes/battlemap/api.md`; this record keeps the detail and the options that were rejected.

## Decision

The screens list maps through the tool entries (`GET /api/univers/:id/outils/entrees`, E-10), which a token door does not carry; `GET …/cartes` is added to the shared registration (AD-battlemap-api-1) and answers `{cartes: cartesComposees(db, acteur, universId)}` (the readable maps only, never a count of hidden ones, AD-68), for both doors. It changes no screen; the session door's new route is the same list, same guard `battlemap/cartes`.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
