# AD-sans-systeme-1 — `portee` says whether a tool needs a game system; a universe without one resolves on its own rows

Status: in force; refines AD-125 (resolution system → universe).

## Context

Resolution started from the universe's game system, so a universe without one had no tool at all, even a tool valid for every game: no activation, no entry, no token. `portee: 'tous'` was also what the tools of Stars Without Number declared, meaning « any system ».

## Decision

- `portee` has three values: `'tous'` (every universe, with or without a system), `'avec-systeme'` (a universe attached to a system, whichever it is), `{ noms }` (a system of one of these names). `applicable(outil, nomSysteme | null)` alone decides whether a tool applies; `outilsOffrables` also reads `portee`, to word the reason on the token box.
- Every tool of the module `swn` declares `'avec-systeme'`: where it was offered it still is, and it is not offered in a universe without a system. `battlemap/*` and `essai/*` stay `'tous'`.
- Without a system, resolution is the universe row, then the declared default; the system level is absent (`null`), never an empty one. No migration: `outils_univers` already holds the rows.
- Detaching a system reopens nothing it had closed: the visibilities it set are copied into the universe's rows of the tools valid without a system that the universe enables. Universes detached without this copy are not caught up.
- The space of a system (`espace_systeme_id`) is refused as a target before anything else: its `systeme_id` is `NULL` too.

## Rejected options

- `{ noms: ['Stars Without Number'] }` for `swn/*`: the name of a system is typed by its creator, so a system called otherwise would lose its galaxy and ships. A name can be required later, once chosen, without touching the resolution.
- A hidden « no system » row in `systemes_jeu`: it would show in every list, count and right that reads systems.
- Requiring a system for every tool: the need itself says otherwise.

## Consequences

See `docs/systemes/outils/cadre.md` (Resolution, E-20) and `docs/systemes/outils/catalogue.md` (K-4). Under a system of another game, the tools of `swn` stay offered, disabled by default, as before.
