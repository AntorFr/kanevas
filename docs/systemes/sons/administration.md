# Administration of sounds: E-37, E-38, the token level and the file limit

What the instance admin does on sounds: the generic tags (E-37), the purge (E-38), the one file size limit, and the token level « Administrateur ». Needs B-125, B-134, B-135 and B-140 are in [`../sons.md`](../sons.md).

## P-35 — The admin keeps tags and purges (instance admin)

Élodie runs the instance and has just seen three universes deleted; the strong moment is step 3, the confirmation that names what leaves.

1. The admin opens « Administration » (E-5), reaches « Tags de sons » (E-37). She adds « Ambiance » as a category and « Taverne » as a value; she renames « Épique » to « Héroïque » (the sounds keep it, the filters show the new name).
2. She removes « Taverne »: the dialog says « 14 sons la portent »; she confirms; those sounds lose that tag and nothing else. *Failure*: the count moved between the dialog and the click (the dialog asks again); the name is taken; the value was removed by another session.
3. In « Purge des sons » (E-38) she reads the sounds in no library and the unused files with their size; she ticks two sounds and one file (every box starts unticked), reads the confirmation (the sections that will show a missing sound), erases. *Failure*: bytes shared with a sound that stays free nothing and the line says so; one erasure fails (« 2 effacés, 1 n'a pas pu l'être. », the line stays ticked); a line was erased meanwhile (« 1 déjà effacé »); nothing is orphan (« Aucun son à purger »).
4. In « Limites » (E-5) she sets the one size limit shared by every file of the instance (B-135). *Failure*: an empty or out-of-range value is refused (« Entre 1 et 500 Mo. »); the save fails (« L'action n'a pas abouti. Réessayez. », the entry kept).
5. For a script, in E-23 she chooses « Tous mes univers », then the level « Administrateur » (third segment, hers alone), creates the token and copies it (B-140). *Failure*: she unticks « Tous mes univers » (the level falls back to « Écriture » and says so); her account stops being the admin's while the form is open (« Ce niveau est réservé à l'administrateur. », the segment removed); the creation fails (the entries are kept).
6. *API/script* (P-36): with a token of level « Administrateur » the same steps through `/api/v1/instance/sons/…`: the script reads the list, then names the ids it erases; a token of another level gets 403 `niveau_insuffisant`; if the account stops being admin the token falls back to « Écriture » and the instance routes answer 403.

## Where E-37 and E-38 live

Both panels sit in E-5 under « Limites », full width, seen by the instance admin only; anyone else gets « Page introuvable. », and the instance routes answer 404 to a session that is not the admin's (AD-86). A session that lost the admin right meanwhile reads « Page introuvable. » at its next read. Both read the same service as the API (`services/sons-admin.ts`, AD-sons-6). Player mode does not exist for these panels. Under 760 px each row stacks, the mockup included (`docs/maquettes/e37-administration-sons.html`; the page prevails). The admin has no admin right on E-33 to E-36: there he is the GM or the player he is in each universe.

| Role | E-37, E-38 | E-23 third level | E-5 entries « Tags de sons » and « Purge des sons » |
|---|---|---|---|
| instance admin | yes | offered | shown |
| a GM, a system's GM, a player | « Page introuvable. » | never drawn | not drawn |

## E-37 — Tags de sons

Intro line: « Les tags génériques des sons : ceux des filtres de la bibliothèque et de la bibliothèque globale. » (the word is « tag » here, as in the panel's name; « étiquettes » stays the sheets' labels, AD-118). One block per category, in the order they were added: its name, the number of values (« 3 valeurs », « 1 valeur », « 0 valeur »), « Renommer », « Retirer »; under it the values as rows (name, « N sons » — « 0 son », « 1 son » —, « Renommer », « Retirer »). « Ajouter une valeur » at the foot of a category (a field « Nouvelle valeur » and « Ajouter »), a field « Nouvelle catégorie » and « Ajouter une catégorie » under the last block. The screen does not reorder.

