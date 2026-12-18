# AD-battlemap-api-1 — One registration of the routes, two doors

## Status

In force.

## Context

Decision of the battlemap tool about the battle map by token: the same actions as the screens, reached by a script with an API token. The rule it sets is stated in `docs/systemes/battlemap/api.md`; this record keeps the detail and the options that were rejected.

## Decision

*Ties*: `outils/battlemap/routes.ts`, `routes/import.ts`. *Prevents*: a second copy of ~30 thin handlers that drifts from the screen's. *Rule*: `routesBattlemap(app, garde)` becomes `enregistrerBattlemap(app, porte)` where `porte = {racine, garde(cle), acteur(request), universId(request)}`; the session door passes today's values (`/api/univers/:id/outils/battlemap`, the C-5 guard, `acteur(request)`), the token door passes `/api/v1/univers/:id/outils/battlemap`, a guard of its own (AD-battlemap-api-2), `{compteId: jeton.compteId}` (no player mode, AD-27) and `jeton.universId` (resolved by the scope's hook, id or key, AD-jetons-1). Handlers, body readers (`recevoir`, `nommant`), the 422 `limite_depassee` and the service refusals are the same code; only the door differs. The token door exists under `/api/v1` only (as AD-systemes-api-1: nothing old to keep alive under the `/api/import/v1` alias).

## Rejected options

routes of the token scope calling the services again (two readers of the same body rules); a generic `/outils/:module/:outil/…` shape (the paths are fixed: `…/outils/battlemap/assets`, `…/direction`, `…/cartes`, `…/lots`, the same as the screen's, so a script and a screen speak of the same addresses).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
