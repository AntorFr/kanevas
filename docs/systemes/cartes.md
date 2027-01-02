# Cartes

Maps of a universe and the graph of relations: `services/cartes.ts`, `services/import-cartes.ts`, map backgrounds, elements placed on a map, the map text and its public copy, screens E-10 and E-11.

## Pages

| Page | Covers |
|---|---|
| [recipes.md](cartes/recipes.md) | Hand-run recipes in stub mode: map import, illustrated maps and graphs |

The rest of the subsystem is this page. The maps of the battlemap tool (« Carte composée », E-28) and the galaxy map (E-21) are rows of other tables, listed on E-10 beside the maps below; their pages are `battlemap.md` and `carte-spatiale.md`.

## Needs

- **B-22** — A GM creates an illustrated map (a background image dropped onto the map, freely placed tokens linked to sheets) or a graph (chosen sheets connected by their relations) from the map list (E-10). *(P-3, P-9)*
- **B-23** — A GM makes a map player-visible; a player only sees tokens and links whose sheets they may read, and opens a token's sheet. *(P-3, P-6)*
- **B-88** — A GM attaches a map to a sheet (a place, a ship, an adventure…), changes that sheet or detaches it, and writes, rewrites or empties the map's text on E-11; the sheet shows, on E-9, the maps attached to it that the reader may read; a player reads the text without its GM blocks. *(P-23)*
- **B-112** — A script imports an illustrated map by origin key: title, visible to the players or not, background image, the sheet it belongs to (a key), a short text in Markdown with GM blocks. An unknown sheet key is refused with its field (`fiche`), counted, and nothing is written; `fiche` absent leaves the attachment, `null` detaches. The background travels with the map and is not taken from the media library; a new map may come without one (a neutral 16/10 frame, AD-70; its background SHA-256 is null); on an existing map, `fond` absent leaves the background, so a script that reads the SHA-256 sends it only when it changed. Replaying creates no duplicate; the map counts in the batch and accepts the fingerprint like any write. Tokens are not imported. *(P-22)*

## Journeys

### P-9 — See who is connected to whom (GM, then the table)

1. **Maps** (E-10) → new **graph** (E-11): the GM chooses factions; the links come from their relations.
2. The GM makes it visible; a player only sees what they may read.

### P-23 — Tidy a map (Antor, GM; the admin for the limit)

1. On « Cartes de combat de Tyros-7 » (E-11), Antor reads the text, edits it, puts a sentence in a GM block, and attaches the map to the sheet « Tyros-7 »; on Tyros-7 (E-9), the block « Cartes » lists it. Léa, a player, sees the map on Tyros-7 once it is visible, and its text without the GM block.
2. A background of 90 MB set on the frame of E-11 is refused (« Image trop lourde : 75 Mo au plus. »): the admin raises the limit on E-5 (« Limites »), Antor sets it again on E-11.

The import journey of the maps (a script turns the 17 « map » sheets of a base into maps attached to their place, ship class or adventure; a background over the limit is refused with its key, the rest goes on) belongs to P-22 (`api/synchro`).

## Screens

Common states of every screen (loading « Chargement… », error « Impossible de charger cette page. » with « Réessayer », connection lost banner, refusal « Page introuvable. » with « Mes univers », session expired) are those of the first sheet. An action a role lacks is absent from the screen, never greyed out, except offline. Mockups: `e10` (list: GM, Player, empty, creation error) and `e11` (illustrated map and graph: GM, GM in player mode, Player, states). This page takes precedence over the mockup. Every action has a Lucide icon (`docs/charte.md`): rename a pencil, make visible / hide an eye / crossed-out eye, add a sheet a plus, background an image, remove a bin, open the sheet an external link.

### E-10 Maps

Entry: the « Cartes » navigation item. Title « Cartes », subtitle (GM only) « Les cartes de l'univers. Les joueurs ne voient que celles que vous rendez visibles. », then the list of universe maps the account can read: a GM sees them all, a player only the visible ones; when the battlemap tool is active its maps join the list. A row: a thumbnail (the background of an illustrated map, a neutral pattern without a background or for a graph), the title, the form (« Carte illustrée » or « Graphe »), and for the GM the state « Visible des joueurs » or « MJ seul » (only the latter is an amber badge) with the reverse action « Rendre visible » / « Cacher aux joueurs », which takes effect on click. The title opens the map (E-11). Order: alphabetical title, then creation; one hundred maps per page and « Charger la suite ».

