# Fiches — Keys and history

The readable keys of sheets, sections and universes and the addresses built on them (`services/cles.ts`), the date of last change and the write history with its restoration (`services/historique.ts`, E-24), and the contract every targeted write of the import API follows.

## Needs

- **B-93** — The **date of last change** of a sheet moves on every write to anything the sheet's read returns (header, sections, relations, aliases, labels, parent, illustration), whoever writes; a false alarm is allowed (a waiting link that resolves), a missed change is not. *(P-22, P-24)*
- **B-99** — Every sheet has a **readable key** `type:name`, unique in the universe. An imported sheet keeps its origin key; a sheet born in Kanevas receives one at creation from its type and title (« Ormévane », a place → `lieu:ormevane`; taken → `lieu:ormevane-2`); renaming it or changing its type does not change the key. The GM sees it on E-9 and changes it, warned that what cites it will stop finding it by that key; a former key keeps leading to the sheet (an import or a read by a former key reaches the same sheet, never a duplicate). A key holds at least one letter (digits alone would read as an id). The key the GM types is lowercase letters, digits, `-`, `_` and at most one `:`, 2 to 200 characters (`compte_rendu:seance-3` is one); an imported key keeps the import's form, 1 to 200 characters. *(P-24, P-26)*
- **B-100** — Every universe has a **readable identifier** (`eneria`), unique on the instance, set at creation from its name and changed by its GM on E-14 (lowercase letters, digits, dashes, 2 to 40, at least one letter; a name without a letter gives `univers-<id>`); a former one keeps leading to it. *(P-24, P-26)*
- **B-101** — Addresses use them: a sheet is `/univers/eneria/lieu/nyx` (its key's two parts; a key without that form, or whose first part is not a sheet type of the product, is `/univers/eneria/fiche/<key>`, so no key ever takes a page's address); the API and the MCP accept the key; a numeric address or id still leads to the same sheet. *(P-24)*
- **B-102** — Kanevas keeps the **history of every write to a sheet** — header field, section created, rewritten or deleted, relation added, modified or removed, attached file, sheet created or deleted: the date, what changed, the fingerprint after, the account, the token or « assistant » or « import » (with its batch). The line is kept 90 days, the previous value (a text included) 30 days. A GM reads it on the sheet (E-9) and for the whole universe (E-24), filtered by contributor (an account or one of its tokens), by sheet, by action or by period; a token reads it through the API and the MCP; a player does not. *(P-26)*
- **B-103** — Within 30 days a GM **restores** a previous value of a section or a header field from the history; restoring is a write and is itself in the history. It covers a section (rewritten or deleted) and the header (title, type, sub-type, parent, aliases and labels as a whole); a line « section créée » has no previous value and no button. It writes over the value the GM sees next to it: if the section or the field changed since he opened the line, it is refused and he reloads. *(P-26)*
- **B-104** — Every **section** has a key too, unique in its sheet: an imported one keeps its origin key; one born in Kanevas receives one at creation from its title (« Histoire » → `histoire`), stable across renames. The import and the MCP address any section by it; a section managed by a tool stays refused. *(P-24)*

## Journeys

### P-26 — See who changed what, and undo a mistake (Antor, GM, the day after)

1. On « Historique » of Éneria (E-24), Antor filters on the token « Agent Éneria »: twelve lines the previous evening, one of them « Section Histoire de Sevrak réécrite ».
2. He opens it, compares with the previous value and restores it; the history now carries his restoration. A sheet deleted by mistake two weeks ago: he reads its sections in the history and copies back what he needs.
3. He changes the key `lieu:ormevane-2` to `lieu:ormevane-la-noire` on E-9 and the universe's identifier `eneria-v2` back to `eneria` on E-14; the former addresses still open the sheet.

## Screens

Mockups: `e24-historique`, `e09-fiche` and `e14-parametres` (state « clé »). This page takes precedence over the mockups.

### E-9 — the key block and « Historique »

