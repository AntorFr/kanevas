# Session reports

E-13 and the E-3 blocks, the report's sheet, the original date, the adventure of a report and its change (`kanevas-cr-aventure`), and the journey P-4. Needs and decisions are in [`../aventures.md`](../aventures.md); the adventure's sheet is in [`scenarios.md`](scenarios.md).

Vocabulary: screens spell out « compte-rendu »; « CR » is only an abbreviation in the documentation. Dates read « 22 sept. 2026 » (day, abbreviated month, year), as on E-9.

## The report

A session report is a sheet of type `compte_rendu` with the charge `{v: 1, campagne_id}`. It is created by `creerCompteRendu` in one transaction (AD-61): the sheet and **one** « Compte-rendu » section carrying the text, readable by the players. A Player creator is the section's author and reads and writes it; a GM creator leaves it with no author. The target must be an adventure sheet of the creator's universe that the creator reads; otherwise the creation fails as for an unknown adventure; nothing is written if either write fails. Reports are ordered by descending `cree_le`, then descending `id`. Editing a report does not move it (B-20).

- *The sidebar* has **Comptes-rendus** for every role between « Vue d'ensemble » and « Lore ».
- *E-9, the report's sheet*: below the title, a « Campagne : <nom> » line leads to the adventure's sheet, for a reader who can read it (registry `fiche/lignes/`). An 80-character name wraps; while loading, the line is absent; if the adventure is unreadable or fails to load, the line is absent without a message and the report stays readable; offline, an already displayed line stays clickable. The line keeps its label « Campagne » whatever the adventure's sub-type.
- *What each role sees*: a single section « Compte-rendu », readable by all members. « Modifier » is offered to its author and to the GM, not to other players; the GM sets the audience as for any section. Closing the section to players hides the report from other players, not from its author. Creation starts from the adventure's « Comptes-rendus » block.
- *Original date* (AD-107): the import may give `creeLe` for a report; it is its date and the order of E-13, never in the future and never set by the interface.

## E-13 — Session reports

All of the universe's reports **the account can read**, newest creation first. Each row: title, the name of its adventure (only for a reader who reads it, as a link to its sheet), author (the displayed name, AD-connexion-4; nothing if there is none), creation date, link to E-9. One hundred at a time, then « Charger la suite ». There is no creation here: « Nouveau compte-rendu » is in the adventure's block.

| State | What is shown | Actions |
|---|---|---|
| Empty | « Aucun compte-rendu pour l'instant. » (player: « Aucun compte-rendu à lire pour l'instant. ») | « Voir les aventures » (E-8, type « Aventure ») |
| Loading | « Chargement des comptes-rendus… » | — |
| Error | « Impossible de charger les comptes-rendus. »; a failed « Charger la suite »: « Impossible de charger la suite. » | « Réessayer » |
| Offline | the banner; the loaded list stays; « Charger la suite » disabled | open |
| Refused | a report with nothing readable is absent, never indicated; a universe without a role: « Page introuvable. » | « Mes univers » |
| Long content | over 100: « Charger la suite »; a 120-character title wraps | same |

The adventure column shows the adventure the report names, campaign or scenario, **to a reader who reads it**; otherwise the column is empty for that report and the « Campagne » line of its sheet is absent: the title of a scenario closed to the players never leaks through a report, which stays readable. A report whose adventure was deleted shows « Aventure supprimée » to a GM and an empty column to anyone else. The route's filter `?campagne=<adventure sheet id>` serves an adventure the caller reads (404 otherwise, like the sheet) and returns the reports of all its descendant scenarios, each row naming its own adventure.

*Criterion.* Given Antor closing the section of « Session 11 » to players, when Léa opens E-13, she does not see « Session 11 » and the list leaves no gap or counter.

## E-3 blocks

Three independent blocks, in this order, each with a title and an empty state; none shows a count or a name the account cannot read.

