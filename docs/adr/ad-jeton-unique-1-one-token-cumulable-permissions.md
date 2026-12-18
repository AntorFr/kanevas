# AD-jeton-unique-1 — One token, cumulable permissions

Status: in force; refines AD-jetons-1.

## Context

A script that imports a galaxy and writes sheets would need two tokens if a token were either content or tools.

## Decision

- A token has **permissions**: `contenu` (column `jetons_api.contenu`) and zero or more tools (`jetons_outils`); at least one of the two, else `invalide`, `champ: permissions`.
- `porteeOuverte` reads them per route: a `contenu` route opens when the token has `contenu`; `ouverture` (`POST /lots`) without `?outil=` opens with `contenu`, with it when the token carries the tool; an `outil` route opens when the token carries the tool; `lot` any token. `/mcp` needs `contenu`. The answer for a missing permission is the same 401 `jeton_invalide`.
- Levels and universes are the token's, shared by all its permissions; the account's role decides at each use (a tool still needs the GM role where it writes the system's catalogue).
- `POST /api/compte/jetons` takes `contenu?: boolean` and `outils?: string[]`; a body with no `contenu` and no `outils` means content, a body with `outils` alone means tools only; `outils: []` with no content is `invalide`. `GET` returns `contenu` on each token.

## Rejected options

- A `contenu` pseudo-tool row in `jetons_outils`: every reader would have to skip a fake key.
- A text enum `contenu|outils|les-deux`: three values to keep in step with a set.
- Merging the owner's tokens at use time: a token would act with another's secret.

## Consequences

One key or several is the owner's choice. See `docs/systemes/api/jetons.md`.