For the GM outside Player mode only, under the title: the key `lieu:nyx` in monospace, « Copier » and « Modifier la clé… ». A player, or the GM in Player mode, sees no block and the sheet's body carries no `cle` for them (the key is not a secret, though: it is the readable address that any reader of the sheet may type, share or be redirected to). The field « Clé de la fiche » opens inline with the warning « Les liens et outils qui citent lieu:nyx ne la retrouveront plus par cette clé ; l'ancienne clé continuera de mener ici. », « Enregistrer » and « Annuler ». Errors under the field: `cle_prise` (409) « Cette clé existe déjà dans l'univers. »; `invalide` with `champ: cle` « Lettres minuscules, chiffres, - et _, un « : » au plus, avec au moins une lettre. ». On success the new address takes the old one's place, « Enregistré. » shows, and the former address still opens the sheet. A key is typed with the sheet's type word: `personnage:maitre-aldric`. The « ⋯ » menu holds « Historique » (icon `history`, absent for a player and in Player mode), which opens E-24 filtered on the sheet (`?fiche=<id>`).

| State | Behaviour |
|---|---|
| reading | the key and two buttons |
| editing | the field prefilled and focused, the warning visible, « Enregistrer » inactive while unchanged |
| refused | the message under the field, the field keeps the typed value and the focus |
| saving | the button inactive, the field read-only |
| connection lost | the bar's banner; the buttons inactive; the typed value kept |
| role lost meanwhile | « Vous ne pouvez plus modifier cette fiche. », the block disappears |
| loading | no block until the sheet is loaded |
| long key | up to 200 characters: the key wraps (`overflow-wrap: anywhere`), the buttons stay under it |
| server error | « Impossible d'enregistrer la clé. Réessayez. » under the field, value and focus kept |
| copy | « Copier » becomes « Copiée. » for two seconds; if the clipboard is denied the label stays and the toast « Impossible de copier. Sélectionnez la clé à la main. » shows |

### E-14 — the identifier

A field « Identifiant » in the first panel, saved by the same button as the name and the description (« Enregistrer » is inactive while the three are unchanged; an unchanged identifier is not sent). Help text: « Il sert d'adresse : /univers/<identifiant>. L'ancien identifiant continue de mener à l'univers. ». Refused if taken on the instance: « Cet identifiant est déjà pris. »; out of form: « Lettres minuscules, chiffres et tirets, 2 à 40, avec au moins une lettre. » (a refused identifier saves nothing, the name too stays unsaved, typed values kept). Server error: « Impossible d'enregistrer les paramètres. Réessayez. »; role lost: « Vous ne pouvez plus modifier ces paramètres. »; success: toast « Enregistré. » and the address becomes `/univers/<new>/parametres`. A player gets « Page introuvable. », and so does an instance admin who is not a GM of the universe. There is no « Copier » and no « no key » state. A key or identifier that is a former one of **another** target is refused (`cle_prise`); the owner may take its own former key back, and the former row is removed.

### Addresses

The router is not edited: the sheet screen answers `/univers/:id/fiche/:fid` and the readable forms, reading `:id` and `:fid` as references (id or key, never converted by the browser). It calls `GET /api/univers/:ref` and `GET /api/univers/:ref/fiches/:ref2`, whose answers carry the numeric `id`, the `cle` and the universe's `cle`. When the reference used is numeric, or a former key, the screen replaces the address (`history.replace`) by `/univers/<u.cle>/<a>/<b>` (key `a:b`, `a` a registered type) or `/univers/<u.cle>/fiche/<key>`; a server-side request for a numeric address answers 302 to the readable address; a numeric address the reader cannot follow (non-member, unreadable sheet, unknown id) answers 404 with the application, which draws « Page introuvable. » in its frame (P-48). The list of a universe's page names (`fiches`, `fiche`, `membres`, `parametres`, `cartes`, `mediatheque`, `recherche`, `comptes-rendus`, `acces-api`, …) is closed and checked against the type registry at start-up (a type slug equal to a page name is refused). An unknown key or identifier, or a sheet the reader cannot read: « Page introuvable. », the same for both, no trace of the key. A former key now held by another sheet opens that sheet. The sidebar, the universe selector, « Mes univers » and the breadcrumbs build their links from `cle` when the list answers carry it. Léa, a player, who opens a shared `/univers/eneria/lieu/nyx` reads the sheet she may read and gets « Page introuvable. » for a GM-only one.

