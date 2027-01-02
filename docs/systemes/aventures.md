# Aventures

Campaigns and scenarios as `aventure` sheets, preparation tasks and session reports (`services/preparation.ts`, `services/comptes_rendus.ts`, `routes/suivi.ts`), the sheet blocks « Préparation » and « Comptes-rendus », E-13 and the adventure blocks of E-3.

An adventure — a campaign, a scenario, a one-shot — is a sheet of type `aventure` (AD-122): it has sections with their audience, links, relations, files, illustration, search and the tree. A scenario belongs to its campaign by `parent_id`; a one-shot stands at the root. Around the sheet, three things are specific: a play status (a charge of the sheet, AD-123), a list of preparation tasks (GM only, AD-46) and the session reports that name the adventure (AD-61).

## Pages

| Page | Covers |
|---|---|
| [`aventures/scenarios.md`](aventures/scenarios.md) | The type and its status, E-8 « Aventures », the adventure's sheet E-9 and its blocks « Préparation » and « Comptes-rendus », the import and the assistant, P-3 |
| [`aventures/suivi.md`](aventures/suivi.md) | Session reports (E-13), the E-3 blocks, the original date, the adventure of a report and its change (`kanevas-cr-aventure`), P-4 |
| [`aventures/recipes.md`](aventures/recipes.md) | Hand-run recipe in stub mode: campaign, scenario, preparation tasks, session reports |

## Needs

- **B-15** — retired. A GM creates campaigns and changes their status. Covered by B-58 and B-59.
- **B-16** — retired. A GM creates a campaign's scenarios and writes them. Covered by B-58: a scenario is a sheet whose sections are born closed to the players, and the GM may open one (a handout).
- **B-17** — retired. A GM keeps a campaign's preparation list in five categories. Covered by B-60, with the same five categories.
- **B-18** — A player sees the adventures the GM opened to the table, with their status (B-59), in the « Aventures » list (E-8) and in the « Campagnes en cours » block of E-3. The GM decides which: a player sees an adventure when at least one of its sections is open to the players, typically « Présentation » when the campaign starts. Nothing is open at creation: an adventure in preparation stays the GM's. *(P-4, P-6)*
- **B-58** — An adventure is a sheet of type « Aventure »: sections with their audience, links from and to any sheet, relations, files and illustration, search and the tree. The sub-type is free (B-52); the product proposes « Campagne » and « Scénario ». The GM creates an adventure from the type's list (E-8, where the tree is the default view) and reads and writes it in E-9 like any sheet; deleting, renaming and changing the type follow the sheets' rules. *(P-3)*
- **B-59** — Every adventure carries a play status: « En préparation » (at birth), « Prête », « En cours », « Terminée ». The GM changes it in place from the header of E-9 and from the menu of its card or tree line in E-8; a change touches no other adventure. The status shows as a badge on the card, the tree line, the header and the results of E-17; every reader filters the list by status; a player sees the status of the adventures he sees. *(P-3, P-4, P-6)*
- **B-60** — The preparation list (five categories, tick and untick, GM only) and the session reports of an adventure live on its sheet (E-9) as blocks of the sheet, above its sections. « Nouveau compte-rendu » stands in the reports block, for any member, and the report names that adventure (B-19). The blocks of E-3 read the adventures « En cours »: « Campagnes en cours », « Derniers comptes-rendus », « Préparation ». *(P-3, P-4)*
- **B-61** — The import API pushes an adventure through the sheets route (`type: aventure`, `sousType`, `parent` by origin key, `statut`, sections); a report names its adventure by its origin key. *(P-10)*
- **B-62** — The GM's assistant creates a sheet of any activated type — title, sub-type, parent — and so an adventure. *(P-3)*
- **B-19** — A member writes a session report from the sheet of an adventure (E-9, block « Comptes-rendus »), campaign or scenario. The report is readable by the whole table and editable by its author; the GM reads and writes every report. Several reports can coexist for the same session. *(P-4)*
- **B-20** — A universe's session reports are read together, from newest creation to oldest in E-13; editing a report does not move it up. *(P-4, P-6)*
- **B-cr-aventure-1**, **B-cr-aventure-2**, **B-cr-aventure-3** and **B-cr-aventure-4** — the adventure of a report is changed by the GM, written by the import, given by the export, and listed with the scenarios' reports: see [`aventures/suivi.md`](aventures/suivi.md).

