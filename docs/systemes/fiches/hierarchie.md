# Fiches — Hierarchy

The parent of a sheet: the tree of E-8, the breadcrumb and « Contient » of E-9, the dialog « Déplacer sous… », and the upkeep of an imported collection (P-14). The sheet itself is in [fiche.md](fiche.md).

## Needs

- **B-35** — A GM places a sheet **under another** of the same universe (E-9 « Déplacer sous… », or the import). The sheet then shows its ancestors in the breadcrumb and its children in a block; a type's list (E-8) can also be read as a tree. A reader only sees the sheets they may read: unreadable ancestors are skipped, unreadable children are absent, with no count. *(P-12, P-14)*
- **B-39** — A GM changes the title, type and parent of a sheet after creation, from its header (E-9). The type of a session report cannot change and a sheet cannot become a session report. *(P-14; the title and type are in [fiche.md](fiche.md) and [types.md](types.md))*

## Journeys

### P-14 — Maintain the collection after import (Antor, GM, at a desk)

1. On « Port-Sel » (E-9) he opens « Modifier » on « Histoire », types `[[`, picks « Maître Aldric », makes a sentence a GM block, previews (« Aperçu »), then saves.
2. In the header he renames the sheet « Port-Sel-sur-Brume » and changes its sub-type « Port » to « Port franc » (the list suggests the sub-types already used for places: « Sphère », « Port », « Taverne »…). In the « ⋯ » menu: « Déplacer sous… » « Les Sphères »; « Alias et étiquettes ». On « Les Cristaux d'Ombre », imported as a note, « Changer le type »: « Note » → « Savoir », sub-type « Ressource ». « Maître Aldric », an NPC, gets the sub-type « Capitaine » in the badge, then « Amiral » from « Changer le type… » (the badge reads « PNJ · Amiral »).
3. Another day he moves « La Taverne du Kraken »: « Déplacer sous… » opens on the level where it is (« Lame d'Ébène › Les Sphères › Port-Sel »), its siblings listed, the Taverne marked « (cette fiche) », and he picks « Les Docks » without typing (he sees where the sheet is before choosing where it goes); « Recherche » stays one click away when he knows the title.
4. On a duplicate, « ⋯ » › « Supprimer la fiche… »: the dialog counts what goes with it and says under which sheet its children move up; because the duplicate came from an import, Antor also removes it from the export, otherwise the next import recreates it.
5. In a scenario (a section of an adventure sheet) the same `[[` list and link apply; in a system entry `[[` does nothing.

*Failures.* A link the author cannot read: « Cette fiche n'existe pas ou vous ne pouvez pas la lire. » below the field, text intact. The `[[` list fails: « Impossible de chercher. » and « Réessayer ». A link to a sheet not imported yet: « en attente » for Antor, text for Léa. A move that would form a cycle (the box no longer offers the sheet's own subtree; the case of a hierarchy changed while the box is open remains): « Une fiche ne peut pas être rangée sous l'un de ses descendants. ». An emptied title: « Erreur : le titre est obligatoire. », the field stays. A deletion summary that fails to load: « Impossible de charger le détail. » with « Réessayer ». A section with a GM block: no « Modifier » for a player. More than 100,000 characters: « Erreur : 100 000 caractères au plus. », the text stays. The sub-type that fails to save from « Changer le type… »: « Le sous-type n'a pas changé. Réessayez. », the box stays open; the connection dropped: the banner, « Changer le type » disabled.

## Screens

### E-8 — the tree

A toggle « Grille / Arbre » (`layout-grid`, `list-tree`) sits beside the search; the choice is kept per type in the browser (`localStorage`, key `kanevas:vue-liste:<univers>:<type>`, values `grille` or `arbre`; absent: grid). **The tree** lists the readable sheets of the type whose parent is absent, unreadable or of another type, by title; a sheet whose readable parent has another type carries « dans La Guilde des Brumes » (`--texte-3`, a link). A node with readable **same-type** children has a chevron (the `aDesEnfants` field); expanding loads its children, 100 then « Charger la suite ». No child count. A search, a sub-type filter or a visibility filter returns the grid; clearing it returns the tree when that was the remembered choice. In a GM's Player mode the choice is kept and the tree reloads under that mode.