*Create (GM).* « Nouvelle carte » opens an inline form (a menu when the battlemap tool is active: « Carte composée » opens the E-28 creation window, « Carte illustrée, graphe… » this form): « Titre » (1 to 80 characters), « Forme » (« Carte illustrée » by default, or « Graphe »; fixed at creation), and for an illustrated map « Image de fond » (« Choisir une image », optional; the image is sent with « Créer »). « Créer » leads to the map, not visible; a graph starts empty. « Annuler » closes the form.

| Role | See | Create | Make visible / hide |
|---|---|---|---|
| GM | all universe maps | yes | yes |
| Player | visible maps; neither visibility state nor action | absent | absent |
| GM in player mode | the full list (E-10 has no toggle; player mode is on E-11) | — | — |
| Instance admin, or account without a universe role | none (« Page introuvable. ») | — | — |

Texts: no map, GM « Aucune carte pour l'instant. Créez-en une pour commencer. » (form still available), player « Aucune carte n'est visible pour l'instant. »; « Erreur : le titre est obligatoire. » / « Erreur : 80 caractères au plus. »; a background that is not a PNG, JPEG, GIF or WebP image, or is empty, « Erreur : ce fichier n'est pas une image (PNG, JPEG, GIF ou WebP). »; a background over the limit (413 `fond_trop_lourd`) « Image trop lourde : <N> Mo au plus. » (N the instance setting); failed creation « La carte n'a pas pu être créée. Réessayez. », the form keeps its input, background included. A thumbnail that fails to load shows the neutral pattern.

| State | What is shown | Actions |
|---|---|---|
| empty | the text above; for the GM « Nouvelle carte » | create (GM) |
| loading | only « Chargement… » | — |
| error | « Impossible de charger cette page. »; a failed visibility change: « L'action n'a pas abouti. Réessayez. » and the previous state | « Réessayer » |
| connection lost | the banner; « Nouvelle carte », « Créer », « Rendre visible », « Cacher aux joueurs » disabled; the loaded list stays | open a listed map |
| refusal | admin or no role: « Page introuvable. » | « Mes univers » |
| long content | an 80-character title wraps; 100 maps, then « Charger la suite » (« Impossible de charger la suite. » on failure) | load more |

*Criteria.*
- Given Antor, GM, creating « La ville de Brume » (illustrated, with a background) then returning to the list, Léa does not see it; when Antor clicks « Rendre visible », she sees it without the visibility state or action.
- Given a « plan.pdf » chosen as background, creation is refused with the text above and nothing is created.
- Given Teo, without a universe role, when he forces the list address, he sees « Page introuvable. ».

### E-11 Map

Entry: E-10, E-3, the block « Cartes » of E-9. At the top: title (GM: « Renommer », an inline field of 1 to 80 characters, « Enregistrer » / « Annuler »), form, visibility state, and for the GM the player-mode toggle (top bar) and « Rendre visible » / « Cacher aux joueurs ». Below: the frame, the list « Sur la carte », then (graph) the list « Liens ». An imported map shows its origin key under the title to the GM only.

*Illustrated map.* The frame shows the background at its aspect ratio (neutral 16/10 without one, AD-70). Each token is a circle with the first letter of its sheet's title and the title underneath (24 characters, then « … »); its clickable area is at least 44 px. A token is present only if its sheet is readable by the reader (AD-38). Player: touching a token opens the sheet (E-9), nothing else. *(`kanevas-navigation-univers`, B-167: touching a token or a node **selects** it — the same highlight, the title and a « Fiche » button below the frame — and « Fiche » opens the sheet in the annex panel E-43; for the GM, « Ouvrir la fiche » of the selection panel becomes « Fiche », « Retirer de la carte » unchanged; a node of the graph is its own sheet, its id comes from the graph `lireCarte` returns, already under the guards of AD-64.)* GM: a click selects the token (amber ring) and opens below the frame a GM panel « Maître Aldric · Personnage » with « Ouvrir la fiche » and « Retirer de la carte » (confirmed as in the list); a token moves by dragging or with the keyboard (arrows 1 %, with Shift 5 %; the help « Flèches : déplacer de 1 % (Maj : 5 %) » is displayed below the frame); the position is saved on release or keypress and clamped to the edge. « Ajouter une fiche » opens a window: a choice of type (the product list, enabled types first), a search field (started by « Chercher » or Enter; over 100 characters « 100 caractères au plus. »), the sheets of the type each with « Ajouter » (« Déjà sur la carte » without a button for a placed one), « Fermer »; the new token appears at the centre (50 %, 50 %). « Changer le fond » (« Ajouter un fond » when there is none) opens the picker: choosing the image is enough, it is sent at once and replaces the previous one.