### E-24 — Historique de l'univers (GM)

Address `/univers/eneria/historique`; the menu line « Historique » (right column of the universe menu, `menu.ts`), GM only. Lines from the newest: date, contributor (an account, and « via <jeton> », « assistant » or « import · lot <n> »), the sheet (a link; a deleted one in plain text with « supprimée »), what changed. Filters: contributor (an account or one of its tokens), sheet (a picker in a window, with « Toutes les fiches » when the page is filtered), action, period. 100 lines at a time, then « Charger la suite ».

*What a line says.* `Section « <titre> » réécrite | créée | supprimée`, `Titre changé`, `Type changé`, `Fiche déplacée`, `Alias ajouté | retiré`, `Étiquette ajoutée | retirée`, `Fichier joint | retiré` (on the section's sheet), `Relation vers <cle> ajoutée | modifiée | retirée`, `Fiche créée | supprimée`.

*Detail.* A line under 30 days opens a detail on the same address (`?ligne=<id>`, « ← Retour à la liste »): the previous value next to the current one (a section's text is its source Markdown, as the GM sees it, in plain text), and « Restaurer cette version » (primary button, `rotate-ccw`) for a section (a deleted one included) or a header field; it opens a confirmation (focus on « Annuler »); on success the toast « Version restaurée » and the list reloaded with the new line on top. A relation, a line « section créée », a deleted sheet and an attached file show the previous value, if any, without the button; for a deleted sheet its sections are readable as they were. Over 30 days the detail says « Valeur précédente non conservée (plus de 30 jours). »; over 90 days the line is gone.

| State | What is seen |
|---|---|
| empty | « Aucune modification dans cette période. » |
| loading | skeleton lines |
| error | « Impossible de charger l'historique. » with « Réessayer » |
| refusal on restore | changed or deleted since the detail opened: « La fiche a changé depuis l'affichage. » with « Recharger »; a deleted section whose key was taken since: « Une autre section porte maintenant cette clé. » (the alert sits above the button, the filters stay) |
| role | a GM outside Player mode only; a player, or a GM in Player mode, has no item and the address answers « Page introuvable. »; no count of lines (a line could reveal that a GM block exists) |

## Data

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `fiches.cle`, `sections.cle`, `univers.cle` | the readable key | `fiches.cle` unique per universe, `sections.cle` unique per sheet, `univers.cle` unique on the instance; never null; at least one letter |
| `cles_anciennes` | `univers_id`, `cle` (1 to 200), `fiche_id` | primary key `(univers_id, cle)`; foreign keys ON DELETE CASCADE; index per sheet; the former keys of a sheet |
| `univers_cles_anciennes` | `cle`, `univers_id` | primary key `cle`; → `univers` ON DELETE CASCADE |
| `contexte_ecriture` | `id` (always 1), `compte_id`, `jeton_id`, `origine`, `lot_id` | one row, filled by the service layer at the start of each write transaction and cleared at its commit; `origine` in `ecran`, `assistant`, `import`, `mcp`, `outil`, `inconnu`, `systeme` |
| `historique` | `id`, `univers_id`, `fiche_id`, `fiche_cle`, `fiche_titre`, `objet` (`entete`, `section`, `relation`, `fiche`), `objet_cle`, `action` (`creee`, `modifiee`, `supprimee`), `empreinte_apres`, `compte_id`, `jeton_id`, `origine`, `lot_id`, `cree_le`, `valeur_avant` (JSON) | indexes `(univers_id, id DESC)`, `(fiche_id, id DESC)` and `cree_le`; written by triggers; `empreinte_apres` is filled by `avecContexte` before the commit (SHA-256 is not SQL) |

Fingerprints are computed, never stored (the fingerprint of a header, a section, a relation, a sheet, a file). `fiches.modifie_le` is set by the triggers on `fiches`, `sections`, `relations`, `fiche_alias`, `fiche_etiquettes` and `fichiers_sections`.

Routes (`/api/univers/:id/…`, guarded scope, GM outside Player mode; the import scope has `GET /historique` for a token that reads content):

| Route | Role |
|---|---|
| `GET /historique` (filters `contributeur`, `fiche`, `action`, period; `?curseur`) | the lines, 100 per page |
| `GET /historique/contributeurs` | the contributors offered by the filter |
| `GET /historique/:hid` | the detail, with `valeur_avant` for a line under 30 days |
| `POST /historique/:hid/restaurer` | restores; the request carries what the detail showed (a section's `version`, or the header fingerprint) |
| `PATCH /fiches/:fid` `{cle}`, `PATCH /univers/:id` `{cle}` | change a sheet's or a universe's key (`cle_prise` 409, `invalide` with `champ: cle` 400) |

### The write contract of the import API

The targeted writes of `routes/import.ts` (`PUT`, `PATCH`, `DELETE` of sheets, sections, relations and files) answer alike.

- **Order of refusals**, always: token guard → body validation (`ErreurService.champ`, 400 `invalide`, before any transaction) → transaction opened → object resolved (unknown: 404, or the `DELETE` rule) → precondition (`If-Match` / `If-None-Match`, 412 `empreinte_perimee`, read inside the transaction) → write through the existing services → counters. A 412 writes nothing, not even `modifie_le`.
- **`If-Match`** names the fingerprint of the object addressed (the sheet's header for `PATCH /fiches/:cle`, the sheet for `PUT`, a section for a section route, a relation, a file). A header that is not a quoted fingerprint, or `*` alone with `If-Match`, is a 400 `invalide` with `champ: if_match`. `If-None-Match: *` is accepted on the two `PUT`s that create (sheet, file) and nowhere else (400 `champ: if_none_match`); on an existing object (by key or by a former key) it is a 412. Both together are a 400. With neither header the write applies.
- **Every write answers the new fingerprints** of what it wrote: `empreinte` (the object addressed), `empreinteEnTete` (the sheet's header, on the two sheet routes), `empreinteFiche` (on the section and relation routes). A write that changes nothing answers `inchangee` with the same fingerprints and moves nothing: no `modifie_le`, no history line.
- **Lot counting.** `PATCH` of a header and `PUT`/`DELETE` of a section count under `fiches` (`mises_a_jour` or `inchangees`; a 400, 404 or 412 under `refusees` with the sheet's key and the reason); relations count under `relations`; files under `fichiers`. A request without `?lot=` counts nothing and leaves no trace.
- **Unknown objects.** `PATCH /fiches/:cle`, a section route of an unknown sheet, or `PATCH /relations/:rid` of an unknown or foreign relation are 404; `DELETE` of a sheet, a section key that the addressed sheet does not hold, or a relation answers 204 (idempotent). A `PUT` of a section creates it on the addressed sheet only; a section never creates its sheet.
- **`PATCH /fiches/:cle`** takes the header fields that are not content: `titre`, `type`, `sousType`, `pj`, `parent`, `alias`, `etiquettes`, `illustration`, `creeLe`, `statut`, `disparu` and the charge fields of the type. An unknown field is a 400 `champ_inconnu` with `champ`, never ignored. `alias` and `etiquettes` replace the whole list when sent; `parent: null` lifts to the root; a value equal to the current one is `inchangee`.
- **`PUT /fiches/:cle/sections/:scle`** takes `{titre, contenu, joueursLisent, joueursEcrivent, fichiers?, position?}`; it creates the section when the key is new on that sheet, else rewrites it; writes go through `insererSection` / `poserContenu`; `fichiers` absent leaves the joins, `[]` removes them; a tool-managed section is refused 403 `refuse` with `code: section_geree`. `DELETE` removes the section, its relations and joins; the files stay in the media library.
- **Relations.** `PATCH /relations/:rid` takes `{nature?, qualificatif?}` (at least one); both guards hold.
- **Full `PUT /fiches/:cle`** writes every field and every section it carries and removes nothing by omission; an unknown or cyclic `parent` leaves the parent as it is and warns (on `PATCH` it is a 400 `parent_inconnu`). The sheet is reached by its key or a former key, never duplicated.
- **Replay.** A body whose every field equals what Kanevas holds answers `inchangee`, writes nothing and leaves `modifie_le` and every `version` alone; the comparison is with the current rows, after resolving known keys.

## Invariants

- **One place for keys.** `services/cles.ts` is the only place that draws, changes and resolves keys, and the only reader and writer of `cles_anciennes` and `univers_cles_anciennes`. A creation stores the key drawn there, the import the key it carries; nothing else writes `univers.cle`, `fiches.cle` or `sections.cle`. The creation of a sheet, section or universe draws its key through `tirerCle*`; `insererSection` never receives a key from a caller and only `creerFiche` receives the import's (the import sets a section's key afterwards by an `UPDATE`). A key is changed only by `changerCleFiche` / `changerCleUnivers` (the former one keeps resolving) and resolved by `resoudreFiche` / `resoudreUnivers` (digits only = an id). The pure shapes are in `cles-forme.ts`, whose SQL twins `openDb` registers for the migration.
- **A key is stable.** Never derived again after creation; a rename or a type change leaves it; an import whose key is that of a sheet born in Kanevas updates it.
- **Dates and history by triggers** (AD-147). Triggers on `fiches`, `sections`, `relations`, `fiche_alias`, `fiche_etiquettes` and `fichiers_sections` set `modifie_le` and write the `historique` line from `contexte_ecriture`; `fiches.modifie_le` is never written by hand. Every write service runs inside `ecrire(db, compteId, fn)` (`services/historique.ts`; `ecrireSysteme` for a link resolution or a cache rewrite, which writes no line; `avecContexte` is their low level). A new writer of those tables is added to `ECRIVAINS` in `src/services/inventaire-ecritures.test.ts`, or it files under « inconnu » — a visible defect, never a missing line.
- **Restoring is a service write** with origin `ecran`; a stale request is a 409 `historique_perime`; a deleted section is recreated under its key at the end of the sheet (409 `cle_prise` if a section took it); a line whose `valeur_avant` is purged is a 409 `valeur_expiree`. Purge: daily at start-up and every 24 h.
- **No count of history lines** for a reader who is not a GM.

## Decisions

- **AD-146 — Readable keys and addresses.** A sheet's key is `type:name` (name: lowercase, no accents, dashes, from the title), generated at creation when none is given, unique per universe, never derived again; the GM changes it, the former one is kept in `cles_anciennes`. A universe's key likewise, unique on the instance. Address: `/univers/<universe key>/<a>/<b>` for a key `a:b` whose `a` is a sheet type of the registry, else `/univers/<u>/fiche/<key>`. Every key holds at least one letter: an import key without one is a 400 `invalide` (`champ: cle`); a taken key is a 409 `cle_prise`. An import or read by a former key reaches the sheet it leads to; a creation that must not reach an existing sheet sends `If-None-Match: *`. Numeric ids stay accepted and lead (302 on the screens) to the readable address. Rejected: a slug apart from the import key (three identifiers per sheet); keys re-derived on rename (not stable).
- **AD-147 — Change date and history by triggers.** The triggers above set the date and insert the line; `origine` is `ecran`, `assistant`, `import`, `mcp`, `outil` or `inconnu`; a link resolution or cache rewrite runs with origin `systeme` and writes no line; `valeur_avant` is the previous columns as JSON, a section deletion keeps its last content, a sheet deletion keeps its sections; the line is kept 90 days, the previous value 30. Restoring covers a section and the header (title, type, sub-type, parent, aliases and labels as sets; a relation line and a « section créée » line are not restorable). Rejected: history written by each service (one forgotten path lies); the full text kept 90 days (storage).
- **AD-ecriture-1 — The write contract.** The order of refusals, the preconditions, the answered fingerprints, the counting and the unknown-object rules above, written once so every route answers alike. Prevents five routes with five ways of refusing a stale write.