The list is a `role="tree"`; a node is a `role="treeitem"` with `aria-expanded` and `aria-level`; the chevron is a button (« Déplier » / « Replier ») apart from the sheet link. Right arrow expands, left collapses, Enter opens. Collapsing keeps what is loaded. A row: type icon, title, sub-type (`--texte-3`) and « dans … ». On a phone the indentation is 12 px per level capped at 6 levels, and a row is at least 44 px high. A disabled type's address still opens its list (reached through a sheet) with the row « Ce type est désactivé dans cet univers. » and no creation button.

| State | What is seen | Actions |
|---|---|---|
| loading | « Chargement des fiches… »; an expanding node: « Chargement… » below it | — |
| error | « Impossible de charger les fiches. »; a node: « Impossible de charger la suite. » | « Réessayer » |
| connection lost | the banner; what is loaded can still be expanded | — |
| long content | 201 places: 100 roots then more; 12 levels deep: indentation capped at 6 | same |

*Criteria.*
- Given « La Taverne du Kraken » under « Port-Sel », readable by Léa, when she switches « Lieux » to the tree and expands « Port-Sel », she sees the Taverne below it.
- Given « Les Sphères » (GM only) whose child is « Port-Sel », Léa's tree has « Port-Sel » as a root without « dans … »; Antor's has « Les Sphères » as a root and « Port-Sel » below it.
- Given « Le Repaire des contrebandiers » (GM only) under « Port-Sel », Léa expands « Port-Sel » and sees the other four children, never the hideout, and no number tells her it exists.
- Given a child of another type under « Port-Sel », it is absent from the tree of « Lieux », present in « Contient » of « Port-Sel », and carries « dans Port-Sel » in its own type's list.

### E-9 — breadcrumb and « Contient »

**Breadcrumb.** Universe › type › the **readable** ancestors from highest to nearest › the sheet. An unreadable ancestor is skipped with no mark. More than three ancestors: the first, « … » (a menu listing the others with their type), the last two. The current title yields last; an ancestor segment keeps at least 8 characters (`8ch`) and truncates with « … » beyond that. On a phone (≤ 480 px), with two or more readable ancestors all go into the « … » menu; between 481 and 760 px ancestors stay visible. An ancestor that becomes unreadable between two reads is absent from the next one.