*Graph.* One node per sheet (circle, first letter, title underneath, 24 characters), one arrow per link from the sheet carrying the relation to its target, the relation written on the arrow (« membre de »). The layout is the browser's (AD-71) and cannot be edited. A node's clickable area is at least 44 px; the frame takes the width the page gives it, its height grows with the number of node rows, each node has its own cell (150 × 70 px) so two never overlap; what does not fit the width (phones) scrolls and the list « Sur la carte » is the reliable touch path. Player: touching a node opens its sheet. GM: a click selects the node, with « Ouvrir la fiche » and « Retirer de la carte »; « Ajouter une fiche » is the same window. A relation added or removed on a sheet appears on map reload.

*Window « Ajouter une fiche ».* Empty: « Aucune fiche de ce type. »; a search without result « Aucune fiche ne correspond. ». Loading: « Chargement… » in place of the list. Error: « Impossible de charger les fiches. » and « Réessayer ». Connection lost: the banner, « Ajouter » disabled. Long content: one hundred sheets per page and « Charger la suite ». The window exists only for a GM outside player mode.

*« Sur la carte ».* One row per token or node, the title linking to the sheet, the type; for the GM « Retirer de la carte » with an inline confirmation « Retirer « Maître Aldric » de cette carte ? La fiche reste. » (« Retirer de la carte », « Annuler »); it is also the keyboard and screen-reader path. *« Liens »* (graph): one row « Maître Aldric — membre de → Les Lames Grises » per link; none: « Aucun lien entre ces fiches. ».

*Visibility and player mode.* « Rendre visible » makes the map readable by players; « Cacher aux joueurs » removes it from them (on their next load it answers « Page introuvable. »). Player mode (AD-39) shows the GM the map as a player who authored no section sees it: same tokens, nodes and links, no editing action. On a map that is not visible, the GM in player mode sees « Les joueurs ne voient pas cette carte : elle n'est pas visible. » with « Quitter le mode Joueur ».