**Names** are 1 to 40 characters, unique in their scope (two values of one category, two categories), compared without case. « Renommer » swaps the name for a focused field holding the current name: Enter saves, Escape or « Annuler » puts the name back; « Ce nom existe déjà. » and « Entre 1 et 40 caractères. » read under that field (and under the add fields), the entry kept. A rename shows the new name at once in every filter of E-31 and E-33 (a sound stores the value's id only).

**Removing** a value or a category opens a `Fenetre` danger that first reads `GET …/compte`: « Retirer la valeur « Épique » de la catégorie « Genre » ? 14 sons la portent ; ils la perdent, rien d'autre ne change. » (a category: « …la catégorie « Genre » et ses 6 valeurs ? 31 sons portent au moins une de ses valeurs… »; zero: « Aucun son ne la porte. »). The count is read when the dialog opens and again when « Retirer » is pressed: if it moved, the dialog shows the new count and asks again (« Le compte a changé : 15 sons. ») instead of removing. While it reads, « Comptage… » with « Retirer » inactive. Buttons: « Annuler » (focused) and « Retirer ». Removing a value deletes its `sons_tags` rows and nothing else; a sound keeps its name, file, type, own tags and Notes. After an add, a rename or a removal the list reloads with the previous rows readable and their buttons inactive.

| State | What is read | Gestures |
|---|---|---|
| loading | skeleton of two blocks | — |
| read failed | « Impossible de charger les tags. » | « Réessayer » |
| empty (every category removed) | « Aucune catégorie. Les sons n'ont pas de tags génériques. » | « Ajouter une catégorie » |
| a category with no value | « Aucune valeur. » in its block, under the header | « Ajouter une valeur » |
| name taken | « Ce nom existe déjà. » under the field, the entry kept | change it |
| name empty or over 40 | « Entre 1 et 40 caractères. » | — |
| counting (dialog) | « Comptage… », « Retirer » inactive | « Annuler » |
| count unreadable | in the dialog « Impossible de compter les sons touchés. », « Retirer » inactive | « Réessayer », « Annuler » |
| save failed | « L'action n'a pas abouti. Réessayez. » under the row, the entry kept | repeat |
| removed meanwhile | « Cette valeur n'existe plus. » (404), the list reloads | « Fermer » |
| connection lost | the banner; every button inactive, entries kept | — |
| long content | a 40-character name is cut with a tooltip; a category with more than 30 values keeps its rows scrolling in the block | — |

## E-38 — Sound purge (« Purge des sons »)

Intro line: « Ce qui n'est plus dans aucune bibliothèque. Chaque case part décochée : cochez ce que vous effacez. » A table in two groups and a box (`Case`) per line — no « Tout cocher »: the admin decides sound by sound. Columns: « Sons sans bibliothèque » (the group's name), « Type », « Libère », « Sections »; the second group « Fichiers inutilisés », « Libère ».

- *Sons sans bibliothèque*: name, type, a « Privé » pill when it is, the size its bytes would free (« 4,2 Mo », or « 0 Mo — fichier partagé avec un son conservé » when a sound that stays uses the same bytes: the line is still listed, frees nothing and says so), and, when sections carry it, « Portée par 3 sections » (« Portée par 1 section »; « — » for none) — a number, the sections are not named. No description, no Notes.
- *Fichiers inutilisés*: the size, labelled « Fichier inutilisé » (a former file after a replacement, or what a purge of the sound alone left); no name.

Every box starts **unticked**; the request names exactly the ids ticked. Under the table the summary « 2 sons et 1 fichier cochés — 9,8 Mo libérés » (« Rien de coché ») and « Effacer les sons cochés » (danger, inactive while nothing is ticked). The confirmation names what leaves: « Effacer 2 sons et 1 fichier, 9,8 Mo ? Les sons restent sous leur nom comme « son manquant » dans les 3 sections qui les portent. Un fichier effacé ne se rattrape pas. » with « Annuler » focused and « Effacer » (danger). After success the list reloads and a status line reads « 2 sons et 1 fichier effacés. »; a line that is an orphan no more by then (erased by another session, or taken back into a library) is not an error (« 1 déjà effacé »).

| State | What is read |
|---|---|
| loading | skeleton of the table |
| nothing orphan | « Aucun son à purger » |
| one group empty | the group keeps its heading and reads « Aucun son sans bibliothèque. » or « Aucun fichier inutilisé. »; the summary and the button count the other group only |
| read failed | « Impossible de charger la purge. » with « Réessayer » |
| erasing | the button « Effacement… » inactive, boxes locked |
| total failure | « L'effacement n'a pas abouti. Réessayez. » in the status line; boxes unlocked, ticks kept |
| partial failure | « 2 effacés, 1 n'a pas pu l'être. » with the lines that stay ticked |
| shared bytes | the line says « fichier partagé avec un son conservé », 0 Mo; erasing it removes the sound and keeps the file |
| connection lost | the banner; the button inactive, the ticks kept |
| long content | a long name is cut with a tooltip; more than 100 lines: the first 100 and « Charger la suite » (read by pages, never a count of the rest) |

At 390 px a line becomes a block (box and name, then type, size, sections), the group headings stay.

## E-23 — the level « Administrateur »