- **Campagnes en cours** (everyone): the adventures of sub-type « Campagne » with status « En cours » that the account reads, by title, each linking to its sheet with its status badge. Empty: « Aucune campagne en cours. » (GM: a « Voir les aventures » link, E-8 type « Aventure »). The number of ongoing adventures is unlimited (AD-60).
- **Derniers comptes-rendus** (everyone): the five most recently created reports the account can read, with title, adventure (if the account reads it), date and link to E-9; a « Tous les comptes-rendus » link (E-13). Empty: « Aucun compte-rendu pour l'instant. » (player: « Aucun compte-rendu à lire pour l'instant. »).
- **Préparation** (GM only — absent for a player and in player mode): for each adventure « En cours », its first five unchecked tasks (oldest first) with their category, grouped by adventure, and a link to the sheet. Empty: « Rien à préparer pour l'instant. ».

| State | What is shown |
|---|---|
| Loading | each block « Chargement… » in its place, independently |
| Error | only that block says « Impossible de charger ce bloc. » with « Réessayer »; the others remain |
| Offline | the banner; already loaded content; links still open |
| Refused | not applicable to blocks; the preparation block is absent for players |
| Long content | 120-character adventure and report titles and a 200-character task label wrap; at most five reports and five tasks per adventure |

*Criterion.* Given Léa opening E-3, she sees « Campagnes en cours » and « Derniers comptes-rendus », never « Préparation »; Antor sees all three.

## The adventure of a report (`kanevas-cr-aventure`)

**B-cr-aventure-1.** The GM changes the adventure of an existing report from its sheet (E-9), among the adventures of the universe, with the rules of its creation (an adventure he reads, of the same universe). The sheet keeps its id, its sections, its relations and the links that aim at it; nothing is deleted and recreated. A member who is not a GM does not see the gesture. *(P-4)*

**B-cr-aventure-2.** The import writes the adventure (`campagne`, an origin key) of a report that already exists, like the other header fields (B-47), under the header fingerprint (AD-139); the batch counts it as a written sheet. A key that is not an adventure of the universe is refused (« campagne inconnue »). *(P-10)* (AD-cr-aventure-2.)

**B-cr-aventure-3.** The export gives the new adventure of a moved report with no work of its own: `GET /export` gives each sheet in its read form. *(P-10)*

**B-cr-aventure-4.** The block « Comptes-rendus » of an adventure's sheet also lists the reports of its scenarios — all its descendants of type adventure reached through an unbroken chain of adventures by parent, at any depth, that the reader reads — each with the name of its own scenario. The sheet of a scenario lists its own. *(P-4)*

### The dialog « Changer d'aventure… »

On the « Campagne : <nom> » line, **for the GM outside player mode only**, a button « Changer d'aventure… » opens the dialog « Changer l'aventure de « <titre> » » (the line « Aventure supprimée » offers the same button). It holds:

- a field « Chercher une aventure » (placeholder « Titre ou alias », 300 ms, 1 to 100 characters);
- a `radiogroup` « Nouvelle aventure » of the adventures of the universe the GM reads (icon, title, sub-type), read with `GET …/fiches?type=aventure` (`?q=` only once something is typed, 100 then « Charger la suite »; the browser filters nothing), the current one marked « (aventure actuelle) » and not selectable (`aria-disabled`);
- a summary line « Nouvelle aventure : … », absent until a row is chosen;
- a footer « Annuler » / « Changer d'aventure », inactive until a different row is chosen.

There is no tree view and no « Aucun parent » row: a report always has an adventure. On success the line shows the new adventure in place, without reloading the sheet; sections, relations and « Mentionnée dans » stay. The dialog never offers an adventure the GM cannot read. No player, no GM in player mode, no GM of another universe and no instance admin without a role in this one sees the button.

Components: `Bouton`, `Fenetre` (large variant, as `deplacer.tsx`), the neutral `folder-input` badge, `Champ`, the shared `LigneChoix` row (the radio row of « Déplacer sous… », imported by both dialogs, never copied), `Alerte` (danger) for the failure, `.vide-res`, `Pastille` for « Aventure supprimée ». Mockup: `docs/maquettes/e09-changer-aventure.html`.

