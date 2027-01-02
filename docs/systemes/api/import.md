# Import API and batches

Part of [API](../api.md). The contract a script uses to push a collection into a universe by origin key (AD-104), the batches that count it, and the screen E-18 « Accès par API » that reports them. Tokens are in [jetons](jetons.md); the reads, fingerprints, targeted writes and the export are in [synchro](synchro.md).

## Contract

Base: `https://kanevas.<domaine>/api/v1/univers/:u` (`:u` the universe key or id); `/api/import/v1/univers/:id` answers the same handlers. Header `Authorization: Bearer kvs_…`. JSON, camelCase names, ISO 8601 dates. An **origin key** (`:cle`) has 1 to 200 characters, without `|`, `]` or a newline, is encoded in the address and chosen freely by the script (`lieu:port-sel`, a Kanka identifier); it holds at least one letter, else 400 `invalide`, `champ: cle`. A write carries `?lot=<id>` to be counted; without a batch it succeeds and leaves no trace. Errors use the routes' format `{message, code}`: 401 `jeton_invalide` (single body), 403 `lecture_seule` for a read-only token on anything but GET and HEAD, 404 for another universe or an unknown key (except `DELETE /fiches/:cle` and `DELETE /fichiers/:cle`, 204 even if unknown), 400 `invalide` with `champ`, 413 for a body over 8 MiB, 413 `fond_trop_lourd` for a map background over the instance limit.

| Route | Role |
|---|---|
| `GET /` | the universe, the token's account (`compte: {id, username}`: `username` is the displayed name — pseudo, else login, else mail, AD-connexion-4 — never null and not stable, `id` is), `types` with their activation, `statuts` (`en_preparation`, `prete`, `en_cours`, `terminee`), `limites` (section content 100,000 characters, aliases and labels per sheet, report entries, `fichiersJointsParSection` 100, `relationsParSection` 100; keys `contenuSection`, `entreesRapport`, `aliasParFiche`, `longueurAlias`, `etiquettesParFiche`, `longueurEtiquette` and the two above); `univers` is `{id, nom}`, `types` a list of `{type, active}` |
| `POST /lots`, `GET /lots/:lid`, `POST /lots/:lid/clore` | open a batch (201 with `lotId`, what `?lot=` takes, or 200 on resumption: a token with an open batch of the same kind, content or one tool, gets that one, **whatever the universe of the address**), read it, close it (returns the report: counters, refusals, warnings) |
| `PUT /fiches/:cle` | ensure a sheet (below) |
| `DELETE /fiches/:cle` | delete the sheet; 204, even for an unknown key; carries `?lot=` |
| `POST /fiches/:cle/relations` | ensure relations (below) |
| `PUT /fichiers/:cle` | ensure a media library file (below) |
| `DELETE /fichiers/:cle` | delete a file (below) |
| `PUT /cartes/:cle` | ensure an illustrated map (below) |
| `GET /fiches`, `GET /fiches/:cle`, `GET /fiches/id/:id`, `PATCH /fiches/:cle`, `PUT`/`DELETE /fiches/:cle/sections/:scle`, `PATCH`/`DELETE /relations/:rid`, `GET /fichiers`, `GET /fichiers/:cle/contenu`, `GET /cartes`, `GET /export`, `GET /historique` | reads and targeted writes: [synchro](synchro.md) |

Suggested order, not required: batch; files; sheets, parents first (adventures are sheets); relations; close. Replaying everything is safe.

### Sheets

`PUT /fiches/:cle` takes `{type, sousType?, statut? (adventure only), titre, illustration? (image file key), pj?, campagne? (key, for a session report), parent? (key or null), alias?, etiquettes?, creeLe?, modifieLe?, sections: [{cle, titre, contenu, joueursLisent, joueursEcrivent, fichiers? (attached file keys)}]}`. `contenu` is Markdown with `[[cle:<clé>|<texte>]]`, `:::mj` … `:::` blocks, `![légende](fichier:cle:<clé>)` (image) or `[texte](fichier:cle:<clé>)` (any file). Imported sections follow the list's order, before those born in Kanevas. The sheet is reached by its key or a former key: a replay after the GM renamed the key updates the same sheet. It takes `If-Match` and `If-None-Match: *` (AD-140). The answer is `{id, etat: creee|mise_a_jour|inchangee, avertissements, empreinte, empreinteEnTete}`.