The form's segmented control « Niveau », shown for a « Tous mes univers » token, offers « Lecture » and « Écriture »; for the instance admin only it offers a third segment « Administrateur » (`ChoixSegmente`), with the note « Écriture sur tout ce que vous lisez, plus les tags et la purge des sons. N'ouvre aucun univers que vous ne lisez pas. » The segment is not drawn for any other account, nor for a token tied to chosen universes or to a system. The list shows the level as « Tous les univers — Administrateur ». If the account stops being the admin the token reads « Administrateur — inactif (compte non administrateur) » and acts as « Écriture »; the admin's E-5 token table shows the level the same way. Editing the accesses of an « Administrateur » token to chosen universes drops the level.

| State | What is read | Gestures |
|---|---|---|
| « Tous mes univers » unticked after « Administrateur » was chosen | the segment disappears and the level falls back to « Écriture », with « Le niveau Administrateur ne vaut que pour tous les univers. » | choose again |
| the account stops being admin while the form is open | creation refused: « Ce niveau est réservé à l'administrateur. », the segment removed, the other entries kept | pick another level |
| creation failed | « Le jeton n'a pas pu être créé. », the entries kept | repeat |

## The file size limit

The panel « Limites » of E-5 holds one field, « Taille maximale d'un fichier (Mo) », with the note « S'applique aux prochains envois de sons, de fichiers et de fonds de carte ; les fichiers déjà posés restent. » The key is `fichiers_max_mo` (1 to 500, 75 by default, « Entre 1 et 500 Mo. », a failed save « L'action n'a pas abouti. Réessayez. » under the field), read in `config` only and shared by sounds, the media library (413 `fichier_trop_lourd`) and map backgrounds (413 `fond_trop_lourd`).

## The instance routes

`/api/instance/sons/categories` and `/valeurs` (`GET`, `POST`, `PATCH /:id`, `GET /:id/compte`, `DELETE /:id`) and `/api/instance/sons/purge` (`GET` the list, `POST` the ids named), with the twins `/api/v1/instance/sons/…`, registered through `app.routesInstance` with `config: { portee: 'instance' }`; opened by the session of the instance admin or by a **token of level `administrateur`** and by no other (403 `niveau_insuffisant` for a valid token of another level; the session routes keep AD-86's gate). The categories and values are readable by any account through `GET /api/sons/tags` (`/api/v1/sons/tags` for a token).

**The level.** `administrateur` is a third value of `jetons_api.niveau_tous` (a token of that level is a `tous` token): it gives `ecriture` on everything the account reads, **plus** the instance routes; it never reaches a universe the account does not read. Only a **session** whose groups contain `parents` creates one (`refuse` otherwise). The effective right is the lesser of the token and the account's current right. The instance admin is an Authelia group of the session and a token carries no group, so « the account is still the admin » rests on `comptes.admin_vu_le`, written by `ouvrirSession` at every sign-in and read only by `estAdministrateurJeton(db, compteId, maintenant)`: true when the stamp is not null and younger than `SESSION_MAX_AGE_S`. A token of that level has `niveauEffectif` `ecriture` always; the instance routes additionally require the stamp; a session twin requires the group (AD-sons-admin-1).

**The purge.** Each line has an id of its own, `son:<id>` (an orphan sound) or `octets:<id>` (a file no sound refers to). `POST …/purge` takes `{ ids: [...] }`, 1 to 100 of them, each of those two forms, each erased in **its own transaction** (the file after the commit; a file already gone is a success), and answers `{ effaces: [...], absents: [...], echecs: [...] }`. An unknown or malformed id, an empty list, or any other key (`tout`, `all`, a filter) is `invalide` and nothing is erased (the whole request is validated before the first erasure); an id that is an orphan no more is `absents`, never erased. The list is read by pages of 100; a line says `libere` (0 when another sound that stays refers to the same file) and, for a sound, `sections`; it carries no description nor Notes. For a sound: its `sons` row goes, its `sections_sons` entries become missing sounds under its name (`son_id` null), the `sons_octets` row and the file go when nothing refers to them.

**The tags.** `services/sons-admin.ts` alone writes `sons_categories`, `sons_valeurs` and deletes `sons_tags` by value (a source-scan test fails otherwise). `GET …/:id/compte` returns `{ sons }` (distinct sounds); `DELETE` takes the count the dialog showed as `?compte=N`: a different count is `conflit` `compte_change` with the new count and nothing is removed.

**MCP.** `modifier_tags_sons` (`compter` returns the count before a removal or a rename), `lister_sons_a_purger` and `purger_sons` (ids named) exist on the MCP door only, for a token of level `administrateur`, never in the assistant ([bibliotheque.md](bibliotheque.md)).
