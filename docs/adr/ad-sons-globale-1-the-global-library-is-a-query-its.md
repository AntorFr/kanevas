# AD-sons-globale-1 — The global library is a query, its door a guard on the reader

## Status

In force.

## Context

Concerns B-122, B-128 to B-131; AD-sons-1, AD-sons-4.

Where it lives: `services/sons.ts` (`sonsGlobaux`, `lireSonGlobal`, `sonVisibleGlobalement`, `importerSon`, `estMJQuelquePart`), `routes/sons.ts` (`GET /api/sons`, `GET /api/sons/:cle`, `GET /api/sons/:cle/fichier`, `PATCH /api/sons/:cle`, `PUT /api/sons/:cle/fichier`, in the guarded scope only; `POST /api/univers/:id/sons/:cle/importer` widens its guard), `frontend/src/ecrans/sons-globale.tsx`, `/api/moi`.

## Decision

One function decides whether an account sees a sound in the global library (invariant 3 of `docs/systemes/sons.md`: GM of at least one universe or system, and the sound not private, or private and held by a library the account writes); the five routes, the import and the file door all call it and answer `introuvable` byte for byte otherwise (an unknown key, a private sound of others and a sound the account may not see are one answer). The list returns generic tags and the sound's own name/description/type only: never a library's Notes, own tags or visibility, never a count of libraries; the marks « Déjà dans » name only the libraries the account writes. The `PATCH` writes the common part with its `version` (`son_modifie`) and refuses any library-part field (`invalide`, `champ`); **`prive` is written by a GM of a library that holds the sound only** (B-129 prevails over the general « any GM who sees it » of invariant 2 for this one field; `refuse`, `detail: prive_reserve`). The import takes a sound the account sees and a universe he writes (`membres`, role GM outside player mode), adds a `sons_bibliotheques` row (« GM only » unless `visibilite: joueurs` is sent), never copies a byte, and is idempotent (`200`, `inchange: true`, the row untouched); the same function serves the import on placement (invariant 9) and the system's import. The list is keyset-paginated (`apres`, 50 by default, 100 at most) on `(nom, id)`; the search is `recherche_sons` (name, description, author, reference) with generic tags only, **never** `recherche_sons_notes`.

## Rejected options

A table or a flag for « global » (AD-sons-1); counting the libraries that hold a sound (it would leak the existence of private holders); an `administrateur`-wide view of private sounds (the purge lists them, E-38); a copy of the common part on import.

## Consequences

Proof: by `inject`, a sound imported into two universes: the description corrected in one reads in the other, the Notes of one are not in the other, one `sons_octets` row; a private sound of a foreign universe answers a GM who does not hold it the 404 of an unknown key, byte for byte, and its holder sees it and makes it public; the list never contains a Note; a player-only account gets the 404 of an unregistered path on `/api/sons`.
