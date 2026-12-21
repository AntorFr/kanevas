# AD-reglages-8 — Routes, codes, migration, the entry

## Status

In force.

## Context

Binds: AD-edition-5, AD-systeme-4, E-21, E-24.

## Decision

under `…/galaxies/:gid` in the tool's guarded scope (`garde('swn/galaxie')`): `GET /reglages` (the complete read: `{ version, version_generateur, versions_connues, densite_defaut, valeurs, surcharge, defauts, par_defaut, aspects: [{ type, surcharge, defaut, version }] }`, a GM; any other role: `introuvable`, the same body as an unknown galaxy), `POST /reglages/apercu`, `PUT /reglages`, `PUT /aspects/:type` (`{ version, parametres }`; `parametres: null` deletes the override), refusals `reglage_invalide` (invalide, `champ`, with the bound in `message`), `a_change` (conflit), `confirmation_requise` (invalide, `champ: 'confirme'`), `indisponible` (503). In Player mode a GM reads (`GET /reglages`) and every write answers `refuse` (`mode_joueur`): E-24 is read-only with « Mode joueur actif. ». **The entry « Réglages du générateur… »** is in E-21's « Galaxie ▾ » menu for the GM outside Player mode only (absent otherwise); the address is the tool's own suffix mechanism (`/univers/:id/outils/swn/galaxie/:gid/reglages`), whose `verifier` is `GET /reglages`: a Player, a non-member and an unknown galaxy get « Page introuvable. » and the tool's code is not requested. *Migration* (numbered when the slice merges, AD-51): creates `swn_reglages` and `swn_aspects` as `docs/systemes/carte-spatiale.md` writes them; inserts no row (absent = defaults, version 1, AD-reglages-2); the climb test plays it on an example base at the previous schema, with a galaxy of the neutral seed whose stars and drawn interiors, read before and after, are identical. The trial galaxy of the stub (« Galaxie d'essai ») gets no row.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
