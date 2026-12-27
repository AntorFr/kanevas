# AD-sons-admin-1 — « Administrateur » is proven by a login stamp, the purge by two kinds of named ids

## Status

In force.

## Context

Refines AD-sons-6, AD-sons-8, AD-9, AD-144; concerns B-125, B-134.

Where it lives: `routes/session.ts` (`ouvrirSession`), `services/comptes.ts`, `services/jetons.ts` (`niveauEffectif`), `routes/import.ts` (the guard of the instance routes), `routes/instance-sons.ts`, `services/sons-admin.ts`, `src/db/migrations/`.

## Decision

The instance admin is an Authelia group of the session (AD-9) and a token carries no group, so « the account is still the admin » (AD-sons-8) needs one stored fact: `comptes.admin_vu_le`, written by `ouvrirSession` at **every** sign-in (the time when the groups contain `parents`, else `NULL`) and read nowhere else but by `estAdministrateurJeton(db, compteId, maintenant)`: true when the stamp is not null and younger than `SESSION_MAX_AGE_S` (the life of a session, so a revoked admin who never signs in again falls back by the same delay as his cookie). A session route keeps reading the cookie's groups (AD-86), never the stamp. `niveauEffectif` of a token of level `administrateur` is `ecriture` always (on what the account reads), and the instance routes (`/api/v1/instance/sons/…`) additionally require the stamp; a session twin requires the group. A token of that level is created only by a **session** whose groups contain `parents` (`refuse` otherwise, `niveau_insuffisant` for the 403 of a route), only with `tous = 1`; a change of the accesses of such a token to chosen universes drops the level to `ecriture`. The migration rebuilds `jetons_api` (`-- migrate: sans-cles-etrangeres`, CHECK `niveau_tous IN ('lecture','ecriture','administrateur')`, every row copied as it is), adds `comptes.admin_vu_le` and unique indexes on `sons_categories(nom COLLATE NOCASE)` and `sons_valeurs(categorie_id, nom COLLATE NOCASE)`; the seeded rows are distinct. The purge list gives each line an id of its own, `son:<id>` for an orphan sound (a `sons` row with no `sons_bibliotheques` row) and `octets:<id>` for a `sons_octets` row no `sons` row refers to; `POST …/purge` takes `{ ids: [...] }`, 1 to 100 of them, each of those two forms, each erased in **its own transaction** (the file after the commit; a file already gone is a success), and answers `{ effaces: [...], absents: [...], echecs: [...] }` — an unknown or malformed id, an empty list, or any other key (`tout`, `all`, a filter) is `invalide` and nothing is erased (the whole request is validated before the first erasure); an id that is an orphan no more (a sound imported again meanwhile) is `absents`, never erased. The list is read by pages of 100, a line says `libere` (bytes freed: 0 when another sound that stays refers to the same `sons_octets`) and, for a sound, `sections` (how many `sections_sons` entries carry it); it never carries a description nor Notes. A category or value rename and removal go through `sons-admin.ts`, which alone writes `sons_categories`, `sons_valeurs` and deletes `sons_tags` by value (a source-scan test fails otherwise); `GET …/:id/compte` returns `{ sons }` (distinct sounds), and `DELETE` takes the count the dialog showed as `?compte=N`: a different count is `conflit` `compte_change` with the new count and nothing is removed.

## Rejected options

Reading the Authelia group from a token request (no session, no network call to Authelia at each request); a `comptes.admin` flag that never expires (a lost right would last forever); a « tout » route or a « tick all » parameter; one transaction for the whole purge (one failing file would undo the others and hide which).

## Consequences

Proof: the guard matrix on one admin route per credential (session of the admin, session of another, token `ecriture`, token `administrateur` of a fresh admin, of an ex-admin, of an admin whose stamp is older than a session); three orphans listed, two named erased, the third kept; `compte_change` on a stale count.
