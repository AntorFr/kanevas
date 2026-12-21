# Campaigns and scenarios

The `aventure` sheet type, its play status, the list E-8, the adventure's sheet E-9 with its blocks « Préparation » and « Comptes-rendus », the import and the assistant's creation, and the journey P-3. Needs and decisions are in [`../aventures.md`](../aventures.md); reports are in [`suivi.md`](suivi.md).

## The type

One object for the user: an **aventure** (« ma campagne », « le scénario de samedi »). A campaign holds scenarios — a scenario's parent is its campaign — and a one-shot stands at the root. The type's name is « Aventure »; the sub-type carries the distinction (« Campagne », « Scénario », « Arc »… free text, B-52). The status is « Statut » (never « état », which names the sections' audience).

- The type is adjustable (`reglable`) and activated by default; icon `flag`; labels « Aventure(s) », « Nouvelle aventure », « Aucune aventure » (AD-122).
- « Aventures » is an entry of the Lore bar like every activated type. The addresses `/univers/:id/campagnes`, `/campagnes/:cid` and `/scenarios/:sid` answer « Page introuvable. »; there is no redirection.
- Status badge (`Pastille`): neutral for « En préparation », the charte's accent for « Prête », success for « En cours », muted for « Terminée ».
- Deactivated (E-14, E-15), the type behaves like any deactivated type: the bar entry is gone, creation is refused (E-8; `creer_fiche`; the import warns `type_desactive`); existing adventures stay readable and writable by their address and in search, with their blocks and status menu; the E-3 blocks keep listing the adventures « En cours ». No data is hidden.

## E-8 — the « Aventures » list

The type's list, with these specifics:

- **Default view: the tree** (campaigns at the root, scenarios under them). The Grille/Arbre choice is kept per type. A sub-type, status or search filter renders the grid.
- **« Nouvelle aventure »** (GM): « Titre » (1 to 120), « Sous-type » with the suggestions « Campagne » and « Scénario », « Dans » (the parent, an adventure the GM reads, optional) and « Visible des joueurs », a checkbox **unchecked by default whatever the sub-type**. Checked, it opens the first section « Présentation » to the players (« Les joueurs la lisent »); the section is created empty in both cases and the GM opens or closes it later from its audience. « Créer l'aventure » leads to E-9. The window sends one call: the parent and the empty « Présentation » section ride with the creation (AD-128), a failure leaves nothing created. The status is « En préparation » at birth and never asked.
- **Card and tree line**: the status badge next to the sub-type. For the GM in GM mode the badge is a menu that sets the status in place (the four values; the card or line redraws; « L'action n'a pas abouti. Réessayez. » on failure, status unchanged). A player sees the badge, never the menu.
- **« Statut » filter**, next to « Sous-type », for every reader: « Tous », then the four statuses. It lives in the address (`?statut=en_cours`) and combines with the sub-type, the search and the visibility filter (B-57). A filtered status renders the grid.

| State | What is shown | Actions |
|---|---|---|
| Empty | GM: « Aucune aventure pour l'instant. » and « Nouvelle aventure »; player: « Aucune aventure à voir pour l'instant. » | GM: create |
| Loading | « Chargement des fiches… » | — |
| Error | « Impossible de charger les fiches. »; a failed status change: « L'action n'a pas abouti. Réessayez. », badge unchanged | « Réessayer » |
| Offline | the banner; « Nouvelle aventure », the status menus and the filters disabled | open a listed sheet |
| Refusal | a player reads only the adventures he reads (a scenario with no open section is absent); the status menu is absent; `?statut=` with an unknown value in the address is ignored (« Tous »; the API answers 400) | — |
| Long content | 100 then « Charger la suite »; a campaign with 60 scenarios: the tree node pages like any node; a 120-character title wraps on the card and the tree line, the badge and sub-type on their own line | same |
| Writing | a status menu between the choice and the answer: disabled, the old badge kept | — |
| GM in player mode | the player's column: no status menu, no « Nouvelle aventure » | read |
| No results | a search or sub-type, alone or with a status: « Aucune aventure ne correspond. » with « Voir toutes les aventures »; « Aucune aventure avec ce statut. » for a status alone (the search wins when both apply) | same |

Creation window states: « Titre » empty or over 120 characters: « Donnez un titre de 1 à 120 caractères. », « Créer l'aventure » disabled. While sending, the button is disabled and the input kept. « Dans » lists the adventures the GM reads (a 120-character title is cut with an ellipsis, the full title in its tooltip; with 200 adventures the field is a search-as-you-type list showing 20 at a time; a universe with none: « Aucune aventure », optional). A failure (server or lost connection): « L'action n'a pas abouti. Réessayez. », the window stays open with its input, nothing created; while offline, « Créer l'aventure » is disabled. A scenario readable by a player whose campaign is not appears at the root of the tree, never with its parent's title.

*Criteria.* Given Antor, GM, creating « La Couronne brisée » (sub-type « Campagne », « Visible des joueurs » unchecked): E-9 opens a sheet « En préparation » whose « Présentation » is closed to players, and Léa does not see it in « Aventures »; once he opens « Présentation » to players, Léa sees it with its status. Given Antor creating « Acte II — Le sceau brisé » (sub-type « Scénario », in « La Couronne brisée »): the sheet is under the campaign in the tree, its section closed, and Léa sees it in neither the tree nor the grid. Given Antor choosing « En cours » in the menu of the campaign's card: the card shows « En cours » without reloading and « Statut » ▸ « En cours » lists only that adventure. Given Léa opening « Aventures »: she sees « La Couronne brisée · En cours » and no status menu.

## E-9 — an adventure's sheet

The sheet of any type, with:

- **The status in the header**: a line « Statut : En cours » (registry of header lines, by type). For the GM in GM mode it is a menu that sets the status in place, written whole with no version (the last write wins; two tabs show the last one at their next reload). A player sees the badge alone. The sub-type badge stays where it is.
- **Two blocks of the sheet**, above the sections, in this order (registry of sheet blocks by type, AD-124):
  - « **Préparation** » — GM only, hidden in player mode: the five categories, « Ajouter » (label of 1 to 200 characters, category), tick and untick (open tasks by ascending id within a category), « Cochées (n) » folded. Empty: « Rien à préparer pour l'instant. ». The block is the same on a scenario and on a campaign.
  - « **Comptes-rendus** » — every member: the reports that name this adventure (and its scenarios' reports, see [`suivi.md`](suivi.md)), newest first, 100 then « Charger la suite », each a link to its sheet; « Nouveau compte-rendu » (title, text) creates a report and opens it (AD-61). Empty: « Aucun compte-rendu pour l'instant. » with the button. A player sees the reports he reads.
- **« Contient »** (the children block, after the sections and the two blocks) lists the scenarios of a campaign, each as the type icon, the title and « · sub-type ». « Déplacer sous… » moves a scenario to another campaign.
- **Deleting an adventure** follows the sheets' rule (E-9 ⋯ Supprimer, AD-119). The confirmation counts, besides what every sheet counts, « n tâches de préparation supprimées », « m scénarios qui passent à la racine » and « k comptes-rendus qui resteront sans aventure ». Scenarios go to the root, tasks go with the adventure, reports stay and show « Aventure supprimée » in their « Campagne » line — to the GM only (a GM in player mode reads as a player, so nothing). The server names a deleted adventure (an id that matches no sheet) to a GM and sends nothing for it to anyone else: a player cannot tell a deleted adventure from one closed to him.

| State | What is shown | Actions |
|---|---|---|
| Empty | a new adventure: its empty « Présentation », « Préparation » empty (GM), « Comptes-rendus » empty with the button | write, tick, create a report |
| Loading | the sheet's; each block « Chargement… » in place | — |
| Error | the sheet's; a failed block: « Impossible de charger ce bloc. » with « Réessayer », the rest readable; a failed status change: « L'action n'a pas abouti. Réessayez. »; a failed « Ajouter », tick or untick: the same text under the block, field and tick unchanged; a failed « Nouveau compte-rendu »: « Le compte-rendu n'a pas pu être créé. Réessayez. », title and text kept (an empty title: « Donnez un titre. »; a text over 100 000 characters: the ceiling's message) | « Réessayer » |
| Offline | the banner; status menu, « Ajouter », ticks and « Nouveau compte-rendu » disabled; an open « Nouveau compte-rendu » window keeps its text and its « Créer » disabled; blocks stay as last read | read |
| Refusal | a player on a scenario with no open section: « Page introuvable. »; « Préparation » and the status menu absent for a player and in player mode | — |
| Writing | the status menu between the choice and the answer: disabled, the old status kept | — |
| GM in player mode | the player's view: the status as a badge, no menu, no « Préparation » | read |
| Deactivated type | an existing adventure keeps its status line, menu and blocks; « Nouvelle aventure » does not exist | same |
| Long content | a 120-character title wraps the status line under it; 300 tasks: « Cochées (n) » stays folded; a list of 1 000 reports: pages | same |

*Criteria.* Given Antor on « La Couronne brisée », adding « Plan de la crypte » (category « Cartes ») and ticking it: it moves under « Cochées (1) » without reloading, and Léa, on the same sheet, sees no « Préparation ». Given Léa writing « Séance 12 » through « Nouveau compte-rendu »: the report opens with « Campagne : La Couronne brisée » and appears first in the block and in E-13. Given Antor in player mode on « Acte II » with no section readable by players: he sees « Aucune section n'est visible des joueurs. » and no « Préparation ».

Mockup: `docs/maquettes/e09-aventure.html` (the sheet of « La Couronne brisée » for the GM). Where it differs from this text — a count in « Contient », « MJ seul » and « 4 à faire » on « Préparation », author and date per report line — this text prevails; « Contient » comes after the sections.

## E-12 and E-17

- **E-12**: the GM creates an adventure through `creer_fiche` (AD-126) with an optional sub-type and parent. Its block « Fiche « X » créée » opens E-9; the adventure starts « En préparation », closed to players. A player has no creation tool. To find an adventure the assistant searches with the type « Aventure ».
- **E-17**: adventures are searched like any sheet, with their status badge on the result card; a result the reader may not read is absent; a long title wraps with the badge on its own line. The states are E-17's.

## Import and assistant

**Import of an adventure** (`PUT /fiches/:cle`, `services/import-fiches.ts`, AD-125 on the API page): `aventure` is accepted as a type; `statut` is read by `lireCorps`: absent, or one of the four values; any other value, or a `statut` on another type, is a 400 `invalide` with `champ: statut` before any write (counted « 1 refusée » with `?lot=`, no trace without it), and the sentence names the four values. At creation the charge is `{v: 1, statut: statut ?? 'en_preparation'}` and the sheet is born through `creerFiche`, `sousType` and `parent` by the code that already serves them. The import sets no audience the script does not give: sections follow `joueursLisent` and `joueursEcrivent` (closed by default), so a campaign pushed without them stays the GM's. A replay writes the fields it carries and leaves an absent `statut` alone; a type change towards `aventure` writes the charge with the wanted status. `GET /` lists `types` and `statuts: ["en_preparation","prete","en_cours","terminee"]`. The batch counts an adventure in `fiches`. A report's `campagne` is the origin key of an adventure sheet of the token's universe; an unknown key or one of another type is refused (400 `invalide`, `champ: campagne`, « campagne inconnue : <clé> »); the sample orders the adventures before the reports.

**Assistant tool** (`services/assistant/catalogue.ts`, AD-126): `creer_fiche {type, titre, sousType?, parentId?}`, in the GM catalogue only (AD-26). `type` is any type of `TYPES_FICHE` but `compte_rendu`. One transaction: `creerFiche` (a disabled type answers `type_desactive`, « Ce type est désactivé dans cet univers. »), then `deplacerFiche` if `parentId` is given (the one writer of `parent_id`, AD-99); a parent the GM cannot read, of another universe or unknown answers « Introuvable. » and nothing is created. Success returns the event `fiche_creee`, « Fiche « <titre> » créée », target `{type: 'fiche', ficheId}`; the block `Ecriture` serves it and « Ouvrir » leads to `/univers/<id>/fiches/<id>`. A refusal returns `{ok: false, erreur}` and no event (AD-76).

**Stubs.** The assistant's stub (`assistant/bouchon.ts`) answers « crée une campagne « X » » with `creer_fiche {type: 'aventure', titre: X, sousType: 'Campagne'}` (« Campagne « X » créée. ») and « crée un scénario « X » dans « Y » » with `chercher {mots: Y, type: 'aventure'}` for the parent (exact title, else « Introuvable. ») then `creer_fiche` with `sousType: 'Scénario'` and `parentId` (« Scénario « X » créé dans Y. »); in a player's session the tool is absent. The stub seed (`src/bouchon/depart.ts`) holds « La Couronne brisée » (Campagne, `en_cours`, « Présentation » open to the players), « Acte II — Le sceau brisé » (Scénario, `prete`, under it, sections closed), two preparation tasks and the report « Séance 12 ». The import sample (`src/bouchon/echantillon`) carries two campaigns and two scenarios as `aventure` sheets.

**Security.** An adventure adds no threat to the sheets': its visibility is its sections', the status is public like PJ/PNJ and says nothing of the content, the preparation tasks are GM-only (AD-47). A scenario pushed open to the players by mistake is the one risk: the import sets no audience it is not asked for and a scenario's sections are born closed.

## Migration

Migration 0017 turned the tables of campaigns and scenarios into sheets (AD-127): a campaign becomes a sheet (`sous_type='Campagne'`, status mapped, « Présentation » open only when the campaign was « En cours » or « Terminée »), a scenario a sheet under it (`sous_type='Scénario'`, `en_preparation`, one closed section « Scénario » carrying its text, `contenu_public` empty when the text holds `:::`), the tasks are rehung on the sheet and the reports' `campagne_id` rewritten. The migration plays at start-up after a manual backup of the file.

## P-3 — Prepare Saturday's session (GM, Sunday evening, at a desk)

1. **Overview** (E-3): campaigns « En cours », latest reports, ongoing preparation.
2. **Aventures** (E-8, tree view): he creates the campaign « La Couronne brisée » (sub-type Campagne, born « En préparation », nothing open to the players) or opens the existing one, sets it « En cours » from its header (E-9) and opens « Présentation » to the players. Under it he creates the scenario « Acte II — Le sceau brisé » (sub-type Scénario, parent the campaign, sections closed), writes it like any sheet — links to Aldric and Port-Sel, the crypt's plan from the media library, a relation to the Guilde — and sets it « Prête » from the status line of its sheet, or in place from its tree line or card in E-8, where he can also filter by « Statut ». Or he asks his assistant (E-12) to create it: the writing block leads to its sheet.
3. On the campaign's sheet (E-9), block « Préparation »: he ticks or adds tasks.
4. Lore: from a type's list he creates an NPC or a place, writes its sections, links and relations, sets an illustration (see the sheets' page), then asks the assistant for a portrait and checks the maps in player mode.

*Failures.* A status change or a creation fails: « L'action n'a pas abouti. Réessayez. » and nothing changes. The campaign's page is open in two tabs: a status set in one is stale in the other until it reloads — the menu writes the whole value, there is no conflict to resolve. A creation request to the assistant fails or its answer is lost: the creation may have happened; before retrying, Antor checks the « Aventures » list (E-8) to avoid creating twice, then creates by hand if needed.
