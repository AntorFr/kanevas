# AD-connexion-4 — Login, mail, pseudo, and one displayed name computed by the database

## Status

In force.

## Context

A guest has no login, and no screen may show an empty name.

## Decision

`comptes` holds `username` (the login, nullable, unique), `email` (nullable, unique, lowercase) and `pseudo` (nullable), at least one of login and mail, and the generated column `nom_affiche` = `COALESCE(pseudo, username, email)`, which every display reads. `modifierCompte`, behind `PATCH /api/moi`, is the only writer of the three columns besides the creation at sign-in. It refuses clearing both login and mail (« Gardez au moins un identifiant ou une adresse email. »), a login or mail another account already has, and a new login equal, ignoring case, to another account's mail (« Cet identifiant est déjà pris. »): that login would make every add by that mail ambiguous (AD-connexion-7). One's own mail is accepted as login. A mail equal to another account's login is accepted: refusing it would let that login lock the mail's owner out.

## Rejected options

Renaming `username` to `login` (churn for no behaviour). Storing the displayed name (a copy that drifts). A `nom` key replacing `username` in every response.

## Consequences

A JSON key that already carried an account's name (`nom`, `proprietaire`, `ajouteParNom`, the history's `compte.username`, a system's `mj[].username`, a report's author) keeps its name and now holds the displayed name; in `GET /api/moi` and `Membre`, `username` is the login, possibly null; `Membre` and `GET /api/moi` carry `nom` beside `username`.