- A replay writes every field it carries and leaves what it does not name (nothing is removed by omission); a section absent from the body stays; a replay creates no duplicate; a key that is the one of a sheet born in Kanevas updates it.
- Every type of the product list is accepted, adventures included (AD-125): `statut` defaults to `en_preparation` at creation and an omitted one leaves the status alone on replay.
- A session report (`compte_rendu`) requires `campagne`, the key of an adventure of the universe (AD-121): absent or unknown is a counted 400 `invalide`, `champ: campagne`; a replay with another adventure's key moves the report (its id, relations and links stay). `creeLe` (the original date, ordering reports on E-13) acts at creation.
- A text is compared after resolving known keys, so a link or file reference still pending, then resolved, is `inchangee`. An unknown parent, or one that would make a cycle, leaves the sheet written without it, with a warning; a `[[…]]` link to an unknown key stays pending and resolves when the sheet arrives, in this batch or the next.
- A section over 100,000 characters is refused with its reason; a section managed by a tool is refused (`section_geree`).
- The sheet keeps its origin key, visible only to the GM on E-9; a sheet born in Kanevas is listed with `creee_via` other than `import`.

### Files

`PUT /fichiers/:cle` (`assurerFichier`, `services/fichiers.ts`) ensures a media library file, image or document: multipart with `nom` (1–200 characters), optional `visibilite` (`joueurs` by default, or `mj`), then `fichier`. The script sends `mj` for a file the source uses only in GM content. The visibility is `joueurs` **at creation only**: a replay without `visibilite` leaves the one Kanevas holds (B-91); an empty file is a counted 400 `invalide`, `champ: fichier`. The SHA-256 is computed while `stockage.ts` streams the upload; unchanged bytes keep their disk token. `If-Match` (the file's fingerprint) and `If-None-Match: *` are held before the upload is stored (412 `empreinte_perimee`, no byte or row moved) and again in the transaction; the answer carries `empreinte`. The size limit is the setting `fichiers_max_mo` (413 `fichier_trop_lourd`).

References (`fichier:cle:K` in a text, a section's `fichiers`, a sheet's `illustration`; at most 100 files per section, else 400 `invalide`, `champ: fichiers`): a known key is written as `fichier:<id>`; an unknown one stays as sent, waits in `fichiers_attente` and warns the batch, never a refusal. A document as `illustration` is 400 `pas_une_image`. When the file arrives, one transaction rewrites the waiting texts, sets the joins and the illustration, and deletes the waiting rows without moving `version` or `modifie_le`; a 101st join stays waiting with a warning. The GM sees « Fichier en attente d'import : « img:quais ». » on E-9 instead of the image until then (a reader never receives the key).

`DELETE /fichiers/:cle` (AD-fichiers-suppr-1, owned by the media library) deletes by the script's key, or by the numeric id of a file added on screen, with `supprimerFichierImport` calling `effacerFichier`: the same GM right and effect; a token whose account is not a GM of the universe gets 403 `refuse`; an unknown key is 204; a closed batch is 409 `lot_clos`; it counts `fichiers.supprimees`.

### Relations

`POST /fiches/:cle/relations` takes `[{section: <section key>, cible: <key>, nature?, qualificatif?}]` (`type` alone is read as `qualificatif`, with a warning) and ensures each entry through `relierSection` (uniqueness on section, target, nature, qualifier): one transaction per entry, an absent relation is not removed (AD-121). The answer is an array of `{id (on creation), section, cible, type, etat, avertissements, code?, raison?}`; states `creee`, `inchangee`, `ignoree` (unknown section or target, warning only) and `refusee`. An unknown nature, or one that does not fit the pair of types, is refused (`nature_incompatible`); `auto_relation` and `limite_relations` are counted refusals with their code in the report.

### Maps

`PUT /cartes/:cle` (`services/import-cartes.ts`, B-112, the map's own rules in the maps subsystem) ensures an illustrated map: multipart `titre`, `visible`, `fiche` (key or null), `texte`, then `fond`. `fiche` absent leaves the attachment, `null` detaches, an unknown key is a counted 400 `invalide`, `champ: fiche`; a new map may come without a background; `fond` absent leaves the background, so a script that reads the background's SHA-256 resends it only when it changed; a `forme` other than `illustree` is a 400. It is counted under `cartes`, idempotent, and guarded by the map's fingerprint alone (412).

## Batches

A batch (`lots_import`, `services/lots.ts` the only writer, `noterDansLot` the only counting door) belongs to a token and a universe and is opened by `POST /lots` (`?outil=<module>/<outil>` for a tool batch). It records `ouvert_le`, `clos_le` (null: in progress), `dernier_ecrit_le`, `compteurs`, `avertissements`, `en_attente` and `rapport`.

- `compteurs` is per nature — `fiches`, `fichiers`, `relations`, `cartes` — each `{creees, mises_a_jour, inchangees, refusees}`; `fiches` and `fichiers` add `supprimees`. A content batch adds `sons` (with `supprimees`) once it writes a sound; the row of E-18 does not show that nature. Adventures count among the sheets.
- `en_attente` counts the pending links and file references of the whole universe at closure, those of other batches included; the batch returned at closure always carries `enAttente`, and only the row of E-18 omits it at zero.
- `rapport` keeps at most 1,000 entries `{cle, objet, raison, gravite, code?}`.
- States: « En cours » (no `clos_le`), « Clos », « Abandonné » (open, with no write for more than 24 h; not stored, computed). A closed batch refuses writes (409 `lot_clos`).
- A batch of another kind than the write answers 400 `champ: lot` on a tool import. A tool file refused as a whole counts nothing. A refused content `PUT` with its batch counts one refusal and records its key and reason (« type « monstre » inconnu de Kanevas »); a write refused by its fingerprint reads « modifiée depuis la lecture ». Without a batch, a refusal leaves no trace.
- A tool batch is titled with its tool and counts by the tool's natures (« Coques : 4 créés · Armes : 7 créés, 1 refusé »); the pending and warning counts close the line as for a content batch (« 1 avertissement »).
- A batch is never opened by an invalid token (401, no batch).

## Needs

- **B-47** — A script pushes a sheet with an origin key: Kanevas creates it if the key is unknown, updates it if known, changes nothing if nothing changed (sheet, sections, relations, aliases, labels, parent, attachments, illustration, adventures); replaying creates no duplicate.
- **B-48** — retired: Kanevas keeps nothing of what an import wrote and refuses nothing as « modified in Kanevas ». A write that wants protection carries the fingerprint it read (AD-138, AD-140).
- **B-49** — A GM sees the universe's batches on E-18: when, through which token, how many objects created, updated, unchanged, refused by nature, how many links and references remain pending, and each refusal's origin key and reason.
- **B-50** — An imported sheet keeps its origin key (visible only to the GM, E-9) and may carry its original creation date, which orders session reports (E-13).

## Journey

**P-10 — Prepare then replay the Kanka collection import** (Monsieur, GM, a Saturday, Mac and browser). Antor has his Kanka collection on his Mac; his script reads it and pushes it into Kanevas. He first wants a disposable trial, then the real collection, without duplicates or leaks.

1. Home (E-1) → « Créer un univers » (E-2) « Essai Kanka » (as instance admin, AD-connexion-6); he is its GM.
2. Settings (E-14): he attaches the universe to his system, then in « Types de fiche » forces « Vaisseau » to enabled.
3. « Mes jetons d'API » (E-23): a token « Script Kanka — Mac », 30 days, the universe at « Lecture + écriture »; he copies the value shown once into the script's configuration.
4. *Outside Kanevas*, the script opens a **batch**, pushes the adventures first, then the sheets, parents first (origin key, type, title, parent, aliases, labels, Markdown sections with their `[[…]]` links and GM blocks, images, audience; session reports with their adventure key), then relations, and closes the batch. Files, images and documents go first into the **media library** (E-19), each with its visibility — `mj` for what Kanka shows only in GM content, `joueurs` otherwise — including those no sheet uses; sheets reference them.
5. E-18, panel « Lots d'import »: « Fiches : 498 créées, 3 refusées · Fichiers : 1 140 créés · Relations : 324 créées, 2 refusées · 6 liens et références en attente »; he expands the refusals: « personnage:aldric-le-gris — section « Vérité » : 112 000 caractères, 100 000 au plus ».
6. He opens a few sheets (E-8 tree, E-9, E-17) and switches to Player mode to check that no GM block appears, on sheets or in search; in « Comptes-rendus » (E-13) the 36 Kanka journals follow their original dates; the « ⋯ » menu of a sheet shows its origin key (« lieu:port-sel »). A sheet sent before its files shows the GM « Fichier en attente d'import : « img:quais ». » until the file arrives; Léa sees nothing.
7. He corrects the script (splits the overlong section in two) and runs it again: « Fiches : 3 créées · 498 inchangées · Fichiers : 1 140 inchangés » — no duplicates, and the pending count is omitted when it is zero.
8. Settings (E-14), « Supprimer l'univers »: he types « Essai Kanka » and the universe disappears from the home page.
9. He repeats 2 to 7 on the real universe. In the following days Léa writes in an imported section and Antor renames « Port-Sel » to « Port-Sel-sur-Brume »; a replay writes what the script carries, so a script that wants to keep those changes sends the fingerprint it read (AD-140), and is refused with « modifiée depuis la lecture » where the sheet moved. A file Antor opened to « Visible des joueurs » stays so when the replay omits `visibilite`.
10. He revokes the token on E-23.

*Highlight*: the second batch says « Fiches : 501 inchangées » and nothing created in any other nature — replay is safe. *Failure paths*: a token copied wrong or revoked — the script gets 401 « Jeton invalide. », nothing is written and no batch appears; an unknown parent or relation target — the sheet is written without it, with a warning; a `[[…]]` link to a still-unknown key stays pending and resolves when the sheet arrives; the network breaks midway — the batch stays « En cours » on E-18 without damage, and a replay resumes since everything written comes back « inchangé »; a zero-byte image is refused with its reason; a session report whose adventure key is unknown is refused « campagne inconnue »; deleting the universe while typing another name keeps the button inactive; a failed deletion says « L'action n'a pas abouti. Réessayez. » in the dialog and the universe is intact.

## Screen

### E-18 — Accès par API (GM)

Mockup: `docs/maquettes/e18-acces-api.html` (states `#etat-nouveau`, `#etat-jeton-montre`, `#etat-lot`, `#etat-vide`, `#etat-perdue`); it still draws a token panel that the screen does not have: the text prevails. Reached through « Univers ▸ Accès par API » (`key-round`), GM only; a Player, an account with no role, a GM in Player mode and an admin with no role get « Page introuvable. » and no sidebar item. The mockup's « Demander à Kanevas » belongs to the assistant, present on every screen.

Introduction: « Un script écrit dans cet univers avec vos droits, par l'API d'import. Ses jetons se gèrent dans « Mes jetons d'API ». » (the last words a link to E-23); the **base address** to copy, `https://kanevas.<domaine>/api/v1/univers/<clé de l'univers>` (the screen builds it from the browser's origin: `http://localhost:3001` locally) (« Copier », toast « Adresse copiée. »). Two panels, the batches and « Relier deux fiches » (the relations route with an example):

**Import batches** — the last 20 batches, newest first: opening date (a tool batch is titled with its tool), the **name** of the token that opened it (a label of the batch, whoever owns the token and whether or not it is active; nothing else of a token is shown to a GM), the state (« En cours », « Clos », « Abandonné »), and counters **per nature** in sequence separated by « · », natures without objects omitted: « Fiches : 498 créées · 3 refusées », « Fichiers : 1 140 créés », « Cartes : 17 créées », « Relations : 324 créées », then « 6 liens et références en attente » (« 1 lien ou référence en attente » for one) and « 1 avertissement ». Within a nature each form (« créée(s) », « mise(s) à jour », « inchangée(s) », « refusée(s) », and « supprimée(s) » for sheets and files) is written only if nonzero: a replay with nothing new reads « Fiches : 1 inchangée »; a zero pending or warning count is omitted. A row expands into refusals and warnings, each with the origin key, what is affected and the reason, in two groups titled with their count (« 3 refusées », « 2 avertissements »), at most 200 then « … et 37 autres »; a batch without refusals or warnings does not expand. A row with nothing to count reads « Rien d’écrit ». Warnings include « parent lieu:les-docks inconnu : fiche écrite sans parent », « fichier vide : 0 octet, refusé », « fichier « img:quais » inconnu : référence en attente ». The address and origin keys use the monospace stack.

| State | What is seen | What can be done |
|---|---|---|
| empty | « Aucun lot d'import pour l'instant. » | — |
| loading | skeleton of the panel | — |
| error | « Impossible de charger cette page. » | « Réessayer » |
| connection lost | the banner | — |
| refusal | not a GM: item absent, « Page introuvable. » | « Mes univers » |
| long content | a batch of 501 refusals: 200 then « … et 301 autres »; a long name truncated with « … » and a tooltip | — |

*Criteria.* Given Antor revokes his token on E-23, when the script calls the import API with it, it gets 401 and no batch appears. Given a closed batch with 3 refusals, when Antor expands it, he reads the 3 origin keys and their reasons. Given Léa, a player, when she opens E-18's address, she sees « Page introuvable. » and the item is absent from her sidebar.

## Rules

1. Every import write calls the services of the screens' own writes, with the token's account as actor (AD-2); no SQL in a route.
2. Every refusal that can be known before the write is raised **before** the transaction (`ErreurService.champ`, sent as `champ` with code `invalide`); with `?lot=` it counts « 1 refusée », without it it leaves no trace.
3. `PUT /fiches/:cle` composes `creerFiche`, `renommerFiche`, `changerTypeFiche` and the section services (`assurerFiche`, `services/import-fiches.ts`), plus bookkeeping updates of its own; content goes only through the services.
4. A file's visibility comes from the script at creation and is then Kanevas's.
5. The stub token is `JETON_BOUCHON` (`bouchon/depart.ts`), seeded in « Essai Kanka ».
