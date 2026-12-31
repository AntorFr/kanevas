# AD-connexion-4 — Login, mail, pseudo, and one displayed name computed by the database

## Status

In force.

## Context

A guest has no login, and no screen may show an empty name.

## Decision

`comptes` holds `username` (the login, nullable, unique), `email` (nullable, unique, lowercase) and `pseudo` (nullable, unique), at least one of login and mail, and the generated column `nom_affiche` = `COALESCE(pseudo, username, email)`, which every display reads. `modifierCompte`, behind `PATCH /api/moi`, is the only writer of the three columns besides the creation at sign-in. It refuses clearing both login and mail (« Gardez au moins un identifiant ou une adresse email. »), a mail another account already has (« Cette adresse email est déjà prise. »), and a login or a pseudo that already designates another account, ignoring case (AD-connexion-9). One's own mail is accepted as login. A mail equal to another account's login is accepted: refusing it would let that login lock the mail's owner out. One exception: an account with neither pseudo nor login would display that mail, a name already taken, and is refused under « Pseudo » (AD-connexion-9). No token does it: a login and a mail are what sign a person in, and a leaked token must not move them to someone else.

A new pseudo, login or mail holds no line break nor control character (Unicode `Cc`, `Zl`, `Zp`) once trimmed: names are read as one line by the lists and by the agents, and a name of several lines could pass for an instruction. The refusals are « Ce pseudo doit tenir sur une ligne, sans caractère de contrôle. », « Cet identifiant n’est pas valide. » and « Cette adresse email n’est pas valide. ». The numbered pseudo the service composes at a sign-in drops these characters. No pseudo written before the rule exists: the column arrives with the same version; one put in the database by another hand is read as it is and refused only when it changes. A login or a mail received from a provider is not filtered: the provider is trusted for it.

## Rejected options

Renaming `username` to `login` (churn for no behaviour). Storing the displayed name (a copy that drifts). A `nom` key replacing `username` in every response.

## Consequences

A JSON key that already carried an account's name (`nom`, `proprietaire`, `ajouteParNom`, the history's `compte.username`, a system's `mj[].username`, a report's author) keeps its name and now holds the displayed name; in `GET /api/moi` and `Membre`, `username` is the login, possibly null; `Membre` and `GET /api/moi` carry `nom` beside `username`.
