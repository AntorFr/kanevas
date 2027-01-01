# Data of the socle: entities and permission rules

The entities every subsystem shares, the tables the socle owns, the rules of right that hold everywhere, and how the schema evolves. The tables of a subsystem are in its own page; this page gives the one sentence that says who reads and writes each shared entity.

## Entities

| Entity | Holds | Relationships | Who reads | Who writes |
|---|---|---|---|---|
| **account** | a login (`username`, unique, optional; no new one that differs only by case, AD-connexion-9), a mail (unique, lowercase, optional; one of the two is required), a pseudo (unique ignoring case, optional), the creation date; no role; the time of the last sign-in carrying the admin group (`admin_vu_le`, read only by `estAdministrateurJeton`) | — | the account itself; the members of a shared universe (its displayed name; the member list also carries its login); a GM adding by login, mail or displayed name learns whether it matches, and the suggestion shows displayed names (never a mail that is not one); the instance admin | created at the first sign-in (B-1, AD-13); its login, mail and pseudo: the account itself (« Mon compte », AD-connexion-4) |
| **sign-in value** | a login or a mail that has signed an account in, its last use, and the day the account left it; a former one stays reserved for the account (AD-connexion-10) | → account | nobody but the instance admin, and only the former ones | the sign-in and « Mon compte »; released by itself after 30 days, or by the instance admin |
| **universe** | name, description, creation date, key | → game system (optional) | its members; its name and member count: the instance admin | creation: the instance admin (B-2, AD-connexion-6; any account in stub mode); update: GM; deletion: GM |
| **member** | (universe, account, GM \| Player role) | universe, account | the universe's members; the instance admin | the universe's GM; the instance admin (this table only, AD-9, AD-86); at least one GM per universe (B-5) |
| **instance setting** | key, value, date and account of the change | — | the instance admin | the instance admin (AD-143) |
| **sheet, section, relation, link, alias, label** | `../fiches.md` | universe | the rules below | `../fiches.md` |
| **file, file reference** | `../mediatheque.md` | universe | the rules below | `../mediatheque.md` |
| **map, map element** | `../cartes.md` | universe | the rules below | `../cartes.md` |
| **game system, system element, type setting** | `../systemes-jeu.md` | universe | the rules below | `../systemes-jeu.md` |
| **adventure, preparation task, report, proposal** | `../aventures.md`, `../assistant.md` | universe | the rules below | the same pages |
| **API token, import batch** | `../api.md` | account, universes | the rules below | `../api.md` |

**No table** holds: sessions (a signed cookie), assistant conversations (the thread lives in the browser), a graph's layout (computed in the browser), a graph's links (derived from relations on read). Search indexes are two FTS5 indexes kept by SQL triggers and never written from code.

## Tables of the socle

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `comptes` | `id`, `username` (the login: Authelia's `preferred_username`, or chosen), `email`, `pseudo`, `cree_le`, `admin_vu_le`, `nom_affiche` (generated: pseudo, else login, else mail) | `username` and `email` nullable and unique, `email` in lowercase, `pseudo` nullable, of 1 to 40 characters and unique ignoring ASCII case, at least one of login and mail; the service refuses a login or a pseudo that already designates another account (AD-connexion-9); never a role or a group (groups live in the session) |
| `cles_connexion` | `id`, `champ` (`login` \| `mail`), `valeur`, `compte_id`, `vue_le` (last sign-in by it; null: before the upgrade, unknown), `quittee_le` (null: still the account's field) | unique (`champ`, `valeur`); `compte_id` cascades with its account; `valeur` not empty, a mail in lowercase; an index by account (the values an account leaves or takes back). Held by the service, not the database: a reserved value is not another account's field, and `quittee_le` is null exactly while the value is the account's field; `services/comptes.ts` is the only writer of both tables |
| `univers` | `id`, `nom`, `description`, `cree_le`, `cle` | `nom` of 1 to 80 characters after trimming; the key is drawn and changed only in `services/cles.ts` |
| `membres` | `univers_id`, `compte_id`, `role` (`mj` \| `joueur`) | primary key (`univers_id`, `compte_id`); foreign keys; an index by account; at least one `mj` per universe is enforced by the service (B-5), not by the database |
| `reglages_instance` | `cle`, `valeur`, `modifie_le`, `modifie_par` | primary key `cle`; `modifie_par` is `SET NULL` with its account; the only key is `fichiers_max_mo`, from 1 to 500, 75 by default |

The instance admin is not data (AD-9): through membership administration, of the universes they do not belong to they read only the name, the member count and the member list (displayed name, role); their actions there are to add, change the role of and remove a member (B-6), and they alone create a universe (AD-connexion-6). They also read the logins and mails that accounts have left and that are still reserved, and may release one (AD-connexion-10). It never gives them a description or a sheet of those universes. The other instance tools (settings, systems, assistant, API tokens, image engine, sounds, agentic library) have their own rights, described by their subsystem; the agentic library and the sound purge also write inside universes.

## Permission rules, one sentence each

1. Content permissions come from **membership**, never from Authelia (AD-9). Authelia provides one thing: the instance admin role (the `parents` group), which reads universe names and members, writes the members table of universes they do not belong to, creates universes (AD-connexion-6), and runs the instance tools (among them settings, the GMs of the systems, the assistant's token).
2. The **GM** reads and writes everything in their universe (AD-18); a **player** follows each section's toggles (AD-19).
3. What an account cannot read **does not exist** for it: absent from lists, searches, maps and links, and its address returns 404 (AD-22).
4. A **file** is served only by the route that rechecks these permissions (AD-7, AD-36); in a sheet it is shown only if its container **and** the file are readable (AD-111, `../mediatheque.md`).
5. The **agent** has exactly the permissions of the person speaking to it (AD-2, AD-26).
6. A **GM block** exists only for a GM outside player mode: neither on the sheet, nor in the index a non-GM queries, nor in an incoming link, nor in an image (AD-98).
7. A **link** or an incoming link is read under both guards of a relation: the section that carries it and the sheet it targets; otherwise only the author's text remains (AD-97, AD-100).
8. An **API token** acts with the lesser of its own access and its account's current role, on the token APIs alone (AD-103, AD-144).
9. A sheet has **no visibility of its own**: « visible des joueurs » is derived at each read from its sections, given to the GM outside player mode only, never stored and never settable (B-57).
10. A GM's **player mode** can only restrict: it reads as a player who authored no section (AD-39).
11. A **nature** gives a relation a meaning in both directions and nothing else; the audience stays the section's.
12. An **adventure** is a sheet: the rules above apply to it without exception; its status is read by whoever reads the sheet and written by the GM alone.

## Schema evolution

The schema is the numbered SQL migrations of `src/db/migrations/`, applied at startup by `src/db/db.ts` (AD-14; `npm run build` copies them to `dist/`). A migration takes the next number when its slice merges (AD-51); the two dumps of the stub world, `src/bouchon/depart.vidage.txt` and `depart-illustre.vidage.txt`, list every migration and take its line with it. A migration whose first line is `-- migrate: sans-cles-etrangeres` runs with foreign keys off and a `foreign_key_check` before commit. No SQL runs outside `src/services/` and `src/db/` (AD-2). Conventions: names in French snake case in the database, camelCase in the API; dates as text; a versioned JSON payload for a sheet type's data (`../fiches.md`); a key drawn by `services/cles.ts` only.
