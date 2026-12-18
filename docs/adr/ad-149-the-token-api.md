# AD-149 — The token API: one prefix, and the session routes

Status: in force.

## Context

A token and the screens that manage it need routes; two prefixes for one token, or a screen without its route, are defects.

## Decision

- The token routes live under `/api/v1/univers/:u` (`:u` a key or an id). `/api/import/v1/univers/:id/…` is an alias of the same handlers, so an existing script keeps working. `/mcp` is at the root.
- Reads: `GET /fiches` (`?depuis`, `?apres`), `GET /fiches/id/:id`, `GET /fiches/:cle` (a key or a former key, answered under the current key), `GET /fichiers`, `GET /fichiers/:cle/contenu`, `GET /cartes`, `GET /export`, `GET /historique` (for a token whose account is a GM). One 404 covers unreadable, unknown and foreign. A `?depuis` that is not a date is 400 `invalide`, `champ: depuis`; pages hold a thousand rows, cursor `?apres=<id>`, response `suivant`.
- Session routes: `GET|POST /api/compte/jetons`, `PATCH|DELETE /api/compte/jetons/:jid` (E-23, owner only); `GET /api/instance/jetons`, `PATCH|DELETE /api/instance/jetons/:jid` (E-5, instance admin, 404 otherwise).

## Rejected options

- Reads under `/api/import/v1` only: an export and an MCP are not imports.

## Consequences

See `docs/systemes/api.md` for the routes table.