**« Contient ».** The readable children of the sheet, all types, by type then title, each with its icon, title and sub-type; 50 then « Afficher les N suivants » (N is the next page's count, never a total). It is read once the sheet is loaded (`GET …/fiches/:fid/enfants`), independently of the sections, so its failure does not remove the text. States: loading « Chargement… » below the title; error « Impossible de charger les enfants. » with « Réessayer »; empty: the block is absent; failure to load more: « Impossible de charger la suite. » without removing what is shown; a sheet deleted meanwhile (404) removes the block. A sheet without readable sections but with readable children still shows « Contient ». In Player mode the block is read again under that mode.

*Criterion.* Given « Port-Sel » under « Les Sphères » (unreadable by Léa) with no other ancestor, Léa's breadcrumb is « Lame d'Ébène › Lieux › Port-Sel »; with « Le Grand Vide » (readable) above « Les Sphères » it is « Lame d'Ébène › Lieux › Le Grand Vide › Port-Sel ».

### E-9 — « Déplacer sous… »

The box exists for a GM outside Player mode only (the « ⋯ » menu is absent for a player and in Player mode); every type can be a parent, a session report included. Title « Déplacer « Port-Sel » sous… », a switch « Arborescence » / « Recherche » (two buttons with `aria-pressed`; every opening starts on « Arborescence », the choice is not remembered), the fixed first row « Aucun parent », the list of the active view, a refusal line, a summary line « Nouveau parent : Les Docks » (« aucun (racine de l'univers) » for « Aucun parent »; absent while nothing is chosen) and the footer « Annuler » / « Déplacer ».

**One choice for both views.** The list is a `role="radiogroup"` « Nouveau parent »; choosing a row in either view sets the one choice, which survives switching views or levels. « Déplacer » is active once a choice is made and differs from the current parent: that row carries « (parent actuel) » and « Aucun parent » carries « (actuel) » when the sheet has no parent.

**« Arborescence ».**
- It opens on the level that holds the sheet: the readable children of its parent (`GET …/fiches/:pid/enfants`) or, for a sheet with no parent, the root of the universe (`GET …/fiches/racines`). The sheet's own row is scrolled into view.
- A path line above the list: the universe's name, then each ancestor down to the shown level, « › » between them; each crumb but the last is a button showing that level; before it an icon button « Remonter » (`aria-label` « Remonter d'un niveau »), inactive at the root. More than three crumbs: the universe, « … » (a menu of the hidden ones) and the last two.
- A row: the radio dot, the type icon, the title, on the right « Lieu · Taverne » (type, sub-type) and, when the row has readable children (`aDesEnfants`), a chevron button « Ouvrir « Les Docks » » that shows them. Order and page size are those of « Contient » (type order, then title, 50, then « Charger la suite »).
- The sheet itself is shown at its place, not choosable: `--texte-3`, no radio, « (cette fiche) », `aria-disabled`, no chevron, so its descendants are never reached.
- Keyboard: Up / Down move and choose (the sheet's own row is skipped), Right on a row with children shows them, Left or Backspace goes up one level; the focus goes to the first choosable row after a level change and a polite live region says the level (« Niveau : Port-Sel »).
- States of a level: loading « Chargement… »; failure « Impossible de charger ce niveau. » with « Réessayer » (the path stays usable); empty « Aucune fiche à ce niveau. »; next page « Chargement… » then « Impossible de charger la suite. » on failure; a level whose sheet was deleted meanwhile (404) « Introuvable. » (the path keeps that level, « Remonter » reads the one above); a 403 (the GM role removed meanwhile) closes the box without a message and the sheet is read again as a player reads it. Connection lost: the banner; « Déplacer », the chevrons, the crumbs and « Remonter » are inactive.
- A 120-character title is cut by an ellipsis (whole in `title`); a level of 500 children shows 50 then « Charger la suite »; the list scrolls inside the box.

**« Recherche ».** A field « Chercher une fiche » over the list (`GET …/fiches?q=`, no type, 300 ms after typing, 1 to 100 characters, at most 100 rows then « Charger la suite »), the sheet **and its descendants** left out by the server (`horsDe`, so pages stay full). Before any input « Tapez le début d'un titre. »; no match « Aucune fiche ne correspond. »; « Recherche… »; failure « Impossible de chercher. » with « Réessayer ». A row shows the type icon, title and « Lieu · Sphère »; none has a chevron. The field takes the focus on switching to the view and keeps what was typed.

**Move.** `PATCH …/fiches/:fid` with `{parent}`. Success: the box closes, the breadcrumb reloads, toast « Fiche déplacée. ». 400 `cycle`: « Une fiche ne peut pas être rangée sous l'un de ses descendants. » below the list; 400 `trop_profond`: « La hiérarchie est trop profonde. »; 404 « Introuvable. »; 403 closes the box. Connection lost: « Déplacer » disabled. On a phone (≤ 480 px) the box takes the screen, rows are 44 px high, the chevron is a 44 × 44 target and the footer buttons stand side by side, 40 px high.

*Criteria.*
- Given « La Taverne du Kraken » under « Port-Sel », « Déplacer sous… » opens with the path « Lame d'Ébène › Les Sphères › Port-Sel », its four siblings listed and « La Taverne du Kraken (cette fiche) » not choosable; choosing « Les Docks » shows « Nouveau parent : Les Docks » and, once confirmed, the toast and the breadcrumb « Lame d'Ébène › Lieux › Les Sphères › Port-Sel › Les Docks › La Taverne du Kraken » (cut by the breadcrumb rule).
- Clicking « Les Sphères » in the path lists « Port-Sel » with « (parent actuel) » and a chevron; choosing it leaves « Déplacer » inactive. « Remonter » then the chevron of « Port-Sel » keeps « Les Docks » checked.
- On « Port-Sel » (parent of five) its own row has no chevron; in « Recherche » « Doc » does not list « Les Docks »; « Zzzz » gives « Aucune fiche ne correspond. ».
- On « Les Sphères » (no parent) the root is shown, « Remonter » is inactive and « Aucun parent » carries « (actuel) ».
- A level of more than 50 children: « Charger la suite » reads « Chargement… » and is inactive while the next page loads, the first 50 stay.
- « Les Docks » deleted meanwhile by another GM: its chevron gives « Introuvable. », the path ends on it and « Remonter » shows « Port-Sel » again.
- Léa calling `GET …/fiches/racines` gets 403 and a search with `horsDe` gets 400; so does Antor in Player mode: nothing about the hierarchy leaks.

## Data

`fiches.parent_id` (optional, a sheet of the same universe, any type) and the index `fiches_par_parent`. The service guarantees what the database does not: same universe, no cycle (walking the ancestors, 50 levels at most), and the lifting of the children of a deleted sheet. No materialised path.

Routes (`/api/univers/:id/…`, guarded scope):

| Route | Role |
|---|---|
| `PATCH /fiches/:fid` `{parent: <id> \| null}` | `deplacerFiche`; GM outside Player mode; 404 for an unknown parent or one of another universe; 400 `cycle` or `trop_profond` |
| `GET /fiches?type=T&parent=racine\|<fid>` | the tree of a type (`type` required with `parent`): the roots, or the same-type children, 100 per page, with `dans` and `aDesEnfants`, readable sheets only |
| `GET /fiches/:fid/enfants` (`?curseur`) | « Contient »: the readable children, all types, by type then title; each row carries `aDesEnfants` over every type |
| `GET /fiches/racines` | the sheets with `parent_id` null, all types; GM outside Player mode only (403 otherwise) |
| `GET /fiches?q=…&horsDe=<fid>` | the search without the sheet and its descendants; GM outside Player mode only (400 otherwise) |
| `GET /fiches/:fid` | the sheet's view returns `ancetres: [{id, titre, type}]`, highest to nearest, readable ones only |

## Invariants

- **One writer of `parent_id`.** Only `deplacerFiche(db, acteur, universId, ficheId, parentId|null)` in `services/fiches.ts` writes it (the `PATCH {parent}` route and the import both call it), except the lifting of the children when their parent goes (`supprimerFiche`, `supprimerUnivers`).
- **No cycle.** The ancestors are walked through `parent_id`, one level per read, never recursive SQL for the ascent; a move into the sheet's own subtree is `invalide` with `detail: 'cycle'`, a walk beyond 50 levels is `trop_profond`.
- **Readable only, never a count.** The ancestors, « Contient » and the tree return readable sheets only; `aDesEnfants` is a boolean computed under the same filter; the walk continues beyond an unreadable ancestor.
- **One sense of root in the box.** The root of « Déplacer sous… » is `parent_id` null, exactly where « Aucun parent » puts a sheet; a type's tree keeps its own roots (no parent, an unreadable parent or a parent of another type).
- **The descent is bounded.** `horsDe` gathers the descendants by `parent_id`, one level per read, at most 50 levels; the search for linked sheets uses a recursive CTE bounded to 50 (AD-130, [relations.md](relations.md)).
- **Import.** `parent` is a source key; unknown, or forming a cycle, the sheet is written without it (or keeps its own) with the warnings « parent <clé> inconnu : fiche écrite sans parent » or « parent <clé> ferait un cycle : non posé », and the batch counts it as pending; a replay that sets it is visible in the tree.

## Decisions

- **AD-99 — Sheet hierarchy.** An optional parent, in the same universe, of any type; no cycle, checked by the service at every move; the breadcrumb shows the ancestors the reader sees; a type's tree has as roots the sheets of that type with no parent, an unreadable parent or a parent of another type; deleting a sheet lifts its children under its parent. Rejected: a same-type parent only (places live inside worlds); a materialised path (a whole subtree to rewrite on every move); a recursive anti-cycle trigger (unreadable, and the service already checks the universe).
- **AD-115 — The tree in practice.** `deplacerFiche` is the one parent write; ancestors are walked one level per read and returned in the sheet's view, restricted to the readable ones; « Contient » and the tree return readable sheets and a boolean `aDesEnfants`, never a count; the import writes the parent from a key with the warnings above. Rejected: a `parent_id` field in `POST …/fiches` (creating then filing are two actions, the first exists; AD-128 later lets the creation carry it through the same function); one `GET` of the whole tree (the response would grow with the universe, a page per expanded node stays at 100); a child count (it would count readable data only and invite guessing the rest).
- **AD-129 — « Déplacer sous… » walks the hierarchy of the universe and never offers the sheet's own subtree.** The box's root level is the sheets with `parent_id` null, read by `GET …/fiches/racines` for a GM outside Player mode (the AD-99 root without the type criterion, not a second sense of it); a lower level is « Contient », whose rows carry `aDesEnfants` over every type; `horsDe=<fid>` leaves the sheet and its descendants out inside the query; the tree view leaves them out by not going down into the sheet; the server still refuses a cycle, the last word when the hierarchy moved meanwhile. Rejected: `parent=racine` without a type on the list (the list's `parent` is the tree of a type with its own root rule); filtering the descendants in the page (a page of 100 could come back empty while results remain); opening the root to players (no screen needs it, and for a reader who does not read everything « no parent » and « no readable parent » part ways).