The numbers B-58 to B-62 and AD-122 to AD-127 also name needs and decisions of the tools (`docs/systemes/outils.md`); the adventures' own are the ones above and in `Decisions`.

## Journeys

- **P-3 — Prepare Saturday's session** (GM): overview E-3, then the « Aventures » tree, the campaign's sheet and its « Préparation » block. See [`aventures/scenarios.md`](aventures/scenarios.md).
- **P-4 — Write the session report** (player or GM): « Nouveau compte-rendu » in the adventure's sheet, later edits, the list E-13. See [`aventures/suivi.md`](aventures/suivi.md).

## Screens

- **E-3 blocks** « Campagnes en cours », « Derniers comptes-rendus », « Préparation »: [`aventures/suivi.md`](aventures/suivi.md).
- **E-6** (Campagne) and **E-7** (Scénario) — retired: the screens are merged into E-8 and E-9, where an adventure is read like any sheet. Their addresses answer « Page introuvable. ». The « Campagnes » sidebar entry gives way to « Aventures ».
- **E-8** (the « Aventures » list) and **E-9** (the adventure's sheet): [`aventures/scenarios.md`](aventures/scenarios.md). The assistant block of **E-12** and the search results of **E-17** for adventures are described there too.
- **E-13** (Session reports): [`aventures/suivi.md`](aventures/suivi.md). E-5 carries an assistant-token panel owned by the assistant's page.

## Data

- An adventure is a row of `fiches` with `type = 'aventure'`; `fiches.charge = {v: 1, statut}` with `statut` among `en_preparation`, `prete`, `en_cours`, `terminee` (default `en_preparation`). The base checks valid JSON only; the schema is the application's (`types-fiche.ts`, AD-123). The status filter reads `json_extract(charge, '$.statut')` with no index: a universe counts tens of adventures.
- `taches_preparation` — `id`, `fiche_id` (the adventure sheet, `ON DELETE CASCADE`), `categorie` (`monstres`, `pnj`, `cartes`, `deroulements`, `autre`), `libelle` (1 to 200 characters), `faite`, `faite_le` (date of the last check, empty if unchecked), `cree_le`. A `CHECK` ties `faite` to `faite_le`; index `(fiche_id, faite)`. A task is never deleted.
- A session report is a sheet of type `compte_rendu` with the charge `{v: 1, campagne_id}`, the id of an adventure sheet. It is not a foreign key (the charge is JSON): the deletion of the adventure leaves it dangling on purpose.
- Migration 0017 converted the former tables (AD-127); they do not exist.

## Invariants

- An adventure is a sheet: the sheets' rules apply to it without exception (audience by section, deletion, type change, search, links, relations, files, illustration). Every adventure's sections are born closed to the players.
- The status is written only by `PATCH …/fiches/:fid {statut}`, GM outside player mode, whole, with no version; read by whoever reads the sheet.
- Preparation tasks take an adventure sheet id and **no universe id**: the GM guard is evaluated on the adventure's own universe (`exigerMJDeAventure`, AD-47). A player, a foreign GM, an unknown id and a sheet that is not an adventure all get `introuvable`; the routes (`/fiches/:fid/taches`) also check that the path's universe is the adventure's. A universe id is never added to the service.
- `creerCompteRendu` is the only creation of a sheet by a non-GM (AD-61). It names an adventure the caller reads (`aventureLue`, `droits.ts`).
- A report's adventure leaves the API only for a reader of it (`campagneId`, `campagneNom`, `campagneDuCompteRendu`); `campagneSupprimee` is sent only to a GM, when the id matches no sheet. A closed and a deleted adventure are the same silence for anyone else, `charge.campagne_id` included.
- A report's adventure after creation is written only by `changerAventureDuCompteRendu` (AD-cr-aventure-1).
- A sheet's title is written only by `renommerFiche`; sheets and universes are deleted only by `supprimerFiche` and `supprimerUnivers` (AD-119). The bilan of an adventure adds `taches`, `scenarios` and `comptesRendus`; a report is deleted as a sheet.
- Several adventures of one universe may be « En cours » together (AD-60).
- Routes (all in the guarded scope, thin over `services/`, AD-2):

| Route | Answer |
|---|---|
| `GET\|POST /api/univers/:id/fiches/:fid/taches` | list and add `{categorie, libelle}` for an adventure; GM of the adventure's universe only, 404 for anyone else (AD-47) |
| `PUT /api/taches/:tid` | tick `{faite}`; same guard |
| `POST /api/univers/:id/comptes-rendus` | `{campagneId, titre, texte?}`, any member who reads the adventure (AD-61, AD-33); returns the sheet, 201 |
| `GET /api/univers/:id/comptes-rendus` | readable reports, newest first, 100 per page with a cursor (`?curseur`); `?campagne=<adventure sheet id>` returns the reports of the adventure and of its descendant scenarios (AD-cr-aventure-3); `?mode=joueur` |
| `PATCH /api/univers/:id/fiches/:fid` | `{statut}` (adventures) and `{campagne}` (reports); see `docs/systemes/fiches.md` for the other keys |
| `GET /api/univers/:id/fiches` | `?type=aventure`, `?statut=` with `type=aventure` |

## Decisions

| ID | Decision | ADR | Status |
|---|---|---|---|
| AD-29 | **Campaigns and scenarios live in their own tables** | `../adr/ad-29-campaigns-and-scenarios.md` | superseded by AD-122 |
| AD-30 | **The campaign list never carries scenarios** | `../adr/ad-30-the-campaign-list-never-carries-scenarios.md` | retired |
| AD-31 | **Creating a campaign or scenario through the GM agent** | `../adr/ad-31-creating-a-campaign-or-scenario-through-the.md` | superseded by AD-126 |
| AD-33 | **A session report is created through a dedicated route** | `../adr/ad-33-a-session-report-is-created-through-a.md` | in force |
| AD-34 | **A campaign's report list rechecks each report** | `../adr/ad-34-a-campaign-s-report-list-rechecks-each.md` | in force |
| AD-46 | **Preparation tasks** | `../adr/ad-46-preparation-tasks.md` | in force |
| AD-47 | **The tasks' GM guard is evaluated on the adventure's universe** | `../adr/ad-47-tasks-gm-guard-evaluated-on-the-campaign.md` | in force |
| AD-60 | **Several campaigns may be « En cours »** | `../adr/ad-60-several-campaigns-in-the-same-universe-may.md` | in force |
| AD-61 | **Creating a session report** | `../adr/ad-61-creating-a-session-report.md` | in force |
| AD-62 | **Concurrent scenario writes** | `../adr/ad-62-concurrent-scenario-writes.md` | retired |
| AD-107 | **The original date** | `../adr/ad-107-the-original-date.md` | in force |
| AD-122 | **An adventure is a sheet** | `../adr/ad-122-an-adventure-is-a-sheet.md` | in force |
| AD-123 | **The play status is a charge of the sheet** | `../adr/ad-123-the-play-status-is-a-charge-of.md` | in force |
| AD-124 | **Blocks of the sheet, by type** | `../adr/ad-124-blocks-of-the-sheet-by-type.md` | in force |
| AD-126 | **The assistant creates a sheet, not a campaign** | `../adr/ad-126-the-assistant-creates-a-sheet-not-a.md` | in force |
| AD-127 | **One migration converts the follow-up, then drops its tables** | `../adr/ad-127-one-migration-converts-the-suivi-then-drops.md` | in force |
| AD-cr-aventure-1 | **One writer for a report's adventure** | `../adr/ad-cr-aventure-1-one-writer-for-a-report-s-adventure.md` | in force |
| AD-cr-aventure-2 | **The import compares and writes the adventure** | `../adr/ad-cr-aventure-2-the-import-compares-and-writes-the-adventure.md` | in force |
| AD-cr-aventure-3 | **The adventure's page widens the reports filter** | `../adr/ad-cr-aventure-3-the-page-of-an-adventure-widens-the.md` | in force |
| AD-cr-aventure-4 | **No move across universes, no agent tool** | `../adr/ad-cr-aventure-4-no-move-to-another-universe-no-assistant.md` | in force |
| AD-cr-aventure-5 | **Contract of the route and of the picker** | `../adr/ad-cr-aventure-5-contract-of-the-route-and-of-the.md` | in force |

The import of adventures (AD-125) is described by the API page (`docs/systemes/api.md`).