*Attached sheet and text (B-88).* Under the header a line « Rattachée à <titre> » (a link to E-9). GM: « Rattacher à une fiche… » (the search window of « Ajouter une fiche », one choice), « Changer de fiche… », « Détacher »; without an attachment the GM sees « Rattacher à une fiche… » alone, a player sees nothing. A sheet the reader cannot read is not named (AD-38): the line is absent for them. Under the frame the block « Texte » shows the rendered Markdown with its GM blocks (the shared renderer, AD-96); GM: « Modifier » and « Vider » at the right of the block title. « Modifier » opens the section editor without the `[[` list (preview and GM block only: links are not active in a map's text), 5,000 characters at most (« 5 000 caractères au plus. »); « Vider » asks no confirmation and can be undone by « Modifier »; the previous text is not restored. Empty: GM « Ajouter un texte », player nothing; a text made only of GM blocks is empty for a player: no block. Two GMs saving the same version: the second sees « Le texte a changé depuis votre lecture. » with « Recharger » (409 `carte_modifiee`), their draft kept. In player mode the buttons « Rattacher à une fiche… », « Changer de fiche… », « Détacher », « Modifier », « Ajouter un texte », « Vider » are hidden, not refused. A GM whose attached sheet was deleted sees « Rattacher à une fiche… » alone (the deletion detaches the map).

| Role | See | Actions |
|---|---|---|
| GM | the map, all its elements (any sheet of the universe), all links | rename; make visible or hide; background; add a sheet; move (illustrated); remove; attach, detach; write the text; player mode; open a sheet |
| GM in player mode | like a player | open a sheet; leave the mode |
| Player | a visible map; elements whose sheet they read, links whose relation (AD-64) and both ends they read; no count of what is missing; the text without GM blocks | open a sheet |
| Instance admin, or account without a universe role | none | « Page introuvable. » |

Through the API a write by a non-GM is refused with 403 on a map they can read, 404 on one they cannot. A token whose sheet becomes unreadable disappears on the next load, without a trace.

Texts: illustrated map without tokens, GM « Aucun token. Ajoutez une fiche pour la placer sur la carte. », player « Rien à voir sur cette carte pour l'instant. »; graph without nodes, GM « Aucune fiche. Ajoutez des fiches pour voir leurs liens. », player « Rien à voir sur ce graphe pour l'instant. »; background refusals as on E-10; 100 elements « Cette carte porte déjà 100 éléments. »; a sheet unknown at addition « Cette fiche n'existe plus. » (the window list reloads); a failed move, removal, addition, rename, visibility or background change « L'action n'a pas abouti. Réessayez. » and the previous state returns (a token returns to its position), input kept; a background that fails to load « Le fond de la carte n'a pas pu être chargé. » inside the frame with « Réessayer » (tokens are not placed, the list stays); offline, the loaded background stays.

| State | What is shown | Actions |
|---|---|---|
| empty | the « Aucun token », « Aucune fiche », « Rien à voir… » texts; « Aucun lien entre ces fiches. » for a graph without links | GM: add a sheet |
| loading | « Chargement… »; a neutral 16/10 frame until the background loads, tokens placed when it is present | — |
| error | « Impossible de charger cette page. »; background: the frame message; failed write: « L'action n'a pas abouti. Réessayez. » | « Réessayer » |
| connection lost | the banner; rename, visibility, background, add, move, remove disabled (illustrated map: tokens become sheet links, no selection or dragging; graph: selection stays); the loaded map stays | read, open a sheet |
| refusal | unknown or unreadable map, no role or admin: « Page introuvable. »; GM in player mode on a hidden map: its own sentence | « Mes univers », « Quitter le mode Joueur » |
| long content | an 80-character title wraps; 100 elements: titles cut at 24 characters (full title in « Sur la carte », which scrolls); a very wide or tall image keeps its ratio; phones: full-width frame, one column | — |
| text | loading « Chargement… » in the block; save failed « Impossible d'enregistrer le texte. », draft kept, « Réessayer »; version changed (409) « Recharger »; connection lost: « Enregistrer » inactive, draft kept; 5,000 characters: the block scrolls inside the page | — |
| sheet line | attach, change or detach failed « Impossible de rattacher la carte. », nothing changed, « Réessayer »; choice window: « Aucune fiche trouvée. » or « Impossible de charger les fiches. » with « Réessayer », « Annuler »; a very long title wraps on two lines at most, the full title in the link's `title` | — |
| background | over the limit: « Image trop lourde : <N> Mo au plus. », the background unchanged | choose another image |

*Criteria.*
- Given the illustrated « La ville de Brume » with a background, where Antor places « Maître Aldric » and « Les Ombres de Fer » (a faction of which Léa reads no section) then makes it visible, when Léa opens it she sees the background and Aldric's token, neither the faction's token nor its title in « Sur la carte »; touching Aldric's token reaches his sheet.
- Given the same map, when Antor switches to player mode he sees exactly what Léa sees; when he hides the map, Léa, on reload, sees « Page introuvable. » and the map is gone from her list.
- Given Antor moving Aldric's token then reloading, it is at its new position; a failure during the move returns it to the old one and shows « L'action n'a pas abouti. Réessayez. ».
- Given the graph « Les factions » with « Les Lames Grises », « Les Corbeaux » and « La Guilde », the relation « allié de » from the first to the second carried by a section Léa does not read, and « rival de » from the first to the third carried by a section she reads: Antor sees both links, Léa sees only « rival de »; had she not read « La Guilde » she would see two nodes and no link.
- Given a graph where Antor also placed « Les Ombres de Fer » (Léa reads none of its sections), Léa sees neither its node nor its links, and no trace of the absence.
- Given « plan.pdf » chosen as a background, the refusal appears and the previous background stays; the background address of a hidden map answers 404 to Léa.
- Given Léa on a map, when she forces the address of a GM action, she receives 403.

### Neighbouring screens that show maps

- **E-3, block « Cartes visibles »** (a block file found by the block registry): the maps visible to players, five at most, alphabetical, each a thumbnail with a map icon, title and form, then « Toutes » to E-10. The GM sees what the table sees; « MJ seul » maps are on E-10. States: empty, GM « Aucune carte visible des joueurs. » and « Toutes », player no block at all (neither title nor count); error « Impossible de charger les cartes. » with « Réessayer »; beyond five maps, five and « Toutes ». Given two visible maps and one « MJ seul », Léa's block lists two, and so does Antor's.
- **E-9, block « Cartes »** (after « Relations »): the maps attached to the sheet that the reader may read (GM: all, with the pill « Cachée aux joueurs », `Pastille` `sens="mj"` with the `lock` icon, on a hidden one; player: the visible ones; GM in player mode: as a player), each a line « <titre> · <forme> » opening E-11. Absent when there is none for this reader; no count of hidden ones. Loading: its own « Chargement… »; error « Impossible de charger les cartes. » with « Réessayer », the other blocks untouched.
- **E-5, panel « Limites »** (instance admin only): « Taille maximale d'un fichier (Mo) », a number from 1 to 500 (75 by default), « Enregistrer »; out of range « Entre 1 et 500 Mo. »; the note says the limit applies to the next uploads of sounds, files and map backgrounds. It is the one limit of AD-69.
- **E-18, batch report**: the counters carry the nature « cartes »; a write refused by its fingerprint shows its key and « modifiée depuis la lecture ».

Components: nothing new and no token. E-11 uses `Bouton` small for « Rattacher… / Changer de fiche… / Détacher », a `Fenetre` around `ListeRecherche` (`frontend/src/ecrans/fiche/liste-recherche.tsx`) for the choice, `Panneau`, `Markdown` and `Editeur` for « Texte », a `Panneau reserveMj` for the GM block. E-9's block uses `BlocSection` and `LigneRelation` in a variant « target then type, no arrow ».

## Data

Two tables, plus the columns of the import. Background bytes are not in the database: they live under the attachments directory (AD-7, AD-69).

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `cartes` | `id`, `univers_id`, `titre`, `forme` (`illustree` \| `graphe`), `visible` (boolean), `fond` (disk file name, UUID, optional), `fond_type` (MIME type detected by the server), `cle_origine` (text 1–200, optional), `fiche_id` (attached sheet, optional), `texte` (Markdown with GM blocks, 0–5,000 characters), `texte_public` (the text without its GM blocks), `version`, `cree_le` | `univers_id` → `univers`; `titre` 1 to 80 characters; `forme` limited to the two values and never changed; `visible` false at creation; `fond` and `fond_type` present together or absent together, and absent from a graph (`CHECK`); unique `fond`; unique `(univers_id, cle_origine)` where the key is set; `fiche_id` → `fiches` ON DELETE SET NULL; index on `univers_id`; a map is never deleted by a gesture |
| `elements_carte` | `id`, `carte_id`, `fiche_id`, `x`, `y` (real numbers, percentage, AD-70), `cree_le` | `carte_id` → `cartes`; `fiche_id` → `fiches` ON DELETE RESTRICT (safety net: `supprimerFiche` first removes the sheet's placements); `UNIQUE (carte_id, fiche_id)`; `x` and `y` both null or both between 0 and 100 (`CHECK`) |

Other data touched: `reglages_instance` holds the one limit `fichiers_max_mo` (1–500, absent = 75), read by the upload checks and set by the instance admin only; `lots_import` counts the nature `cartes`. A map's text carries no `[[…]]` link: no row in `liens`. A map attaches to at most one sheet, a sheet has any number of maps. The fingerprint of a map is computed, never stored (`services/empreintes.ts`).

What the database does not express and the service enforces: an element's sheet is in the same universe as the map; an illustrated map carries elements with positions, a graph elements without (AD-43); at most 100 elements per map and a sheet once per map (AD-72); only a GM outside player mode creates a map, configures it (title, visibility), changes its background, places, moves or removes an element, attaches it or writes its text; a background is an image of at most `fichiers_max_mo` (AD-69). Removing an element deletes its row, never the sheet.

Rights of reading, evaluated for the caller's account and mode (AD-68): a map is readable by a GM outside player mode or when it is visible; an element is returned if its sheet is readable (AD-38); graph links are never stored (AD-41): for two returned elements A and B, an « A → B, nature » link exists for each relation of a section of A that the reader reads, that targets B and that is readable under both guards of AD-64, through the same relation-reading function as the sheet; no response says how many elements or links were filtered out. A player's list contains only visible maps; a GM in player mode sees the same list. The text is read under the map's visibility, GM blocks for the GM only (AD-114); the attached sheet is named only to a reader who may read it. The import token reads what its GM reads.

Routes (`/api/univers/:id/…`, in the guarded scope):

| Route | Role |
|---|---|
| `GET\|POST /cartes` | List the readable maps (`?curseur`, at most 100 per page); create `{titre, forme}` (`forme` required in JSON; `illustree` \| `graphe`), or multipart with `titre` and `forme` before `fichier` (the background of an illustrated map). GM outside player mode only (AD-72) |
| `GET\|PATCH /cartes/:cid` | `lireCarte`: map, elements and links already filtered (AD-68); `?mode=joueur` reads as a player (403 `mode_joueur` for a GM if the map is not visible); a played battlemap adds the table's filter. `PATCH` configures `{titre?, visible?}`, the attached sheet and the text (with the version read) |
| `PUT\|GET /cartes/:cid/fond` | Replace the background (multipart, field `fichier`, image of at most `fichiers_max_mo`; 413 `fond_trop_lourd`); read it (the account's actual permission, no mode) |
| `POST /cartes/:cid/elements`, `PATCH\|DELETE …/elements/:eid` | Place `{ficheId, x, y}` (`x` and `y` required on an illustrated map, 0 to 100, clamped to the edge, forbidden on a graph: `{ficheId}` only); move `{x, y}`; remove (204, the sheet stays) |
| `GET /cartes`, `PUT /cartes/:cle` (import scope `/api/v1`) | The universe's maps with their fingerprint; assure one illustrated map by origin key (AD-142), `services/import-cartes.ts`, multipart, idempotent, the background kept when the upload carries none |

Refusal codes in `ErreurService.detail`: `fond_invalide`, `fond_trop_lourd`, `position_invalide`, `fiche_inconnue` (invalide), `fiche_deja_placee`, `carte_pleine` (conflit); `champ: fiche` and `champ: texte` (invalide: unknown sheet, text over 5,000 characters); `carte_modifiee` (conflit: the text version moved).

## Invariants

- **One read.** A map is read only through `lireCarte(compte, mode, carteId)`, which filters for the reader; the browser filters nothing (AD-68). An unknown id, a hidden map for a non-GM and a caller with no role are the same `introuvable` (404); a GM in player mode on a hidden map gets `refuse` with `detail: 'mode_joueur'`.
- **Guards of an element.** A token or node is returned only if its sheet is readable (AD-38); a link only if its relation is readable under both guards of AD-64 and both ends are returned. No count, no placeholder, no marker of what is missing.
- **Links are derived.** Graph links are never stored (AD-41): they come from `lireRelations` per readable section. The label is the nature's, the qualifier after it.
- **Layout is the browser's.** The graph layout is a pure deterministic function applied to the graph the server returned (AD-42, AD-71); the server stores no node position.
- **One elements table** (AD-43): the shape of the map, fixed at creation, imposes the shape of its elements.
- **Position.** Two numbers from 0 to 100, percentages of the frame, two decimals; last write wins (AD-70).
- **Limits.** 100 elements per map, a sheet once per map, a sheet of the map's universe (AD-72).
- **Writes.** GM outside player mode only: `introuvable` if the caller cannot read the map, else `refuse`.
- **Background.** An image sniffed from its bytes, written only through `stockage.ts`, replaced write-first, served behind the readability check, no removal without replacement; its limit is the instance setting `fichiers_max_mo` (AD-40, AD-69). `ouvrirFond` takes no mode.
- **Attachment and text.** `cartes.fiche_id` is set null when the sheet goes; `texte_public` is written with `texte` at each write, a player is served it; a text write by the screens carries the version read, a stale one is 409 `carte_modifiee`; the import writes the text without a version check and is guarded by the fingerprint alone (AD-142).
- **Import.** `PUT /cartes/:cle` creates illustrated maps only, writes `cartes` itself inside `avecContexte` (origin `import`) with the same guards, is idempotent (`inchangee` on same fields and same background SHA-256), never deletes a map, and counts under the nature `cartes` (AD-142).

## Decisions

Each decision is stated here; this subsystem has no separate ADR file.

- **AD-38 — A map element is returned only if its sheet is readable.** An element (token or node) reaches a reader only if its sheet is readable by that reader (`peutVoirFiche`; a GM outside Player mode reads every sheet of the universe). Otherwise it is absent from the response, from « Sur la carte » and from the graph, with no count and no marker. The same rule names the sheet a map is attached to (AD-142) only to a reader of that sheet.
- **AD-40 — A map background is an image uploaded to the map, stored on disk like an attachment and served by a route that rechecks map readability.** The bytes live under the attachments directory, written through `stockage.ts`; the database keeps the file name and detected type. The route rechecks on every request that the caller may read the map: the background of a hidden map answers 404 to a player. Size, type and replacement are AD-69.
- **AD-41 — Graph links are derived from relations on read.** A graph stores only its elements. For two returned elements A and B, one link exists per relation carried by a section of A that the reader reads, that targets B, and that is readable under both guards of AD-64 (same function as the sheet, `lireRelations`). A link is returned only if both ends are. Its label is the nature of the relation, then the qualifier; it carries `nature` and `qualificatif`. Two readers of the same graph can see different links.
- **AD-42 — Graph layout is computed in the browser.** Node positions are computed from the graph the server returned; the server stores none, so a layout cannot betray hidden nodes. The GM does not move a node.
- **AD-43 — Token and node: a single elements table, with shape imposed by the map type.** A token and a node are rows of `elements_carte` (map, sheet, `x`, `y`). The shape of the map, fixed at creation, imposes the shape of the row: an illustrated map carries positions, a graph does not.
- **AD-68 — A map is read through a single function.** `lireCarte(compte, mode, carteId)` returns the map, its elements and, for a graph, its links, already filtered for the reader; the browser filters nothing. A map is readable by a GM outside Player mode or if it is visible; otherwise 404, like an unknown address. An element is returned only if its sheet is readable (AD-38), a link only if its relation is readable (AD-64) and both ends are returned. No response carries a count or marker of what is missing. A GM in Player mode on a hidden map gets 403 `mode_joueur`. Writes: a caller who cannot read the map gets `introuvable`, a reader who may not write gets `refuse`.
- **AD-69 — A map background.** An image (PNG, JPEG, GIF, WebP, recognised by signature as in AD-66; anything else is refused) of at most the instance setting `fichiers_max_mo` (1 to 500 MB, 75 by default; beyond it 413 `fond_trop_lourd`), written through `stockage.ts`. Replacing writes the new file, changes the row, then deletes the old one; there is no removal without replacement. Served by `GET /api/univers/:id/cartes/:carteId/fond`, which rechecks readability on every request (no mode) with the headers of AD-66. It has storage of its own and does not use the media library. Rejected: reusing the attachment deposit; no size limit. Backgrounds already posed stay when the limit is lowered.
- **AD-70 — Token position.** Two numbers from 0 to 100, percentages of the width and height of the map frame, rounded to two decimals; out-of-range values are clamped. The frame takes the aspect ratio of the background (16/10 without one), so a position survives resizing and a background swap of the same ratio. No version, no lock: the last write wins. Rejected: pixels.
- **AD-71 — Graph layout.** A pure, deterministic browser function (`disposition.ts`, no dependency): start on a circle in title then id order, then 300 iterations of force-directed placement (repulsion between nodes, attraction along links), applied only to the graph the server returned. On screen each node takes its own cell of a 150 × 70 px grid, so nodes never overlap. Rejected: a graph library; storing the layout.
- **AD-72 — Limits.** At most 100 elements per map (`MAX_ELEMENTS_PAR_CARTE`), a sheet at most once per map, no ceiling of maps per universe. An element needs a sheet of the same universe; positioned on an illustrated map, not on a graph. Removing an element never touches the sheet. Only a GM outside Player mode creates or configures a map and places, moves or removes an element. The 101st element is refused (« Cette carte porte déjà 100 éléments. »).
- **AD-142 — Maps in the import, attached to a sheet, with a text.** `PUT /cartes/:cle` (multipart: `titre`, `visible`, `fiche` (a key or null), `texte`, then `fond`) assures one illustrated map; any other `forme` is a 400. Idempotent (same fields and same background SHA-256 → `inchangee`), counted under the nature `cartes`. A map attaches to at most one sheet (`fiche_id`, null when the sheet goes). The text is Markdown with GM blocks rendered by the shared renderer (AD-96, AD-114): `texte_public` is written with `texte`, a player is served it, `[[…]]` links are inactive there. On screens a text write carries the version read; a stale one is 409 `carte_modifiee` (AD-59). The import is guarded by the fingerprint alone (412, AD-140). `fiche` absent leaves the attachment, `null` detaches it; a new map without `fond` has no background (`GET /cartes` gives a null SHA-256); `fond` absent on an existing map leaves it. An unknown sheet key is a counted 400 `invalide` with `champ: fiche`, nothing written. Rejected: a background from the media library; a map deleted by the import.