| State | What is shown |
|---|---|
| Opening | the list loads at once, « Chargement… » (`role="status"`); typing: « Recherche… »; « Charger la suite » reads « Chargement… » while it runs |
| Read error | « Impossible de charger les aventures. » with « Réessayer »; the dialog and the choice kept; the footer button inactive |
| Empty | « Aucune aventure ne correspond. » for a search; when the current adventure is the only one: its disabled row and « Aucune autre aventure dans cet univers. » |
| Sending | « Changer d'aventure » busy and inactive, « Annuler » stays; the choice is kept after a failure |
| Write failure | « L'action n'a pas abouti. Réessayez. » under the list, above the footer; the line unchanged |
| 403 | the GM role was lost: the dialog closes and the sheet re-reads, the button gone |
| 404 | target or report deleted meanwhile: « Introuvable. » under the list, the list reloaded without the vanished row |
| Offline | at opening, the button is disabled; with the dialog open, the banner shows and « Changer d'aventure » is inactive, list and choice kept |
| Long content | a long title wraps in the row and the dialog title, without cutting the radio; on the « Campagne » line it is truncated with the full text in `title`, the button staying visible |

*Criteria.* Given a GM on a report filed under « La Couronne brisée », choosing « Acte II » and confirming: the line reads « Campagne : Acte II » without reloading and the sections and relations are as before. Given the dialog open and the current row picked: nothing is selected and the footer button stays inactive. Given a failing write: the message shows, the line is unchanged and the choice is kept. Given a player or a GM in player mode on the same report: no button.

### The widened block of an adventure's sheet

The « Comptes-rendus » block lists the reports of the adventure and of all its descendant scenarios, at any depth, in one list, newest first, 100 then « Charger la suite ». A line of a scenario's report adds the name of its own scenario (a link to its sheet, the neutral `badge-type` pill under the title beside the author, as in E-13); a line of the adventure's own report stays as it is. A long scenario name is truncated on the line with the full name in `title`, the date staying visible. On the sheet of a scenario, nothing changes. Given a campaign with a report at each of three levels (Campagne, Arc, Étape), the campaign's block lists the three, the last two with the name of their scenario; a player who does not read the Arc sees the campaign's own line only. A scenario the reader does not read contributes nothing, nor does what is under it: no placeholder, no count. The widened filter changes no row of E-13 or E-3 that is not filtered by adventure. The deletion count of an adventure stays on direct reports.

### Rules

1. `campagne_id` is written by `creerCompteRendu` and by `changerAventureDuCompteRendu` (`services/comptes_rendus.ts`) alone, inside `ecrire` (history, AD-147; `modifie_le` by the triggers) — AD-cr-aventure-1.
2. The target is read with `aventureLue`; GM outside player mode only. An id that is not a readable sheet, or a target that is not a readable adventure of the universe: `introuvable`. A readable sheet that is not a report: `invalide` (400 on the route). A player or a GM in player mode: the refusals of `changerStatutFiche`. The same adventure: no write (AD-cr-aventure-5).
3. Nothing else of the sheet moves: id, key, sections, relations, `liens`, `parent_id`.
4. `listerComptesRendus({campagneId})` is the one list, for the route, E-9's block and E-13; each line carries its own `campagneId` and `campagneNom` (AD-cr-aventure-3). No assistant or MCP tool changes a report's adventure and no move crosses a universe (AD-cr-aventure-4).

## P-4 — Write the session report (player or GM, the day after the game)

1. From the overview (E-3) or the « Aventures » list (E-8), they open the campaign — or the scenario played that night — (E-9).
2. « Nouveau compte-rendu », in the block « Comptes-rendus » of that sheet: title, text. They publish it; it opens as a sheet (E-9) of type report, which names the adventure.
3. They edit it later; others read it from the adventure or from the list E-13.

*Moving a report.* Maëlle, the GM, finds a report filed under the whole campaign instead of its scenario: she opens it, « Changer d'aventure… », picks the scenario and confirms. The « Campagne » line names it at once and the report keeps its address, its relations and the links that aim at it. If the write fails, the dialog says so and keeps her choice; if the scenario was deleted meanwhile, it says « Introuvable. » and offers the list again. Under a campaign, the reports of all its scenarios, however deep, show on its page with the scenario's name.
