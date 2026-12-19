# Kanevas — screens

> **E-6 Campagne and E-7 Scénario no longer exist** (`kanevas-scenarios-suivi`): remaining references in the dated sections below describe an adventure's sheet (E-9) and its block; the screen table below is authoritative.
>
> Product documentation (see `docs/parcours.md`). At scoping time, a broad outline: each screen, how
> it is reached, what it is for, what each role does there. Each screen's states and finished
> mockup are detailed in the slice that builds it.

> **Built so far**: E-1, E-2, E-3 (name, navigation and blocks: game system, ongoing campaigns, latest session reports, preparation for the GM, visible maps), E-4, E-5 (Administration), E-13, E-8 (with
> search within a type, in a grid of illustrated cards), E-9 (with the « Relations » and « Pièces jointes » blocks, the header illustration, inline title and « Supprimer la fiche… »), E-10 and E-11 (maps and graphs), E-12 (Assistant), E-14 (Settings, with « Supprimer l'univers »), E-15 (Game system, at `/systemes/:sid`), E-16 (Game systems), E-17 (Search), E-18 (API access), E-19 (Media library), the « Campagne » line of E-9, the session
> and sidebar.

## Format

Web. Desktop first for writing (mouse, keyboard, dragging tokens); phone for reading
(touch, one column). Dark and light themes.

## Navigation

> **Being replaced** (`kanevas-navigation-univers`): the universe menu and the frames by nature of screen of « Framing of `kanevas-navigation-univers` » (end of this file) replace this sidebar inside a universe. This section describes what is built until the epic's slices land.

Until the epic's slices land, a single sidebar on every screen within a universe (this is the sidebar the menu replaces; outside a universe, `Barre.tsx` stays):

- at the top, the **universe selector** (the account's universes, with its role as a badge);
- **« Vue d'ensemble »** · **« Comptes-rendus »** · **« Cartes »** · since `kanevas-import`, **« Médiathèque »** (E-19);
- **« Lore »**: « Personnages », « Lieux », « Factions », « Objets », « Événements », « Quêtes » — since `kanevas-import`,
  the **types enabled for the universe** (B-42), in the order of the product's list: « Personnages »,
  « Lieux », « Factions », « Objets », « Événements », « Quêtes », « Créatures », « Races », « Vaisseaux », « Savoirs », « Récits », « Règles »,
  « Notes »;
- since `kanevas-import`, at the top of the sidebar below the universe selector: **« Rechercher »** (E-17;
  shortcut `/` outside a field);
- for a GM: **« Univers »** ▸ « Membres », « Paramètres », and since `kanevas-import` **« Accès par API »** (E-18); *(kanevas-synchro)* **« Historique »** (E-24); for every account, in the account menu: **« Mes jetons d'API »** (E-23);
- for an instance admin: **« Administration »**;
- at the bottom, the **account**: the avatar and username, opening a menu — the username, the
  **theme** (three-icon toggle: « Clair », « Sombre », « Système ») and « Se déconnecter ». Theme and
  sign-out controls are not spread across the sidebar.

Each item has its icon (`docs/charte.md`, “Icons”); the current item is marked. On
phones (below 760 px), the sidebar is a drawer under a « Menu » button at the start of the
top bar.

Above each screen within a universe, a **top bar**: the breadcrumb trail (universe › type ›
sheet; since `kanevas-import`, universe › type › readable ancestors › sheet, B-35; on phones (≤ 760 px), the universe seal and type label disappear, and at 480 px and below ancestors collapse (a « … » menu from two ancestors): see E-9) and, on screens that have it, the
GM mode / Player mode toggle.

Outside a universe (E-1, E-2, E-5, E-15, E-16), a reduced sidebar: **« Mes univers »**, **« Systèmes de
jeu »**, **« Administration »** for an instance admin (with, under it, the sub-item « Bibliothèque agentique » to E-39, *`kanevas-agentique`*), and the account at the bottom. From a universe, the
universe selector menu leads to **« Mes univers »** and **« Systèmes de jeu »**; the system link on E-3 and
E-14 leads to its page (E-15), outside the universe (decision of 2026-10-06, AD-94). An admin who is also a member of a universe keeps the
**« Administration »** link in the universe sidebar, under an « Instance » section; the link « Bibliothèque agentique » is not repeated there (E-39 is reached through E-5, `kanevas-agentique`).

The **assistant** is a floating « Demander à Kanevas » button on every screen within a universe,
outside the sidebar; it does not exist outside a universe. A GM sees the **« Mode MJ » / « Mode Joueur »** toggle in the top bar of screens that
have it (sheet, map and, since `kanevas-import`, search E-17).

## Inventory

| Screen | Reached from | Purpose | Journeys |
|---|---|---|---|
| **E-1 Home** | sign-in (Authelia's page, no brand); Kanevas brand (Marge icon) of the bar | see the account's universes and role in each; create one; see its username | P-1, P-6 |
| **E-2 Create a universe** | E-1 | name, description; the creator becomes GM | P-1 |
| **E-3 Universe overview** | E-1; universe selector; E-5 (admin who has become a member) | active campaigns (*`kanevas-scenarios`*: « Campagnes en cours », the adventures), latest reports, preparation (GM), visible maps | P-2, P-3, P-4, P-6 |
| **E-4 Members** | « Univers » navigation (GM) | list, add by username, change role, remove | P-2 |
| **E-5 Administration** | navigation (instance admin) | list the instance's universes, manage their members — never their content; set the assistant token (B-51), connect or disconnect the image engine *(`kanevas-connexion-codex`)*; *(`kanevas-agentique`)* link « Bibliothèque agentique » (E-39) *(`kanevas-synchro`: see all API tokens, change their accesses, revoke them, B-95)* | P-2, P-15, P-25 |
| **E-39 Library of agentic elements** | E-5 (sidebar and panel list); `/administration/bibliotheque` | *(`kanevas-agentique`)* read-only list of the assistant's agentic elements: kind, origin, what it does, where it is active (administrator) | P-37, P-39 |
| **E-6 Campagne**, **E-7 Scénario** | *retired (`kanevas-scenarios-suivi`)* — an adventure is a sheet: its list is E-8 of the « Aventure » type, its page E-9, with the blocks « Préparation » and « Comptes-rendus » | — | — |
| **E-8 Sheet list** | « Lore » navigation | sheets of one type that the account can read, in a grid of illustrated cards; search within that type; create (GM); *(kanevas-scenarios)* « Aventure » type: status badge and filter, status menu (GM), « Nouvelle aventure » with sub-type | P-3, P-6 |
| **E-9 Sheet** | E-8; a token; a link; E-13 | read and write permitted sections; add, reorder, remove a section, set its audience, relate (GM); attach a file (both addition paths, AD-111), restrict a file to the GM (GM), remove a reference; set the subtype (GM); set, replace, remove the illustration (GM); Player mode toggle (GM). A session report opens here. ; *(kanevas-scenarios)* on an adventure: the status line and its menu (GM) | P-3 to P-7 |
| **E-10 Maps** | « Cartes » navigation | readable maps; create an illustrated map (with its background image) or a graph (GM) | P-3, P-9 |
| **E-11 Map** | E-10; E-3 | illustrated map: background, tokens; graph: nodes and links. GM: upload or change the background, place elements, make visible, Player mode. Player: open a token's sheet (`kanevas-navigation-univers`, B-167: touching a token or a node selects it, « Fiche » opens the sheet in E-43). | P-3, P-6, P-9 |
| **E-12 Assistant** | floating button, on every universe screen | converse; see what the assistant has written, with a link; GM: update proposals (current/proposed, **« Appliquer »**, **« Abandonner »**) | P-3, P-5, P-6, P-7 |
| **E-13 Session reports** | « Comptes-rendus » navigation; E-3 | all readable session reports in the universe, newest first, with their campaign (*`kanevas-scenarios`*: the adventure it names, campaign or scenario) | P-4, P-5 |
| **E-14 Universe settings** | « Univers » navigation (GM) | name, description, game system (choose from the catalogue, create one) | P-8 |
| **E-15 Game system** | E-16; link from E-3 and E-14; E-5 (admin) | *(amended, `kanevas-systemes-jeu`)* the system's elements as sheets (list, read; add, edit, delete: GM of the system) and the « MJ du système » list (admin; since `kanevas-espace-systeme` the entry « Membres », no tab); readers of an attached universe read only; outside a universe's frame; *(`kanevas-espace-systeme`)* a set of addresses behind the system's own sidebar (types, « Membres », « Paramètres », « Accès par API », « Vos univers »), no tabs (built so far: types, « Membres », « Paramètres » — `kanevas-espace-systeme-barre` — and « Vos univers » — `kanevas-espace-systeme-univers`; « Accès par API » is a later feature of the epic) | P-8, P-40 |
| **E-40 System API access** *(kanevas-espace-systeme)* | E-15 bar: « Système de jeu » ▸ « Accès par API » (GM of the system) | the address of the system's import API; the writes scripts made on its elements, newest first, with the author and the token | P-41 |
| **E-41 System universes** *(kanevas-espace-systeme)* | E-15 bar: « Vos univers » (any account with a role in an attached universe) | one card per attached universe in which the account has a role, each leading to the universe | P-40 |
| **E-16 Game systems** | reduced sidebar; universe selector menu | systems attached to the account's universes, each with those of its universes using it; *(amended, `kanevas-systemes-jeu`)* plus the systems the account is a GM of, even with no universe (`GET /api/systemes`, AD-155) | P-8 |
| **E-17 Search** *(kanevas-import)* | « Rechercher » in the sidebar; `/`; a label tapped on E-9 ; *(kanevas-fiches-liees)* « Chercher parmi » of a « Fiches liées » block | search all types, titles, aliases and readable sections; filter by type; *(kanevas-fiches-liees)* advanced search: linked to a sheet, by nature, sub-places included, alive / dead and by label; *(kanevas-scenarios)* the status badge of an adventure result | P-12, P-10, P-17 |
| **E-19 Media library** *(kanevas-import)* | « Médiathèque » navigation; « Choisir dans la médiathèque » in the editor and illustration (E-9) | see files (images, documents) accessible to the account and where they are used; GM: add, rename, set visibility, delete | P-16, P-10 |
| **E-18 API access** *(kanevas-import)* | « Univers » ▸ « Accès par API » navigation (GM) | create, list, revoke the universe's API tokens; see import batches and their refusals *(`kanevas-synchro`: batches only; tokens move to E-23 and E-5)* | P-10 *(P-11 replaced by P-25)* |
| **E-23 My API tokens** *(kanevas-synchro)* | account menu (every account) | create, change the accesses and permissions of, revoke one's API tokens, systems included (« Systèmes de jeu » block); the value shown once (B-94); *(`kanevas-agentique`)* for the instance administrator only, the level « Administrateur » (built by `kanevas-sons-administration`, AD-sons-8; nothing added here, AD-agentique-6) | P-25, P-28 |
| **E-20 Tools** *(kanevas-outils)* | « Outils » tab of E-14 (universe); the « Outils » block of « Paramètres » of E-15 (system; `kanevas-espace-systeme`, no tab there) | enable a tool, set its visibility per role and its settings (system value, universe value), import a catalogue (preview then confirmation), see dependencies, disable, delete data; the system's responsible | P-17, P-21 |
| **E-21 Galaxy map** *(kanevas-outils)* | E-10 (a tool map); E-3; a shareable link | explore the grid, measure, calculate a route; GM: place, promote, plot, draw, Player mode, GM document | P-18, P-20 |
| **E-22 Ship designer** *(kanevas-outils)* | « Outils » sidebar; a ship sheet's managed section (E-9); a shareable link | readable designs list and a design's workshop: choices, budgets, warnings, save, recalculate | P-19 |
| **E-25 Asset library** *(kanevas-battlemap)* | « Bibliothèque » (Outils bar, tool `battlemap/assets`); the library panel of E-28 | assets by category (grid of cards), search, filters; GM: drop or pick images, edit category / footprint / top-down / tags / visibility, remove | P-26 |
| **E-26 Art direction** *(kanevas-battlemap)* | tab of E-25 (GM) | the style text and the reference images; edit, ask the assistant, « Annuler » the last assistant change | P-26 |
| **E-27 Asset generation** *(kanevas-battlemap)* | tab of E-25 (GM), only when an image engine exists | write the list, start a batch, follow it, accept / regenerate with a remark / discard each draft | P-26 |
| **E-28 Map editor** *(kanevas-battlemap)* | E-10 (a composed map); a link | grid, floors, walls, assets, layers, selection, undo; link a sheet; « Jouer » | P-27 |
| **E-29 Play** *(kanevas-battlemap)* | E-28 « Jouer »; E-10 | GM: tokens, fog, shared view, display status; player: the revealed map, the tokens she is shown (she drags her own, P-29 « Play remotely »), « Suivre le MJ » | P-28, P-29 « Play remotely » |
| **E-30 Table display** *(kanevas-battlemap)* | E-29 « Écran joueurs » (a link to open on the second screen) | read-only, chrome-less, follows the GM's view and fog | P-28 |

Screens **modified** by `kanevas-outils`: **E-9** (managed section: « Générée par … » banner, rendering
by its component or its text version, « Outil désactivé »; no editor on a managed section),
**E-10** (maps from an enabled, visible tool join the list, with their visibility; « Nouvelle carte » ▸ « Carte de la galaxie » if the tool is enabled, GM), **E-14** and **E-15** (the « Outils » tab, and the system's responsible on E-15), **E-18**
(a token's scope per tool; tool batches), **E-12** (assistant tools), the sidebar
(an « Outils » section, below).

Screens **modified** by `kanevas-import`: **E-8** (enabled types, tree view, subtype on the
card, « Sous-type » filter, « Sous-type » creation field, illustration under both guards),
**E-9** (Markdown, links, GM blocks, ancestor trail, « Contient » and « Mentionnée dans » blocks, aliases and
labels, editable subtype, media library files — both addition paths, the « Pièces
jointes » reference block, illustration, « réservé au MJ » notices —, sheet menu: rename,
change type, move, delete, source key), **E-7** and **E-15**
(Markdown content), **E-14** (« Types de fiche », « Supprimer l'univers »), **E-15** (system's « Types de
fiche »), **E-13** (ordered by original date), the sidebar; **E-5** (« Jeton de l'assistant », B-51).

The server's sign-in pages (« Connexion refusée », « Connexion indisponible », reached
from P-1) and the stub mode banner are described under “Session and sign-in”.

Outside the product: in stub mode only (AD-55), the test account selection screen and the « mode
bouchon » banner — without `E-n` or six states, they do not exist in production.

## Roles × screens × actions

« — »: the screen is not offered (absent from navigation; forcing the address displays « Page introuvable. » and the API returns 404). E-15 and
E-16 live outside universes: their cells describe the role in a universe attached to the system.

| Screen | GM | Player | Instance admin (no role in the universe) |
|---|---|---|---|
| E-1 | own universes, create | own universes, create | own universes, create |
| E-2 | create | create | create |
| E-3 | everything | no preparation or scenarios ; *(kanevas-scenarios)* « Campagnes en cours »: those he reads, with their status | — |
| E-4 | everything | — | — (through E-5) |
| E-5 | — | — | list universes and their members; add, change a role, remove a member; see assistant token status, connect or reconnect the subscription; *(kanevas-synchro)* set the maximum size of a map background (B-89); see all tokens, change their accesses and permissions, revoke them (B-95, B-jeton-2); *(kanevas-suggestion-comptes, B-156)* suggest existing accounts in the selected universe's member field (the route is Admin's alone: a Player or GM gets « Page introuvable. », and the field is not theirs to see) ; *(kanevas-agentique)* the link « Bibliothèque agentique » to E-39 ; *(kanevas-systemes-jeu)* list the systems (name, universes, number of GMs) and open one (its « Membres » entry, `kanevas-espace-systeme`; formerly the « MJ du système » tab) |
| E-39 | — (« Page introuvable. ») | — (« Page introuvable. ») | read the library of agentic elements (no add, edit, import or withdraw); a user with no role: « Page introuvable. » (no column of its own: it reads like a player) |
| E-6 | *retired (`kanevas-scenarios`)* | — | — |
| E-7 | *retired (`kanevas-scenarios`)* | — | — |
| E-8 | read, search, create; each sheet's thumbnail (its illustration, or the drawn fallback; *(kanevas-fiche-image-astre)* a live image under the same rule as E-9) ; *(kanevas-fiches-liees)* the mark on the thumbnail (Mort, Morte, Détruit, Détruite, Éteinte depending on the type), the type's filter (Vivants / Morts, Intacts / Détruits…) ; *(kanevas-scenarios)* for the « Aventure » type: the status badge, the « Statut » filter, the status menu on a card or a tree line (outside player mode), the creation form with sub-type suggestions and « Visible des joueurs » ; *(kanevas-fiche-mj-seul)* the « MJ seul » badge on a sheet players cannot see, the « Visibilité » filter | read, search; thumbnails of visible sheets *(kanevas-fiche-image-astre: a live image only if she reads the body's system, otherwise the drawn fallback — the same for the GM in Player mode)* ; *(kanevas-fiches-liees)* the « gone » mark and its filter, the same as the GM sees them (the « Marquer … » entry is on E-9 only, hidden from a player) ; *(kanevas-scenarios)* adventures: the status badge and the « Statut » filter; the status menu and « Nouvelle aventure » ; *(kanevas-fiche-mj-seul)* no « MJ seul » badge, no « Visibilité » filter (**hidden**) | — |
| E-9 | everything; managed section: « Ouvrir dans l'outil », « Recalculer », « Proposer un recalcul », « Voir la proposition » (never an editor); Player mode; relate and remove relations; set, replace, remove the illustration (outside Player mode); *(kanevas-fiche-image-astre)* a live illustration (a body's image), which « Remplacer » replaces by a file, and, outside Player mode only, when its body is gone, « L'astre de cette illustration n'est plus lié à la fiche. »; *(kanevas-synchro)* the « Cartes » block: all the attached maps, « Cachée aux joueurs »; in Player mode, as a player ; *(kanevas-import)* subtype, restrict a file to the GM, see a file awaiting import (tile) ; *(kanevas-taille-images)* the « Image » button (size, placement) in « Écrire », outside player mode — **hidden** in player mode | readable sections; write permitted ones; readable relations (section and target); their attachments; see the illustration, never set it; *(kanevas-fiche-image-astre)* a live illustration only if she reads the body's system, otherwise no frame; a managed section: banner and state, « Ouvrir dans l'outil » (author) and « Recalculer » (author with the tool's usage and « L'auteur l'écrit »), never an editor; *(kanevas-synchro)* the « Cartes » block: the visible attached maps ; *(kanevas-import)* in a section they write, add a file or choose a visible one (both paths of B-55) and remove a reference; files under both guards; never set visibility (**hidden**); a file awaiting import: nothing (**hidden**) ; *(kanevas-taille-images)* the « Image » button in the sections he may write — **hidden** elsewhere | — |
| E-10 | everything, tool maps (the galaxy) included, with « MJ seul » on those not visible; « Nouvelle carte » ▸ « Carte de la galaxie », « Rendre visible » / « Cacher aux joueurs » | visible maps, tool maps included when visible and the tool is visible to their role (otherwise absent); « Nouvelle carte », « Carte de la galaxie » and « Rendre visible » / « Cacher aux joueurs » **hidden** | — |
| E-11 | everything; Player mode; *(kanevas-synchro)* write the text, attach or detach a sheet (outside player mode; **hidden** in player mode) | read a visible map, open a sheet; *(kanevas-synchro)* read the text without its GM blocks, open the attached sheet; never write the text nor attach (**hidden**) | — |
| E-12 | GM catalogue (including image generation, if an image engine is available); *(kanevas-battlemap)* the eight battle-map tools (`bm_*`) and the blocks « Direction artistique modifiée », « Lot préparé », « Carte composée »; proposals: only the requesting GM sees, applies, abandons them | Player catalogue (no image: the tool is absent, the assistant answers that it cannot); proposals: **hidden** (neither tool nor block; what is checked is the absence of a proposal and block, not the assistant's free text) | — |
| E-26, E-27, E-28 *(assistant additions)* | « Demander à l'assistant », the « Annuler » banner (E-26); « Préparé » batch (E-27); a composed map, « MJ seul » (E-28) | **hidden**: « Page introuvable. » | « Page introuvable. » |
| E-13 | all session reports ; *(kanevas-scenarios)* the adventure of each, « Aventure supprimée » when it is gone | readable session reports ; the adventure column only for an adventure he reads (**hidden** otherwise, deleted or closed alike) | — |
| E-14 | everything; « Supprimer l'univers » (*kanevas-import*) | — (« Page introuvable. ») | « Page introuvable. » |
| E-15 (outside a universe; columns describe the role in a universe **attached to the system**; *amended by `kanevas-systemes-jeu`, AD-152*: the write right is the **system's GM**, never the universe's role) | read; « Lecture seule » badge; « Paramètres » (types read-only, « Outils ») outside player mode; « Nouvel élément », edit, « Supprimer l'élément » only if also a GM **of the system**; entry « Membres » absent | read (« Lecture seule »); no write control, no « Membres » entry, **no « Paramètres »** (see the matrix of a system below) | « Page introuvable. », unless a member of an attached universe (that column applies) or a GM of the system |
| E-15, GM **of the system** (any role in a universe, or none) | elements: read, « Nouvel élément », edit, delete; entry « Membres » absent | same | same; no universe needed |
| E-15, **instance admin** | entry « Membres » (« Ajouter », « Retirer »), plus the other columns' rights if also member of an attached universe or GM of the system; the admin who is neither sees that sole entry, no element, no « Nouvel élément » | not applicable (the admin has no « Joueur » role here: a player member of an attached universe falls in the player column of the first row) | not applicable: this row is the admin without a role, who sees the sole « Membres » entry |
| E-9 in a system space (`/systemes/:sid/fiches/:fid`) | read-only unless GM of the system (full editor, « Supprimer l'élément »); a section reserved to GMs of the system is absent for a reader | read-only, player-readable sections | « Page introuvable. » unless GM of the system |
| E-9 of a system element opened from a universe | banner « Élément de <système> — lecture seule »; the button « Personnaliser pour cet univers » (slice `surcharge`) only for a GM outside player mode | banner; the button is **absent** (hidden, never greyed) | no role: the element is not offered (« Page introuvable. » by address) unless the account is a GM of the system (E-9 of the system space) |
| E-16 (outside a universe) | own systems, with own universes and role; *(amended)* also the systems it is a GM of, with no universe of the account | own systems, « Lecture seule » | the systems it is a GM of (the admin reaches the others through E-5); otherwise empty — the screen is offered to every account |
| E-17 *(kanevas-import)* | search all sheets in the universe, including GM blocks; in **Player mode**, as a player (no GM blocks or sheets unreadable by a player); filters: enabled types; sheets of disabled types remain results under « Tous » | search readable content, excluding GM blocks; type and label filters from visible sheets only; mode toggle: absent (hidden); GM blocks: excluded from search (never read); « Alias et étiquettes… » on E-9: hidden | — |
| E-8 and E-17 *(amended by `kanevas-systemes-jeu-recherche`)* | the `Pastille` of the system / « Personnalisé » and the checkbox « Masquer les éléments du système » (only in a universe attached to a system; **hidden** otherwise; same in Player mode) | the same, for what he reads | — |
| E-19 *(kanevas-import)* | everything: add, rename, visibility, delete; complete « Utilisé dans » | files visible to players and files they added; « Utilisé dans » restricted to readable sheets; no adding from E-19 (**hidden**; they add a file through a section they write, E-9), no settings or deletion (**hidden**) | — |
| E-18 *(kanevas-import)* | *(kanevas-synchro: batches only; tokens move to E-23, and to E-5 for the admin)* create a token; see and revoke all the universe's tokens (including another GM's); see batches | — (**hidden**: absent from the sidebar, « Page introuvable. » by address) | — |
| E-23 (My API tokens) *(kanevas-synchro)* | its tokens: create, change accesses and permissions, revoke (level « Administrateur » offered to the administrator alone, E-37) | its tokens: create, change accesses and permissions, revoke | its tokens ; the block « Systèmes de jeu » lists the systems the account reads (GM of a system: « Écriture » offered; member of an attached universe, player included: « Lecture »; neither: no block; the admin is no exception, and E-5 shows the owner's lines, not the admin's). The block depends on the account's rights on systems, not on its role in the universe: the two first columns are the same |
| E-24 *(kanevas-synchro)* | read the universe's history, filter, restore a value under 30 days old | — | — |

What `kanevas-scenarios` adds to the lines above: **E-17** — the status badge on the result card of an adventure, for every role that reads the sheet; **E-12** — the GM creates sheets through `creer_fiche` (AD-126), with a « Fiche « X » créée » writing block and « Ouvrir » leading to E-9; the player has no creation tool; **E-18** — no « Campagnes » or « Scénarios » counter in a lot: adventures count among « Fiches ».
| E-20 *(kanevas-outils)* | **on the universe**: enable, override, disable; visibility per role; settings; import the universe catalogue; delete universe data. **on the system**: read only (**hidden**: « Activer », « Importer », « Supprimer les données ») except the **responsible**, who also acts on the system | — (**hidden**: « Page introuvable. ») | — |
| E-21 *(kanevas-outils)* | everything: « Placer un système », « Promouvoir », « Tracer une route », « Dessiner une zone », « Modifier », « Retirer », and in « Galaxie ▾ » « Renommer », « Rendre visible » / « Cacher aux joueurs », « Document MJ… », « Graine… », « Supprimer la galaxie… »; in Player mode all of them **hidden** (the page is the player's), the toggle stays; GM document | explore, measure, route, link; only readable systems, routes and zones; no write actions (**hidden**) | — |
| E-22 *(kanevas-outils)* | all the universe's designs; create, edit, recalculate; set the section's author | designs whose sheet and section they read. **Author** (of the « Caractéristiques » section): edit and recalculate her own design. **Another reader**, and a GM in Player mode on a design he does not author: read-only, « Enregistrer » and « Annuler » **absent** (hidden, not refused; the server refuses a forced write). « Nouvelle conception » is **absent for every player**, the author included (and for a GM in Player mode) | — |

What `kanevas-outils` adds: **sidebar** — an **« Outils »** section, after « Cartes » and before « Lore »,
listing entry points for tools **enabled and visible to the role** (« Concepteur de vaisseaux »); the
galaxy is reached through « Cartes »; a disabled or invisible tool has neither an entry nor an address (« Page
introuvable. »). **E-9** — everyone: a managed section is read like any other, without an editor; GM (outside Player mode) and author, when the tool is open to them:
« Ouvrir dans l'outil ». **E-10** — GM: « Nouvelle carte » ▸ « Carte de la galaxie »; Player: the
tool map, if it is visible and the tool is visible to their role.

What `kanevas-import` adds to existing rows: **sidebar** — everyone: the « Lore » section
shows only enabled types; **E-8** — GM: tree view, creation only in enabled types,
with its « Sous-type » field, the « Sous-type » filter; Player: tree of visible sheets, the
« Sous-type » filter on visible content; creation and its « Sous-type » field are **absent** (not offered). **E-9** — GM: write
Markdown, insert links and GM blocks, rename, change type, move, aliases and labels,
delete (header « ⋯ » menu, outside Player mode), see the source key; Player: plain text title, no « ⋯ » menu or deletion (**hidden**), source key hidden; an instance admin without a role: « Page introuvable. »; read
Markdown, follow links to visible content, « Contient » and « Mentionnée dans » restricted to readable
content; write a permitted section **unless it contains a GM block** (« Modifier » **hidden**); aliases
and labels visible, never editable (**hidden**). **E-14** — GM: « Types de fiche »,
« Supprimer l'univers ». **E-15** — GM of an attached universe: « Types de fiche » (toggles);
Player: read-only list.

An instance admin who is also a universe member, GM or Player, has that role's column within the universe and keeps E-5 through the sidebar's « Instance » section, with the Admin column there (including the « Jeton de l'assistant » panel: E-5 does not depend on the selected universe); outside that universe, the Admin column.

Matrix details: creating a campaign, changing its status and creating a scenario are
GM-only. A section's audience is set inline on the sheet (GM). Creating a sheet opens a
dialog (type already chosen, title) leading to the sheet; creating a map is done inline on
E-10. « Rendre visible » for a map is available on the map (E-11) and in the list (E-10). An illustrated map's background is uploaded at creation (E-10) and changed on the map (E-11);
a map without a background shows its tokens on a neutral background. A
preparation task is added with its category, checked, unchecked; it cannot be deleted.
On E-15, rules, creatures and items receive the same treatment. On E-3, the « Système de jeu » block exists only if the universe is attached to a system (GM and Player).

An account **without a role** in the universe that is not an instance admin (Teo before being added) has, within
that universe, the « Admin » column of this matrix for **that universe's** screens (E-3, E-4,
E-6 to E-14, E-17 to E-19): « — », « Page introuvable. » if the address is forced. Outside universes it keeps E-1,
E-2 and E-16 (empty if it is not a member of any attached universe), and E-15 for its
own universes' systems.

A refusal never reveals that something exists: an unreadable sheet, section or map
is absent, and its address responds like an unknown address.

## States

Each structural screen has the six states of the `ux` skill (empty, loading, error, offline —
the connection is lost and the screen says so, without an offline mode —, refusal, long content): they are described with its finished mockup in the slice that builds it.
Two are set at scoping time because they apply everywhere:

- **empty** for a new account (E-1): says what to do — create a universe, or give its displayed
  username to its GM;
- **refusal** for an unreadable resource: always like an unknown resource.

## Screen details for `kanevas-premiere-fiche`

> E-1, E-2, E-3, E-4, E-8, E-9, the sidebar and session. The six states use
> B-29's vocabulary: **vide**, **chargement**, **erreur**, **connexion perdue**, **refus**, **contenu
> long**. “Not applicable” includes its reason. The mockups authoritative for appearance are listed under “Mockups” (end of document); `e02` predates the style guide (dark theme, the guide's tertiary grey).

**Shared text.**

- *Loading*: « Chargement… » (`role="status"`).
- *Loading error*: « Impossible de charger cette page. » and the « Réessayer » button.
- *Connection lost*: banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien
  n'est enregistré tant qu'elle ne revient pas. »; write buttons are disabled; it
  disappears automatically when the connection returns.
- *Write in progress* (any submission: add, change a role, remove, create, save, set,
  move up, move down, load more): the triggering button displays « … » (everywhere, including E-2) and is disabled
  until the response (a double click sends only once); the rest of the screen remains readable.
- *Write failure*: « L'action n'a pas abouti. Réessayez. » above the affected list or panel;
  the displayed value reverts to its previous value (audience setting, role, order); input
  in progress is kept. Failure of « Charger la suite »: « Impossible de charger la suite. »
  and the button remains.
- *Empty or overlong title* (sheet, section): « Erreur : le titre est obligatoire. » or « Erreur : 120
  caractères au plus. » (80 for a section), below the field.
- *Session expired during input*: the person is taken to sign-in; a section's text in progress
  (E-9) is kept in the browser (`sessionStorage`) and restored on returning to that
  section, until saved or cancelled. E-2, E-4 and E-8 forms are not kept.
- *Refusal*: always « Page introuvable. » and a « Mes univers » link — for an unknown universe,
  a universe without a role, an unreadable sheet, an unknown address. Never « accès refusé ».
- *Expired or missing session*: the page is not shown; the person is taken to sign-in
  (Authelia, or test account selection in stub mode).
- *Stub mode banner* (only with `KANEVAS_STUB=1`, on every page, cannot be dismissed):
  « Mode bouchon — les comptes sont fictifs. Ne jamais l'ouvrir en production. »

### Session and sign-in

- **Test account selection screen** (stub only, `/connexion-bouchon`, rendered by the
  server): one row per account — Antor, Léa, Teo, Mira, Admin — with its groups (Admin:
  « groupes : parents ») and a « Se connecter en tant que … » button. Without `KANEVAS_STUB`, this
  address responds « Page introuvable. ».
- **« Connexion refusée »** (Authelia refused or the callback is invalid): « La connexion a été
  refusée. » and a « Réessayer » link restarting sign-in (same address). No other content.
- **« Connexion indisponible »** (Authelia unreachable): « Authelia ne répond pas pour
  l'instant. Réessayez dans un moment. » and a « Réessayer » link restarting sign-in (return to the sign-in address)
- The session expires after 7 days (AD-56). **« Se déconnecter »** (account menu, sidebar bottom)
  clears the session and leads to sign-in; in stub mode, this is how accounts are switched.
- `GET /api/moi` returns `{username, groups, limites}` for the signed-in account: this is what the sidebar
  displays (the username) and what tests read to check groups. `limites.contenuSection`
  (100,000) is a section's limit, read by the sheet screen (AD-91).

### Sidebar

On every screen within a universe: at the top, the **universe selector** (name, role badge, list
of the account's universes, then « Mes univers » and « Systèmes de jeu » at the bottom of the list); **« Vue d'ensemble »**; **« Comptes-rendus »** and **« Cartes »**; **« Lore »**:
the universe's enabled types (« Aventures » — a type that can be deactivated like any other —, « Personnages », « Lieux », « Factions », « Objets », « Événements », « Quêtes » by default; full list at the top of this document); for a GM, **« Univers ▸ Membres »** and **« Paramètres »**; at the
bottom, the account (avatar and username), opening the account menu: username, theme
(« Clair », « Sombre », « Système », as three icons) and « Se déconnecter ». Outside a universe (E-1,
E-2, E-5, E-15, E-16): the **brand** at the top (the 30 px Marge icon, then « Kanevas »; a link to « Mes univers », charter § 3); « Mes univers », « Systèmes de jeu », « Administration » for an account in the `parents` group (E-5, below) and the account at the bottom. **An item whose screen is not
built is not displayed** (« Comptes-rendus » and « Cartes » are shown). « Paramètres » (E-14) is displayed only for the GM. On phones (below 760 px), the sidebar is a drawer under a
« Menu » button.

| State | What is shown |
|---|---|
| vide | not applicable to the selector: the current universe is always there; the « Lore » section can be empty if all its types are disabled (text below, “Sidebar”); outside a universe, « Mes univers » and « Systèmes de jeu » |
| chargement | the selector displays « … »; fixed items are already present |
| erreur | the selector displays « Univers », without a list (the name is known only from the list that failed to load); « Impossible de charger vos univers. » in the expanded list, with « Réessayer » |
| connexion perdue | the banner; navigation unchanged |
| refus | on « Page introuvable. », the sidebar is that of a screen outside a universe: **no selector**, no universe name, only « Mes univers », « Systèmes de jeu » and the account at the bottom; within a universe, the selector lists only the account's universes |
| contenu long | 100 universes: the selector list scrolls; an 80-character name is truncated with « … » and a tooltip |

### E-1 Home

List of the account's universes: name, start of the description, role badge (« MJ », « Joueur »); a click
leads to E-3. *Since `kanevas-illustrations` (Monsieur's decision of 2026-10-06), a **card
grid**, like E-8 and E-16 (“E-1 as cards”, below).* « Créer un univers » button (→ E-2). The account's username is displayed at the top:
« Connecté en tant que lea ». Order: by name.

| State | What is shown | Available actions |
|---|---|---|
| vide | « Aucun univers pour l'instant. »; « Vous menez une partie ? Créez un univers. »; « Vous êtes joueur ? Donnez votre identifiant à votre MJ : **lea** » | « Créer un univers » |
| chargement | « Chargement de vos univers… » | — |
| erreur | « Impossible de charger vos univers. » | « Réessayer » |
| connexion perdue | the banner; the already loaded list stays visible | open an already listed universe; « Créer un univers » disabled |
| refus | not applicable: the page shows only the account's universes | — |
| contenu long | 100 universes: the list scrolls; an 80-character name is truncated with « … », with the full name in a tooltip; the description fits on two lines | same |

*Criterion.* Given a new account (Teo, never added), when it opens home, it sees
« Aucun univers pour l'instant. » and its username « teo » displayed, and no universe name.

### E-2 Create a universe

A form: « Nom » (required, at most 80 characters), « Description » (optional, at most 500),
« Créer l'univers » and « Annuler » (→ E-1). Creating leads to the universe's E-3, with the creator
as GM (B-2). As soon as a name is entered, the universe seal (its initial) appears as a preview above the title; while the name is empty, nothing appears.

| State | What is shown | Available actions |
|---|---|---|
| vide | blank form, no preview | fill in |
| chargement (écriture en cours) | the button displays « … », disabled | — |
| erreur | « Erreur : le nom est obligatoire. » below the field; or, if creation fails, « L'action n'a pas abouti. Réessayez. » above the form, input kept | correct, retry |
| connexion perdue | the banner; « Créer l'univers » disabled, input kept | wait |
| refus | not applicable: every account can create a universe (B-2) | — |
| contenu long | « Erreur : 80 caractères au plus. » from the 81st character (same text for the description with 500) | correct |

### E-3 Universe overview

The universe's name (title), its description, the role badge, then a **block region**. When
no block renders anything, the region shows « Rien à afficher pour l'instant. Les
campagnes, les comptes-rendus et les cartes s'afficheront ici. »; no counter or dead link.
**Blocks are independent**: each slice adds its own by placing a file in
`frontend/src/ecrans/vue-ensemble/blocs/` whose default export is a `Bloc` (identifier,
roles that see it, rank, component); the registry `frontend/src/ecrans/vue-ensemble/registre.ts`
finds it automatically (a single file, as for screens); it modifies no existing block.

| State | What is shown | Available actions |
|---|---|---|
| vide | the block region's message (above) | navigate through the sidebar |
| chargement | no name, « Chargement… » | — |
| erreur | « Impossible de charger cette page. » | « Réessayer » |
| connexion perdue | the banner, already loaded content | navigate |
| refus | unknown universe or no role for the account: « Page introuvable. » | « Mes univers » |
| contenu long | a 500-character description wraps; an 80-character name wraps in the title | — |

*Criterion.* Given Teo, without a role in Lame d'Ébène, when he opens the universe's address,
he sees « Page introuvable. », without the universe's name.

### E-4 Members (GM)

A list: username, role (« MJ » / « Joueur » list), « Retirer ». At the top, an « Identifiant du
compte » field, the role (Player by default) and « Ajouter ». **« Retirer »** asks for inline
confirmation: « Retirer lea de Lame d'Ébène ? Elle ne verra plus l'univers. » with « Retirer lea » and
« Annuler ». A GM who removes themselves while another GM remains returns to E-1.

Slice refusals, exact wording: « Ce compte ne s'est jamais connecté. »; « Ce compte est déjà
membre. »; « Impossible : l'univers doit garder au moins un MJ. » (removing or demoting the only
GM).

| State | What is shown | Available actions |
|---|---|---|
| vide | not applicable: there is always at least one GM | — |
| chargement | « Chargement des membres… » | — |
| erreur | « Impossible de charger les membres. »; a write error appears above the list, which remains | « Réessayer » |
| connexion perdue | the banner; « Ajouter », role change, « Retirer » disabled | — |
| refus | for a Player: the « Membres » item is absent and its address shows « Page introuvable. » | « Mes univers » |
| contenu long | 200 members: the list scrolls; the username is truncated with « … » and a tooltip | same |
| suggestion (amended, B-156) | empty field: no panel; typing: the previous panel stays until the answer of the latest input arrives (an older answer is dropped), at most 8 rows, no sign of further matches (the GM keeps typing to narrow); no match, failed call or empty field: no panel and no message, the field stays free | ↓ / ↑, Enter, click, Esc; typing and « Ajouter » unchanged |
| suggestion, connexion perdue | the field stays editable; the suggestion call fails silently, so no panel | typing; « Ajouter » disabled as above |
| suggestion, identifiant long | a row truncates with « … » and a tooltip, like the member list | same |

*Criterion.* Given Antor, sole GM of Lame d'Ébène, when he tries to remove Antor, he
sees « Impossible : l'univers doit garder au moins un MJ. » and the list is unchanged.

*(amended, `kanevas-suggestion-comptes`, B-156; built on E-4, E-5 and E-15)* **Account suggestion.** The « Identifiant du compte » field of E-4, of E-5's member
list (same component) and of E-15's « Membres » page (`/systemes/:sid/membres`, formerly the « MJ du système » tab) is a combobox: from the first character, a list under the field offers at most
8 existing accounts whose identifier starts with the input (case-insensitive), alphabetical, without the target's current members;
↓ / ↑ move, Enter or a click picks (the field takes the identifier; Enter on no highlighted item still submits the typed text),
Esc closes; no row is highlighted when the panel opens. The list is a listbox whose accessible name is « Comptes proposés » (`aria-label`). No match: no list, no message. A failed suggestion call shows nothing and the field keeps working as a free field.
The row of an option is the identifier and nothing else. Same field, same words, in the three places.

*Criteria, one per screen* (stub accounts `antor`, `lea`, `teo`, `mira`; `lea` is already a player of Lame d'Ébène, `teo` is in no universe and is no GM of any system):

- **E-4 Members.** Antor types « te » in « Identifiant du compte » and sees `teo` offered (« le » offers nothing: `lea` is already a member); he picks `teo` with ↓ and Enter, the field reads `teo`, and « Ajouter » adds Téo with the role chosen. « zz » offers nothing and « Ajouter » answers « Ce compte ne s'est jamais connecté. »
- **E-5 Administration.** The admin selects Lame d'Ébène, types « te » in the member list's field, sees `teo`, picks it with a click, and « Ajouter » adds Téo; « le » offers nothing there either.
- **E-15 « MJ du système ».** The admin opens a system's GM list (the « Membres » page of the system, `/systemes/:sid/membres`), types « te », sees `teo`, picks it, and « Ajouter » designates Téo; the accounts already GMs of that system are never offered.
- **Who gets the field's list.** A player of the universe has no E-4 form; an account that is not the instance admin has no E-5 and no GM list on E-15: nobody sees a list they could not use.

*Where the field already exists.* The ARIA pattern (combobox input, `aria-activedescendant`, listbox below, ↑ ↓ Enter Esc) and the list's look are those of the sub-type field of E-9 (`frontend/src/ecrans/fiche/sous-type.tsx`, `ui/liste-liens`): the new field takes their keys, words and styles; it cannot be that component, which filters a local list and saves on Enter, while this one asks the server and only fills the field.

### E-8 Sheet list

For a type in the sidebar (« Personnages », « Lieux »…): sheets **the account can read**, by
title (case-insensitive alphabetical order), each with its badge (for a character: « PJ » or « PNJ »).
One hundred sheets at a time, then « Charger la suite ». For a GM, « Nouveau personnage » (« Nouveau
lieu »…) opens a dialog: « Titre » (1 to 120 characters) and, for a character, « PJ » or
« PNJ » (« PNJ » by default); « Créer la fiche » leads to the sheet's E-9, with no section. Text per type: « Aucun personnage », « Aucun lieu », « Aucune faction », « Aucun objet », « Aucun
événement », « Aucune quête », followed by « pour l'instant. » (GM) or « à voir pour l'instant. »
(Player); button « Nouveau personnage », « Nouveau lieu », « Nouvelle faction », « Nouvel objet »,
« Nouvel événement », « Nouvelle quête ». Search within the type is added above the list (see “Screen details for `kanevas-relier-chercher`”). The session report type has no entry here (E-13).

| State | What is shown | Available actions |
|---|---|---|
| vide | GM: « Aucun personnage pour l'instant. » and « Nouveau personnage »; Player: « Aucun personnage à voir pour l'instant. » (other types: see above) | GM: create |
| chargement | « Chargement des fiches… » | — |
| erreur | « Impossible de charger les fiches. »; creation failed: « L'action n'a pas abouti. Réessayez. », title kept | « Réessayer » |
| connexion perdue | the banner; « Nouveau … » and « Créer la fiche » disabled | open a listed sheet |
| refus | unknown type: « Page introuvable. »; an unreadable sheet is absent from the list ; *(kanevas-fiche-mj-seul)* `?visibilite=` posed by a player or in player mode: 400 « Requête invalide. » from the API, the screen never sends it and ignores it in the address | — |
| contenu long | more than 100 sheets: « Charger la suite »; overlong title truncated with « … » and a tooltip | same |

*Criterion.* Given the « Maître Aldric » sheet, none of whose sections Léa can read, when Léa opens the
character list, she does not see « Maître Aldric ».

### E-9 Sheet

The title, the type badge — *(kanevas-fiche-mj-seul, B-57)* and, for a GM in GM mode, the amber
« MJ seul » badge (`lock`) when no section is readable by the players (a sheet without any
section carries it too), with the tooltip « Aucune
section n'est visible des joueurs. » (the badge is focusable; on focus or touch the sentence is
written under the header line, as E-18 does — the line keeps its (empty) place while unread, so the sections below never move on focus or blur; the E-9 mockup does not draw it, this text is
authoritative); it follows the saved state only — it appears or
disappears as soon as an audience setting is saved, without reloading, and does not move on
« L'action n'a pas abouti. Réessayez. » —; with a 120-character title it wraps to the next line
with the type badge, the title is never truncated for it; absent in player mode and for a player —, then the **sections** in their order, each a panel: title,
rendered Markdown content (AD-95), and a slot for **section blocks** (relations, attachments:
subsequent slices register their own, as for E-3, in
`frontend/src/ecrans/fiche/blocs/` and `registre.ts`).

*The GM* sees every section. On each: « Modifier »; the **audience**, five settings —
« Les joueurs la lisent », « Les joueurs l'écrivent », « Auteur » (list of the universe's Players,
or « aucun »), « L'auteur la lit », « L'auteur l'écrit » — saved on change; « Monter »,
« Descendre »; « Retirer la section ». At the bottom: « Ajouter une section » (title, 1 to 80
characters; the section starts empty and closed to players). A GM-only section bears the
words « MJ seul » (amber badge). **Player mode** (toggle at the top) shows the sheet as seen
by a Player who authors no section: no settings, no closed section, and
« Modifier » only on those players can write (AD-39).

*A Player* sees readable sections (players, or author if it is them), without the titles or any trace of
the others; « Modifier » on writable ones; no audience, order, addition or removal.
To **edit**: a text field (at most 100,000 characters, value read from `limites.contenuSection` in `/api/moi`; the server also enforces it, AD-91, AD-106; 20,000 before `kanevas-import`), « Enregistrer », « Annuler ».
Saving sends the version read (AD-59).

Text: section without content: « Rien d'écrit pour l'instant. »; sheet without a section (GM): « Cette
fiche n'a pas encore de section. »; stale write: « La section a changé depuis que vous
l'avez ouverte. Rechargez-la pour voir la nouvelle version ; votre texte reste ci-dessous. » with
« Recharger la section »; permission removed in the meantime: « Vous ne pouvez plus modifier cette section. »;
Removal confirmation: « Retirer la section « Vérité — MJ seul » ? Son contenu sera perdu. »
(with attached files: « … Son contenu et ses 3 fichiers joints seront retirés. »), with
« Retirer la section » and « Annuler ».

| State | What is shown | Available actions |
|---|---|---|
| vide | GM: « Cette fiche n'a pas encore de section. » and « Ajouter une section »; empty section: « Rien d'écrit pour l'instant. » | GM: add; anyone with write permission: « Modifier » |
| chargement | no title, « Chargement de la fiche… » | — |
| erreur | « Impossible de charger cette fiche. »; write failure: « L'action n'a pas abouti. Réessayez. », text kept | « Réessayer » |
| connexion perdue | the banner; « Enregistrer », audience, order, removal, addition disabled; text in progress remains | read |
| refus | unknown sheet or nothing readable: « Page introuvable. »; unreadable section: absent. A GM in Player mode on a sheet with no section readable by players sees « Aucune section n'est visible des joueurs. » (what a player would see: « Page introuvable. ») | switch to GM mode |
| contenu long | a 100,000-character section wraps and is displayed in full; beyond that, from the 100,001st character entered: « Erreur : 100 000 caractères au plus. » (below the field; « Enregistrer » does not submit; input is kept, including when the server refuses, 400, with the same text — not « L'action n'a pas abouti »; until `/api/moi` has returned the limit, or if it failed, the screen performs no check and lets the server respond); sheet title (120 characters) and section title (80): wrap | same |

*Criteria.*
- Given Léa, a Player, when she opens « Maître Aldric » (« Apparence » readable by players,
  « Vérité — MJ seul » closed), she sees « Apparence » and nothing else: neither the title
  « Vérité — MJ seul », a counter, nor a settings button.
- Given Antor, a GM, when he switches to Player mode on the same sheet, he sees the same
  thing as Léa and no settings.
- Given Antor, who assigned « Notes de la table » to Léa as author with write permission, when Léa
  edits the text and saves, the section shows her text; Teo, added as a Player, does not
  see it while « Les joueurs la lisent » is false.
- Given two tabs on the same section, when the second saves after the first,
  it sees « La section a changé depuis que vous l'avez ouverte… » and its text remains.
- Given Antor editing a section, when he enters a 100,001st character, « Erreur :
  100 000 caractères au plus. » appears below the field, nothing is sent and his text remains;
  when the server refuses anyway (400), he sees the same text and his text remains.

### Slice completion

Each requirement delivered by the slice (feature card, `## Livre`, outside this repository) has its screen: B-2 → E-2; B-3 to B-5 → E-4; B-7 → E-8; B-8 and B-9 →
E-9; B-1 and B-28 → session; B-29 → six states of each screen above. Each screen is reached
through P-1 (E-1, E-2, E-3), P-2 (E-4), P-3 step 4 and P-6 (E-8, E-9), P-7 (E-9). The three roles have
their column in the scoping matrix; before `kanevas-recours-admin`, the instance admin had only E-1 and
E-2; E-5 comes with that slice (below).

## Screen details for `kanevas-recours-admin`

> E-5 and the sidebar's « Administration » entry. Shared text (loading, loading error,
> connection lost, write in progress, write failure, refusal) and membership
> refusals (« Ce compte ne s'est jamais connecté. », « Ce compte est déjà membre. », « Impossible :
> l'univers doit garder au moins un MJ. ») are those of “Screen details for
> `kanevas-premiere-fiche`”. Mockup `docs/maquettes/e05-administration.html` (predates the style guide: content and vocabulary only).

**Who is an instance admin.** The account whose session carries the Authelia `parents` group (AD-56,
read at sign-in; in stub mode, Admin). Permission comes from the current session: an account removed
from the group keeps it until its session expires (7 days) — accepted risk (AD-86).
**What the admin sees**: each universe's name, member count and members
(username, role). **What they never see**: the description, a sheet, a section, a
session report, a map, an attachment, a game system — for all of this, they are an account without a
role (« Page introuvable. »), until they add themselves as a member.

### Sidebar: the « Administration » entry

For an instance admin only: outside a universe, **« Administration »** below « Mes univers »; within a
universe they belong to, **« Administration »** under an « Instance » section at the bottom of the sidebar.
For any other account, the entry does not exist.

### E-5 Administration

The top bar carries the « Instance / Administration » breadcrumb; below the title and subtitle « Les membres se gèrent ici ; le
contenu (fiches, comptes-rendus, cartes) n'est jamais affiché. », two areas, then the « Jeton de l'assistant » panel (below). On the left, **« Univers de
l'instance »**: all universes, by name (case-insensitive), each with « N membres » (« 1 membre » in the
singular), the selected universe bearing the « Sélectionné » badge; one hundred at a time, then « Charger la suite ». On the right (below the list on phones, after
clicking the universe), **« Membres — <nom de l'univers> »**: the list (username, « MJ » / « Joueur » role,
« Retirer <identifiant> » on each row, revealed on hover and focus on desktop, always visible without hover), then, below the list, an « Identifiant du compte » field, role (Player by default) and « Ajouter »: the same
action, refusals and removal confirmation as E-4. Adding their own username as
GM is how the admin reads content: the addition appears in the member list seen by the universe's
GM; a note below the field says so: « Pour lire le contenu, l'admin s'ajoute lui-même comme
membre : l'ajout apparaît dans la liste des membres que voit le MJ de l'univers. » An admin member
who removes themselves stays on E-5; the universe remains selected, its list updates without them, and it disappears from the admin's home (E-1); the « Ouvrir » link disappears with their role. *(`kanevas-agentique`)* Under the panel list's last item, a link **« Bibliothèque agentique »** (`library` icon, same style as the other links of the panel) leads to E-39; it is also a sub-item of « Administration » in the reduced sidebar (current item on E-39), for the instance admin only. Nothing else about the universe is shown: no link to its overview until
the admin is a member; once a member, an « Ouvrir » link beside the name leads to E-3 (clicking the
name only selects the universe). No action on the universe itself
(name, description): those belong to the GM.

Addresses: `/administration` (no selection: « Choisissez un univers pour voir ses membres. »)
and `/administration/univers/:id`.

| State | What is shown | Available actions |
|---|---|---|
| vide | member list: not applicable, a universe always has a GM (B-5); no universe in the instance: « Aucun univers sur l'instance pour l'instant. »; no selection: « Choisissez un univers pour voir ses membres. » | — |
| chargement | « Chargement des univers… »; for members: « Chargement des membres… » | — |
| erreur | « Impossible de charger les univers. » or « Impossible de charger les membres. », with « Réessayer »; failed write: « L'action n'a pas abouti. Réessayez. » above the member list | « Réessayer » |
| connexion perdue | the banner; « Ajouter », role change and « Retirer » disabled; loaded lists remain | read |
| refus | any account outside the group: « Page introuvable. » (the entry does not exist in its sidebar); a nonexistent universe: « Page introuvable. »; group removed when the session expires: « Page introuvable. » | « Mes univers » |
| contenu long | 300 universes: « Charger la suite »; 200 members: the list scrolls; an 80-character name and a long username are truncated with « … » and a tooltip | same |
| suggestion (amended, B-121) | the member list's field is the account field of E-4, calling the admin's route for the selected universe; same panel, same rows, same keys; the list never offers a member of the selected universe; changing the selected universe closes the panel and drops any pending answer (the typed text stays); while an answer is awaited, nothing is shown (no spinner; the previous panel stays until the new answer replaces it, and an answer older than the last keystroke is dropped); more than 8 matches: only the first 8, no count and no scrolling; a long identifier is truncated with « … » and its full text in the option's title, as in the member list; no universe selected: no field (the form needs one); no match, failed call, lost connection or empty field: no panel, no message; at 760 px and narrower, where « Ajouter » wraps under the fields, the panel opens in the flow (it pushes « Ajouter » down) and never covers it | ↓ / ↑, Enter, click, Esc; « Ajouter » unchanged |

*Criteria.*
- Given « Admin » (`parents` group), without a role in « Lame d'Ébène », when they open
  administration and select « Lame d'Ébène », they see « 2 membres », the antor (GM) and lea (Player) list, and neither the description nor any sheet.
- Given the same Admin, when they add « mira » as GM (she appears in the list) then open the overview address
  of « Lame d'Ébène », they see « Page introuvable. »; when they add themselves as GM,
  the overview opens and Antor, on E-4, sees « admin » in the member list.
- Given Léa, a Player, when she opens `/administration`, she sees « Page introuvable. » and
  has no « Administration » entry in her sidebar.
- Given Admin and the « Les Landes grises » universe, whose sole GM is « mira », when Admin tries to
  remove her, they see « Impossible : l'univers doit garder au moins un MJ. » and the list is unchanged.
- Given Admin, a GM member of « Brume » (a universe the test creates; the seeded stub world has no « Brume »: use « Les Cendres de Vaëlis » there, where Admin is GM), when they open administration, « Brume » has an « Ouvrir » link leading to its overview, and « Lame d'Ébène » has none; if they remove themselves from « Brume » (sole member: refused for the last-GM reason), the link remains.
- Given Admin and an account « nadia » that has never signed in, when they try to
  add it, they see « Ce compte ne s'est jamais connecté. ».
- *(amended, `kanevas-suggestion-comptes`, B-121)* Given Admin, who has no role in « Lame d'Ébène » (members `antor`, `lea`), and the stub account `teo` in no universe, when they select « Lame d'Ébène » and type « te » in « Identifiant du compte », they see `teo` offered, pick it with the keyboard, the field reads `teo` and « Ajouter » adds Téo; typing « le » offers nothing (`lea` is a member); a Player who calls the admin's route gets « Page introuvable. ».

### Completion of `kanevas-recours-admin`

B-6 → E-5 (see universes and their members, manage them); P-2 step 3 → E-5; B-29 → the six states
of E-5; reading the `parents` group is established by the first sheet (session, AD-56) and consumed
here. E-5 is reached through P-2 (step 3) and the sidebar (admin). The three roles have their column:
GM and Player have no E-5; outside universes they belong to, the admin has only E-1, E-2 and E-5.
Deviation from scoping: none.

## Screen details for `kanevas-systemes`

> E-14, E-15, the link from E-3 to the system, the sidebar's « Paramètres » item. Shared
> text (loading, error, connection lost, write in progress, write failure,
> refusal) is that of “Screen details for `kanevas-premiere-fiche`”. Finished mockups:
> `docs/maquettes/e14-parametres.html`, `e15-systeme-de-jeu.html`.

**What each person sees of the catalogue.** The catalogue carries only system **names**, readable by any
account that is GM of at least one universe (this lets Mira find « CoF Mini »). A system's
content (E-15) is readable only by members of a universe attached to it. **No screen
names another universe**: a system says only « utilisé par N univers » (N counts the current
universe), never which ones. Since `kanevas-illustrations`, E-16 and E-15 name **only the account's
universes** that use the system (« Dans vos univers », with its role); a universe the account
does not belong to is never named, on any screen or in any response (AD-84, AD-94). A system “is not seen” from a universe not attached to it: no
block on E-3, and the E-15 address responds « Page introuvable. ».

### E-14 Universe settings (GM)

Three panels, in this order, each bearing the style guide's « MJ seul » badge (padlock); on phones (below 760 px) their bleed is 12 px, not 28.

1. **« Identité »**: « Nom » (required, at most 80 characters), « Description » (at most 500),
   « Enregistrer ». After saving: toast « Enregistré. ».
2. **« Système de jeu »**: a « Système du catalogue » list (names in case-insensitive alphabetical
   order, with « Aucun système » first), « Rattacher »; if the universe has a system: its name, « Utilisé
   par N univers » and « Ouvrir le système » (→ E-15). Choosing « Aucun système » then « Rattacher »
   **detaches** the universe (nothing is deleted: the system and its content remain, other
   universes keep it). Toasts: « « X » rattaché », « « X » détaché » (« Aucun système rattaché » if there was none).
3. **« Créer un système »**: « Nom du système » (required, at most 80 characters), « Créer et
   rattacher »: the system enters the catalogue and the universe is attached to it in one action (if either
   fails, neither happens). A name already taken (case-insensitive): « Un système porte déjà
   ce nom. » below the field. Success: toast « « X » créé et rattaché ».

| State | What is shown | Available actions |
|---|---|---|
| vide | catalogue without a system: the list offers only « Aucun système » and the panel says « Le catalogue est vide. Créez le premier système ci-dessous. »; universe without a system: « Cet univers n'est rattaché à aucun système de jeu. » | create a system |
| chargement | « Chargement des paramètres… » | — |
| erreur | « Impossible de charger cette page. »; empty name (universe or system): « Erreur : le nom est obligatoire. » below the field; failed write: « L'action n'a pas abouti. Réessayez. » above the affected panel, input kept | « Réessayer » |
| connexion perdue | the banner; « Enregistrer », « Rattacher », « Créer et rattacher » disabled, input kept | read |
| refus | Player: the « Paramètres » item is absent and the address shows « Page introuvable. »; account without a role, instance admin without a role in the universe: likewise; role removed while the page is open: « Vous ne pouvez plus modifier ces paramètres. » on the next write | « Mes univers » |
| contenu long | 200 systems in the catalogue: the list scrolls; an 80-character name is truncated with « … » and a tooltip; « Erreur : 80 caractères au plus. » from the 81st character (500 for the description) | correct |

*Criteria.*
- Given Antor, GM of Lame d'Ébène, and a catalogue containing « CoF Mini », when he chooses
  « CoF Mini » and « Rattacher », the panel shows « CoF Mini », « Utilisé par 1 univers » and
  « Ouvrir le système ».
- Given Léa, a Player in Lame d'Ébène, when she opens the settings address, she
  sees « Page introuvable. » and the « Paramètres » item is not in her sidebar.
- Given an existing « CoF Mini » system, when Antor creates another named « cof mini »,
  he sees « Un système porte déjà ce nom. » and nothing is created.
- Given Antor, with the universe attached to « CoF Mini », when he chooses « Aucun système » and
  « Rattacher », the panel says « Cet univers n'est rattaché à aucun système de jeu. », the
  « Système de jeu » block has disappeared from E-3, and « CoF Mini » is still in the catalogue list.

### E-15 Game system

> Since `kanevas-illustrations`, E-15 lives **outside a universe's frame**, at
> `/systemes/:sid` (see “Game systems, outside universes” below, AD-94); what follows still applies
> to its content, actions and text.
>
> *Superseded by `kanevas-systemes-jeu` (last section of this file): the tabs Rules / Creatures / Objects, « Ajouter une règle » and the
> write right of a GM of an attached universe described below are replaced by the system's elements as sheets and the right of the
> GMs of the system (AD-152).*

Reached from E-14 (« Ouvrir le système ») and E-3 (« Système de jeu » block, below) —
and from E-16; its address is now `/systemes/:sid` (*superseded by the
`kanevas-illustrations` section*). The system's name as title, « Référentiel commun · utilisé par N
univers »; four tabs, **« Règles »**, **« Créatures »**, **« Objets »** (« Créatures » by default) and **« Types de fiche »** (kanevas-import-types, described below); under
the tab, the list of entries of that type by name (case-insensitive alphabetical order), one hundred at a time, then
« Charger la suite ». Each row (an **entry**: a rule, creature or item; `gabarit` in the data): the name and first line of content (truncated). A click opens
the entry **inline** (name, Markdown content, AD-95).

*The GM of an attached universe*: « Ajouter une règle » / « Ajouter une créature » / « Ajouter un
objet » opens an inline form: « Nom » (1 to 120 characters), « Contenu » (at most 20,000; 100,000 since `kanevas-import`, AD-106;
optional), « Ajouter » and « Annuler »; on an open entry, « Modifier » (name and content),
« Enregistrer », « Annuler ». An entry's type never changes; nothing can be deleted. Saving
sends the version read (AD-85).
*A Player of an attached universe*: the same page, read-only, with no add or
edit button.

Text: empty tab, GM: « Aucune créature pour l'instant. » (« Aucune règle », « Aucun objet ») and
the add button; Player: « Aucune créature à voir pour l'instant. »; stale write: « Cette
entrée a changé depuis que vous l'avez ouverte. Rechargez-la pour voir la nouvelle version ; votre texte
reste ci-dessous. » with « Recharger » (an entry: a rule, creature or item); empty name: « Erreur : le nom est obligatoire. » below the field; name already taken within the same type: « Une créature porte déjà ce
nom. » (« Une règle… », « Un objet… »); permission removed in the meantime (role changed, universe detached):
« Vous ne pouvez plus modifier ce système. ».

| State | What is shown | Available actions |
|---|---|---|
| vide | tab without an entry: text above | GM: add |
| chargement | no title, « Chargement du système… » | — |
| erreur | « Impossible de charger ce système. »; write failure: « L'action n'a pas abouti. Réessayez. », input kept | « Réessayer » |
| connexion perdue | the banner; « Ajouter », « Enregistrer » disabled, text in progress remains | read |
| refus | *superseded*: see the state matrix in “E-15 outside the universe” (`kanevas-illustrations`) — refusal leads to « Systèmes de jeu » | — |
| contenu long | 100 entries: « Charger la suite »; name truncated with « … » and a tooltip; 100,000-character content wraps and is displayed in full; beyond that: « Erreur : 100 000 caractères au plus. »; name beyond 120: « Erreur : 120 caractères au plus. » | same |

*Criteria.*
- Given Antor, GM of Lame d'Ébène attached to « CoF Mini », when he adds the « Garde
  du sceau » creature with its content, it appears under « Créatures ».
- *Superseded by Mira's criterion in the `kanevas-illustrations` section (the sole « Les Landes
  grises · MJ » bullet):* given Mira, GM of « Landes grises » attached to the same system, when
  she opens « Créatures », she sees « Garde du sceau » and « Utilisé par 2 univers », and no
  universe name.
- Given Léa, a Player in Lame d'Ébène, when she opens the system, she sees « Garde du
  sceau » without « Ajouter » or « Modifier »; if the GM sends a write on her behalf through the
  API address, it is refused.
- *Superseded by the `kanevas-illustrations` section (Teo's criterion, and the old address):* given
  « Admin » (`parents` group, GM of the newly created, unattached « Brume » universe),
  when they open `/univers/<Brume>/systeme`, they see « Page introuvable. »; and the
  « Brume » overview has no « Système de jeu » block.
- Given two tabs on the same creature, when the second saves after the first,
  it sees « Cette entrée a changé depuis que vous l'avez ouverte. » and its text remains.

### E-3's « Système de jeu » block

An overview block (placed in `frontend/src/ecrans/vue-ensemble/blocs/`, low rank,
visible to GMs and Players): the system's name and an « Ouvrir le système » link (→ E-15). **Without a
system, the block does not exist**: no message or dead link. Its states: loading — the block is
absent; error — the block is absent (the overview does not fail because of it); refusal and empty —
not applicable: a universe without a system has no block; connection lost — the block stays as loaded; long content — the name (80 characters) is
truncated with a tooltip.

### Completion of `kanevas-systemes`

B-13 → E-14 (attach, create and attach); B-14 → E-15; P-8 step 1 → E-14, step 2 → E-15; the
E-3 link → block above; B-29 → the six states of E-14 and E-15. E-14 is reached through P-8 and the
sidebar (GM); E-15 through P-8 and E-3. The three roles have their column: an instance admin without a
role has neither E-14 nor E-15; an admin who is GM of their own universe has the GM's screens.
Deviation from scoping: none. Clarification: scoping says “name, description” for E-14; the slice
therefore also builds **editing** a universe's name and description, which no previous
slice delivers.

## Screen details for `kanevas-relier-chercher`

> Two additions, no new screen: **search** in E-8 and the **« Relations » block** of E-9.
> Same six states and shared text as the first sheet (loading, error, connection
> lost, refusal « Page introuvable. », write in progress, write failure). Mockups: `e08` (search
> states) and `e09` (« Relations » block) are completed. The document takes precedence over the mockup.

### E-8 — search within a type

Above a type's list: a « Chercher dans les personnages » field (« …dans les lieux »,
« …dans les factions », « …dans les objets », « …dans les événements », « …dans les quêtes »),
a « Chercher » button and, when a search is active, « Effacer la recherche ». The
search starts on « Chercher » or Enter, never while typing. It is kept in
the address (`…/personnages?q=Aldric`): returning from a sheet restores the results.

*What it finds.* Entered words are matched by word prefix, ignoring
case and accents (« verite » finds « Vérité »), and **all** must occur in the
sheet's **title**, or **all** in **one section the account can read** (section title or
content). Results are sheets from the type's list, in the same
alphabetical order, one hundred at a time with « Charger la suite ». A result appears as a list
row (title, badge): no snippet, counter or ranking. The text of a section
the account cannot read finds nothing, even if it contains the words: the sheet is absent from
the results, just as it is absent from the list.

*Input.* 1 to 100 characters; blank input is equivalent to « Effacer la recherche ». Beyond
100: « Erreur : 100 caractères au plus. » below the field, nothing is sent. Symbols without letters
or digits (« - », « " », « * ») do not count as words; input containing none
behaves like a search with no results.

*Roles.* The GM searches all sheets in the universe, including a sheet without a section; a
Player searches readable sheets. « Nouveau personnage » remains visible to the GM during a
search.

| State | What is shown | Available actions |
|---|---|---|
| vide | « Aucun résultat pour « Vérité » dans les personnages. » — **the same text** whether or not the sheet exists or is readable | « Effacer la recherche » |
| chargement | « Recherche… » (`role="status"`); the old list is not shown | — |
| erreur | « Impossible de lancer la recherche. »; the field keeps its input | « Réessayer » |
| connexion perdue | the banner; « Chercher » disabled; already displayed results remain | open a result |
| refus | not applicable to search: an unknown type responds « Page introuvable. », as for the list | — |
| contenu long | more than 100 results: « Charger la suite »; an overlong title is truncated with « … » and a tooltip; 100-character input wraps in the field | same |

*Criteria.*
- Given the « Maître Aldric » sheet whose « Vérité — MJ seul » section is closed to
  players, when Léa searches for « Vérité » among characters, she sees « Aucun résultat
  pour « Vérité » dans les personnages. »; when Antor performs the same search, he sees
  « Maître Aldric ».
- Given Léa, when she searches for « aldric » among characters, she sees
  « Maître Aldric » (the title matches); and when she searches for « apparence », she also sees it
  (the « Apparence » section is readable by players).
- Given a search with no results, when Léa searches for a word that exists nowhere,
  the displayed text is the same as for « Vérité » (no difference reveals the
  hidden sheet).
- Given Léa viewing the results for « Aldric », when she opens the sheet then returns,
  she finds the same search and results.

### E-9 — the « Relations » block

In each section, below its content: a **« Relations »** block, registered in the section block
registry (one file, without modifying an existing block). It lists relations **carried by that
section**: each states its type and names its target — « membre de → Lames Grises », with the target's
type (« PJ » or « PNJ » for a character, AD-64) — and leads to the target sheet (E-9). A relation is directed: it goes from the
section to the target; the target sheet does not show incoming relations.

| Role | Read a section's relations | Relate, remove | Refusal |
|---|---|---|---|
| GM | all those of their sections | yes | not applicable |
| Player | those whose section and target they read | no: buttons **absent** | a relation to an unreadable target is **absent**, not refused |
| GM in Player mode | as a Player who authors no section | no: buttons absent | same |
| Instance admin | none | no | « Page introuvable. » |

*What each person sees.* A relation is shown only if the account reads the section **and** the target
sheet. Otherwise it is **absent**: no row, space, counter or « cachée » word. The block
does not appear at all for a Player with no visible relation. The GM sees every section's
block, even empty. In Player mode, the GM sees the block as a Player who authors no
section (AD-39), without « Relier » or « Retirer ».

*The GM creates a relation.* « Relier à une fiche » opens a form below the list:
1. « Type de relation » (free text, 1 to 80 characters, for example « membre de »); *(`kanevas-fiches-liees`: replaced by « Nature » (the list of the pair, or « Sans nature ») and « Qualificatif » (free, 1 to 80; optional with a nature, required without one) — see « Screen details for `kanevas-fiches-liees` »)* *(`kanevas-fiches-liees`: replaced by « Nature » (the list of the pair, or « Sans nature ») and « Qualificatif » (free, 1 to 80; optional with a nature, required without one) — see « Screen details for `kanevas-fiches-liees` »)*
2. « Type de fiche » (« Personnage », « Lieu », « Faction », « Objet », « Événement », « Quête »; « Personnage » by default); *(`kanevas-fiches-liees`: with a nature, the select is restricted to the target types of the nature, e.g. Lieu for « se situe à »)* *(`kanevas-fiches-liees`: with a nature, the select is restricted to the target types of the nature, e.g. Lieu for « se situe à »)*
3. a « Chercher dans les factions » field and the list of sheets of that type, one hundred at a time with
   « Charger la suite »: this is E-8's list and search, not another one;
4. choose one sheet (only one), then « Relier »; « Annuler » closes without writing anything.

*The sheet selector* (step 3) is E-8's list and search unchanged: search starts on « Chercher » or Enter, with the same states and text (« Recherche… », « Impossible de lancer la recherche. » and « Réessayer », « Aucun résultat pour « lames » dans les factions. », connection lost banner with « Chercher » and « Relier » disabled, « Charger la suite » beyond 100); when the form opens, the type's list loads (« Chargement des fiches… », or « Impossible de charger les fiches. » and « Réessayer ») and « Chercher » stays active (unless the connection is lost); « Relier » stays disabled until a sheet is selected, during loading and on error; « Effacer la recherche » restores the type's list; the selection is visible (filled dot) and disappears if the sheet type or search changes.

The form is not kept if the session expires. A sheet can be related to any sheet in its
universe, **except itself**. A section carries at most 100 relations; two relations of the same
nature and the same qualifier to the same sheet cannot coexist *(`kanevas-fiches-liees`)*. « Retirer » on a row deletes the relation without
confirmation (it can be recreated in three actions); removing a section removes its relations with it.

Text: block without a relation (GM): « Aucune relation pour l'instant. »; errors below fields:
« Erreur : le qualificatif est obligatoire sans nature. » *(`kanevas-fiches-liees`, replaces « le type de relation est obligatoire »)*, « Erreur : 80 caractères au plus. » (the qualifier; spaces alone count as empty), « Erreur :
choisissez une fiche. »; service refusals, above the form: « Cette relation existe
déjà. », « Une fiche ne se relie pas à elle-même. », « Cette section porte déjà 100 relations. »;
empty selection list: « Aucune faction à relier. » (other types: « Aucun personnage… »);
each « Retirer » button has the accessible label « Retirer la relation membre de → Lames Grises » *(`kanevas-fiches-liees`: « Retirer la relation membre de · Lames Grises — trésorier »)*.

| State | What is shown | Available actions |
|---|---|---|
| vide | GM: « Aucune relation pour l'instant. » and « Relier à une fiche »; Player: the block is not there | GM: relate |
| chargement | « Chargement des relations… » in the block alone; the rest of the sheet stays displayed | — |
| erreur | « Impossible de charger les relations. » in the block alone, other sections intact; write failure: « L'action n'a pas abouti. Réessayez. », input kept | « Réessayer » |
| connexion perdue | the banner; « Relier », « Retirer » disabled; the displayed list remains | follow a link |
| refus | an unreadable section's block does not exist (the section is absent, B-9); a relation to an unreadable sheet is absent; « Relier » and « Retirer » do not exist for a Player or in Player mode | — |
| contenu long | 100 relations: the list scrolls with the section; an 80-character qualifier and a 120-character sheet title wrap | same |

*Criteria.*
- Given Antor, a GM, who has related the « Apparence » section of « Maître Aldric » to the
  « Lames Grises » faction (« membre de ») and to the « Cercle des Cendres » faction, none of whose sections
  are readable by players, when Léa opens « Maître Aldric », she sees « membre de → Lames Grises »,
  and nothing else in the block: no « Cercle des Cendres », counter or empty row.
- Given the same sheet, when Antor switches to Player mode, he sees the same thing as Léa,
  with neither « Relier » nor « Retirer ».
- Given Léa, when « Lames Grises » no longer has a section readable by players, the relation
  disappears from Aldric's sheet without any other trace.
- Given Antor on « Maître Aldric », when he relates « Apparence » to « Maître Aldric », he
  sees « Une fiche ne se relie pas à elle-même. » and nothing is written.
- Given Antor, when he removes the « Apparence » section, its relations disappear
  with it and do not appear anywhere else.

### Completion of `kanevas-relier-chercher`

B-10 → E-9's « Relations » block; B-11 → E-8 search; B-29 → six states of search and the
block above. Reached through P-3 step 4 (relate the NPC to its faction: relate an NPC section, E-9 block) and P-6 step 2
(search for « Aldric », E-8). Both roles have their column: the GM searches and relates, the Player
searches and reads what they can; the instance admin reaches neither (« Page
introuvable. »). Failure path specific to this slice (`docs/parcours.md` has none for P-3 and P-6): a search without results says « Aucun résultat pour … »,
never « caché ». Failure path for relating a section: the service refusal appears above the form (« Cette relation existe déjà. », « Une fiche ne se relie pas à elle-même. », « Cette section porte déjà 100 relations. »), input and selection are kept; a generic write failure and an expired session follow the shared text (« L'action n'a pas abouti. Réessayez. »; sign-in, form not kept).

## Screen details for `kanevas-suivi`

> E-13 Comptes-rendus and the E-3 blocks, with the « Campagne » line of E-9. Campaigns and
> scenarios are sheets of type « Aventure » (E-8, E-9: “Screen details for
> `kanevas-scenarios`” below); E-6 Campagne, E-7 Scénario and the
> « Campagnes » sidebar entry no longer exist. Same six states and common texts as above. Vocabulary:
> screens spell out « compte-rendu »; “CR” is only an abbreviation in the documentation
> (B-19, B-20). Dates: « 22 sept. 2026 » (day, abbreviated month, year), as on E-9.

**Additions to existing screens.**

- *Sidebar*: **Comptes-rendus** appears for every role between « Vue d'ensemble » and
  « Lore ». On phones, like the other entries (drawer).
- *E-9, session-report sheet*: below the title, a « Campagne : <nom> » line leads to
  the adventure's sheet, for a reader who can read it (`fiche/lignes/` registry). An 80-character name wraps;
  while loading, the line is absent; if the adventure is unreadable or fails to load, the line
  is absent without a message (the report stays readable); offline, an already displayed line
  stays clickable.
- *E-9, what each role sees of a session report*: a single section, « Compte-rendu », readable by
  all members. « Modifier » is offered to its author (the player who created it) and the GM, but not
  other players; the GM sets the audience as for any section. A report created by a GM
  has no author. Closing the section to players hides it from other players, but not its author
  (AD-61). Creation starts from the adventure’s « Comptes-rendus » block (E-9).

### E-13 Session reports

All of the universe's session reports **the account can read**, newest creation first
ancien (un compte-rendu retouché ne remonte pas, B-20) ; chacun : titre, the name of its adventure (only for a reader who can read it), auteur (l'identifiant, rien s'il n'y en a pas),
creation date and link to E-9. One hundred at a time, then « Charger la suite ». No creation here:
« Nouveau compte-rendu » is in the adventure’s « Comptes-rendus » block (E-9).

| State | What is shown | Available actions |
|---|---|---|
| Empty | « Aucun compte-rendu pour l'instant. » (player: « Aucun compte-rendu à lire pour l'instant. ») | GM and player: « Voir les aventures » (→ E-8, type « Aventure ») |
| Loading | « Chargement des comptes-rendus… » | — |
| Error | « Impossible de charger les comptes-rendus. »; failed « Charger la suite »: « Impossible de charger la suite. » | « Réessayer » |
| Offline | Banner; loaded list remains; « Charger la suite » disabled | Open |
| Refused | A report with nothing readable is absent from the list, never indicated; universe without a role: « Page introuvable. » | « Mes univers » |
| Long content | Over 100: « Charger la suite »; 120-character title: wraps | Same |

*Acceptance criterion.* Given Antor closing the section of his « Session 11 » report to players, when
Léa opens E-13, she does not see « Session 11 » and the list leaves no gap or counter.

### E-3 blocks (`kanevas-suivi`)

Three independent blocks, in this order, reading adventures (see “Screen details for
`kanevas-scenarios`”, “E-3, E-13, E-12 and E-17”). Each has a title and an empty state, and never
shows a count or a name the account cannot read.

- **Campagnes en cours** (everyone): adventures of sub-type « Campagne » with status « En cours »
  that the account reads, each linking to its sheet (E-9) with its status. Empty: « Aucune campagne
  en cours. » (GM: « Voir les aventures » link → E-8, type « Aventure »).
- **« Derniers comptes-rendus »** (everyone): the five most recently created reports the account can read,
  title, adventure (if the account reads it), date, link to E-9; « Tous les comptes-rendus » link
  (→ E-13). Empty: « Aucun compte-rendu pour l'instant. » (player: « Aucun compte-rendu à lire
  pour l'instant. »).
- **Préparation** (GM only — the block is absent for a player): for each adventure « En cours », its
  first five unchecked tasks (oldest first) with their category and a link to the
  sheet. Empty: « Rien à préparer pour l'instant. ».

| State | What is shown |
|---|---|
| Loading | Each block displays « Chargement… » in its place, independently |
| Error | Only that block says « Impossible de charger ce bloc. » with « Réessayer »; the other blocks remain |
| Offline | Banner; already loaded content |
| Refused | Not applicable to blocks; the preparation block is absent for players |
| Long content | 120-character adventure title, 120-character report title, 200-character task label: wrap; at most five reports and five tasks per adventure; the number of ongoing adventures is unlimited (AD-60) |

*Acceptance criterion.* Given Léa, when she opens E-3, she sees « Campagnes en cours » and
« Derniers comptes-rendus », never « Préparation »; Antor sees all three.

## Screen details for `kanevas-relier-chercher`

## Screen details for `kanevas-fichiers`

> A single addition, no new screen: the E-9 **« Pièces jointes » block**. The same six states and
> common texts as the first sheet (error, offline, refusal « Page introuvable. »,
> writing, write failure). Mockup: `e09` (« Pièces jointes » block: GM, player,
> upload, failures). The document takes precedence over the mockup.

### E-9 — the « Pièces jointes » block

> *Amended by `kanevas-import` (AD-111, decisions of 2026-10-11): an attachment is now a media
> library file referenced by the section; “secret” becomes « Réservé au MJ », the file's own
> visibility; up to 100 attached files per section. See « E-9 Fiche — ce que `kanevas-import`
> change », « Fichiers ».*

Each section has a **« Pièces jointes »** block below its content (and below Relations, if present),
registered in the section block registry. It shows **files attached to that section** (references
into the media library, see « Fichiers » below): an **image** (PNG, JPEG, GIF, WebP, identified by its
bytes, not its name) as a thumbnail; any other file (PDF, text, archive…, including SVG images) as
a row with name, size and « Télécharger ». Clicking a thumbnail opens the full image in a new tab.

An attached file **has its own visibility**, « Visible des joueurs » or « Réservé au MJ » (AD-111).
Readers without access to the section do not see its block. A section reader can only see a GM-only
file if they added it themselves (third read rule); otherwise a neutral placeholder (« Image
réservée au MJ. » or « Fichier réservé au MJ. ») replaces it, and the file address answers « Page
introuvable. ». The GM sets the **file's** visibility (« Réserver au MJ » / « Rendre visible des joueurs »).

| Role | See | Attach | Set visibility | Remove reference | Refusal |
|---|---|---|---|---|---|
| GM | All attachments of their sections, including GM-only files | Yes, on any section | Yes | Yes | Not applicable |
| Player | Attachments of readable sections, excluding GM-only files **unless they added them** | On a section they **can write** (their own, or open to player writes); « Joindre un fichier » is absent on read-only sections | No: **absent** | A readable file on a section they can write | A GM-only file they did not add is **absent**; its address answers « Page introuvable. » |
| GM in player mode | Like a player, plus files they added themselves (AD-117) | Only where players can write | Absent | Only where players can write | Same |
| Instance admin | None | No | No | No | « Page introuvable. » |

Actions unavailable to a role are **absent** (never disabled, except offline): a read-only section
has neither « Joindre un fichier » nor « Retirer »; players and GMs in player mode have neither
« Réserver au MJ » nor « Rendre visible des joueurs ». The API refuses writes on a read-only
section with **403**, and visibility changes by non-GMs with 403; unreadable resources answer 404.
Instance admins have no block (« Page introuvable. »). A GM in player mode gets the player limit message.

*Attach.* « Joindre un fichier » opens the two-path add menu (see « Fichiers » below).
« Ajouter depuis l'appareil » opens the system file picker: **choosing a file is enough**; upload
starts immediately, one file after another for multiple selections (no size limit). During upload,
a « portrait.png — Envoi… 42 % » row (`role="status"`) has « Annuler »; cancellation writes nothing
to either the library or the sheet. Completed files join the list. A section has **at most 100
attached files** (50 before `kanevas-import`, AD-111); this counts block references, not text references.
Empty files are refused. Each selected file is judged separately: one refusal does not stop later
files; each refusal leaves an error row with only « Ignorer » (retrying a refusal would not help).

*Set visibility, remove.* Each row offers the GM « Réserver au MJ » (or « Rendre visible des joueurs »
for a GM-only file) and « Retirer « portrait.png » »; section writers only have « Retirer ».
Removal **only removes the reference, never the library file**. Inline confirmation: « Retirer
« portrait.png » de cette section ? Le fichier reste dans la médiathèque. » with « Retirer » and
« Annuler ». Removing a section removes its references; the first-sheet confirmation adds
« … Son contenu et son fichier joint seront retirés. » (one file) or « … Son contenu et ses 3 fichiers
joints seront retirés. » (several). Without attachments, the text is unchanged. GM-only files have
an amber « MJ seul » badge and the GM panel border. Files are never changed in place: attach another
file and remove the old one to replace it.

*Texts.* No attachments: « Aucun fichier joint. »; size: « 842 o », « 4,2 Ko », « 3,1 Mo », « 1,2 Go »
(base 1024); name: original filename without directories, up to 200 characters. A thumbnail has the
filename as alternative text, a caption below with name and size (« portrait-aldric.png · 3,1 Mo »),
then its buttons. Failed upload: « « portrait.png » : l'envoi n'a pas abouti. » with « Réessayer »
and « Ignorer ». Empty file: « « notes.txt » est vide. ». Limit: « Cette section porte déjà 100
fichiers joints. » for the GM, « Cette section ne peut pas recevoir d'autre fichier. » for a player
(who cannot see GM-only files: a count would disclose hidden information). Lost write permission
when adding or removing: « Vous ne pouvez plus ajouter de fichier à cette section. »; reload the
sheet, hiding « Joindre un fichier » and « Retirer ». Attachment already removed, deleted or no
longer readable: « Ce fichier joint n'existe plus. » (reload the list). Failed thumbnail: « Image
indisponible. » with « Télécharger ». Failed visibility change or removal: « L'action n'a pas
abouti. Réessayez. »; restore the previous state.

*No block when there is nothing to show.* A player who can neither see nor attach anything in a
section has no block: no title, count or « Aucun fichier joint. ». The GM sees every section's
block, even when empty.

| State | What is shown | Available actions |
|---|---|---|
| Empty | GM or section writer: « Aucun fichier joint. » and « Joindre un fichier »; read-only reader: no block | Attach |
| Loading | Files come with the sheet: « Chargement de la fiche… » (E-9); loading thumbnails keep their fixed frame; upload: « Envoi… 42 % » row | Cancel upload |
| Error | Upload: « « portrait.png » : l'envoi n'a pas abouti. », row remains; empty file or limit reached: the refusal above, persistent row with « Ignorer »; visibility change or removal: « L'action n'a pas abouti. Réessayez. »; thumbnail: « Image indisponible. »; library choice deleted in the meantime: « Ce fichier n'existe plus. » | « Réessayer », « Ignorer », « Télécharger » |
| Offline | Banner; « Joindre un fichier », « Réserver au MJ », « Rendre visible des joueurs », « Retirer » disabled; an interrupted upload becomes the error above; loaded thumbnails stay | View, download |
| Refused | Lost write permission: « Vous ne pouvez plus ajouter de fichier à cette section. »; attachment removed in the meantime: « Ce fichier joint n'existe plus. »; unreadable section or sheet: « Page introuvable. »; GM-only file a player did not add: absent | Reload |
| Long content | A 200-character name wraps; 100 attachments: full list, then role-specific limit refusal on add; multi-GB file: percentage progress and size in « Go »; thumbnail fits a 160 × 120 px frame | Same |

*Acceptance criteria.*
- Given « Maître Aldric », when Antor, the GM, attaches a portrait to « Vérité — MJ seul », Léa,
  a player, sees neither the portrait nor that section's block (she cannot read the section).
  On « Apparence » (readable by players), when Antor attaches another portrait then reserves it
  for the GM on E-19, Léa reads « Image réservée au MJ. » instead of the thumbnail. The reserved
  portrait's direct address answers « Page introuvable. », just like an address that never existed.
- Given Léa as author with write access to « Notes de la table », choosing a portrait starts upload
  immediately and shows a thumbnail. Teo, added to the universe as a player by Antor, cannot see it:
  visibility is set on upload (AD-111); opening the section to players later does not change it.
  He can neither attach nor remove it.
- Given Antor attaching a location map as PDF, the row offers « Télécharger » and downloads under
  the original name; « image.svg » is never rendered in the page.
- Given Antor in player mode on the sheet, he sees neither « Réserver au MJ » nor « Rendre visible
  des joueurs », nor GM-only files he did not add himself; he can only attach where players can write.
- Given an ongoing 2 GB upload, when Antor clicks « Annuler », the row disappears and no file is added.
- Given Antor removing « Apparence » with an attached portrait, the confirmation says « … Son contenu
  et son fichier joint seront retirés. »; after confirmation, the portrait is gone from the sheet
  but remains in the media library.

### Closure of `kanevas-fichiers`

In each section, below its content: a **« Relations »** block, registered in the section block
registry (one file, without changing an existing block). It lists the relations **carried by that
section**: each gives its type and names its target — « membre de → Lames Grises », with the target
sheet's type (« PJ » or « PNJ » for a character, AD-64) — and leads to the target sheet (E-9). A relation is directed: it goes from the
section to the target; the target sheet does not show incoming relations.

| Role | Read a section's relations | Link, remove | Refusal |
|---|---|---|---|
| GM | All those of their sections | Yes | Not applicable |
| Player | Those whose section and target they can read | No: buttons **absent** | A relation to an unreadable target is **absent**, not refused |
| GM in player mode | Like a player who authors no section | No: buttons absent | Same |
| Instance admin | None | No | « Page introuvable. » |

*What each person sees.* A relation is only shown if the account can read the section **and** the target
sheet. Otherwise it is **absent**: no row, space, counter or word « cachée ». A player's
block does not appear at all if they have no relation to see. The GM sees every section's
block, even when empty. In player mode, the GM sees the block like a player who authors no
section (AD-39), without « Relier » or « Retirer ».

*The GM links.* « Relier à une fiche » opens a form below the list:
1. « Type de relation » (free text, 1 to 80 characters, for example « membre de »); *(`kanevas-fiches-liees`: replaced by « Nature » (the list of the pair, or « Sans nature ») and « Qualificatif » (free, 1 to 80; optional with a nature, required without one) — see « Screen details for `kanevas-fiches-liees` »)* *(`kanevas-fiches-liees`: replaced by « Nature » (the list of the pair, or « Sans nature ») and « Qualificatif » (free, 1 to 80; optional with a nature, required without one) — see « Screen details for `kanevas-fiches-liees` »)*
2. « Type de fiche » (« Personnage », « Lieu », « Faction », « Objet », « Événement », « Quête »; « Personnage » by default);
3. a « Chercher dans les factions » field and the list of sheets of that type, one hundred at a time with
   « Charger la suite »: the E-8 list and search, not another one;
4. choose one sheet, then « Relier »; « Annuler » closes without writing anything.

*The sheet picker* (step 3) is the E-8 list and search unchanged: search starts on « Chercher » or Enter, with the same states and texts (« Recherche… », « Impossible de lancer la recherche. » and « Réessayer », « Aucun résultat pour « lames » dans les factions. », offline banner with « Chercher » and « Relier » disabled, « Charger la suite » beyond 100); when the form opens, the type's list loads (« Chargement des fiches… », or « Impossible de charger les fiches. » and « Réessayer ») and « Chercher » stays enabled (unless offline); « Relier » stays disabled until a sheet is chosen, while loading and on error; « Effacer la recherche » restores the type's list; the choice is visible (filled dot) and disappears if the sheet type or search changes.

The form is not kept when the session expires. A sheet can link to any sheet of its
universe, **except itself**. A section carries at most 100 relations; two relations of the same
nature and the same qualifier to the same sheet cannot coexist *(`kanevas-fiches-liees`)*. « Retirer » on a row deletes the relation without
confirmation (it can be recreated in three actions); removing a section removes its relations too.

Texts: block without relations (GM): « Aucune relation pour l'instant. »; errors below fields:
« Erreur : le qualificatif est obligatoire sans nature. » *(`kanevas-fiches-liees`, replaces « le type de relation est obligatoire »)*, « Erreur : 80 caractères au plus. » (the qualifier; spaces alone count as empty), « Erreur :
choisissez une fiche. »; service refusals, above the form: « Cette relation existe
déjà. », « Une fiche ne se relie pas à elle-même. », « Cette section porte déjà 100 relations. »;
empty choice list: « Aucune faction à relier. » (other types: « Aucun personnage… »);
each « Retirer » button has the accessible label « Retirer la relation membre de → Lames Grises » *(`kanevas-fiches-liees`: « Retirer la relation membre de · Lames Grises — trésorier »)*.

| State | What is shown | Available actions |
|---|---|---|
| Empty | GM: « Aucune relation pour l'instant. » and « Relier à une fiche »; player: no block | GM: link |
| Loading | « Chargement des relations… » in this block only; the rest of the sheet stays displayed | — |
| Error | « Impossible de charger les relations. » in this block only, other sections intact; write failure: « L'action n'a pas abouti. Réessayez. », input kept | « Réessayer » |
| Offline | Banner; « Relier », « Retirer » disabled; displayed list remains | Follow a link |
| Refused | No block for an unreadable section (the section is absent, B-9); a relation to an unreadable sheet is absent; « Relier » and « Retirer » do not exist for players or in player mode | — |
| Long content | 100 relations: list scrolls with the section; an 80-character qualifier and a 120-character sheet title wrap | Same |

*Acceptance criteria.*
- Given Antor, a GM, who has linked the « Apparence » section of « Maître Aldric » to the
  « Lames Grises » faction (« membre de ») and to the « Cercle des Cendres » faction, none of whose sections
  players can read, when Léa opens « Maître Aldric », she sees « membre de → Lames Grises »
  and nothing else in the block: no « Cercle des Cendres », counter or empty row.
- Given the same sheet, when Antor switches to player mode, he sees the same as Léa,
  without « Relier » or « Retirer ».
- Given Léa, when « Lames Grises » no longer has any section players can read, the relation
  disappears from Aldric's sheet without any other trace.
- Given Antor on « Maître Aldric », when he links « Apparence » to « Maître Aldric », he
  sees « Une fiche ne se relie pas à elle-même. » and nothing is written.
- Given Antor, when he removes the « Apparence » section, its relations disappear
  with it and do not appear anywhere else.

### Closure of `kanevas-relier-chercher`

B-10 → E-9 relations block; B-11 → E-8 search; B-29 → the six states of search and the
block above. Reached through P-3 step 4 (link the NPC to their faction: link a section of the NPC, E-9 block) and P-6 step 2
(search for « Aldric », E-8). Both roles have their column: the GM searches and links, the player
searches and reads what they can; the instance admin reaches neither (« Page
introuvable. »). Failure path specific to this slice (`docs/parcours.md` has none for P-3 and P-6): a search with no results says « Aucun résultat pour … »,
never « caché ». Failure path for linking a section: the service refusal appears above the form (« Cette relation existe déjà. », « Une fiche ne se relie pas à elle-même. », « Cette section porte déjà 100 relations. »), input and choice are kept; a generic write failure and an expired session follow the common texts (« L'action n'a pas abouti. Réessayez. »; sign-in, form not kept).

## Screen details for `kanevas-assistant-membre`

> *`kanevas-scenarios-suivi`: the tools `creer_campagne`, `creer_scenario` and `lister_campagnes` are gone; the GM now creates sheets, including adventures, through `creer_fiche` (AD-126); players have no creation tool. To find an adventure it searches, with the type « Aventure ».*

> E-12 Assistant, and its addition to a universe's shell. The same six states and common texts as
> `kanevas-premiere-fiche` (loading, offline, expired session); only specific
> texts are repeated. Mockup `docs/maquettes/e12-assistant.html` (predates the charter: content and states only) (dark theme; GM, player,
> and states). Component: `docs/charte.md`, assistant panel.

**Addition to the shell.** A floating « Demander à Kanevas » button, bottom right, on **every screen
of a universe** for a member (GM or player); it exists neither outside a universe nor for an account
without a role in that universe (the instance admin without a role, Teo before being added): the screen then has no
button, the assistant has no page of its own (the `/univers/:id/assistant` address answers « Page introuvable. »), and its API route answers 404 (AD-75). It mounts through a single file, without
changing an existing shell component. A sheet's « mode Joueur » toggle has no effect on
the assistant, which keeps the real role's catalogue (AD-74); the panel states this through its badge.

### E-12 Assistant

A panel on the right (380 px on desktop) opens through the button and closes through « Fermer » or
Escape; the screen content underneath stays readable and usable. On phones (under 760 px)
it takes the whole screen, and Escape or « Fermer » returns focus to the floating button. Inside, top to
bottom:

- **the header**: « Kanevas — assistant », the catalogue badge (« MJ » or « Joueur », word and
  tint), « Nouvelle conversation », « Fermer »;
- **the thread**: the person's messages and the assistant's answers, in plain text (the thread stays that way after `kanevas-import`),
  oldest first; the thread scrolls and stays aligned with the latest message;
- **below an answer, the writes**: one « Écrit par l'assistant » block per event (AD-76), the
  label (« Section « Notes de la table » complétée ») and an « Ouvrir » link to E-9 (the sheet).
  Available writes: « Section « Notes de la table » complétée » (`ajouter_a_section`),
  « Section « Vérité » modifiée » (`modifier_section`) ;
- **the input**: the field, labelled « Demander à Kanevas » by a visible label above it (its hint is « Votre question »), in every state where it is displayed, and « Envoyer » (Enter
  sends, Shift+Enter inserts a line break).

The **thread lives in the browser**, in a store in `frontend/src/ecrans/assistant/fil.ts`, outside the router and browser storage (AD-28): it survives
screen changes and closing the panel; it disappears on page reload,
universe change and sign-out; « Nouvelle conversation » clears it. It is written
nowhere (neither browser storage nor server). The client sends the message and the thread's last 20
messages (AD-75).

**What each role sees.** Player: search, read a sheet, read a section, edit a
section, append a paragraph to a section. The GM: the same, plus creating sheets (`creer_fiche`, AD-126), proposing updates and generating an image (`kanevas-images`). A player asking to generate an image or create a sheet lacks the tool:
the assistant replies that it cannot, with no event and without creating anything (the wording comes from the
model and is not fixed; the check is the absence of a write). In both cases,
the assistant only reads and writes what the person can read and write: a closed section is
« Introuvable. », a readable section without write access is « Vous ne pouvez pas modifier cette
section. » (AD-74). This slice **provides no tool for maps or graphs** (rejected, AD-74). It **does not draw** the update proposal (`kanevas-monde`); the image is the
`kanevas-images` block described below: both register in the block registry.

| State | What is shown | Available actions |
|---|---|---|
| Empty (thread without messages) | « Demandez-moi de chercher, de résumer ou d'écrire dans ce que vous pouvez lire et écrire. Exemple : « Que sait-on d'Aldric ? » » | Write; close; « Nouvelle conversation » (no effect on an empty thread) |
| Loading (availability) | Button present; in the panel, « Chargement… » replaces the field and « Envoyer » (absent, not disabled); no « Réessayer » until the call answers | Close; new conversation |
| Availability failure (unresponsive server, error) | « Je n'ai pas pu répondre — réessayer » with a « Réessayer » button that rechecks availability; field and « Envoyer » present but disabled (`aria-disabled`) | Retry; close; new conversation |
| Answer in progress | Sent message appears; « Kanevas réfléchit… » (`role="status"`); « Envoyer » displays « … » and is disabled; field stays readable; GM only, after 20 seconds of waiting **whatever the request** (the client does not know what the assistant is doing), « Kanevas travaille toujours… Une image peut prendre jusqu'à trois minutes. » (`kanevas-images`); players keep « Kanevas réfléchit… » | Close (answer arrives in the thread); « Nouvelle conversation » disabled until the answer arrives |
| Error | « Je n'ai pas pu répondre — réessayer » (`role="alert"`), no event, for all causes (120 s timeout, transport error): the person cannot distinguish them; request already in progress (429): « Une demande est déjà en cours. Patientez. »; input is never lost: on send the field clears, the question stays in the thread, once only; « Réessayer » (offered for every error, including 429) resends it unchanged: the error message disappears, « Kanevas réfléchit… » replaces it, and the question is not displayed twice; a request with an image lasts at most 270 seconds (AD-90): beyond that, the same text | « Réessayer » resends the same question; type something else; close; new conversation |
| Unavailable (no token, outside stub mode, AD-77) | « L'assistant n'est pas disponible pour le moment. »; field and « Envoyer » disabled (`aria-disabled`) | Read thread; close; new conversation |
| Offline | Common banner; thread stays readable; field and « Envoyer » disabled. Lost during « Kanevas réfléchit… »: the answer is lost, state switches to the error above with « Réessayer » (disabled until back online); on reconnection, banner disappears and field is enabled again | Read, open links; close; new conversation |
| Refused | Account without a role has no button (nothing to describe here); a tool refusal is an assistant answer, not an error screen — « Introuvable. », « Vous ne pouvez pas modifier cette section. », « La section a changé depuis que vous l'avez lue. Relisez-la. » — with no event; the answer starts with that text, followed by the model's free text; expired session: the person is taken to sign-in, thread is lost | Tool refusal: thread stays, type again; close; new conversation |
| Long content | Message over 2 000 characters: « Erreur : 2 000 caractères au plus. » below the field, « Envoyer » disabled; thread over 20 messages: note « Seuls les 20 derniers messages sont transmis à l'assistant. »; long answer: wraps, thread scrolls; 120-character title in a label: wraps | Write (after shortening the message); close; new conversation |

*Acceptance criterion.* Given Léa, a player in « Lame d'Ébène », when she asks « Que sait-on d'Aldric ? »,
the thread gives « Apparence » and nothing from « Vérité »; when she asks to read « Vérité », the thread
says « Introuvable. »; Antor, for his part, gets both sections.

### Closure of `kanevas-assistant-membre`

B-26 → E-12 (all its rows); B-27 → E-12 (campaign or scenario creation: `creer_fiche`, AD-126; proposals and
generation remain with `kanevas-monde` and `kanevas-images`). Journeys: P-3 step 5 (« rappelle-moi tout
ce qu'on sait d'Aldric », first half), P-6 step 4, P-7 step 2. Roles: GM and player have
E-12, the instance admin without a role does not. No migration, no entity: the thread is not
stored. Left to other slices: update proposals (`kanevas-monde`), images
(`kanevas-images`).
B-24 → the E-9 attachments block (add in one action, view an image, download another
file, remove; its visibility follows where it was added, see the amendment below). Reached through P-3 step 4 (a location's map) and P-7 step 2 (the
portrait of one's character). The block provides its six states (B-29), above.

## Screen details for `kanevas-images`

> A single addition, no new screen: the E-12 **« Image attachée » block** (the assistant
> panel). The same common texts and six states as the screen details for
> `kanevas-premiere-fiche` and the screen details for `kanevas-assistant-membre`. Mockup:
> `e12-assistant.html` (« Image attachée » block, generation failure).

**What the assistant additionally does.** The **GM** catalogue gets one tool, `generer_image` (AD-89);
the player's does not. The GM asks « Fais un portrait pour Apparence d'Aldric »: the assistant
describes the image, has it generated, attaches it to the section (as if the GM had added it through E-9's « Joindre un fichier », AD-117 §6)
and says so. A request attaches **only one** image; the image is a media library file (E-19),
attached to the section, with visibility determined by where it is added (« Visible des joueurs » if players can read the section,
« Réservé au MJ » otherwise, B-24, AD-111), which the GM may reserve, remove or replace from E-9 or E-19. A player asking for an image lacks the tool: the assistant replies
that it cannot, with no event and without attaching anything (wording comes from the model; the check is
the absence of a write). Without an available image engine (neither stub nor Codex), the tool is absent
from the GM catalogue too, and the assistant says so in the same way.

### « Image attachée » block (E-12)

Below the answer, like other writes (AD-76), an `image_attachee` event: an « Écrit par
l'assistant » block labelled « Image attachée à la section « Apparence » de « Maître Aldric » »,
**the image thumbnail** (at most 240 px wide, aspect ratio preserved, alternative text: the
requested description) and an « Ouvrir la section » link to E-9, at that section. The thumbnail is read through the
authenticated file route (AD-67, AD-111): no public address.

| State | What is shown | Available actions |
|---|---|---|
| Empty | Not applicable: the block exists only if an image was attached | — |
| Loading | Thumbnail is a grey frame « Chargement de l'image… » (`role="status"`); label and link already present | « Ouvrir la section » |
| Error | Image removed since, or unreadable: frame says « Image indisponible. » with « Recharger l'image »; label and link remain | « Recharger l'image » (returns the same response if the image was removed); « Ouvrir la section » |
| Offline | Common banner; already loaded thumbnail remains; otherwise « Image indisponible. » with « Recharger l'image » (disabled until back online) | Read, open |
| Refused | Role or permission subsequently removed: thumbnail read and link answer « Page introuvable. » like any unreadable section (frame says « Image indisponible. », without a useful « Recharger l'image »); otherwise not applicable, the event exists only for a GM who just wrote to this section | — |
| Long content | A 120-character sheet title and an 80-character section title wrap in the label; a very tall image fits within 240 px width and 320 px height | Same |

**During generation.** The assistant only answers at the end (AD-75): « Kanevas réfléchit… » stays
displayed; after 20 seconds, **for a GM only** (« MJ » badge; the player lacks the tool and keeps « Kanevas réfléchit… »), it becomes « Kanevas travaille toujours… Une image peut prendre
jusqu'à trois minutes. » (`role="status"`). The client does not abandon the request before 300 seconds.
Closing the panel does not stop it; reloading the page or leaving the universe abandons it: nothing is then
attached.

**Failures, stated by the assistant** (answer without an event, nothing attached): failed or
overlong generation — « Je n'ai pas pu générer l'image. »; full section (100 attachments) — « Cette section
porte déjà 100 fichiers joints. »; write permission removed in the meantime — « Vous ne pouvez pas modifier cette
section. »; second image in the same request — « Une seule image par demande. »; description over 500 characters — « La description est limitée à 500 caractères. » (the assistant suggests a shorter one); no image engine — the assistant replies that it cannot generate an image (the tool is absent). In stub mode, a
request whose description contains « échec » gives the first case.

*Acceptance criteria.*
- Given Antor, a GM, and « Apparence » of « Maître Aldric », when he asks « Fais un portrait pour
  « Apparence » d'« Maître Aldric » », the thread shows « Image attachée à la section « Apparence » de
  « Maître Aldric » » with the thumbnail and « Ouvrir la section », and Aldric's section, opened on E-9,
  has one more image attachment, also listed in E-19.
- Given Léa, a player, when she makes the same request, the assistant replies that it cannot,
  and the section gains no attachment.
- Given Antor in stub mode, when his request contains « échec », the thread says « Je n'ai pas pu
  générer l'image. », without an « Image attachée » block, and the section has no extra file.
- Given Antor and a section already carrying 100 attachments, when he asks for an image,
  the assistant says « Cette section porte déjà 100 fichiers joints. » and nothing is attached.
- Given an image attached then removed from E-9, when Antor closes then reopens the panel (the thread
  survives, AD-28, and the thumbnail is reread on reopening), the frame says « Image indisponible. » with « Recharger l'image », and « Ouvrir la
  section » still leads to E-9; « Recharger l'image » rereads the thumbnail and, since the image is still
  removed, returns the same text.
- Given an attached image, when its thumbnail loads, the grey « Chargement de l'image… » frame
  precedes the image; and when the connection is lost before the read, the common banner appears and
  the frame says « Image indisponible. » with « Recharger l'image » disabled until back online.
- Given Léa, a player, when the assistant takes more than 20 seconds, she still sees « Kanevas
  réfléchit… » and never the image text; Antor, a GM, sees it after 20 seconds, even for a request
  unrelated to an image.
- Given an image request lasting more than 20 seconds, the panel displays « Kanevas
  travaille toujours… Une image peut prendre jusqu'à trois minutes. »; and if the request exceeds 270 seconds,
  « Je n'ai pas pu répondre — réessayer ».
- Given a 120-character sheet title and an 80-character section title, the label wraps
  and the thumbnail, even for a very tall image, stays within its bounds (240 px wide, 320 px high).
- Given an already loaded thumbnail, when the connection is lost, it stays displayed; and when
  Antor's role in the universe is removed, the thumbnail read answers « Page introuvable. » and the
  frame says « Image indisponible. ».
- Given an instance without an image engine, when Antor asks for a portrait, the assistant
  replies that it cannot generate an image, without an event or attachment.

### Closure of `kanevas-images`

B-25 → the block above (generate, attach in one action, a failure attaches nothing); B-27 (generate) →
the GM catalogue's `generer_image` tool; P-3 step 5 → E-12 and E-9; B-29 → the block's six states. The
block is reached through P-3 (step 5). Roles: the GM has the tool, the player does not; the instance admin without
a role has no E-12. Deviation from scope: none.

## Details for `kanevas-refonte-visuelle`

The redesign changes neither permissions, data nor screen text: it changes the
appearance and the interactions below, which the tester checks. Direction, tokens and
components are in `docs/charte.md`. E-1, E-3, E-4, E-8, E-9 and E-14 have finished mockups (E-6 and E-7 are retired, their mockups kept: see the opening note) (the E-15 mockup, `e15-systeme-de-jeu.html`, is finished outside the universe shell); E-2
and E-13 are redesigned within the same shell and with the same components, without
finished mockups: their current mockups, made before the style guide, specify content and
vocabulary, rather than appearance (sidebar, account, colours).

**Everywhere.** The E-9 shell on every universe screen; each navigation entry and
action has its icon; the account is behind the avatar (§ Sidebar). A successful
action is confirmed by a **toast** that disappears after 4 s or on « Fermer », and never
takes focus; a failure stays as an inline message, as today.
Toast text: « « <section> » enregistrée », « Audience de « <section> » enregistrée »,
« Section « <titre> » ajoutée — fermée aux joueurs », « Section « <titre> » retirée »,
« « <section> » reliée à « <fiche> » », « « <fichier> » est secrète » / « Le secret de
« <fichier> » est levé »,
« « <section> » montée d'un cran » / « descendue d'un cran », « « <fichier> » ajouté » /
« retiré », « Envoi de « <fichier> » annulé », « Relation vers « <fiche> » retirée »; on other
screens, the same template (« « <objet> » <participe> »); a success message currently
shown inline becomes the toast text (E-14: « Enregistré. »).

**E-9 Sheet**, for the GM:

- sections are no longer panels: title, text, then blocks, in a reading column;
- the **audience badge**, immediately after the section title, says who sees it — « Lue des
  joueurs » if players read it (« Écrite par les joueurs » if they also write it); otherwise
  « Confiée à <auteur> » if an author reads or writes it; otherwise « MJ seul » — and opens
  the audience settings, titled « Qui voit « <section> » » (the five settings, as switches and
  a list, and « Chaque changement est enregistré aussitôt. »);
- a **rule** in the margin repeats the badge: solid green for a section read or written by
  players, dotted for an entrusted section; an « MJ seul » section has amber hatching;
- « Modifier » appears on section hover and focus, and always on a screen without hover
  (phone, tablet: `hover: none`);
  « Monter », « Descendre » and « Retirer la section » are in its « ⋯ » menu;
- when editing: below the field, the « n / 100 000 » counter and « Échap annuler · Ctrl ↵
  enregistrer » help; Escape does what « Annuler » does (entered text is discarded, as
  today); Ctrl+Enter (⌘+Enter on Mac) does exactly what « Enregistrer » does:
  it submits, and a stale write receives « La section a changé depuis que vous l'avez
  ouverte… »; beyond 100 000 characters or with connection lost, it does not submit, like the button;
- the top toggle is called « Mode MJ » and « Mode Joueur » (« MJ » and « Joueur » on
  phones); in player mode, a banner below the top bar: « Mode Joueur : vous voyez ce
  que voit un joueur. »

**A Player, and the GM in player mode**, see no audience badge, rule,
hatching or « ⋯ » menu: the section has only its title, text and blocks.

| Matrix row | GM | Player | GM in player mode |
|---|---|---|---|
| account menu (theme, sign out) — and for the instance admin, outside universes | yes | yes | yes |
| « Mode MJ » / « Mode Joueur » toggle and player mode banner | yes | hidden | yes |
| section « Modifier » | yes | on what they write | on what players write |
| « Demander à Kanevas » button | yes | yes | yes |
| audience badge and settings | read, configure | hidden | hidden |
| rule and hatching | see | hidden | hidden |
| « ⋯ » menu (order, removal) | yes | hidden | hidden |
| drawer on phones | yes | yes | yes |

**Shell component states.**

| Component | What can happen | What is shown |
|---|---|---|
| account menu | connection lost | it opens; the theme changes (it is local); « Se déconnecter » stays active |
| account menu | `/api/moi` fails | the identifier is missing; the theme and « Se déconnecter » remain |
| identifier, author name, breadcrumb | too long | truncated with « … », full text in a tooltip; in the breadcrumb, the current sheet's title gives way last (see Header) |
| audience settings | a change fails | the switch returns to its value, « L'action n'a pas abouti. Réessayez. » below the setting; no toast |
| audience settings | connection lost | switches and list disabled, settings remain readable |
| drawer | open on a phone | sidebar over the page, backdrop behind; Escape, the backdrop or an entry closes it |
| toast | several successive actions | they stack, newest at the bottom, three at most |
| connection lost banner | connection drops | below the top bar, on every screen, as today, above the player mode banner if present; it disappears when connection returns |

*Criteria.*
- Given Antor, GM, on « Maître Aldric », when he opens the « Lue des joueurs » badge
  of « Apparence » and turns off « Les joueurs la lisent », then the badge says « MJ seul », the section
  gets amber hatching, and a toast says « Audience de « Apparence » enregistrée ».
- Given Antor, when he switches to player mode, then he sees the player mode banner and
  no badge, rule or « ⋯ » menu.
- Given Antor on any universe screen, when he opens his avatar menu,
  then he finds the theme (« Clair », « Sombre », « Système », as icons) and « Se déconnecter », and the
  sidebar no longer carries them.

**Closure.** No new need or journey; B-29 (the six states) is met by the tables
above and those of each screen; the account menu, drawer and banner belong to
the shell, reached by any step of any journey on a universe screen; the toggle and its
banner are P-3 (the GM checks what the table sees); the audience badge
carries the action of P-3 step 4 (« Apparence » read by players, « Vérité — MJ seul »),
already on E-9; each role has its column
in the matrix above.

## Screen details for `kanevas-illustrations` (illustrations; game systems outside universes)

> *Amended by `kanevas-import` (AD-111, AD-93 amended, decisions by Monsieur on 2026-10-11): the illustration is an image file in the media library, referenced by the sheet; it is visible if both the sheet **and** the file are readable — the “never secret” rule is dropped; a player who sees the sheet reads « Image réservée au MJ. » in the header and sees the fallback thumbnail in E-8 when the illustration is GM-only; it is set through the two E-9 addition paths. The “Who sees what” matrix below applies with this double guard.*

> Decision by Monsieur (2026-10-06): the sheet list must have illustration thumbnails rather than just a list; each sheet must have an optional illustration image property. Two changes, no new screen: **E-8 becomes a card grid** and **the E-9 header carries the illustration**. Data: `docs/donnees.md` (migration
> `kanevas-illustrations`); decision: AD-93. Same six states and common text as the
> first sheet (loading, error, connection lost, refusal « Page introuvable. », write in
> progress, failed write), same toasts as the visual redesign. Mockups: `e08` (grid)
> and `e09` (header). The document takes precedence over the mockup.

**The illustration, one sentence per rule.** A sheet has **zero or one** illustration, a
PNG, JPEG, GIF or WebP image (recognised by its contents, not its name). It is visible **wherever the
sheet and file are visible** (amended: a GM-only image shows « Image réservée au MJ. » to players). **Only the GM** sets, replaces
or removes it, in GM mode, from the E-9 header. It is not an attachment: it belongs to
no section, and an image attached to a section never becomes the illustration automatically.

### E-8 — the card grid

Sheets of the type, **in the same order** (case-insensitive alphabetical) and with the same
read rule as before, appear in a **card grid**. A card is a link to E-9:

- the **thumbnail**, a 4:3 frame with `--rayon-champ` corners, the image cropped without distortion
  (`object-fit: cover`, centred towards the top: `object-position: 50% 30%`, to preserve a
  face); the image is decorative (`alt=""`) because the title follows;
- the **title**, at most two lines, truncated with « … » with the full title in a tooltip;
- for a character, the **PJ** or **PNJ** badge (from the previous list); other types
  have no badge: the whole page is for that type.

**Fallback thumbnail**, for a sheet without an illustration — never a grey hole or a broken image:
a `--surface-2` fill dotted with `--bord-fort` (one dot every 12 px), the title's **initial**,
article omitted (« Le Gué-aux-Saules » → « G »), in Fraunces 56 px (44 on phones) `--texte-3` at the centre, and the **type icon** (Lucide, the sidebar icon)
in a chip at the top left. The fallback also serves when a sheet's image fails to load:
the card never shows an error. Dots do not use hatching, reserved
for secrecy (the « MJ seul » section).

*Layout.* Column at most 1 120 px wide (instead of 784: a grid needs more space than text),
`repeat(auto-fill, minmax(176 px, 1fr))`, 24 px between cards (16 px between rows below
1 080 px). On phones (below 760 px), **two columns** (12 px between them, 16 px between rows),
13 px title, badge below the title. Images
load **as they approach** (`loading="lazy"`) in a frame already at its final size (the grid does not
jump). The illustration address includes its token (`/fichiers/<id>?v=<jeton>`, AD-93), so a replaced
image reloads while an unchanged image comes from the cache.

*Hover and focus.* The card rises one level (`--surface-2` behind the card, `--bord-fort`
outline around the thumbnail); with the keyboard, the focus ring surrounds the whole card.
No shadow (the style guide reserves the only shadow for floating elements).

*Search.* Kept as is above the grid (field, « Chercher », « Effacer la
recherche », `?q=` address); results are cards, in the same order.

| State | What is shown | Available actions |
|---|---|---|
| empty | GM: « Aucun personnage pour l'instant. » and « Nouveau personnage »; Player: « Aucun personnage à voir pour l'instant. » (text per type unchanged); search without results: « Aucun résultat pour « Vérité » dans les personnages. » | GM: create; « Effacer la recherche » |
| loading | ten skeleton cards (`--squelette`, 4:3 frame and a line; two rows on desktop) and « Chargement des fiches… » (`role="status"`); a search: « Recherche… »; thumbnail not yet loaded: its frame in `--squelette`, at its final size | — |
| error | « Impossible de charger les fiches. » or « Impossible de lancer la recherche. »; an image that fails to load: fallback thumbnail, no message | « Réessayer » |
| connection lost | the banner; « Nouveau … », « Chercher » disabled; displayed cards and their already loaded images remain; an image not yet loaded: fallback thumbnail | open a sheet |
| refusal | unknown type: « Page introuvable. »; an unreadable sheet is absent from the grid, and its illustration address returns 404 like an unknown address | — |
| long content | 120-character title: two lines then « … », tooltip; more than 100 sheets: « Charger la suite » below the grid; a very tall or wide image: cropped to 4:3; an animated GIF: it animates | same |

### E-9 — the illustration in the header

The sheet header becomes two columns on desktop: on the left the **illustration**, a
176 × 220 px frame (4:5, `--rayon-panneau`, `--bord` outline), the image cropped as in E-8; on the right,
bottom-aligned, the type badge and title. Clicking the illustration opens the whole image
in a new tab; its alternative text is « Illustration de « Maître Aldric » ». **Without
an illustration, the header stays as before** (type then title, full width): no fallback
thumbnail on the sheet, the fallback belongs to the grid. On phones, the illustration (96 ×
120 px) stays to the left of the badge and title so the sheet text starts within the
first screen; a long title wraps to its right.

*GM actions* (GM mode only):

- **Add** — on a sheet without an illustration, above the type badge, a ghost
  button « Ajouter une illustration » (`image-plus`) followed by the help text « Visible de tous ceux qui
  voient la fiche. » (12 px, `--texte-3`); they appear on header hover and focus, and
  always on screens without hover (like « Modifier »). Choosing the file is enough: upload starts
  immediately (one file only; the picker offers `image/png, image/jpeg, image/gif, image/webp`,
  but the server decides).
- **Replace** and **Remove** — on an illustrated sheet, two icon buttons at the bottom right
  of the illustration, on a `--surface` chip with `--ombre-flottant`: « Remplacer l'illustration »
  (`image-up`) and « Retirer l'illustration » (`trash-2`, danger); they appear on illustration hover and
  focus, always without hover. The help text « Visible de tous ceux qui voient la
  fiche. » is the « Remplacer » tooltip and appears below the illustration during upload.
  Replacing keeps the old image displayed until the new one is saved.
- **Confirm removal**, inline, below the illustration: « Retirer l'illustration de « Maître
  Aldric » ? L'image sera perdue. » with « Annuler » and « Retirer l'illustration » (danger). Removal
  does not affect any attachment.

*Text.* Upload: inside the frame (on phones, just below it), a 2 px `--accent` bar and « Envoi… 42 % » (`role="status"`)
with « Annuler »; upload cancelled: nothing changes, toast « Envoi de « portrait.png » annulé ».
Success toasts: « Illustration de « Maître Aldric » ajoutée », « … remplacée », « … retirée ».
Failures, inline below the header (never a toast), with « Ignorer »: interrupted upload « « portrait.png » :
l'envoi n'a pas abouti. » (and « Réessayer »); file that is not an image (400
`pas_une_image`) « « plan.pdf » n'est pas une image. Choisissez un PNG, un JPEG, un GIF ou un
WebP. »; empty file « « portrait.png » est vide. »; failed removal « L'action n'a pas abouti.
Réessayez. » (confirmation closes, image remains; « Réessayer » retries removal, « Ignorer »
clears the message); permissions lost meanwhile (403, account no longer a GM) « Vous ne
pouvez plus modifier l'illustration de cette fiche. », then the sheet reloads and actions
disappear; image that fails to load: the `--surface-2` frame with the `image-off` icon and
« Image indisponible. » (the GM keeps « Remplacer » and « Retirer »).

| State | What is shown | Available actions |
|---|---|---|
| empty | sheet without an illustration: previous header; GM (GM mode): « Ajouter une illustration » and help text | GM: add |
| loading | sheet skeletons, with a 4:5 frame to the left of the title; image not yet loaded: its frame in `--squelette`; an upload: « Envoi… 42 % » in the frame | cancel upload |
| error | interrupted upload, non-image file, empty file, failed removal: inline message above; unreadable image: « Image indisponible. » | « Réessayer », « Ignorer » |
| connection lost | the banner; « Ajouter une illustration », « Remplacer », « Retirer » disabled; already loaded image remains; an ongoing upload that fails becomes the « l'envoi n'a pas abouti » error | read, open image |
| refusal | GM demoted during the action: « Vous ne pouvez plus modifier l'illustration de cette fiche. »; unreadable sheet: « Page introuvable. » (and its illustration returns 404); Player: actions absent, never greyed out; *(kanevas-fiche-image-astre)* a live image whose system the reader does not read: no frame at all, never « Image réservée au MJ. » (see « E-9 and E-23 — the live image of a body ») | reload |
| long content | a multi-GB file: percentage progress (no size limit, AD-7); a very tall or panoramic image: cropped to 4:5; a 120-character title: wraps to the right of the illustration, on desktop and phones | same |

### Who sees what

| Matrix row | GM | Player | GM in player mode | Instance admin (without a role) |
|---|---|---|---|---|
| sheet thumbnail (or fallback) in E-8 | all universe sheets | sheets they see | not applicable: E-8 has no mode | — (« Page introuvable. ») |
| illustration in the E-9 header | yes | yes, on a sheet they see | yes, if the sheet is visible to players | — |
| open the whole image | yes | yes | yes | — |
| « Ajouter une illustration » and help text | yes | **absent** | **absent** | — |
| « Remplacer », « Retirer » | yes | **absent** | **absent** | — |
| illustration address of a sheet they cannot see | not applicable (sees everything) | **404**, identical to an unknown address | actual permissions: can read it | 404 |
| illustration `PUT` / `DELETE` through the API | yes | **403** on a sheet they see, otherwise 404 | yes (mode only changes the screen) | 404 |

A Player who authors or writes a section does not set illustrations: these belong to the
sheet, not the section.

### Criteria

- Given Léa, a Player, who cannot see the « Le Prieur masqué » sheet (no section read by
  players) and on which Antor set an illustration, when she requests that sheet's illustration
  by its address, then she receives 404, with the same body as for a sheet identifier
  that never existed; and the sheet is absent from her grid.
- Given Antor, GM, on « Maître Aldric » without an illustration, in GM mode, when he hovers
  over the header, then he sees « Ajouter une illustration » and « Visible de tous ceux qui voient la
  fiche. »; when he chooses « portrait-aldric.png », then « Envoi… » appears in the frame, then
  the illustration appears to the left of the title and a toast says « Illustration de « Maître Aldric »
  ajoutée ».
- Given Léa on the character grid, when Antor has set this portrait, then the
  « Maître Aldric » card shows the portrait; the « Bran Corvalis » card, without an illustration, shows the
  fallback thumbnail (« B » and the character icon), never an empty frame.
- Given Antor replacing Aldric's portrait, when Léa returns to the grid, then she
  sees the new portrait without a forced page reload (the address token changed).
- Given Antor choosing « plan.pdf » (or an « image.png » file containing HTML),
  then he sees « « plan.pdf » n'est pas une image. Choisissez un PNG, un JPEG, un GIF ou un WebP. »
  and the previous illustration remains; nothing is written.
- Given Antor removing the illustration and confirming « Retirer l'illustration », then the header
  returns to its previous form, Aldric's card shows the fallback thumbnail, and the old image
  address returns 404.
- Given Léa on a sheet she sees that has an illustration, then she sees the image
  and neither « Remplacer », « Retirer » nor « Ajouter une illustration »; a `PUT` from her receives 403.
- Given Antor in player mode on « Maître Aldric », then he sees the illustration and none of
  its actions.
- Given Antor choosing an empty « portrait.png » file, then he sees « « portrait.png »
  est vide. » with « Ignorer », the previous illustration remains, and nothing is written.
- Given Antor confirming « Retirer l'illustration » when the server fails, then the
  confirmation closes and he sees, below the header, « L'action n'a pas abouti. Réessayez. » with
  « Réessayer » (which retries removal) and « Ignorer »; the illustration stays displayed, on the sheet
  and in the grid.
- Given an illustration whose image fails to load, when Antor (GM mode) opens the sheet,
  then the frame says « Image indisponible. » and he keeps « Remplacer » and « Retirer »; when Léa
  opens the same sheet, then she sees the same « Image indisponible. » frame, without any action, and,
  on the grid, the card shows the fallback thumbnail.
- Given an upload in progress when connection drops, then the banner appears, the illustration
  actions are disabled and the upload becomes « « portrait.png » : l'envoi n'a pas abouti. »
  with « Réessayer » and « Ignorer ».
- Given Antor demoted to Player by another GM while uploading, then he sees « Vous ne
  pouvez plus modifier l'illustration de cette fiche. » and the actions disappear.
- Given the grid on a phone (390 px), then it has two columns and no title overflows.

### Game systems, outside universes

> Decision by Monsieur (2026-10-06): the game system becomes **a separate dimension**, rather than a
> sub-element of a universe. Today the breadcrumb says « Lame d'Ébène › CoF Mini » because
> every system is accessed through a universe (AD-83); from now on a system has its own address and
> place in the reduced sidebar (AD-94). **Permissions unchanged, no new data.** Mockups:
> `e16-systemes-de-jeu.html` (new), `e15-systeme-de-jeu.html` (redesigned outside universes),
> `e01-accueil.html` (sidebar entry).

**One more screen: E-16 Game systems**, rather than E-15 “in list mode”. The list has its own
address (`/systemes`), navigation entry, six states and content E-15 does not
have (the account's universes, per system); E-15 remains the page for **one** system
(`/systemes/:sid`). One screen per address, like E-1 and E-3.

**Navigation.**
- Reduced sidebar (E-1, E-2, E-5, E-15, E-16): « Mes univers » (`library`), **« Systèmes de jeu »**
  (`dices`), then « Administration » for an instance admin. On E-15 and E-16, « Systèmes de
  jeu » is the current item. No « Demander à Kanevas » button: it exists only within a universe.
- From a universe: below the universe list, the **universe selector** menu has « Mes
  univers » then « Systèmes de jeu » (both outside the universe). The E-3 « Système de jeu » block
  (« Ouvrir le système ») and E-14 panel (« Ouvrir le système ») lead to that system's E-15.
  Nothing is added to the universe sidebar: the system is not part of it.
- Breadcrumb: E-16 « Systèmes de jeu »; E-15 « Systèmes de jeu › CoF Mini » (on phones,
  the `dices` icon and name only).
- The old `/univers/:id/systeme` address leads to `/systemes/:sid` if the universe is attached and
  the account is a member; otherwise « Page introuvable. ». A saved link therefore still works.

**What is visible about a system, and to whom.** An account sees a system **only if it is attached to
 a universe of which they are a member**; they **edit it if they are GM of one of these universes** (whatever
 their role in the others). Per system, they see **their own** universes using it, with their role in
 each, and the total universe count (« Utilisé par 2 univers ») — **never the name of a universe of which
 they are not a member** (AD-84). The address of a system they cannot see answers « Page introuvable. »,
 like an unknown address.

#### E-16 Game systems

Title « Systèmes de jeu », subtitle « Les référentiels de vos univers. ». A **card grid**
(decision by Monsieur on 2026-10-06: cards rather than a list suit the context better),
in the same family as E-8 sheet cards: column at most 1 120 px wide,
`repeat(auto-fill, minmax(288 px, 1fr))`, 24 px between cards; on phones, **one column**
(a card carries too much text and too many chips for two). By name (case-insensitive alphabetical order), without
pagination (only systems of one's own universes are visible). **The whole card leads to E-15.**
Each card (« Carte de système » component in `docs/charte.md`):

- a **drawn header** at 2:1 (5:2 on phones), computed by the frontend from the name, always the
  same for a given name and without any data: a triangular lattice, a large ink-tinted die (d20, d8 or
  d12) with a halo, a small neutral die, and the system monogram (« Cm » for CoF
  Mini) in Fraunces; never an image, never an empty rectangle;
- if the account is GM of none of their universes: the « Lecture seule » badge (`eye`) at the
  top right of the header;
- the **name** (Fraunces 18 px, at most two lines, « … », tooltip);
- in `--texte-3`: « Utilisé par 2 univers » *(`kanevas-systemes-jeu`: the per-type counts « 3 règles · 4 créatures · 2 objets » are
  **removed** with the gabarits, AD-156; `GET /api/systemes` carries no `entrees` and nothing replaces them)*;
- **their universes** using it, as chips (seal, name, role badge); within the card,
  chips are not separate links (the whole card is one); they lead to E-3 on E-15.

No write action on E-16: a system is created and attached from E-14 (P-8), which remains the
only path. Empty text: for an account that is GM of at least one universe, « Aucun système de jeu pour
l'instant. » and « Un système se rattache depuis les paramètres d'un univers que vous menez. » with the
« Mes univers » link; for others, « Aucun système de jeu pour l'instant. » and « Les systèmes
de vos univers apparaîtront ici quand leur MJ en rattachera un. ».

| State | What is shown | Available actions |
|---|---|---|
| empty | « Aucun système de jeu pour l'instant. » and account-specific text (above) | « Mes univers » |
| loading | three skeleton cards (2:1 header, name, one line, one chip) and « Chargement des systèmes… » (`role="status"`) | — |
| error | « Impossible de charger les systèmes de jeu. » | « Réessayer » |
| connection lost | the banner; already loaded grid remains (E-16 writes nothing) | open a system |
| refusal | not applicable: E-16 has no parameter and shows only what the account sees; a system detached from all their universes disappears from the grid on next load | — |
| long content | an 80-character name: two lines, « … », tooltip; a system used by 12 of their universes: chips wrap and the card grows (cards in a row keep their headers aligned); an 80-character universe name in a chip: truncated at 24 characters, tooltip | same |

#### E-15 outside the universe

> **Superseded in part by `kanevas-espace-systeme`** (section « E-15 walked like a universe »): the tabs, the `?type=` address, the « Dans vos univers » chips under the title and the skeletons with tabs below are replaced by the system's sidebar and the page E-41; the states, the sheet of an element and the rights of the elements stay as written.

E-15 content does not change (« Règles », « Créatures », « Objets » tabs; entries opened inline;
add, edit for the GM; text and states from `kanevas-systemes`). What changes:

- the **shell**: reduced sidebar, « Systèmes de jeu » current, breadcrumb « Systèmes de jeu › CoF Mini »;
- below the title (`dices`, name): « Référentiel commun · utilisé par 2 univers », then the
  « Dans vos univers » line and chips for their universes (as on E-16); if the account cannot edit it,
  the « Lecture seule » badge;
- the `/systemes/:sid` address; the tab is kept in the address (`?type=creature`), « Créatures » by
  default;
- **refusal**: system unknown or belonging to none of the account's universes: « Page introuvable. » and a
  « Systèmes de jeu » link; permission removed during a write (account no longer GM of any attached universe,
  or universe detached): « Vous ne pouvez plus modifier ce système. » and the page
  reloads (read-only, or « Page introuvable. »);
- common-template toasts: « « Garde du sceau » ajoutée », « « Loup des brumes »
  enregistré ».

| State | What is shown | Available actions |
|---|---|---|
| empty | a tab with no entry: « Aucune créature pour l'instant. » (GM, with « Ajouter une créature »); « Aucune créature à voir pour l'instant. » (read-only); « Aucune règle », « Aucun objet » similarly | GM: add |
| loading | skeletons for title, subtitle, chips, tabs and three lines; « Chargement du système… » (`role="status"`) | — |
| error | « Impossible de charger ce système. »; failed write: « L'action n'a pas abouti. Réessayez. », input kept; stale write: « Cette entrée a changé depuis que vous l'avez ouverte… »; empty or taken name: below the field | « Réessayer », « Recharger » |
| connection lost | the banner; « Ajouter … », « Modifier », « Enregistrer » disabled, text being edited remains; universe chips remain links | read |
| refusal | system unknown or attached to none of the account's universes (including through the old address): « Page introuvable. » and the **« Systèmes de jeu »** link (no longer « Mes univers »); permission lost during a write: « Vous ne pouvez plus modifier ce système. », then the page reloads read-only or with « Page introuvable. »; a Player: « Ajouter … » and « Modifier » absent | « Systèmes de jeu » |
| long content | 100 entries: « Charger la suite »; 120-character entry name truncated with « … », tooltip; 100 000-character content in full; 80-character system name: title wraps | same |

*The « Dans vos univers » block* (E-15 and each E-16 row) arrives with the system: it has no
loading or error of its own. Empty: not applicable — a visible system is always attached to at least
one universe of the account. Connection lost: it remains displayed, its links lead to E-3. Refusal: a universe
from which the account was removed disappears from the chips on next load (and the entire system if
it was the last). Long content: twelve universes or more — chips wrap below the
label; an 80-character universe name — truncated at 24 characters with « … », full name in a
tooltip and in the chip's accessible label.

#### E-3 and E-14: what the adjustment changes

| Screen | What changes | State affected |
|---|---|---|
| E-3, « Système de jeu » block | « Ouvrir le système » leads to `/systemes/:sid` (E-15 outside universes); the block reads the system in `GET /api/univers/:id` (`systeme: {id, nom}`) | refusal: if the system has become unreadable meanwhile (a GM detached the universe), clicking leads to E-15 which says « Page introuvable. » with « Systèmes de jeu »; back on E-3, the block has disappeared (it does not exist without a system) |
| E-14, « Système de jeu » panel | « Ouvrir le système » leads to `/systemes/:sid`; the catalogue list is read in `GET /api/systemes/catalogue` | refusal: likewise, if another GM detached the universe while the page was open, E-15 says « Page introuvable. »; back on E-14, the panel says « Cet univers n'est rattaché à aucun système de jeu. »; catalogue error: « Impossible de charger cette page. » as before |

#### Who sees what (systems)

| Matrix row | GM of an attached universe | Player of an attached universe (and GM of none) | Account without an attached universe (Teo; instance admin without a role) |
|---|---|---|---|
| « Systèmes de jeu » in the reduced sidebar and selector menu | yes | yes | yes (empty E-16) |
| system in E-16 | yes, with their universes and role | yes, « Lecture seule » | absent, unless GM of the system (then listed, « MJ du système », even with no universe of the account) |
| E-15: read | yes | yes | « Page introuvable. » (GM of the system: reads and edits) |
| E-15: « Nouvel élément », edit, « Supprimer l'élément » *(amended, AD-152)* | **absent**, unless also a GM **of the system** (the universe's role gives no write) | **absent** | GM of the system only |
| names of other accounts' universes | never | never | never |
| `GET /api/systemes/:sid` | 200 | 200 | **404**, same body as an unknown identifier |
| element `POST`/`PATCH`/`DELETE` on `/api/systemes/:sid/fiches` *(amended, AD-157)* | 403, unless GM of the system (201 / 200 / 204) | **403** | **404** (GM of the system: 201 / 200 / 204) |

#### Criteria (systems)

- Given Mira, GM of « Landes grises » attached to « CoF Mini », shared with Antor's « Lame d'Ébène »,
  when she opens « Systèmes de jeu », then she sees « CoF Mini », « Utilisé par 2
  univers » and only the « Les Landes grises · MJ » chip; « Lame d'Ébène » appears nowhere,
  neither on E-16 nor on E-15.
- Given Antor, when he opens « CoF Mini » from E-16, then the breadcrumb says « Systèmes de
  jeu › CoF Mini », the sidebar is reduced and « Systèmes de jeu » is its current item.
- Given Antor on the « Lame d'Ébène » overview, when he clicks « Ouvrir le système »,
  then he reaches the same E-15 page, outside the universe; and the universe selector menu
  offers « Systèmes de jeu ».
- Given Léa, Player in « Lame d'Ébène », when she opens « Systèmes de jeu », then she sees
  « CoF Mini » with « Lame d'Ébène · Joueur » and « Lecture seule »; on E-15, neither « Ajouter une
  créature » nor « Modifier »; an entry `POST` from her receives 403.
- Given Antor, GM of « Lame d'Ébène » (« CoF Mini ») and Player in « Les Cendres de Vaëlis »
  (« Chroniques Oubliées Fantasy »), then E-16 shows both systems, « Lecture seule » only on the
  second.
- Given Teo, member of no attached universe, when he opens the « CoF Mini » address, then
  he sees « Page introuvable. »; through the API, `GET /api/systemes/<CoF Mini>` returns 404 with the
  same body as `GET /api/systemes/999999`; his E-16 list says « Aucun système de jeu pour
  l'instant. ».
- Given a saved link to `/univers/<Lame d'Ébène>/systeme`, when Antor opens it, then he
  reaches `/systemes/<CoF Mini>`.
- Given Antor detaching « Lame d'Ébène » from « CoF Mini » (E-14), when Léa reloads E-16, then
  « CoF Mini » is no longer there and its address answers « Page introuvable. ».
- Given Mira, when she opens « Créatures » in « CoF Mini » after Antor added
  « Garde du sceau », then she sees it, with « Utilisé par 2 univers » and only the « Les
  Landes grises · MJ » chip.
- Given « Admin », GM of the newly created, unattached « Brume » universe, then the
  « Brume » overview has no « Système de jeu » block, E-16 shows no system for
  « Brume », and `/univers/<Brume>/systeme` answers « Page introuvable. ».
- Given Antor on E-14 of « Lame d'Ébène », open while another GM of the universe
  detaches it from « CoF Mini », when he clicks « Ouvrir le système », then he sees « Page
  introuvable. » and the « Systèmes de jeu » link; back on E-14, the panel says « Cet univers n'est rattaché à aucun système de
  jeu. ».
- Given Léa on the « Lame d'Ébène » overview, opened before Antor detaches the
  universe, when she clicks « Ouvrir le système », then she sees « Page introuvable. » and the
  « Systèmes de jeu » link; back on the overview, the « Système de jeu » block has disappeared.

### E-1 as cards

Decision by Monsieur (2026-10-06): « Mes univers » becomes a **card grid**, like E-8 and
E-16, for consistency. Unchanged: the header (« Mes univers », « Connecté en tant que
antor », « Créer un univers »), the « 2 univers » count, ordering by name, E-2 and its states. Grid:
column at most 1 120 px wide, `repeat(auto-fill, minmax(288 px, 1fr))`, 24 px between cards; on
phones, one column. **The whole card leads to E-3.** Each card (« Carte d'univers » component
in `docs/charte.md`):

- a **drawn header** at 2:1 (3:1 on phones), computed from the name by the frontend: two hills in
  contour lines (a territory — where the system has dice), the peak ink-tinted, and the universe
  **seal** (its initial, article omitted: the universe selector's seal) at the bottom
  left; the role badge (« MJ » amber, « Joueur » green) at the top right;
- the **name** (Fraunces 18 px, one line, « … », tooltip);
- the **description**, at most two lines (Newsreader 15 px), absent if the universe has none;
- information helping selection, in `--texte-3`: the attached **game system** (`dices`, its name truncated with
  « … ») or « Sans système de jeu », and the **member count** (`users-round`, « 2 membres »).

Data: `GET /api/univers` additionally returns, per universe, `systeme: {id, nom}` or `null` and
`nbMembres` (universe members can already be read by its members: no new permission, no
new column).

| State | What is shown | Available actions |
|---|---|---|
| empty | unchanged: « Aucun univers pour l'instant. » and both paths (« Créer un univers », identifier to give the GM) | « Créer un univers » |
| loading | three skeleton cards (header, name, two lines) and « Chargement de vos univers… » | — |
| error | « Impossible de charger vos univers. » | « Réessayer » |
| connection lost | the banner; loaded grid remains; « Créer un univers » disabled | open a universe |
| refusal | not applicable: page only shows the account's universes | — |
| long content | 100 universes: grid scrolls; an 80-character name: one line, « … », tooltip; a long description: two lines and « … »; an 80-character system name: truncated with « … », full name in a tooltip | same |

*Criteria.*
- Given Antor, when he opens « Mes univers », then he sees two cards, by name: « Lame
  d'Ébène » (« MJ », « CoF Mini », « 2 membres ») and « Les Cendres de Vaëlis » (« Joueur », « Chroniques
  Oubliées Fantasy », « 2 membres »); clicking anywhere on a card opens the overview.
- Given Teo, a new account, then he sees the unchanged empty state with two paths.

### Stub seed data

The criteria for this slice assume a world. **In stub mode (AD-55), on server startup
and only if the database has no universe yet**, Kanevas seeds this starting set, through
service functions (AD-2) — not SQL — and with nothing that exists outside stub mode. Seeding runs at
server startup, not in the application factory: tests, which build their
application on an empty database, receive it only if they call it; servers started by the e2e harness set `KANEVAS_SANS_SEMIS=1` (stub only) to keep an empty database. Images are a few
demo PNG and WebP files versioned with the code, set through the real illustration-setting function
(AD-93), with a « plan.pdf » file and an empty file for failures.

It is set up **in two stages**, like the tasks: `kanevas-il-systemes-serveur` sets up the mechanism
(seeding at startup in stub mode, database without universes), universes, members, systems and their
entries, sheets **without illustrations**, and versions the demo files;
`kanevas-il-illustration-ecrans`, which depends on it, adds illustrations (through the setting function)
and failure files (« plan.pdf », empty file). The “with illustration” columns in the
table below therefore belong to the second stage.

**Triggering failures in stub mode** (stub rules, like a request containing « échec »
for the image engine, AD-55; they live in the stub layer, registered only with
`KANEVAS_STUB=1`, never in the service):
- **failed removal**: removing the illustration of a sheet whose title contains « échec » returns
  a server error and removes nothing; the seed includes such a sheet, « Le Portrait de l'échec »
  (NPC in « Lame d'Ébène », « Apparence » read by players, with an illustration);
- **unreadable image**: the seed includes « La Fresque effacée » (place in « Lame d'Ébène », read by players),
  whose illustration is recorded but whose file is missing from disk: reading it fails,
  E-9 says « Image indisponible. » and the grid shows the fallback thumbnail;
- **upload that does not complete**: cut the browser network during upload; **file refused**:
  « plan.pdf » and the seed's empty file.

| Object | Content |
|---|---|
| accounts | stub accounts: Antor, Léa, Teo, Mira, Admin (unchanged) |
| « Lame d'Ébène » | Antor GM, Léa Player; attached to « CoF Mini » |
| « Les Landes grises » | Mira GM; attached to « CoF Mini » |
| « Les Cendres de Vaëlis » | Admin GM, Antor Player; attached to « Chroniques Oubliées Fantasy » |
| Teo | member of no universe (therefore no attached universe) |
| « CoF Mini » | rules « Attaque au contact », « Points de chance », « Repos »; creatures « Gobelin des Landes », « Loup des brumes », « Sentinelle d'Ébène », « Vouivre des tourbières » (not « Garde du sceau », added by the criterion); items « Lame grise », « Sceau de Val-Fortin » |
| « Chroniques Oubliées Fantasy » | a few entries of each type |
| characters in « Lame d'Ébène » | « Maître Aldric » (NPC; « Apparence » read by players, « Vérité — MJ seul » closed; **without** illustration initially, for the addition criterion); « Bran Corvalis » (NPC, « Apparence » read, without illustration); « Le Prieur masqué » (NPC, a single « Secret — MJ seul » section: **invisible to Léa**; **with** illustration); « Léa Brisefer » (PC, with illustration); « Dame Ombeline de Val-Fortin » (NPC, with illustration); « Suie » (NPC, with illustration) |
| places and factions in « Lame d'Ébène » | « Val-Fortin » and « Le Pendu Joyeux » (with illustration), « Rue des Cordiers » (without); « Lames Grises » (with), « Cercle des Cendres » (GM-only section, with illustration: invisible to Léa) |

**`kanevas-import` seed** (added to the same seed through service functions, each part by
the first slice referencing it; epic plan):

| Object | Content | Seeded by |
|---|---|---|
| « Essai Kanka » (universe, no system) and an API token | Antor GM, Léa Player; Antor's « Jeton du bouchon » token, fixed value known to tests (`kvs_bouchon_essai…`), one year, seeded **in stub mode only** like the whole seed; criteria import here and with this token (no import into « Lame d'Ébène ») | `kanevas-import-fil` |
| « Port-Sel » (place in « Lame d'Ébène ») | « Description » read by players (Markdown: subheading, list, district table), « Histoire » read by players, **Léa as author with read and write**, with a GM block « Le port est tenu en sous-main par la Guilde des Brumes… », « Vérité » GM-only | `kanevas-import-secrets` |
| « La Guilde des Brumes » (faction, GM-only); « Rapport secret de l'amirauté » (event, GM-only) | Guild invisible to Léa; the report has, in a GM block, a link to « Maître Aldric »; Port-Sel's « Histoire » links to « Maître Aldric » and « La Guilde des Brumes »; « Apparence » of « Maître Aldric » links to « Port-Sel »; « Description » of « La Guilde des Brumes » links to « Maître Aldric »; in « Essai Kanka », the « Anse-aux-Sels » place (read by players) whose « Description » has « `[[cle:faction:repaire|les contrebandiers du Repaire]]` » (pending) and `[[999999|Capitaine Hesk]]` (broken: no sheet has this identifier) | `kanevas-import-liens` |
| « Les Sphères » (place, GM-only); « La Taverne du Kraken », « Les Docks », « Le Phare aux Sels », « Quartier des Cordiers » (places read by players); « Le Repaire des contrebandiers » (place, GM-only) | Port-Sel under « Les Sphères »; the five under Port-Sel, including the Repaire, invisible to Léa | `kanevas-import-arbre` |
| subtypes of existing places | « Val-Fortin » · « Ville », « Le Pendu Joyeux » · « Taverne », « Rue des Cordiers » · « Rue » | `kanevas-import-types` |
| aliases, labels, one lore sheet | Port-Sel: aliases « Salport », « Port-aux-Sels », label « Côte des Brumes » (also on « Cercle des Cendres », invisible to Léa); « Chronique de l'Âge d'Ombre » (lore, read by players) | `kanevas-import-recherche` |
| media library files | « Plan secret de la Guilde » (image, GM-only, unused); « Carte des Sphères » (image, visible to players): illustration of Port-Sel, inserted in « Description » of « Val-Fortin », attached to « Apparence » of « Maître Aldric »; « port-sel-quais.webp » attached to « Description » of Port-Sel; « Notes de la table », section of « Léa Brisefer » authored by Léa (read, write), closed to other players | `kanevas-import-mediatheque` |

Teo remains a member of no universe in the seed: a criterion needing him first adds him as
Player in « Lame d'Ébène » (E-4).

### Closure of `kanevas-illustrations`

B-30 → the E-8 grid (thumbnail, fallback) and E-9 header (see, set, replace, remove). Reached by P-3 (the GM prepares lore: sets the illustration on E-9 and
finds it on E-8) and P-6 (a player browses lore on her phone: the grid). Each role has
its column above; the six states of each change are in the tables (B-29).
B-31 → E-16 (new) and E-15 outside universes; reached by P-8 (step 2:
« Systèmes de jeu », or « Ouvrir le système » from E-14 / E-3); B-14 remains served by E-15;
each relationship to the system (GM, Player, without an attached universe) has its column. No new
data; B-13 and B-14 are unchanged. Both needs come from Monsieur's decisions on
2026-10-06, recorded as B-30 and B-31 (`docs/parcours.md`).

## Screen details for `kanevas-monde`

> The E-12 update proposal block, and nothing else: no new screen, no
> new screen address. Same six states and common text as `kanevas-premiere-fiche`
> (loading, connection lost, session expired); only specific text is repeated.
> Mockup `docs/maquettes/e12-propositions.html` (before the style guide: content and states only) (dark theme; block in its states,
> on desktop and phones). Component: `docs/charte.md` « Proposition de mise à jour ».

**How a proposal is created.** The GM writes in the E-12 field, naming the section and
session report: « Mets à jour la section Vérité d'Aldric d'après le compte-rendu de la séance 3 ».
The assistant does not know which screen the person is on (AD-75 sends only the message and
thread): the report is named in the request. The assistant's answer accompanying the block is free-form model text (the mockup illustrates one). The assistant reads the report and section, then calls
`proposer_mise_a_jour` (AD-80): **nothing is written in the section**. The response carries a
`proposition_creee` event (AD-76) that the thread renders as a « Mise à jour proposée » block, below
the assistant's answer, in place of an « Écrit par l'assistant » block.

### « Mise à jour proposée » block

From top to bottom:

- **header**: « Mise à jour proposée »; below, the target section, « Section « Vérité » de
  « Maître Aldric » », and the source, « d'après « Séance 3 » »;
- **two plain text areas side by side** (AD-58; *since `kanevas-import`, rendered in Markdown through AD-95's renderer, GM view, with a « Rendu / Source » toggle above both*), labelled « Actuel » and « Proposé »; below
  760 px they stack, « Actuel » first. « Actuel » shows the **current** section
  content at display time (not the proposal's content); an empty section reads « (section vide) »;
- **actions**: « Appliquer » (primary), « Abandonner », and an « Ouvrir » link to the sheet
  (E-9, at the section).

The block is read **from the server** on every display and after every action (AD-82): an old block
in the thread tells the current truth, not the truth at creation. « Appliquer » writes the proposed content
in the section (AD-81); « Abandonner » deletes the proposal. Neither goes through
the assistant.

**What each role sees.** The GM who requested the proposal: the whole block. The Player does not have
the tool (AD-80), therefore never the block; if they request an update, the assistant answers that it
cannot, without an event (free-form model text, as for creating a scenario). Another GM
of the same universe does not see their colleague's proposal: **hidden**, its address responds like an unknown address (it belongs only to its
requester, AD-79); the instance admin without a role has no E-12. A GM in a sheet's player mode keeps their actual catalogue (AD-74): they can propose and apply.
Any read of the proposal by another account responds like an unknown address (AD-81).

| State | What is shown | Available actions |
|---|---|---|
| empty | not applicable: the block only exists with a proposal (the tool refuses empty content, AD-80), so « Proposé » is never empty; an empty section reads « (section vide) » in « Actuel » | — |
| loading (reading the proposal) | no header; « Chargement de la proposition… » (`role="status"`); no areas or actions | keep writing in the thread; close |
| pending | header, « Actuel » and « Proposé », actions | « Appliquer »; « Abandonner »; « Ouvrir » |
| rereading (after an action, or when displaying a previously read block) | old content stays readable, without « Chargement… »; actions disabled (`aria-disabled`) during reread | read; « Ouvrir » |
| applying or abandoning | « Appliquer » (or « Abandonner ») shows « … »; both actions disabled (`aria-disabled`); areas unchanged | wait |
| applied | header remains (target section, source); « Appliquée : la section « Vérité » est à jour. » (`role="status"`); « Actuel » shows applied content, « Proposé » disappears; no action except « Ouvrir » | « Ouvrir » |
| abandoned (by this action) | header remains (target section, source); « Proposition abandonnée. » (`role="status"`); no more areas or actions | keep writing in the thread |
| stale (section changed since the proposal, by anyone), seen on display **or discovered on clicking** « Appliquer » (`section_modifiee` refusal: block reread and moves to this state, nothing written) | « La section a changé depuis la proposition. Demandez-en une nouvelle. » banner (`role="alert"`) above the areas; « Actuel » shows current content; « Appliquer » disabled (`aria-disabled`) | « Abandonner »; « Ouvrir »; request a new proposal in the thread. An **applied** proposal never becomes stale: it stays applied even if the section later changes |
| error | on read: « Je n'ai pas pu afficher la proposition — réessayer » (`role="alert"`) with « Réessayer » which rereads it; on an action: « L'action n'a pas abouti. Réessayez. » (`role="alert"`) above the actions, proposal stays pending, actions re-enabled | « Réessayer »; repeat the action |
| connection lost | common banner (« Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. », text from `kanevas-premiere-fiche`); readable areas; « Appliquer » and « Abandonner » disabled; lost during an action, the response is lost: « … » disappears, actions stay disabled, and when connection returns the proposal is reread — block says what the database says (applied or pending), never an assumed state | read; « Ouvrir » |
| refusal (unknown address: abandoned elsewhere, deleted with its section, other account, GM removed from universe) | « Cette proposition n'existe plus. »; no more areas or actions; session expired: person taken to sign-in, thread lost | keep writing in the thread |
| already applied, seen from another tab | same rendering as applied (read gives state, AD-82); a racing « Appliquer » or « Abandonner » returns 409 `proposition_appliquee` and block is reread | « Ouvrir » |
| long content | 100 000-character content: each area has a maximum height of 15 lines and scrolls (`tabindex="0"`, labelled « Actuel » / « Proposé »); paragraphs (blank lines) preserved; a 120-character sheet or report title wraps | scroll each area |

The proposal lives in the database (AD-79) but the thread does not (AD-28): on page reload, universe change or
after « Nouvelle conversation », the block disappears from the thread and the proposal becomes unreachable; it
stays in the database until replaced by a new one for the same section (AD-79). Accepted, bounded V1 limitation: one
pending proposal per section and per GM.

*Criterion.* Given Léa who wrote the « Séance 3 » report and the « Maître Aldric » sheet
whose « Vérité » says « Il sert la Couronne », when Antor asks his assistant to update
« Vérité » from this report, then the thread shows « Mise à jour proposée » with « Actuel »
and « Proposé » and **the section has not changed** (the sheet, opened alongside, proves it); when he clicks « Appliquer », the section
shows the proposed content and the block says « Appliquée »; when another proposal is made and then
someone edits the section, « Appliquer » is disabled and the banner explains why; Léa,
asking her assistant the same thing, receives no proposal.

### Closure of `kanevas-monde`

B-21 → « Mise à jour proposée » block (all its rows); B-27 → propose (generation remains with
`kanevas-images`). Journey: P-5 steps 2 and 3. Roles: GM has the block and its actions, Player
does not, instance admin without a role has no E-12. One migration (the `propositions` table, numbered
at merge, AD-51). Still outside this slice: applying by a player, batch proposals,
resuming a proposal after reload.

## Mockups

`docs/maquettes/<écran>.html`, one per structural screen. They illustrate; this document decides,
and when the two diverge, the mockup is wrong.

**Finished** (direction, tokens and components from `docs/charte.md`, both themes, desktop and
phones, real content): E-1, E-3, E-4, E-6, E-8, E-9, E-14 (reference list; other sections refer to it). Since `kanevas-illustrations`, `e08` is the card grid
(types « Personnages », « Lieux », « Factions », `#etat-lieux`, `#etat-factions`) and `e09` carries the header
illustration; their images are demo illustrations painted in SVG. E-15 and E-16
(`e15-systeme-de-jeu.html`, `e16-systemes-de-jeu.html`) are finished outside the universe shell;
the universe selector menus in mockups `e03`, `e08`, `e09`, `e14` and the `e01` sidebar carry
« Systèmes de jeu ». `e09-fiche.html` **is the reference for the
shell** of every universe screen (sidebar, universe selector, account menu,
top bar, mode toggle, « Demander à Kanevas » button, drawer on phones) and shared
components. Their states open through the address (`#etat-joueur`, `#etat-menu`,
`#etat-perdue`…; the list is at the top of their styles). The « Cartes visibles » block in `e03` and mockups `e10` and `e11` belong to
`kanevas-cartes-graphes` (details below).

**Finished by the `kanevas-import` framing**: `e09-fiche-importee.html` (E-9: Markdown, links,
GM block, ancestor trail, « Contient », « Mentionnée dans », sheet menu), `e18-acces-api.html`
(E-18), `e14-types-de-fiche.html` (E-14 and E-15 « Types de fiche » panels, universe
deletion) and `e19-mediatheque.html` (E-19: images and documents, the picker), within the shell and with the components
of `e09-fiche.html`.

**Before the style guide**: the others (e02, e05, e07, e10, e11, e12-assistant, e12-propositions, e13). They specify content and vocabulary rather than
appearance; a screen with only these mockups is built within the shell and with the components of the
E-9 mockup.

**Outside the product, in stub mode only**: the component demo page
(`/demo-composants`), served when `KANEVAS_STUB=1` and otherwise absent (404), like the test account
selection screen.

## Screen details for `kanevas-cartes-graphes`

> E-10 Maps, E-11 Map (illustrated map and graph), the E-3 « Cartes visibles » block, the « Cartes »
> sidebar item (appears with this slice). Same states (B-29) and common text as
> the first sheet (loading, error, connection lost, write in progress, failed write,
> refusal « Page introuvable. », session expired). Mockups: `e10` (list: GM, Player, empty,
> creation error) and `e11` (illustrated map and graph: GM, GM in player mode, Player, states).
> The document takes precedence over the mockup.

### E-10 Maps

Title « Cartes », subtitle « Les cartes de l'univers. Les joueurs ne voient que celles que vous rendez visibles. » (GM only), then the list of **universe maps the account can read**: GM sees
them all; a Player sees only those that are **visible**. A
row: a thumbnail (illustrated map background, neutral pattern without a background or for a graph), the
title, form (« Carte illustrée » or « Graphe »), and for the GM the « Visible des joueurs » or
« MJ seul » state (only the latter is an amber badge) with the reverse action: « Rendre visible » / « Cacher aux joueurs », which
takes effect on click. Clicking the title opens the map (E-11). Order: alphabetical title, then creation;
one hundred maps per page and « Charger la suite ».

*Create (GM).* At the top, « Nouvelle carte » opens an inline form (when the battlemap tool is active it is a menu: « Carte composée » opens the E-28 creation window, « Carte illustrée, graphe… » this form): **« Titre »** (1 to 80
characters), **« Forme »** (« Carte illustrée » by default, or « Graphe »; cannot be changed
later), and for an illustrated map **« Image de fond »** (« Choisir une image », optional: choosing
sends nothing, the image is sent with « Créer »). « Créer » leads to the map (E-11), **not visible**; a
graph starts empty, its sheets are selected on the map. « Annuler » closes the form.

| Role | See | Create | Make visible / hide |
|---|---|---|---|
| GM | all universe maps | yes | yes |
| Player | visible maps; neither visibility state nor action | **absent** | **absent** |
| GM in player mode | E-10 offers no toggle: GM always sees the full list here; player mode is on E-11 | — | — |
| Instance admin, or account without a universe role (Teo) | none (« Page introuvable. ») | — | — |

*Text.* No map: GM « Aucune carte pour l'instant. Créez-en une pour commencer. » (form
still available); Player « Aucune carte n'est visible pour l'instant. »; empty or
long title: « Erreur : le titre est obligatoire. » / « Erreur : 80 caractères au plus. »; background that
is not a PNG, JPEG, GIF or WebP image, or is empty: « Erreur : ce fichier n'est pas une image (PNG,
JPEG, GIF ou WebP). »; background above 25 MB (413 response): « Erreur : l'image dépasse 25 Mo. » *(`kanevas-synchro`: « Image trop lourde : <N> Mo au plus. », N the instance setting, B-89)*; failed
creation: « La carte n'a pas pu être créée. Réessayez. », form keeps its input (including the chosen
background). A thumbnail that fails to load shows the neutral pattern.

| State | What is shown | Available actions |
|---|---|---|
| empty | text above; for GM, « Nouvelle carte » | create (GM) |
| loading | only « Chargement… », in place of the screen | — |
| error | « Impossible de charger cette page. »; failed visibility change: « L'action n'a pas abouti. Réessayez. » and previous state | « Réessayer » |
| connection lost | the banner; « Nouvelle carte », « Créer », « Rendre visible », « Cacher aux joueurs » disabled; loaded list remains | open an already listed map |
| refusal | Instance admin, or account without a role: « Page introuvable. » and « Mes univers » | « Mes univers » |
| long content | an 80-character title wraps; 100 maps, then « Charger la suite » (« Impossible de charger la suite. » and button remains on failure) | load more |

*Criteria.*
- Given Antor, GM, creating « La ville de Brume » (illustrated map, with a background) then returning to
  the list, then Léa does not see it; when Antor clicks « Rendre visible », she sees it without
  the visibility state or action.
- Given a « plan.pdf » file chosen as background, then creation is refused with the text
  above and nothing is created.
- Given Teo, without a universe role, when he forces the list address, then he sees
  « Page introuvable. ».

### E-11 Map

At the top: title (GM: « Renommer » — an inline field, 1 to 80 characters, « Enregistrer » /
« Annuler »), form, visibility state, and for the GM the **GM mode / player mode toggle** (from the top bar) and
« Rendre visible » / « Cacher aux joueurs ». Below, the map **frame**, then the
« Sur la carte » list, then (graph) the « Liens » list.

*Illustrated map.* The frame shows the background image at its aspect ratio (neutral 16/10 without a background, AD-70);
each **token** is a circle with the first letter of its sheet's title, with the title underneath
(24 characters, then « … »). Its clickable area is at least 44 px. A token is present only if its
sheet is readable by the reader (AD-38). **Player**: touching a token opens the sheet (E-9); nothing else. *(`kanevas-navigation-univers`, B-167: touching a token **selects** it — the same highlight, the title and a « Fiche » button below the frame —, and « Fiche » opens the sheet in the annex panel E-43; for the GM, the selection panel's « Ouvrir la fiche » becomes « Fiche », « Retirer de la carte » unchanged; the same for a node of the graph, whose sheet is the node itself — its id comes from the graph `lireCarte` returns, already under the guards of AD-64.)*
**GM (GM mode)**: a click **selects** the token, highlights it (amber ring, the GM colour) and opens, below the frame, an amber-bordered GM panel « Maître
Aldric · Personnage » with « Ouvrir la fiche » and « Retirer de la carte » (this button requires the same confirmation as the « Sur la carte » list: nothing is removed on first click); a token is **moved** by
dragging, or with the keyboard (selected token: arrows, 1%, with Shift 5%; the « Flèches : déplacer de 1 % (Maj : 5 %) » help is displayed below the frame); position is saved on
release (or keypress); outside the frame it is clamped to the edge. « Ajouter une fiche » opens a
window: a **type** choice (the seven; *since `kanevas-import`, the product list, enabled types first, AD-102*), a search field (started with « Chercher » or Enter; more than 100 characters: « 100 caractères au plus. »), the list of sheets of this type
(those the GM reads: all), each with « Ajouter »; a sheet already on the map has « Déjà
sur la carte » without a button. « Fermer » closes the window. The token appears at the **centre** (50%, 50%), ready to move.
« Changer le fond » (« Ajouter un fond » if there is none) opens the picker: **choosing the image
is enough**, it is sent immediately and replaces the previous one.

*Graph.* The frame is a diagram: one **node** per sheet (circle, first letter, title underneath, 24
characters), one arrow per **link** from the sheet carrying the relation to the target sheet, with the
relation type written on the arrow (link from A to B: « membre de »). Layout is handled by
the browser (AD-71); it cannot be edited. A node's clickable area is at least 44 px; the
frame takes the width the page gives it (never less than a node plus its margins), and its height
grows with the number of node rows; each node occupies its own cell (150 × 70 px) in a
grid, so two nodes never overlap; what does not fit the width (phones)
scrolls, and the « Sur la carte » list remains the reliable touch path. Player: touching a node opens its sheet. GM: a
click selects the node, with « Ouvrir la fiche » and « Retirer de la carte » (same wording and confirmation as the « Sur la carte » list); « Ajouter une fiche »
is the same window. A relation added or removed on a sheet appears on map
reload.

*« Ajouter une fiche » window* — its own states, because it is where the choice is made. **Empty**: a type with no
sheet, « Aucune fiche de ce type. »; a search without results, « Aucune fiche ne correspond. ».
**Loading**: « Chargement… » in place of the list, type choice and search already present.
**Error**: « Impossible de charger les fiches. » and « Réessayer », window stays open.
**Connection lost**: the banner; « Ajouter » disabled, loaded list remains. **Long content**:
one hundred sheets per page and « Charger la suite » (« Impossible de charger la suite. » on failure);
an 80-character title wraps. **Refusal**: not applicable, window exists only for the
GM outside player mode.

Every E-10 and E-11 action has a Lucide icon (`docs/charte.md`, “Icons” rule): rename a pencil, make visible / hide an eye / crossed-out eye, add a sheet a plus, background an image, remove a bin, open the sheet an external link.

*« Sur la carte »* (list below the frame, always present when there are elements): one row per
token or node, title linking to the sheet, type; for the GM, « Retirer de la carte »
(inline confirmation: « Retirer « Maître Aldric » de cette carte ? La fiche reste. » with
« Retirer de la carte » and « Annuler »); also the keyboard and screen-reader path.
*« Liens »* (graph): one « Maître Aldric — membre de → Les Lames Grises » row per link; no links:
« Aucun lien entre ces fiches. ».

*Visibility and player mode.* « Rendre visible » makes the map readable by Players; « Cacher aux
joueurs » removes it from them (on their next load: it answers « Page
introuvable. »). **Player mode** (AD-39) shows the GM the map as a Player who authors no section would
see it: same tokens, same nodes, same links, no editing
actions. On a **non-visible** map, the GM in player mode sees « Les joueurs ne voient pas
cette carte : elle n'est pas visible. » with « Quitter le mode Joueur » (a Player would receive
« Page introuvable. »).

| Role | See | Actions |
|---|---|---|
| GM | map, all its elements (any sheet in the universe), all links | rename; make visible or hide; background; add a sheet; move (illustrated map); remove; player mode; open a sheet |
| GM in player mode | like a Player | open a sheet; leave mode |
| Player | a visible map; elements whose sheet they can read, links whose relation (AD-64) and both ends they can read; **no count of what is missing** | open a sheet |
| Instance admin, or account without a universe role (Teo) | none | « Page introuvable. » |

An action a role lacks is **absent** from the screen (never greyed out, except offline). Through the API,
a write action by a non-GM is refused with **403** on a map they can read; on a map they cannot
read, **404**. A token whose sheet becomes unreadable disappears on next load, without a trace.

*Text.* Illustrated map without tokens: GM « Aucun token. Ajoutez une fiche pour la placer sur la
carte. »; Player « Rien à voir sur cette carte pour l'instant. ». Graph without nodes: GM « Aucune fiche.
Ajoutez des fiches pour voir leurs liens. »; Player « Rien à voir sur ce graphe pour l'instant. ».
Background: non-image or empty file « Erreur : ce fichier n'est pas une image (PNG, JPEG, GIF ou WebP). »,
above 25 MB « Erreur : l'image dépasse 25 Mo. » *(`kanevas-synchro`: the limit and its message are B-89's)*. 100 elements: « Cette carte porte déjà 100
éléments. ». Sheet becoming unknown during addition: « Cette fiche n'existe plus. » (window list
reloads). Failed move, removal, addition, rename, visibility change or
background change: « L'action n'a pas abouti. Réessayez. », and previous state returns (token returns to its
position); ongoing input is preserved. Empty or long title: E-10 text. Background failing to
load: inside the frame « Le fond de la carte n'a pas pu être chargé. » with « Réessayer »;
tokens are not placed (their positions make sense only on the background), the « Sur la carte » list
remains. Offline, the already loaded background stays displayed.

| State | What is shown | Available actions |
|---|---|---|
| empty | « Aucun token », « Aucune fiche », « Rien à voir… » text; « Aucun lien entre ces fiches. » for a graph without links | GM: add a sheet |
| loading | « Chargement… »; neutral 16/10 frame until background loads (« Chargement… » inside), tokens placed when background is present | — |
| error | « Impossible de charger cette page. »; background: frame message; failed write: « L'action n'a pas abouti. Réessayez. » | « Réessayer » |
| connection lost | the banner; rename, visibility, background, « Ajouter une fiche », move, remove disabled (illustrated map: tokens become sheet links, without selection or dragging; graph: selection remains); loaded map remains | read, open a sheet |
| refusal | map unknown or unreadable, account without a role or Admin: « Page introuvable. » and « Mes univers »; GM in player mode on a non-visible map: its specific sentence | « Mes univers », « Quitter le mode Joueur » |
| long content | an 80-character title wraps; 100 elements: 24-character titles then « … » (full title in the « Sur la carte » list, which scrolls); a very wide or tall image keeps its aspect ratio and fits the width; phones: frame takes full width, single column | — |

*Criteria.*
- Given the illustrated « La ville de Brume » map with a background, where Antor places « Maître Aldric »
  and « Les Ombres de Fer » (faction of which Léa reads no section) then makes it visible, when Léa
  opens it, then she sees the background and Aldric's token, neither the faction's token nor title, nor
  « Les Ombres de Fer » in the « Sur la carte » list; when she touches Aldric's token, then
  she reaches his sheet.
- Given the same map, when Antor switches to player mode, then he sees exactly what
  Léa sees; when he hides it from players, then Léa, on reload, sees « Page introuvable. » and the
  map is no longer in her list.
- Given Antor moving Aldric's token then reloading, then it is at its new position;
  a failure during the move returns it to the old one and displays « L'action n'a pas abouti.
  Réessayez. ».
- Given the « Les factions » graph with « Les Lames Grises », « Les Corbeaux » and « La
  Guilde »; the « allié de » relation from the first to the second, carried by a section
  Léa does not read, and « rival de » from the first to the third, carried by a section she reads:
  Antor sees both links; Léa, who reads all three sheets in this graph, sees only « rival de »;
  if she could not read « La Guilde », she would see two nodes and no link.
- Given a graph where Antor also placed « Les Ombres de Fer » (Léa reads none of its sections),
  then Léa sees neither its node nor its links, and no trace of their absence.
- Given « plan.pdf » chosen as a map background, then the refusal appears and the previous background
  remains; the background address of a non-visible map returns 404 to Léa.
- Given Léa on a map, when she forces the address of a GM action, then she receives 403.

### E-3 — the « Cartes visibles » block

On the overview, a **« Cartes visibles »** block (the `e03` mockup title), registered in the E-3 block registry (one file in
`frontend/src/ecrans/vue-ensemble/blocs/` found automatically by the registry (ranked after campaign and
report blocks); no existing block is changed). For all roles, it lists **maps
visible to players** (five at most, alphabetical title): title linking to E-11 and form;
below, « Toutes » to E-10. Each map is a thumbnail (map background, or neutral pattern
for a graph or map without background) with a map icon, title and form. The GM therefore sees what the table sees; « MJ seul » maps
are on E-10.

| State | What is shown | Available actions |
|---|---|---|
| empty | GM: « Aucune carte visible des joueurs. » and « Toutes »; Player: **no block** (neither title nor count) | GM: « Toutes » |
| loading | block title and « Chargement… » | — |
| error | « Impossible de charger les cartes. » | « Réessayer » |
| connection lost | the banner; already loaded maps remain | open |
| refusal | not applicable: E-3 refusal covers the block (« Page introuvable. ») | — |
| long content | title fits on one line, then « … »; beyond five maps, five and « Toutes » | — |

| Role | See |
|---|---|
| GM | block, with only maps visible to players |
| Player | block if at least one map is visible, otherwise no block |
| Instance admin, or account without a role | none: E-3 answers « Page introuvable. » |

*Criterion.* Given two visible maps and one « MJ seul », then Léa's block lists two;
Antor's does too.

### Closure of `kanevas-cartes-graphes`

B-22 → E-10 (create an illustrated map with its background, or a graph) and E-11 (place tokens,
choose a graph's sheets); B-23 → « Rendre visible » and a player's filtered read;
B-12 (map) → E-11 player mode. Reached by P-3 step 6 (place the NPC, player mode, make
visible), P-6 step 3 (a player's map) and all of P-9 (graph). Screens E-10 and E-11
and the E-3 block provide their six states (B-29), above.

## Screen details for `kanevas-import` (scope)

> Scope proposed on 2026-10-11 (`epic/kanevas-import`). Needs B-32 to B-56, journeys P-10 to P-16,
> decisions AD-95 to AD-111. Slices detail their screens within this framework; they do not
> invent it. Key screens, with finished mockups: **E-9** (the imported sheet, the key moment
> of P-12), **E-18** (API access, P-10 and P-11), **E-14 / E-15 « Types de fiche »** (P-13), **E-19** (media library, P-16). E-17 and
> the E-8 tree are described here without mockups: they use E-8's components
> (grid, search, chips). Common texts (loading, error, connection lost, refusal)
> are those of `kanevas-premiere-fiche`.

### Markdown, wherever long text is written

*(`kanevas-scenarios`: a scenario's text is a section of its sheet — what this part says of E-7 holds for that section, resolved in its universe like any section.)* Sections (E-9), scenarios (E-7), system entries (E-15), session reports (E-9): the text is
Markdown (B-32, AD-95). **What is formatted**: paragraphs (a single newline remains a
newline, as with the previous plain text), headings `#` to `####` (`#` and `##` at the same level, rendered below the
section title, never above it), bold, italic, strikethrough, bulleted and numbered lists, quotations, code,
rules, tables, web links (`http`, `https`, `mailto` only; they open in a new
tab), media library files (an image `![légende](fichier:…)`, a document `[nom](fichier:…)`, B-44), sheet links (`[[…]]`, B-33),
GM blocks (`:::mj` … `:::`, B-34). **What remains text**: any HTML written in the content, an
image from another address (its alternative text is displayed instead), a link with another scheme.

**Depending on the text** (AD-97): in a **section** (and a session report), all of the above. In a
**scenario** (E-7), `[[…]]` links target sheets in its campaign's universe, resolved under the
same permissions (a scenario's reader is a GM of that universe); they do not count in
« Mentionnée dans » (a scenario is not a sheet); no file or GM block (a scenario does not
reference the media library and is already GM-only). In a **system entry** (E-15), shared between
attached universes: **no `[[…]]` link** — `[[…]]` remains text as written, and the editor has
neither « Lien vers une fiche » nor the list opened by `[[`; no file or GM block either. In
both scenarios and system entries, `![…](fichier:…)`, `[…](fichier:…)` and `:::mj` **are not interpreted**:
they remain text, displayed as written (the same rule as `[[…]]` in a system entry); the import
API does not refuse them.

**The editor** (inline editing, charter's inline editing section): the text field keeps the reading
font; above it, a discreet toolbar — « Gras », « Italique », « Lien vers une fiche »,
« Fichier », and for a GM « Bloc MJ » (wraps the selection) — and the « Écrire /
Aperçu » toggle. Shortcuts: Ctrl/⌘+B, Ctrl/⌘+I, Ctrl/⌘+K (sheet link), Escape cancels, Ctrl/⌘+Enter
saves. Typing `[[` opens E-8's search list (`ListeRecherche`, all types) at the insertion
point; choosing a sheet inserts `[[<id>|<titre>]]`, Escape closes the list and leaves `[[`. The
counter reads « 12 480 / 100 000 ».

**Rendering**: a link to a readable sheet uses `--accent-texte`, a thin underline, and the type icon
on hover; to an unreadable sheet: text, without any mark; **broken link** (GM only): text
with a dashed `--danger` underline, tooltip « Lien cassé : cette fiche n'existe plus. »; **pending import
link** (GM only): dashed `--texte-3` underline, tooltip « Lien en attente : aucune
fiche n'a encore la clé « personnage:aldric ». ». A **GM block**, for the GM outside Player mode, takes
the GM-only section's styling (hatched texture, amber rule, « MJ seul » `lock` chip) **inside** the
section, at its place in the text; in Player mode and for any other reader, it does not exist — no
gap, no rule, the next paragraph follows the previous one. A wide table scrolls inside its frame
on a phone, never the page.

### Image size and placement in a text (`kanevas-taille-images`, B-taille-1, AD-taille-1, E-taille-1)

**Notation.** The image's own Markdown *title*: `![alt](fichier:12 "moyen-droite")`. The title is
`<size>-<placement>` with size in `petit`, `moyen`, `grand` and placement in `gauche`, `droite`,
`centre`, written exactly so (lowercase, one hyphen). Anything else in the title — a real tooltip, a
typo, a size alone — is **not a setting**: the image shows as it does today and the text is left
untouched. No title: the image shows as today (full column width of its natural size, in the flow).
The address stays `fichier:<id>`, so the references, the import's `fichier:cle:` rewriting, the export
and the assistant's `[…](fichier:<id>)` form carry the setting as plain text.

**Reading.** A set image is `<img class="img-<size> img-<placement>">`: `gauche` / `droite` float the image
to that side, the paragraph text wraps it with a `--e-4` gap; `centre` is a block centred between two
paragraphs' flow, no wrap. Widths, as a share of the text column, capped by the file's natural width
(an image is never enlarged): `petit` 25 %, `moyen` 40 %, `grand` 60 %. **Phone** (≤ 760 px, the width
the charte already uses for `.md`): no float — every placement becomes a centred block, `petit` 40 %,
`moyen` 70 %, `grand` 100 %, so text stays one readable column. A float never leaks out of its section
(the `.md` container clears it). Closed, deleted and waiting references keep their frames; a setting
on them is ignored. Only in a **section** or a compte-rendu, preview of its public text included (`rendreApercu`);
the standalone `scenario` and system-entry text natures do not interpret `fichier:`, see above.

**Editor (E-taille-1).** In « Écrire », the caret inside an `![…](fichier:N…)` reference enables the
toolbar button « Image » (icon `image`); it opens a `Menu` (existing component, trigger variant `outil`,
charte « Menu ») with two single-choice `groupe`s,
« Taille » (Petit, Moyen, Grand) and « Placement » (À gauche, À droite, Centrée), and a « Sans
réglage » action. Choosing writes the title in the text at once (both groups needed: the first choice
completes the other with `moyen` / `centre`); « Sans réglage » removes it. Keyboard: ↑ ↓ cross the choices, Échap closes
and the focus returns to the field. Icons: placement `align-left` / `align-right` / `align-center`, size three `square` of growing size. The text stays the single source: the panel reads the title back from the
reference at the caret, so a hand-typed setting shows selected. « Aperçu » renders it as in reading (the preview resolves the `fichier:N` files like the reading does).
Who may write the text sees the button; a reader never gets the editor.

**Where it lives, who, states.** E-taille-1 is not a screen of its own: it is a button of the section
editor of **E-9** (and of a compte-rendu's editor, E-13, which opens on E-9); reading is E-9's, a
compte-rendu's included. Roles: a GM outside player mode and a player who may write the section (a
compte-rendu's author writes his own text) get the button; a GM in player mode and a plain reader have
no editor at all, so **hidden**, never refused. States: *empty* — caret outside an image reference, the
button is `desactive` and its `title` says « Placez le curseur sur une image » ; *loading* — none, the
choice is a local edit of the field; « Aperçu » with a set image waits and fails like any preview
(« Aperçu en cours… », « L'aperçu n'a pas abouti. Réessayez. » with « Réessayer », the field intact:
« États de l'aperçu » of the Markdown section below); *error, version conflict, offline* — those of
saving the section (E-9, « Écrire »), whose messages are read there and unchanged: the written title
stays in the field with the rest of the text, nothing of its own is added. A reference that is closed, deleted or waiting is still a
reference: the button is active and writes the title, reading ignores it (above). Extreme content: a
very long alt text or several images on one line change nothing (the caret's reference is the one
between the nearest `![` and `)`); an image narrower than its share is never enlarged, so the sizes may
look alike; two floats in a row stack on their side and the `.md` container clears them. Labels: the menu says « Centrée », the
notation says `centre`, the reading is a centred block — one setting, three spellings, mapped once in
the shared table.

### Markdown — what `kanevas-import-markdown` builds (E-9, E-7, E-15, E-12)

> *Since `kanevas-scenarios-suivi`, E-7 no longer exists: what this passage says about a scenario's text applies to its section on E-9 (a sheet of type « Aventure »), and what it says about E-6 applies to the « Comptes-rendus » block of E-9.*

This slice delivers rendering and the editor **without** `[[…]]` links, files or GM blocks (their
slices add them to the same toolbar and rendering). Mockup: `e09-fiche-importee.html`,
`#etat-edition` for the editor; `e07-scenario.html`, `e15-systeme-de-jeu.html` and `e12-propositions.html`
for the rendering location (content becomes formatted there, the layout stays the same).

- **Journeys**: reading, P-12 step 2 (E-9, E-7, E-15, E-12); writing and previewing, P-14 step 1 (E-9, E-7, E-15).
  A session report's text is rendered on E-9; the « Nouveau compte-rendu » dialog (in the adventure's E-9 block) keeps its
  simple field in this slice, with the 100,000 limit (« Erreur : 100 000 caractères au plus. ») and
  no toolbar or preview; its counter and « Erreur : 100 000 caractères au plus. » error already exist (mockup `e06`, from before E-6 was retired): only the
  seuil passe de 20 000 à 100 000 ; its other states are those of the « Comptes-rendus » block (E-9) and remain unchanged.
- **Mockups**: `e09-fiche-importee.html` (`#etat-edition`, `#etat-apercu`) shows the epic's **complete** toolbar
  (with « Lien vers une fiche », « Fichier », the list opened by `[[`); this slice
  builds only « Gras », « Italique » and the toggle, the other buttons come with their slices. The
  toggle is a group of two options (`role="radio"`, `aria-checked`) as in the mockup. The
  E-7, E-15 and E-12 mockups keep their layout: the editor is the same there; E-12's « Rendu / Source »
  toggle is added above the two areas, like the « Écrire / Aperçu » toggle.
- **Rendering**: a single component shows the server-rendered HTML everywhere (sections and
  session reports on E-9, E-7 scenario, E-15 entries, E-12 areas). Headings `#` and `##`
  appear at the highest subheading level, `###` and `####` lower: never at the
  section title's level. A web link opens in a new tab. Wide table: it scrolls inside its
  frame. Empty content: « Rien d'écrit pour l'instant. » (already today's text). Previous
  content (plain text) reads as before: paragraphs and newlines.
- **Editor** (E-9, E-7, E-15): the field, above it the
  « Gras » (`bold`), « Italique » (`italic`) toolbar and the « Écrire / Aperçu » toggle (two buttons, one
  active, `role="radio"`); below the field, the « 12 480 / 100 000 » counter. Ctrl/⌘+B and Ctrl/⌘+I wrap
  the selection (or insert two marks and place the cursor between them), Ctrl/⌘+Enter saves,
  Escape cancels. « Aperçu » replaces the field with the output of the same rendering function used for reading; the entered
  text stays in the field and returns with « Écrire ». The « Lien vers une fiche » and « Fichier » buttons do not exist yet;
  « Bloc MJ » is described below (E-9, GM block).
- **Preview states**: in progress, « Aperçu en cours… » (the field stays, toggle disabled); empty
  text, « Rien à prévisualiser. »; failure or offline, « L'aperçu n'a pas abouti. Réessayez. » with
  « Réessayer », and the field intact (also the message for an expired session or a server refusal: entered text is not lost); more than 100,000 characters, no call, « Erreur : 100 000
  caractères au plus. » below the field. Beyond 100,000, today's E-9 behavior
  (§ E-9, long content) holds with the new threshold.
- **Who sees what**: reading shows only the rendering. The editing field receives the **source**:
  it is sent only to those who may write the section (for a scenario, to the GM reading it). A player, or a GM
  in Player mode, does not receive it; Léa's read response does not contain the Markdown.
- **E-12**: above the « Actuel » and « Proposé » areas, two « Rendu / Source » buttons (« Rendu »
  by default); « Source » shows both areas' raw Markdown, side by side as today. The conversation
  thread stays text. After « Appliquer » or « Abandonner », the « Rendu / Source » choice is
  kept; a stale proposal keeps both areas readable in the chosen mode.
- **Extreme cases**: an E-12 area keeps its 15-line height and scrolls; a word or address without
  spaces wraps without widening the page at 375 px; an image from another address
  (`![plan](https://…)`) reads « plan » (its alternative text), without an image.
- **Roles**:

  | | GM | Reading player | Player writing the section | GM in Player mode |
  |---|---|---|---|---|
  | Reads the rendering | yes | yes | yes | yes |
  | Receives the source | yes | no (the field is absent from the response) | yes | like the role being imitated |
  | Toolbar, preview, counter | while editing | hidden | while editing | like the role being imitated |
| E-12 | editor for the GM, rendering for readers | screen absent (404, GM only) | screen absent | screen absent |
  | E-15 (attached system) | editor for the GM, rendering | rendering only, neither source nor toolbar (field absent) | not applicable | rendering only |
- **Limit**: 100,000 characters for a section, session report, scenario, system entry and
  proposed content; beyond that the server answers 400 « Contenu trop long : 100 000 caractères au plus. ».

### `[[…]]` links — what `kanevas-import-liens` builds

*Recognized* (AD-116): `[[<id>|<texte>]]` (the identifier is an integer ≥ 1) and `[[cle:<clé>|<texte>]]`
(an import origin key), and on write only `[[<id>]]`. Text is 1 to 200 characters, without
`]`, `|` or newlines; a form that fails these rules, or occurs in a code block
or inline code, remains text. `[[cle:…]]` is accepted from both import and editor (same
resolution). An `[[<id>]]` written without text is **rewritten** by the service as `[[<id>|<titre courant>]]`
before saving, if the author can read the sheet; otherwise the write is refused (400, code `lien_illisible`,
« Cette fiche n'existe pas ou vous ne pouvez pas la lire. »), and the text stays in the field. An
`[[<id>|<texte>]]` whose target is absent or unreadable by the author is saved (the text is the
author's, nothing leaks); it will read as a broken link or text, depending on the reader.

*Reading*: a link's rendering depends on the reader and is decided **at rendering time, by the target**, not by the
`liens` table: target readable by the reader → `<a class="lien-fiche" href="/univers/<u>/fiche/<id>"
data-type="<type>">`; unreadable target → text only, without any element or mark; deleted target → for the
GM outside Player mode `<span class="lien-casse" tabindex="0">` and its tooltip, text only for any
other reader; pending key → for the GM outside Player mode `<span class="lien-attente" tabindex="0">`
(tooltip « Lien en attente : aucune fiche n'a encore la clé « <clé> ». »), text only for any other
reader. In Player mode the GM reads as a player. A link in a GM block, like the block itself, exists only
for the GM outside Player mode (the block is removed before rendering, AD-98). Rendering resolves all links in
one text in **one** query (never one per link). The assistant receives `[texte](fiche:<id>)` for a readable
target and `texte` otherwise, never an unreadable identifier (AD-96).

*Writing*: the service that writes a section's content (the single write point of
`kanevas-import-secrets`) replaces the section's `liens` rows in the same transaction: one
per link found, with `dans_bloc_mj` from the link's position, never through a regular expression outside the
Markdown engine's tokens. Texts saved before the slice are not replayed: an
old `[[…]]` was not syntax, and the table is populated at the section's first write.

*Import*: `[[cle:<clé>|<texte>]]` whose key is known in the universe is saved as `[[<id>|<texte>]]`;
otherwise it stays as written, a pending `liens` row (`cible_cle`). Creating the sheet carrying
the key rewrites, **in the same transaction**, the waiting content (`contenu`, `contenu_public`,
`liens` rows) without touching the section's `version`, `version_importee` *(dropped by `kanevas-synchro`)* or `modifie_le`. A
replay compares the submitted text **after** resolving known keys: an already resolved link yields
« inchangée » (AD-104). The batch counts « liens et références en attente » at closure (`en_attente`).

*Scenario* (E-7): same forms, resolved on read in the scenario's campaign universe, under the
reader's permissions (a GM of the universe); a pending key is resolved on read through the origin-key
index; no `liens` row. A scenario's editor has « Lien vers une fiche » and the list opened
by `[[`. *System entry* (E-15): `[[…]]` remains text, without a button or list.

*The list opened by `[[`* (and « Lien vers une fiche », Ctrl/⌘+K): the `ListeRecherche` component, called
without `type`; it searches by title across all sheets the account reads
(`GET /api/univers/:id/fiches?q=`), at most 50, each row with its type icon and label.
Typing after `[[` filters; ↑ ↓ select, Enter inserts `[[<id>|<titre>]]` and closes the list, Escape
closes it and leaves `[[`. No results: « Aucune fiche. ». Error: « Impossible de chercher. » and
« Réessayer »; input is not lost. Connection lost: the list does not open, the common banner
speaks.

*« Mentionnée dans »* (B-36, AD-100): the sheet route returns `mentions` (first 50) and `mentionsSuite`
(boolean); `GET /api/univers/:id/fiches/:fid/mentions?apres=<n>` returns the next 50. One row per source
sheet: title (link to it), type icon, and the reason — « lien dans « Histoire » » (the section
carrying the link), the relation label (« Amiral de »), or both separated by « · » if the
same sheet cites it in several ways. A source counts if its sheet is readable **and** the section
carrying the link (or relation) is readable, **and** the link is outside a GM block for a non-GM; a
sheet citing itself is not displayed; order is title then identifier. Never a
count of hidden items; `mentionsSuite` is calculated only from what the reader sees.

*States* (B-29). **List opened by `[[`**: loading — the « Recherche… » row below the input (the previous list
is cleared); empty — « Aucune fiche. »; error — « Impossible de chercher. » and « Réessayer »; connection lost
— the list does not open, `[[` remains text, « Enregistrer » is disabled and the current text kept; refusal — the editor is offered only to those writing the section, so there is neither
button nor list for others (**hidden**); extreme content — a 120-character title fits on one row
truncated with « … » (full title in a tooltip), more than 50 results: the first 50 then the
« Affinez la recherche pour voir les autres. » row. **« Mentionnée dans » block**: loading more — the « Afficher
les N suivants » button becomes disabled « Chargement… »; failure — « Impossible de charger la suite. » and « Réessayer »;
connection lost — the button is disabled; the first 50 arrive with the sheet (no separate state).
**Write refusal** `lien_illisible`: the message, in `--danger`, below the editor field (E-9 and E-7), the
text kept, no save. **E-7**: same list states (error and connection-lost rows of E-7's table); E-7 is a GM-only
screen with no Player mode: a broken or pending link is always marked there; `lien_illisible` is not applicable
(a GM reads all sheets in the universe). *Mockup*: `e09-fiche-importee.html#etat-liens`.

*Who does what* (links):

| Role | Editor: `[[` and « Lien vers une fiche » | Reading a link | « Mentionnée dans » |
|---|---|---|---|
| GM, outside Player mode | oui (E-9) | link, broken, pending marked | everything they read, including GM blocks |
| GM in Player mode, on E-9 | **hidden** (no writing action in Player mode) | like a Player | like a Player |
| Player, section they write without a GM block | yes | link if target is readable; otherwise, including broken and pending, text only (**hidden**, no mark) | readable sources, outside GM blocks; the rest is **hidden**, no count |
| Player, section they do not write, or containing a GM block (B-34) | **hidden**: no « Modifier », hence neither button nor list | same | same |
| Player manually typing a link to a sheet they cannot read | **refused**: `lien_illisible` | — | — |
| Instance admin without membership | **caché** : « Page introuvable. » sur E-9 | — | — |

*Criteria* (list and block).
- Given Antor editing « Histoire » of « Port-Sel », when he types `[[` then « ald », the list shows
  « Maître Aldric » with its type icon and label; Enter inserts `[[<id>|Maître Aldric]]`, Escape closes
  the list leaving `[[`.
- Given a failing search, when Antor types `[[`, « Impossible de chercher. » and « Réessayer »
  appear and his text stays.
- Given a search without results, « Aucune fiche. ».
- Given 60 sheets citing « Maître Aldric » readable by Léa, when she opens his sheet, « Mentionnée dans »
  shows 50 and « Afficher les 10 suivants »; pressing it adds them; without network, the button is disabled.
- Given « Anse-aux-Sels » in « Essai Kanka », when Antor reads it, « les contrebandiers du Repaire » has a
  dashed `--texte-3` underline (« Lien en attente : aucune fiche n'a encore la clé « faction:repaire ». ») and « Capitaine
  Hesk » a dashed `--danger` underline; Léa reads both as plain text.
- Given Antor granted players write access to « Description » of « Port-Sel », and Léa manually types
  `[[<id>]]` (the identifier from a sheet address) of « La Guilde des Brumes », when she saves,
  « Cette fiche n'existe pas ou vous ne pouvez pas la lire. » appears below the field, her text intact, the section unchanged.
- Given a slow search, when Antor types `[[` then « ald », « Recherche… » appears below the input until the
  response; offline, `[[` remains text and the common banner speaks.
- Given 60 sheets matching « a », the list shows 50 rows then « Affinez la recherche pour voir les
  autres. »; a 120-character title fits on a row ending with « … ».
- Given Léa on a section of « Port-Sel » she does not write, neither « Lien vers une fiche » nor the list exists
  for her; on a section containing a GM block, no « Modifier ».
- Given a slow request from « Afficher les 10 suivants », the button reads disabled « Chargement… »; if it
  fails, « Impossible de charger la suite. » and « Réessayer »; without network, the button is disabled.
- Given Antor in the « La Couronne brisée » scenario and a failing search, when he types `[[`,
  « Impossible de chercher. » and « Réessayer »; offline, `[[` stays text, « Enregistrer » is disabled and his
  text kept; a broken link in the scenario is marked.

### E-9 Sheet — what `kanevas-import` changes

*Finished mockup*: `docs/maquettes/e09-fiche-importee.html` (« Port-Sel », states `#etat-fichier`, `#etat-joindre`, `#etat-sous-type`, `#etat-changer-type`, `#etat-joueur`,
`#etat-sous-type-survol`, `#etat-sous-type-focus`, `#etat-changer-sous-type`, `#etat-changer-sous-type-echec`,
`#etat-edition`, `#etat-supprimer`, `#etat-deplacer`).

**Header.** Breadcrumb: universe › type › **readable** ancestors from highest to nearest ›
sheet; an unreadable ancestor is skipped without a mark (B-35); more than three ancestors: the first, « … »
(menu of the others), the last two. **Width (AD-99, decision of 2026-10-15)**: the current sheet's title yields last (ancestors shrink first, down to their minimum); an ancestor segment keeps at least 8 characters (width `8ch`) and truncates with « … » beyond that, never below; no segment overlaps a chevron. On a phone (≤ 480 px), once there are two or more readable ancestors, all go into the « … » menu (type icon › « … » › title); a single one truncates as described, except for a GM on a sheet (the GM / Player toggle takes the breadcrumb's width): it then also goes into « … ». Between 481 and 760 px, ancestors stay visible. « Poser » or « Remplacer » the illustration (GM) opens the two
add paths (Files, below), restricted to images; « Retirer » removes the reference, the image stays in the
media library. The type badge carries the **subtype**: « Lieu · Port » (B-52);
GM, outside Player mode: clicking the subtype edits it inline, with a list of subtypes already
used for this type in the universe, alphabetically (list title « Sous-types de lieu
déjà employés »; case-insensitive completion; help « Entrée enregistre · Échap annule »
and « Champ vide : plus de sous-type »; 1 to 60 characters, beyond that « Erreur : 60 caractères au plus. »);
a sheet without a subtype shows the GM the « Sous-type » label there, nothing to a player. Below the title: « Aussi appelée Salport, Port-aux-Sels » (aliases,
`--texte-2`) and **labels** as neutral chips (`tag`), each a link to filtered E-17.
GM, outside Player mode: the title edits inline (click, Enter saves); the header's « ⋯ » menu
carries « Changer le type… », « Déplacer sous… », « Alias et étiquettes… », an information row
« Importée · clé lieu:port-sel · créée le 3 mars 2021 » (if the sheet has an origin key, B-50) and,
separately, « Supprimer la fiche… » in `--danger`.
*In the `kanevas-import-fil` slice*, the « Importée · clé … » row is the menu's only entry: for a
sheet without an origin key, the « ⋯ » menu is not displayed; « créée le … » is the sheet's creation
date (the import's `creeLe` if supplied, B-50, otherwise the import date). The origin key is hidden from
all roles other than the GM (outside Player mode): neither menu nor read response.

- *Change type*: a list of types from the product list, enabled first, then « Autres
  types »; for « Personnage », the PC / NPC choice; and the « Sous-type » field (cleared on type
  change, since it is specific to the type, with sub-types already used for the new type;
  *(kanevas-sous-type-dialogue)* filled with the current sub-type while the type stays the current one, and then
  the box changes the sub-type alone). The
  session report is not listed; a session report does not have this entry.
- *Move under…*: « Déplacer « Port-Sel » sous… » dialog, two views (« Arborescence » by default, « Recherche » with the « Chercher une fiche » field and its list, all types, sheets the GM reads), plus « Aucun parent »; footer: « Annuler » then « Déplacer » (on the right on desktop, side by side across the full width, 40 px high, on a phone);
  the sheet and its descendants are never offered (the refusal « Une fiche ne peut pas être rangée sous l'un de ses
  descendants. » remains only if the hierarchy moves while the box is open).
  *(kanevas-deplacer-arborescence)* The box has two views, « Arborescence » (open by default, placed
  where the sheet is) and « Recherche » (the search above); the sheet and its descendants are never
  offered as a target. Detail: « Ce que `kanevas-deplacer-arborescence` construit » below.
- *Aliases and labels*: two chip fields (Enter adds, × removes); a label completes
  from the universe's labels; alias 1 to 120 characters, at most 20; label 1 to 40
  characters, at most 20 per sheet.
- *Delete sheet*: « Supprimer « Port-Sel » ? » dialog counting what goes —
  « 3 sections ; 3 relations qui la visent ; 1 place sur une carte. Ses 2 fichiers restent dans la médiathèque. Ses 5 enfants
  remonteront sous « Les Sphères ». Les liens qui la visent deviendront des liens cassés. » — and
  « Supprimer la fiche » (`--danger`) / « Annuler ». Afterwards: back to the type's list, toast « Fiche
  supprimée. ». These numbers are shown only to the GM, who reads everything.

**Sections.** Markdown rendering above. « Modifier » does not appear for a Player on a section
containing a GM block, even with write permission (B-34); if they open it another way, the server
refuses: « Vous ne pouvez pas modifier cette section. ».

**Files** (B-24, B-44, B-55, AD-111; Monsieur's decisions of 2026-10-11). Every file on the sheet
lives in the media library and is referenced there. **Reading**: a file (inserted image, attachment,
file link in text) or illustration is shown if the reader can see it; otherwise, in a
section they read, a neutral frame (`lock`, `--texte-3`) says « Image réservée au MJ. » (with the
caption if any) or « Fichier réservé au MJ. » for a document; inside a GM block, nothing.
A GM-only illustration on a sheet a player sees: the same notice in the header, the
fallback thumbnail in E-8's grid (without notice). Deleted file: « Fichier supprimé de la
médiathèque. » for a GM, nothing for a player. In player mode, the GM sees what a player sees, plus files they added themselves (third rule, AD-117).

**Two add paths**: the toolbar's « Fichier » (`paperclip`) button, while editing, and
« Joindre un fichier » at the foot of the attachments block — present outside editing for those who write the section,
as in the previous upload flow (`kanevas-fichiers`) — open the same menu —
1. **« Ajouter depuis l'appareil »** (or drag and drop onto the section): in **one action**, the
   file enters the media library (added by the account; **visibility from the add location**: inside
   a GM block, or in a section not all players read, « Réservé au MJ » — the file
   row says so with its « MJ seul » chip —; elsewhere, « Visible des joueurs »; an illustration:
   « Visible des joueurs » if the sheet has a section read by players) **and** is integrated into the
   sheet — from the toolbar, an image is inserted in the text at the insertion point
   (`![nom](fichier:<id>)`) and a document puts a link there (`[nom](fichier:<id>)`), each reference on **its own line** (a newline is added before and after when the insertion point touches text or a `:::` fence; after a table row, a blank line separates the reference from the table so it cannot become another row; it never sticks to a closing fence and therefore never falls into the GM block); from the block, the
   file is attached to the section; from the header (« Poser » or « Remplacer » the illustration, GM),
   an image becomes the illustration. A failure adds nothing to either the media library or the sheet.
2. **« Choisir dans la médiathèque »**: E-19's picker (« Choisir un fichier »), filtered to
   what the account sees (and to images for the illustration); choosing integrates the reference in the same
   way, adding nothing to the media library, **without changing its visibility**.
Whoever added a file **always sees it**, here and in E-19, even if GM-only (AD-111's third read
rule).
The B-55 warning appears below the field, or in the illustration dialog, while the
condition holds (a GM-only file placed outside a GM block in a section read by players, or as
illustration of a sheet players see); it does not prevent anything.

**The attachments block** shows files attached to the section: images as thumbnails, documents with
their type icon, name and size; for a GM, a reserved file's « MJ seul » chip.
Row menu: « Retirer » removes the reference, never the media library file; for a GM,
« Réserver au MJ » / « Rendre visible des joueurs » changes **the file's** visibility (same dialog as
E-19 if players read it elsewhere); « Ouvrir dans la médiathèque ». The « secrète » checkbox from
`kanevas-fichiers` disappears: this is the file's visibility. At most **100 attachments** per
section (« Cette section porte déjà 100 fichiers joints. » to the GM, « Cette section ne peut pas recevoir
d'autre fichier. » to the player); references in text do not count.

**Pending file reference** (import, `fichiers_attente`, AD-111): a file key not yet known in
this universe. For a GM outside player mode, an inline image, an attachment row and the
illustration slot show the same dashed `--texte-3` tile with the text
« Fichier en attente d'import : « img:quais ». » (the key as sent). The inline image tile uses
14 px Inter with 12/16 px padding, like the attachment tile. A document link such as
`[tarifs](fichier:cle:doc:tarifs)` has a dashed `--texte-3` underline and that sentence as its
tooltip. Other readers, including a GM in player mode, see only the document link's text,
without a link, underline or tooltip; pending images, attachments and illustrations leave
no tile, gap or row. The server never sends them the key.
A pending attachment does not count towards the 100-file limit until resolved, cannot be
removed (no menu: it disappears when the file arrives) and appears in no media library list.
*States*: **loading** — nothing before the sheet arrives, so no flashing tile; **empty** — a
section whose only attachments are pending shows their tiles rather than « Aucun fichier
joint. »; **error** and **connection lost** — the tile is sheet text and follows the sheet's
states; **refusal** — hidden for non-GM readers; **extreme content** — a 200-character key is
shortened with « … », with the full key in a tooltip; 100 tiles scroll within their frame.
The pending illustration occupies a full header row. Its key stays on one line, shortened
when needed, with its closing quotation mark and period kept together. **When the file arrives**: an already open GM page does not update
itself; reloading replaces the tile with the file. **Beyond 100**: a `PUT /fiches` whose
section names more than 100 `fichiers` keys is refused (400 `invalide`, `champ: fichiers`,
counted as refused in the batch). If resolution would exceed 100 attachments, the extra
join stays pending and the batch warns « section « Notes » : 100 fichiers joints au plus,
« K » reste en attente ». In editing and « Aperçu », the source keeps the key as written
(`fichier:cle:K`): the preview shows the tile, the editor the source. The user-facing term is
« fichier en attente » (never « référence » on E-9; E-18 counts « liens et références en
attente » for the batch).

**Sheet blocks** (after the sections, outside any section):
- **« Contient »** (`folder-tree`) — readable children, by type then title, each with its icon; 50
  then « Afficher les N suivants » (N counted from what the reader sees). Absent if there are none.
- **« Mentionnée dans »** (`link-2`) — sheets citing it that the reader sees: title, icon,
  and reason: « lien dans « Histoire » » or the relation label (« Amiral de »). 50 then
  more. Absent if there are none (B-36). Never a count of hidden items.

| State | What is seen | Available actions |
|---|---|---|
| empty | imported sheet without sections: as before; no « Mentionnée dans »; « Contient » only if it has readable children | GM: add a section |
| loading | skeletons of the header and two sections; the sheet and its sections arrive in one response, « Contient » in a second (« Chargement… » below its title) | — |
| error | « Impossible de charger cette fiche. »; inserted image failing to load: « Image indisponible. » in its place, caption below; failed move, type change, deletion: « L'action n'a pas abouti. Réessayez. », nothing changed | « Réessayer » |
| connection lost | banner; « Modifier », « ⋯ » menu, title editing disabled; links can still be followed | read |
| refusal | unreadable sheet: « Page introuvable. »; a link to it is text only; deleted while reading: « Page introuvable. » at the next action; Player: neither « ⋯ » menu nor title editing (**hidden**) | « Mes univers » |
| long content | 100,000-character section: rendered in full, editor scrolls; « Erreur : 100 000 caractères au plus. » beyond that; 12-column table: scrolls within its frame; 300 children: 50 then more; 120-character title and 6-ancestor breadcrumb: breadcrumb collapses (« … ») | same |

*Criteria.*
- Given « Port-Sel » whose « Histoire » section (read by players) contains a GM block « Le port
  est tenu par la Guilde des Brumes », when Léa opens the sheet, she reads « Histoire » without
  any word from the block, without a gap or mark in its place.
- Given the same sheet, when Antor switches to Player mode, he sees exactly what Léa
  sees; back in GM mode, the block is amber-hatched, with an « MJ seul » chip.
- Given an `[[…]]` link from « Port-Sel » to « La Guilde des Brumes » (a sheet Léa reads
  nothing of), when Léa reads « Port-Sel », « La Guilde des Brumes » is plain text, without a link.
- Given Léa is an author with write permission on a section containing a GM block, when she opens the
  sheet, this section has no « Modifier ».
- Given « Rapport secret de l'amirauté » (GM only) linking to « Port-Sel », when Léa opens
  « Port-Sel », « Mentionnée dans » does not name this report; Antor sees it there.
- Given « Port-Sel » under « Les Sphères » (a location unreadable by Léa), with no other ancestor, when
  Léa opens « Port-Sel », the breadcrumb is « Lame d'Ébène › Lieux › Port-Sel ».
- Given « Port-Sel » under « Les Sphères » (a location unreadable by Léa) under « Le Grand Vide »
  (readable), when Léa opens « Port-Sel », the breadcrumb is « Lame d'Ébène › Lieux › Le Grand Vide ›
  Port-Sel ».
- Given Antor moving « Les Sphères » while « Port-Sel », its child, is meanwhile put under it (hierarchy changed while the box is open), he sees « Une
  fiche ne peut pas être rangée sous l'un de ses descendants. » and nothing changes.
- Given Antor deleting « Port-Sel » (5 children, one unreadable by Léa, parent « Les Sphères »), all 5
  children have « Les Sphères » as parent, « Port-Sel »'s address answers « Page introuvable. », and
  a link to it in « Maître Aldric » is marked « lien cassé » for Antor and text for Léa.
- Given content containing `<script>alert(1)</script>` and `<b>gras</b>`, when the section
  is displayed, these tags appear as text, and no script runs.

### What `kanevas-import-tenir` builds (E-9 title and deletion, E-14 « Supprimer l'univers »)

*Slice details within the framework above (B-39, B-40, B-41, AD-105, AD-119); mockups are
`e09-fiche-importee.html` (`#etat-supprimer`) and `e14-types-de-fiche.html` (`#etat-supprimer-univers`).*

*The `#etat-supprimer` mockup draws only the dialog's nominal state, and the header mockup only the idle title: the states below (empty or too-long title, toast, summary loading or error) are described here, and this text is authoritative.*

**Inline title (E-9, GM outside Player mode).** Clicking the title turns it into an input field, text
selected; Enter saves, Escape cancels, losing focus saves. 1 to 120 characters after
trimming; empty: « Erreur : le titre est obligatoire. »; beyond that: « Erreur : 120 caractères au plus. »; the
field stays open. Unchanged title: nothing is sent. Saved: toast « Fiche renommée. », descendants'
breadcrumbs and the list badge follow on the next read; `[[…]]` links do not change
(they target the identifier, B-33). Failure: « L'action n'a pas abouti. Réessayez. » below the title, the field stays open with the input (Escape restores the old title). A
Player or Player mode: title as text, without an editing cursor.

**Deleting a sheet (E-9).** « Supprimer la fiche… » opens the dialog **after** reading its summary
(`GET …/fiches/:fid/suppression`): « Chargement… » in the dialog, « Supprimer la fiche » button inactive until
the summary arrives. Text contains only nonzero items, singular or plural
(« 1 section », « 1 relation qui la vise », « 1 place sur une carte », « Son fichier reste dans la
médiathèque », « Son enfant remontera sous… »); without a parent, « … remonteront à la racine de la liste du
type »; without children, the sentence is absent; sheet alone: « Cette fiche ne porte rien d'autre. ».
Numbers are the GM's, who reads everything. Summary error: « Impossible de charger le détail. » and
« Réessayer »; deletion failure: the message in the dialog, which stays open, the sheet has not
changed. Success: back to the type's list, toast « Fiche supprimée. ». A sheet already deleted elsewhere:
« Page introuvable. » when opening the dialog. A session report is deleted the same way (back to E-13).

**Import (E-18).** An import `DELETE` adds the « Fiches : 1 supprimée » counter to the batch summary
(« supprimées » in the plural), with no possible refusal; unknown key: nothing is counted.

**Delete universe (E-14, any GM).** The dialog follows the text above; the field compares the entered name to the
universe name exactly, including case and spaces (an accidentally entered trailing space leaves the button
inactive); the server compares again (`nom`) and refuses a different name (400 `nom_different`, « Le nom ne correspond
pas à celui de l'univers. »; the screen displays « Le nom ne correspond pas. »). During deletion: inactive « Suppression… » button. Afterwards: E-1, toast « Univers supprimé. »;
other members see « Page introuvable. » at their next action. Deletion failure: « L'action n'a pas
abouti. Réessayez. » in the dialog, which stays open, the universe intact; a long deletion keeps
« Suppression… » until the server responds (no timeout that closes the dialog).

**Slice-specific states** (in addition to the E-9 and E-14 tables).

| Screen | State | What is seen | Available actions |
|---|---|---|---|
| E-9, dialog | summary loading | « Chargement… », « Supprimer la fiche » inactive | « Annuler » |
| E-9, dialog | summary error | « Impossible de charger le détail. » | « Réessayer », « Annuler » |
| E-9, dialog | deletion failure | « L'action n'a pas abouti. Réessayez. » in the dialog, the sheet has not changed | « Supprimer la fiche », « Annuler » |
| E-9, dialog | connection lost | banner; « Supprimer la fiche » inactive, loaded summary stays | « Annuler » |
| E-9, title | save failure | « L'action n'a pas abouti. Réessayez. » below the title, field stays open with the input | Enter to retry, Escape |
| E-9, title | connection lost while editing | banner; Enter sends nothing, input is kept | Escape |
| E-14, dialog | connection lost | banner; « Supprimer l'univers » inactive | « Annuler » |

A session report is called « fiche » in these texts (« Supprimer la fiche… »): it is a sheet (B-40), and its dialog
counts its sections, including assistant proposals; back to E-13 instead of the type's list.
The failure paths of P-14 and P-10 refer to this table.
### The GM block — what `kanevas-import-secrets` builds (E-9, E-12, import)

This slice delivers the `:::mj` block (B-34, AD-98, AD-114) on the rendering and editor provided by
`kanevas-import-markdown`. It delivers neither `[[…]]` links inside a block (`kanevas-import-liens`),
nor files inside a block (`kanevas-import-mediatheque`), nor all-types search
(`kanevas-import-recherche`); **single-type** search (E-8) and the assistant's search (`chercher`) are
closed to it from now on. Mockup: `e09-fiche-importee.html` (« Port-Sel », « Histoire »: the
`.bloc-mj` block, toolbar's `.outil-mj` button, `#etat-joueur` state); no new screen.

- **Journeys**: reading, P-12 steps 3 and 6; searching within a type, P-6 steps 1-2 (all-types search, P-12 step 4, belongs to `kanevas-import-recherche`); writing, P-14 step 1 (« Bloc MJ »); checking in Player mode,
  P-10 step 6; importing content carrying `:::mj`, P-10 step 4.
- **Syntax**: a `:::mj` line, text lines, a `:::` line. The GM types it or inserts it with
  the button. Everything covered by the block is secret, **whatever its form**: paragraphs, list,
  table, quotation. A block does not open inside a code block (` ``` `): there, `:::mj` remains text, and
  is therefore not secret. A block **never closed** covers text up to the end of the section, even if opened inside a list or quotation
  (doubt favors secrecy, never display). A block inside a block: the outermost
  governs: each `:::mj` encountered inside a block opens a nested block, and the outer block ends only at the `:::` line
  balancing the openings (a `:::` line in a code block inside a GM block closes it, as on screen); everything covered is removed. `:::MJ` (different case), `::: mj` (space), `::::mj` (four colons)
  and `:::mj` followed by words are not blocks: text, visible to everyone — one less rule for the GM to learn.
- **« Bloc MJ » button** (GM only, `lock`, after the existing editor toolbar buttons; « Fichier » is added by `kanevas-import-mediatheque`,
  before the « Écrire / Aperçu » toggle; « Bloc MJ » label visible on desktop, only the 36 px icon below the
  mockup's phone threshold (`@media` in `e09-fiche-importee.html`), no tooltip on touch: the accessible label replaces it; tooltip « Bloc MJ · entoure la sélection », accessible label « Bloc MJ »): with a selection, it wraps it with a `:::mj` line before and a
  `:::` line after (adding missing newlines so both lines stand alone);
  without a selection, it inserts the two lines in sequence, an empty line between, cursor on
  the empty line. It has no keyboard shortcut. It does not remove a block: delete its two lines.
  A player writing the section, or the GM in Player mode, does not see it.
- **Preview** (« Écrire / Aperçu »): its states are those of `kanevas-import-markdown` — « Aperçu en cours… »,
  « Rien à prévisualiser. », « L'aperçu n'a pas abouti. Réessayez. » with « Réessayer », « Erreur : 100 000 caractères au plus. » —;
  a scenario (E-7) or system entry (E-15) preview leaves `:::mj` as text, like their reading view (only editing an
  E-9 section requests the « section » nature with its universe and mode, AD-114); `nature: 'section'` without an integer `univers_id` is refused (400), an unknown universe or one the account does not belong to answers 404 like any read; a non-GM member receives a preview without blocks. For the GM, the block appears hatched as on read; for a non-GM,
  or outside a universe, it does not exist (preview applies the same view as reading, AD-114).
- **Extreme cases**: a 100,000-character block scrolls with the section; a wide table inside a block
  scrolls inside the block's frame, never the page at 375 px; several blocks in a section form separate frames, separated by
  public text; a never-closed block is hatched **to the end** of the section (the GM sees what the public loses); an
  empty block (`:::mj` then `:::`) reads as a frame without text.
- **Reading**: for a GM outside Player mode, the block takes the « MJ seul » section's styling (amber
  hatched texture, rule, « MJ seul » `lock` chip, accessible label « Bloc MJ seul »), at its place in the
  text. For every other reader and for the GM in Player mode, the block does not exist: no gap, rule or
  chip, the next paragraph follows the previous one; the read response contains no word from the block.
  A section whose entire text is inside a block reads, for a non-GM, « Rien d'écrit pour l'instant. ».
- **Writing a section containing a block**: GM only (AD-98). For a player with audience-based write
  permission, or the GM in Player mode imitating such a player, « Modifier » does not appear; if they
  reach it another way (session API, `modifier_section`, `ajouter_a_section`), the server answers 403,
  « Vous ne pouvez pas modifier cette section. », and nothing is written. The absence of « Modifier » tells a player
  who can write the section that she cannot edit it, never why: no message names the block, and this is
  the only trace this choice leaves of a block (accepted: it reveals no secret words). A player writing content
  **containing** a block (typing `:::mj` in a section that had none) receives 400, « Un bloc MJ ne peut être
  écrit que par un MJ. », below the field, text kept; the same applies to the text of a session report they create (the « Comptes-rendus » block of E-9),
  whose dialog shows this message below the field like its other refusals. In Player mode, the GM has no « Modifier »
  (the mode is a reading view, imitating a player unable to write this section); what the API
  accepts from them does not change, the mode restricts reads only (AD-39).
- **The assistant** (E-12): `lire_fiche` and `lire_section` return, for a player account, **public** Markdown
  (without blocks); for a GM account, the entire source — its catalogue stays the GM's even
  while in Player mode on screen (AD-74). A player's `modifier_section` and `ajouter_a_section` are refused
  on a section containing a block (« Vous ne pouvez pas modifier cette section. », no event) and on content
  containing a block (« Un bloc MJ ne peut être écrit que par un MJ. »). `modifiable` is false for such a
  section. A GM writing a section through the assistant can place a block there.
- **Scenario (E-7) or system entry (E-15) text**: `:::mj` is not interpreted there, it
  stays text as written (docs/ecrans.md, § Markdown, wherever long text is written); block
  rendering is reserved for sections and session reports, and a scenario or entry has no `contenu_public`.
- **Search** (E-8's type search field, B-11, and `chercher`; all-types search in
  P-12 step 4 comes with `kanevas-import-recherche` under the same rule): a non-GM, or a GM in Player mode, searches only titles
  and sections' **public** text; a word occurring only inside a block does not find the sheet. A
  GM outside Player mode searches all text.
- **Import**: `PUT /fiches/:cle` accepts `:::mj` in a section's `contenu`; public content
  is computed as for a screen write, in the same transaction. The token belongs to a GM: the
  GM-only block-writing rule does not hinder it. Identically replayed content stays `inchangee`.
- **States**: those of E-9 (loading, empty, error, connection lost, refusal, long content). A write
  refusal is the above message below the field, text kept; a player's section containing a block
  is readable without « Modifier » (**hidden**, not dimmed).
- **Roles**:

  | | GM | Reading player | Player writing the section | GM in Player mode |
  |---|---|---|---|---|
  | Sees the block | yes, hatched | nothing | nothing | nothing |
  | « Bloc MJ » in toolbar | yes | not applicable (no editing) | **hidden** | **hidden** |
  | Writes a section with a block | yes | no | no (« Modifier » **hidden**, 403) | through the API yes; on screen « Modifier » **hidden** |
  | Writes content containing a block (section, text of a report created from the E-9 block) | yes | no | no (**refused**: 400, message below the field) | through the API yes |
  | Finds a sheet through a word in the block | yes | **nothing** (the sheet is not a result) | **nothing** | **nothing** |
  | Assistant returns the block | yes | **nothing** (public text) | **nothing** (public text) | yes (GM catalogue) |

*Criteria.*
- Given « Port-Sel » whose « Histoire » (read by players) contains a three-paragraph GM block, when
  Léa reads it, the text's first and last paragraphs follow without an extra gap, and the
  server response contains no word from the block.
- Given a block inside a bulleted list, a block inside a quotation and a never-closed block at the end of
  text, when Léa reads, nothing they cover appears.
- Given `:::mj` written inside a code block, when Léa reads, it reads as text.
- Given a section whose entire text is a block, when Léa reads it, she reads « Rien d'écrit pour
  l'instant. »; Antor sees the block.
- Given a scenario or system entry whose text carries `:::mj … :::`, when read,
  the three lines read as text, without a frame.
- Given a session report whose text carries a block, written by Antor, when Léa reads it on E-9, she
  reads nothing from the block and has no « Modifier » on this text.
- Given Léa creating a session report whose text carries `:::mj … :::`, when she submits it, the
  dialog says « Un bloc MJ ne peut être écrit que par un MJ. » and nothing is created.
- Given Léa writing a section she may write and typing `:::mj … :::` into its text, when
  she saves, she reads « Un bloc MJ ne peut être écrit que par un MJ. » and her text is kept.
- Given the same Léa and a section where Antor placed a block, when she sends a write to
  the API, the response is 403 and the section is unchanged; Léa's assistant attempting
  `modifier_section` receives « Vous ne pouvez pas modifier cette section. » and no event is emitted.
- Given a word occurring only inside a block of « Port-Sel », when Léa searches for it in « Lieux »,
  « Port-Sel » is not returned; Antor finds it; Antor in Player mode does not find it.
- Given Antor editing « Histoire », when he selects a paragraph and presses « Bloc MJ »,
  the paragraph is between `:::mj` and `:::`; « Aperçu » shows it hatched; Léa sees nothing after « Enregistrer ».
- Given an import of `contenu` with a GM block, replayed identically, the response says `inchangee`
  the second time and Léa reads nothing from the block.

### E-19 Media library

*Finished mockup*: `docs/maquettes/e19-mediatheque.html` (states `#etat-joueur`, `#etat-image`,
`#etat-document`, `#etat-documents`, `#etat-supprimer`, `#etat-reserver`, `#etat-choisir`,
`#etat-averti`, `#etat-vide`, `#etat-perdue`). The drop overlay, errors, upload progress, « Afficher les N autres »
and the empty picker are not drawn: **this document takes precedence over the mockup**. Decisions
of 2026-10-11 (B-53 to B-56, AD-111): all universe files, images and documents.

Reached (address `/univers/<id>/mediatheque`) through « Médiathèque » (`images`) in the universe sidebar, below « Cartes », for any member.
At the top: title, « 1140 fichiers » (those the reader sees) and, for a GM, « Ajouter des
fichiers » (several at once, or drag and drop onto the page: overlay « Déposez les fichiers pour
les ajouter. »). A segmented **« Tout · Images · Documents »** toggle; a filter row:
name search (« Chercher par nom »); for a GM, « Visibilité » (« Toutes », « Visibles des joueurs »,
« Réservées au MJ »); « Usage » (« Tous », « Utilisés », « Non utilisés » — computed from usages the reader can read: for a player, « Non utilisés » means used nowhere they read, never used in a closed sheet; D1); order (« Plus récents », « Nom »). A
**grid**: an image as a thumbnail (`cover` crop, loaded on approach); a **document** in a
same-size tile — its type icon (`file-text` PDF, `file-spreadsheet` spreadsheet, `file-archive`
archive, `file` otherwise), extension chip, size (« 2,4 Mo »); name below; for a GM,
the « MJ seul » (`lock`) chip on a reserved file. 100 then « Charger la suite ».

Clicking opens the **file panel** (right on desktop, full screen on a phone): the large image,
or for a document its large icon, type (« Document PDF », « Tableur XLSX », « Archive
ZIP », « Document ODT »: nature and extension) and, for documents only, « Télécharger » (images have no such button); name (GM: editable
inline, 1 to 200 characters); **visibility** as a segmented « Visible des joueurs » /
« Réservé au MJ » toggle (GM; a player does not see this setting); type, size, « ajouté par lea le 12 oct.
2026 », origin key (GM, if imported); **« Utilisé dans »** — usages **the reader can read**: for each sheet they see, the illustration (if the sheet is visible to them) and only sections they read, with their title (« Histoire » (in text), « Pièces jointes de Description ») and a link; for a non-GM (E-19 has no Player mode), never a usage in a section they cannot read or inside a GM block — a file with no readable usage has no « Utilisé dans » block (D1) —; for a GM « Supprimer le fichier » (`--danger`). No embedded PDF preview (AD-66).

- *Reserve for the GM* a file read by players elsewhere: dialog « Réserver « plan-du-repaire.png » au
  MJ ? Les joueurs ne le verront plus dans : Les Docks — « Histoire » ; Port-Sel — « Description »
  (jointe). »; « Réserver au MJ » / « Annuler », then toast « Fichier réservé au MJ. ». Without such
  usage: no dialog, same toast. Making visible, renaming: no toast. Empty name: « Erreur : le
  nom est obligatoire. »; beyond 200: « Erreur : 200 caractères au plus. ». « Utilisé dans »
  does not appear for a file used by no sheet visible to the reader.
- *Delete*: dialog « Supprimer « Carte des Sphères » ? Elle est utilisée dans 3 fiches : Port-Sel
  (illustration), Val-Fortin (« Description »), Maître Aldric (pièces jointes de « Apparence »). Elle
  disparaîtra de ces fiches. » (« Il est utilisé… Il disparaîtra… » for a document); without usages:
  « Supprimer « Carte des Sphères » ? »; « Supprimer le fichier » (`--danger`) / « Annuler »; toast
  « Fichier supprimé. ».

**The picker** (« Choisir dans la médiathèque », from E-9): the same grid in a « Choisir un fichier »
dialog, with « Ajouter depuis l'appareil » at the top (first path, B-55), filtered to readable files
and to « Images » when setting an illustration. Choosing inserts the reference (E-9, « Fichiers »);
the B-55 warning follows below the field. Picker states: *empty* — « Aucune image à choisir. »
(illustration) or « Aucun fichier à choisir. » (player with no readable files), with « Ajouter depuis
l'appareil » for users allowed to add; *error* — « Impossible de charger la médiathèque. » with
« Réessayer »; a failed device upload shows « « notes.txt » : l'envoi n'a pas abouti. » inside the
dialog, which stays open; *offline* — banner, « Ajouter depuis l'appareil » disabled, loaded grid
still selectable; file deleted or no longer readable between opening and choosing: « Ce fichier
n'existe plus. » and reload the grid.

**Long upload** (E-19, « Ajouter des fichiers » or drag and drop): one row per uploading file,
« plan.png — Envoi… 42 % » (`role="status"`) with « Annuler »; cancellation writes nothing. The
grid keeps its place; the file joins it when its upload completes.

**Assistant-added file** (B-25, amended AD-44): a generated image enters the media library like
any upload, attributed to the requesting GM's account, with visibility determined by where it is
added (illustration: « Visible des joueurs » if the sheet has a section readable by players).
The generating assistant tool (`generer_image`, `kanevas-images`) calls that same add path, joining the image to the section.

| State | What is seen | Available actions |
|---|---|---|
| empty | GM: « Aucun fichier pour l'instant. Ajoutez-en, ou posez-en un dans une fiche. » and « Ajouter des fichiers »; player: « Aucun fichier à voir pour l'instant. »; filter without results: « Aucun fichier ne correspond. » | GM: add |
| loading | skeleton tiles; a loading thumbnail keeps its frame | — |
| Error | « Impossible de charger la médiathèque. »; failed thumbnail or preview: « Image indisponible. » (icon and text only, no button); failed download: « L'action n'a pas abouti. Réessayez. »; an empty file in a multiple upload: « « notes.txt » est vide. » below the grid, other files are added; interrupted upload: « L'envoi n'a pas abouti. » with « Réessayer » and « Abandonner » (E-9 calls the latter « Ignorer »); failed deletion or change: « L'action n'a pas abouti. Réessayez. », nothing changed | « Réessayer » |
| connection lost | banner; « Ajouter des fichiers », visibility toggle, « Supprimer » disabled | view what is loaded |
| Refused | A GM-only file the player did not add does not exist for them (absent, direct address: « Page introuvable. »); players have no visibility settings, deletion or add action on E-19 (**hidden**; they add through a writable section on E-9); role removed while viewing: « Vous ne pouvez plus modifier ce fichier. »; instance admin without a universe role forcing the address: « Page introuvable. » | « Mes univers » |
| long content | 1,140 files: 100 then more; 200-character name truncated with « … » and tooltip; file used in 40 sheets: 10 then « Afficher les 30 autres »; 30 MB image: preview loads, nothing is resized (AD-93); 300 MB document: tile and « Télécharger », nothing is loaded ahead | same |

*Criteria.*
- Given « plan-du-repaire.png » reserved for the GM and inserted into « Histoire » of « Docks », read
  by players, when Léa reads « Les Docks », she sees « Image réservée au MJ. » in its place; and
  her media library does not show this file.
- Given the same file inserted inside a GM block, when Léa reads the section, nothing appears.
- Given Antor editing a section read by players and choosing a GM-only file from the media
  library, the editor displays the B-55 warning; in a GM-only section,
  it does not.
- Given Teo added as a Player of « Lame d'Ébène » by Antor, and Léa, author with write access to
  « Notes de la table » (which other players do not read),
  when she adds « carnet.pdf » from her device, the document is attached to the section **and**
  appears in the media library, « Réservé au MJ », « ajouté par lea »; Léa sees it in the section and
  her media library, Teo sees it nowhere.
- Given Antor adding « plan.png » from a GM block of « Port-Sel », the file enters as
  « Réservé au MJ »; added from « Description », read by players, it enters as « Visible des joueurs »;
  later chosen from the media library for a GM block, its visibility does not change.
- Given « Carte des Sphères » used by three sheets, when Antor deletes it, the dialog lists all
  three sheets. Afterwards, Antor sees « Fichier supprimé de la médiathèque. » in its place in
  « Val-Fortin »; Léa sees nothing.
- Given a player-visible file used by « Port-Sel » (readable by Léa) and by « Rapport
  secret de l'amirauté » (GM only), when Léa opens the file, « Utilisé dans » names only
  « Port-Sel ».
- Given a player-visible file attached to « Vérité — MJ seul » of « Maître Aldric » (a sheet
  Léa sees through « Apparence ») and inserted inside a GM block of « Port-Sel », when Léa opens the file,
  it has no « Utilisé dans » block, and appears under the « Non utilisés » filter.
- Given the toggle on « Documents », only documents appear, each with its type
  icon, name and size.

### E-8 Sheet list — the tree

A « Grille / Arbre » toggle (`layout-grid`, `list-tree` icons) beside search; the choice is
remembered per type in the browser. **The tree**: readable sheets of the type whose
parent is absent, unreadable or of another type, by title; a sheet whose readable parent has a
different type carries « dans La Guilde des Brumes » (`--texte-3`, link). Each node with readable **same-type**
children has a chevron; expanding loads its children (100, then « Charger la suite »). No
child count (it would count only readable ones, but helps in no way). Type search
returns the grid, never the tree. Sidebar types are those enabled; a disabled type's
address still opens its list (reached through a sheet), with the « Ce type est désactivé
dans cet univers. » row and no creation button. Type choice at creation: enabled types.

**Subtype** (B-52, Monsieur's decision of 2026-10-11): a sheet's card (grid) and tree row show
its subtype below the title (`--texte-3`); a « Sous-type » filter beside search (« Tous »;
then subtypes of sheets of this type the reader sees, alphabetically, with their readable
sheet count); a filtered subtype returns the grid. The creation dialog has an optional « Sous-type »
field, with the same completion as E-9.

**Visibility** (B-57, `kanevas-fiche-mj-seul`, decision of Monsieur, 2026-10-25). For a GM in GM
mode, a sheet none of whose sections is readable by the players (the « Les joueurs la lisent »
setting; a section readable by its player author alone does not count; a sheet without any section
carries it too, nobody reads it) carries the amber « MJ seul » badge (`lock`, the charte's audience badge, same as a
GM-only file in E-19) on its card, under the title next to the sub-type, and on its tree line. A
filter « Visibilité » stands next to « Sous-type », for the GM only: « Toutes » (default; the option reads « Visibilité : toutes »), « Visibles
des joueurs », « Réservées au MJ »; a filtered visibility renders the grid, like a filtered sub-type,
and combines with the sub-type filter and the search; « Toutes » renders the tree back when it was
the remembered view. The counts are those of the sheets of the type. The state is derived at each
reading, never stored: opening one section to the players, from E-9, removes the badge at the next
reading of the list. A player, and the GM in player mode, see neither the badge nor the filter, and
the API does not tell them whether a sheet is GM-only (it only lists what they read, E-8 refus).
States of the filter: its three values are fixed (no loading, no counts); it keeps its value in the
address (`?visibilite=joueurs` or `?visibilite=mj`, like `sousType`) and across « Charger la
suite »; any other value in the address is ignored (« Toutes », unfiltered, nothing sent). A
visibility filtered alone without any sheet renders « Aucune fiche réservée au MJ. » or « Aucune
fiche visible des joueurs. » with « Voir toutes les fiches » (which resets the three filters);
combined with a sub-type or a search and empty, « Aucune fiche pour ces filtres. » with « Voir
toutes les fiches », which resets the three. Loading, error and offline are the grid's (the control is disabled under the
connection-lost banner, like « Nouveau … »). Switching to player mode removes the control and
drops the parameter, the grid reloads unfiltered; back in GM mode the filter is « Toutes » again.
The badge of a card and of a tree line has the accessible name and tooltip « Aucune section n'est
visible des joueurs. », like the header's; focusable, on focus or touch the sentence is written
under the card's title, or under the tree line. The badge shows wherever a sheet card or line is
drawn to the GM in GM mode: the grid, the tree, the « Relier » sheet selector of E-9 (which is the
E-8 list as it is) and the results of E-17; the « Visibilité » filter exists on the grid only
(decision of Monsieur, 2026-10-25). The E-8
and E-9 mockups draw neither the badge nor the filter: this text is authoritative, and the badge is
the charte's audience badge (`Pastille` sens « secrete », icon `lock`). On a section, « MJ seul »
names that section; on a card, a tree line or the header it names the whole sheet — the header
tooltip says so. Under 760 px the badge never squeezes the title: on a E-17 result it wraps under the row
(the title keeps the full width). On the E-9 header row (type badge, « MJ seul », « ⋯ ») the type badge
stays on one line; without illustration the row wraps to a second line when it must. Beside an
illustration the text column is narrow, so the row never wraps: « MJ seul » shrinks to its padlock (name
and tooltip kept for assistive technology), the type badge shrinks with an ellipsis on the sub-type, « ⋯ »
stays on the row, and the help sentence floats over what follows instead of pushing the illustration down. *Criteria.* Given Antor, GM, and « Le Prieur masqué », a character whose only section is
« Secret — MJ seul », when he opens the list of characters, then its card carries « MJ seul », and
« Visibilité » ▸ « Réservées au MJ » lists it and does not list « Maître Aldric », whose « Apparence »
is read by the players. Given the same sheet, when Antor opens its only section to the players on
E-9, then the header badge disappears without reloading, and its card no longer carries one at the
next read of the list. Given Léa, a player, when she
opens the list of characters or `/univers/1/fiches/personnages?visibilite=mj`, then she sees
neither badge nor filter, and the list is the one her rights give.

| State | What is seen | Available actions |
|---|---|---|
| empty | grid texts; new types: « Aucune créature », « Aucune race », « Aucun vaisseau », « Aucun savoir », « Aucun récit », « Aucune règle », « Aucune note » + « pour l'instant. » / « à voir pour l'instant. »; buttons « Nouvelle créature », « Nouvelle race », « Nouveau vaisseau », « Nouveau savoir », « Nouveau récit », « Nouvelle règle », « Nouvelle note » | GM: create |
| loading | « Chargement des fiches… »; expanding node: « Chargement… » below it | — |
| error | « Impossible de charger les fiches. »; a node: « Impossible de charger la suite. » | « Réessayer » |
| connection lost | banner; « Nouveau … » disabled | expand what is loaded |
| refusal | type unknown to the product list: « Page introuvable. » | — |
| long content | 201 locations: 100 roots then more; 12 levels deep: indentation capped at 6 levels, depth read from the chevron | same |

*Criterion.* Given « La Taverne du Kraken » under « Port-Sel », readable by Léa, when Léa switches
« Lieux » to tree and expands « Port-Sel », she sees « La Taverne du Kraken » below it.
- Given « Port-Sel » and « Havre-Gris » with subtype « Port », and « Port-Noir » with subtype
  « Port » that Léa cannot read, when Léa filters « Lieux » by « Port », she sees « Port-Sel » and
  « Havre-Gris », and the filter says « Port (2) ».

### What `kanevas-import-arbre` builds (E-8 tree, E-9 breadcrumb, « Contient », « Déplacer sous… »)

*Slice details within the framework above (AD-99, AD-115); E-9's mockup is `e09-fiche-importee.html`
(`#etat-deplacer`), the tree has none.*

**Tree (E-8).** The address stays the same; the « Grille / Arbre » choice is kept per type under the browser's
`kanevas:vue-liste:<univers>:<type>` key (`localStorage`, values `grille`, `arbre`); absent: grid.
The list is a `role="tree"`, each node a `role="treeitem"` with `aria-expanded` when it has a chevron and
`aria-level`; the chevron is a button (`aria-label` « Déplier » / « Replier ») separate from the sheet link;
on the keyboard, right arrow expands, left arrow collapses, Enter opens. Expanding calls
`GET …/fiches?type=T&parent=<id>`; collapsing keeps what is loaded, expanding again makes no new call.
Roots are `…&parent=racine`; « Charger la suite » loads the next page of a node or roots.
A node without readable same-type children has no chevron (the `aDesEnfants` field). A node's row:
type icon, title, subtype (`--texte-3`), and « dans « La Guilde des Brumes » » when « `dans` » is returned.
On a phone, indentation is 12 px per level, capped at 6 levels; a row is never less than 44 px high.
In a GM's Player mode, the toggle keeps its choice and the tree reloads under that mode. A subtype filter or search returns the grid; clearing the filter or search returns the tree if that was the remembered choice. An expanded node whose sheet becomes unreadable between reads disappears on the next read (404: « Impossible de charger la suite. »). A pending import parent (AD-104) is counted with pending links in E-18's « liens et références en attente » row; a replay that sets it is visible in the tree.

**Breadcrumb (E-9).** `ancetres` comes from the sheet view; each ancestor links to its sheet; a
sheet without readable ancestors has the usual breadcrumb. More than three ancestors: the first, « … » (a menu listing
the others with their type), the last two. Returning via the breadcrumb (P-12 step 5) uses this link: no special
state. An ancestor becoming unreadable between reads is absent from the breadcrumb on the next read.

**« Contient » (E-9).** The block follows the `Contient` texts above. It calls
`GET …/fiches/:fid/enfants` once the sheet is loaded, independently of sections (the sheet and its sections arrive in one response, « Contient » in a second): its error does not remove the
text. Its states: *loading* « Chargement… » below the block title; *error* « Impossible de charger les
enfants. » with « Réessayer »; *empty* block absent; *long content* 50 then « Afficher les N suivants »
(N = the next page's count, never a total); failure to load more says « Impossible de charger la suite. » without removing what is displayed; connection lost: banner, loaded block stays; sheet deleted meanwhile (404): block disappears. A sheet without readable sections but with readable children still shows « Contient ». Each child shows the icon, title and subtype (« Taverne »). In Player mode the block is reread under that mode.

**« Déplacer sous… » (E-9).** *(kanevas-deplacer-arborescence)* This paragraph describes the « Recherche » view; the whole dialog is « Ce que `kanevas-deplacer-arborescence` construit » below. The field searches the existing search
list (`GET …/fiches?q=`, without `type`, 300 ms after typing, at least 1 character, at most 100);
the sheet and its descendants are excluded from the list (`horsDe`); a row shows the type icon, title and subtype (« Lieu · Sphère »), and search is the list's own (AD-63: title, alias, subtype and readable section text, like E-17; the dialog adds only `horsDe`) (the mockup's « Titre ou alias » placeholder belongs to E-17: here the field says « Chercher une fiche »); the 1-to-100-character constraint applies to input, the list returns at most 100 rows then « Charger la suite », and scrolls inside the dialog; before any input the list says « Tapez le début d'un titre. »; input without results says « Aucune fiche ne correspond. », searching « Recherche… », failure « Impossible de chercher. » with « Réessayer »; « Aucun parent » is the first row and puts the sheet at the root.
« Déplacer » stays inactive until a row is chosen or while the choice is the current parent (the mockup shows it active because a choice has already been made); refusal appears below the list; it sends `PATCH …/fiches/:fid` `{parent}`. Responses:
success (200, sheet in response) → dialog closes, breadcrumb reloads and toast says « Fiche déplacée. »; 400 `cycle` → text
« Une fiche ne peut pas être rangée sous l'un de ses descendants. » below the list, dialog stays open;
400 `trop_profond` → « La hiérarchie est trop profonde. » and 404 → « Introuvable. », both below the list like the cycle; connection lost →
banner, « Déplacer » disabled. The dialog exists only for a GM outside Player mode, and the « ⋯ » menu is absent for a Player. A sheet of any type may be parent or child, including a session report (AD-99): « Déplacer sous… » also exists for it (GM only: a Player, even the author of their session report, has no « ⋯ » menu); E-13 does not show the hierarchy and stays unchanged.
*(kanevas-deplacer-arborescence)* This paragraph now describes the « Recherche » view only, and three of its
rules changed: the sheet **and its descendants** are left out (not the sheet alone); a refusal is written under
the list (the « Arborescence » view has no field); « Déplacer » is also inactive while the choice is the current
parent. The box as a whole is « Ce que `kanevas-deplacer-arborescence` construit » below.

*Slice criteria* (data is the seed data, `docs/ecrans.md` above):
- Given « Les Sphères » (GM-only location) whose child is « Port-Sel », when Léa opens « Lieux » as a tree,
  « Port-Sel » is a root without « dans … » (its parent is unreadable); Antor sees « Les Sphères »
  as a root, and « Port-Sel » below it.
- Given « Le Repaire des contrebandiers » (GM only) under « Port-Sel », when Léa expands « Port-Sel »,
  she sees « La Taverne du Kraken », « Les Docks », « Le Phare aux Sels » and « Quartier des Cordiers », not the hideout,
  and no number tells her it exists.
- Given a child of another type under « Port-Sel » (an event read by players; the stub seed does not create one, it is created or imported for this criterion), when Léa expands
  « Port-Sel » in « Lieux », that child is absent there; it is in « Contient » of « Port-Sel », and in
  « Événements » it carries « dans Port-Sel ».
- Given a `GET …/fiches?type=lieu&parent=racine` response for Léa, no field carries the title,
  identifier or count of a sheet she cannot read (« `dans` » is `null` if the parent is unreadable).

### Ce que `kanevas-deplacer-arborescence` construit (« Déplacer sous… » of E-9)

*Detail of the slice on the frame above (B-35; AD-99 unchanged, AD-115, AD-129). Mockup: `e09-fiche-importee.html`,
`#etat-deplacer` (the « Arborescence » view, as it opens), `#etat-deplacer-recherche` (the « Recherche »
view, the choice kept from the tree), `#etat-deplacer-racine` (a sheet without a parent) and
`#etat-deplacer-profond` (a path of more than three crumbs). Decided by Monsieur on 2026-10-29: the GM did not find a parent by its title alone; he wants to see where
the sheet is and walk the hierarchy.*

**Who.** Unchanged: the box exists only for a GM outside player mode (the « ⋯ » menu is absent for a player,
and for the GM in player mode); every type can be a parent, a report included (AD-99).

**The box.** Title « Déplacer « Port-Sel » sous… ». Under it, a segmented switch « Arborescence » /
« Recherche » (the « Grille / Arbre » switch of E-8: two `button`s with `aria-pressed`, icons `list-tree` and
`search`). Every opening starts on « Arborescence »; the choice is not remembered. Then the fixed first row
« Aucun parent » (both views, as before), the list of the active view, the refusal line, and the footer
« Annuler » / « Déplacer ». Between the list and the footer, a summary line « Nouveau parent : Les Docks »
(`--texte-2`; « Nouveau parent : aucun (racine de l'univers) » for « Aucun parent »; absent while nothing is
chosen): the chosen row may have scrolled or been left behind by the navigation, the line keeps it visible.

**One choice for both views.** The list is one `role="radiogroup"` « Nouveau parent » whose rows are radios.
Choosing a row in either view sets the one choice; switching views or levels keeps it (the radio of the
chosen sheet is checked wherever that sheet is shown). « Déplacer » is active once a choice is made **and**
that choice differs from the current parent: the current parent's row carries « (parent actuel) » after its
type, and « Aucun parent » carries « (actuel) » when the sheet has no parent; choosing either leaves
« Déplacer » inactive (as « Changer le type » with the current type).

**« Arborescence » view.**
- *Where it opens.* On the level that holds the sheet: the readable children of its parent
  (`GET …/fiches/:pid/enfants`), or, for a sheet without a parent, the universe root
  (`GET …/fiches/racines`, AD-129). The level is read when the box opens, nothing typed. The sheet's own row
  is scrolled into view.
- *The path.* Above the list, a path line: the universe's name, then each ancestor down to the shown level,
  « › » between them (« Lame d'Ébène › Les Sphères »). Each crumb except the last is a button that shows that
  level; the last is the shown level (`aria-current="location"`). Before the path, an icon button « Remonter »
  (`corner-left-up`, `aria-label` « Remonter d'un niveau »), inactive at the root. More than three crumbs
  after the universe: the universe, « … » (a menu listing the hidden ones, with their type icon), the last two
  — the rule of E-9's breadcrumb. Choosing an entry of that menu shows that level, as a crumb does, and closes
  the menu; Échap or a click outside closes it without moving; offline, « … » is inactive like the crumbs. At opening the path is built from the sheet's `ancetres` (the GM outside
  player mode reads them all); walking down appends, walking up or clicking a crumb cuts.
- *A row.* The radio dot, the type icon, the title, then on the right « Lieu · Taverne » (type, sub-type) in
  `--texte-3` — the search row of today — and, when the row has readable children (`aDesEnfants`, AD-129), a
  chevron button (`chevron-right`, `aria-label` « Ouvrir « Les Docks » ») that shows its children. Order and
  page size are those of « Contient »: by type (product order), then title, 50 rows, then « Charger la suite ».
- *The sheet itself* is shown at its place, not choosable: `--texte-3`, no radio dot, « (cette fiche) » after
  its title, `aria-disabled="true"`, no chevron. Its descendants are therefore never reached in this view.
- *Keyboard.* Up / Down move and choose within the radiogroup (native radios; the sheet's own row is
  skipped). Right on a row with children shows its children; Left or Backspace (outside a text field) goes up
  one level. After a level change the focus goes to the first choosable row, and a polite live region says the
  level (« Niveau : Port-Sel » ; at the root « Niveau : Lame d'Ébène »). The chevrons are out of the Tab order
  (`tabindex="-1"`), keyboard reaches them through Right.
- *States of a level.* Loading: « Chargement… » in the list (`role="status"`), the previous level is gone.
  Failure: « Impossible de charger ce niveau. » with « Réessayer » (`role="alert"`); the path stays usable.
  Empty: « Aucune fiche à ce niveau. » (a level emptied between two reads, or a root that holds only the
  sheet itself, which is then shown alone with « (cette fiche) »). Next page loading: « Charger la suite »
  reads « Chargement… » and is inactive, what is shown stays. Next page fails: « Impossible de charger la
  suite. », what is shown stays. A level whose sheet no longer exists (404 — on the first read, or reached by a
  chevron or a crumb after it was deleted meanwhile): « Introuvable. » replaces the list, the path keeps that
  level and « Remonter » reads the level above again. Right lost while the box is open (403 on a level read,
  e.g. Antor's GM role removed meanwhile): the box closes without a toast or a message, and the sheet is read
  again as a player reads it — no « ⋯ » menu any more, so the box cannot be reopened (the same handling as a 403
  on the move itself, which also closes the box).
  The GM cannot switch to player mode while the box is open (it is modal), so no level is read in player mode.
  Connection lost: the banner; « Déplacer », the chevrons, the crumbs and « Remonter » are inactive; the shown
  level stays.
- *Long content.* A title of 120 characters is cut by an ellipsis in the row (whole in `title`), a crumb keeps
  at least 8 characters (`8ch`) and ends in « … », the last crumb gives way last (E-9's breadcrumb rule). A
  level of 500 children: 50, then « Charger la suite » ; the list scrolls inside the box.

**« Recherche » view.** The search described above (`GET …/fiches?q=`, 300 ms, 1 to 100 characters, the same
texts), with one change: the list leaves out the sheet **and its descendants**, by the server
(`horsDe=<sheet>`, AD-129) — not by the page, so the paging stays right. The field takes the focus when the
view is chosen; what was typed is kept when coming back to it. A result row has no chevron.

**Phone (≤ 480 px).** The box takes the screen, as « Changer le type ». Rows are 44 px high, the chevron is
a 44 × 44 target; the path keeps the universe, « … » and the last crumb; the footer buttons side by side on
the full width, 40 px high (as before).

**Move.** Unchanged: `PATCH …/fiches/:fid` `{parent}`, the same answers and texts (« Fiche déplacée. »; a
cycle, still possible if the hierarchy changed meanwhile, says « Une fiche ne peut pas être rangée sous l'un de
ses descendants. » under the list; `trop_profond`; 404; 403 closes the box).

*Slice criteria* (the bouchon's seed: « Les Sphères » › « Port-Sel » › « La Taverne du Kraken », « Les
Docks », « Le Phare aux Sels », « Quartier des Cordiers », « Le Repaire des contrebandiers »; Antor is GM of
« Lame d'Ébène ») :
- Given « La Taverne du Kraken » under « Port-Sel », when Antor opens « Déplacer sous… » on it, then without
  typing he sees the path « Lame d'Ébène › Les Sphères › Port-Sel » and the rows « Le Phare aux Sels », « Le
  Repaire des contrebandiers », « Les Docks », « Quartier des Cordiers », and « La Taverne du Kraken (cette
  fiche) », not choosable.
- Given that box, when Antor clicks « Les Sphères » in the path, then « Port-Sel » is listed with
  « (parent actuel) » and a chevron; choosing it leaves « Déplacer » inactive.
- Given that box, when Antor chooses « Les Docks », then « Nouveau parent : Les Docks » shows; when he
  confirms, the toast says « Fiche déplacée. » and the breadcrumb of « La Taverne du Kraken » reads « Lame
  d'Ébène › Lieux › Les Sphères › Port-Sel › Les Docks › La Taverne du Kraken » (cut by E-9's rule).
- Given that box with « Les Docks » chosen, when Antor clicks « Remonter » then the chevron of « Port-Sel »,
  then he is back on the « Port-Sel » level and « Les Docks » is still checked.
- Given « Port-Sel » (parent of five), when Antor opens « Déplacer sous… » on it and opens nothing, then
  « Port-Sel (cette fiche) » has no chevron; when he switches to « Recherche » and types « Doc », then « Les
  Docks » is not in the list; « Zzzz » gives « Aucune fiche ne correspond. ».
- Given « Les Sphères » (no parent), when Antor opens « Déplacer sous… » on it, then the root is shown
  (« Lame d'Ébène » alone in the path, « Remonter » inactive) and « Aucun parent » carries « (actuel) ».
- Given the level read fails, then « Impossible de charger ce niveau. » and « Réessayer » replace the list,
  and « Réessayer » reads it again.
- Given a level of more than 50 children (created for the test; the seed has none), when Antor clicks « Charger la suite », then the button reads
  « Chargement… » and is inactive while the next page loads, and the first 50 rows stay.
- Given the box opened on « La Taverne du Kraken » and « Les Docks » deleted meanwhile (by another GM), when Antor
  clicks the chevron of « Les Docks », then « Introuvable. » replaces the list, the path ends on « Les Docks »,
  and « Remonter » shows the « Port-Sel » level again, without « Les Docks ».
- Given the box open and Antor's GM role removed meanwhile, when he opens a level, then the box closes, no toast
  shows, and the sheet has no « ⋯ » menu any more.
- Given Léa (player), when she calls `GET …/fiches/racines` or a search with `horsDe`, then she gets 403 for
  the roots and 400 for `horsDe`, and nothing about the hierarchy (AD-129); so does Antor in player mode.
- Given a chain of five levels under the universe (created for the test; the seed goes two deep at most), when
  Antor opens « Déplacer sous… » on its deepest sheet, then the path shows the universe, « … » and the last two
  crumbs; when he opens « … » and chooses the first hidden level, then that level's children are listed.

### E-17 Search

*Finished mockup*: `docs/maquettes/e17-recherche.html` (GM, Player, Player mode, label, lore, states).

Address `/univers/:id/recherche?q=…&type=…&etiquette=…` (the « Recherche avancée » panel and its `lie`, `nature`, `descendants` addresses are described below, with « Lié à » changing the starting state). A field at the top (focused on opening,
1 to 100 characters, no button: search starts on typing or Enter), below it two filter rows: **types** (icon chips, « Tous » by
default; **only enabled types** have a chip, B-42 — a sheet of a disabled type remains a
result under « Tous ») and **labels** (a list with
completion, from sheets the account sees). Results: E-8's row (thumbnail, type icon,
title, badge, subtype) plus, if the sheet was found through an alias, « alias : Salport »; its labels.
The field searches titles, aliases, **subtype** (B-52) and readable sections. **Order**: title, case-insensitive alphabetical — no relevance or snippet (AD-63 holds: a snippet
is content to filter, ranking betrays hidden content). 100 then « Charger la suite ». A
label alone, without a word, lists sheets carrying it. **Player mode** (GM): E-17's top bar
carries the shell's toggle (« Mode MJ » / « Mode Joueur »); in Player mode, search answers like for a
player who authors no section (AD-39, AD-101) — without GM blocks, without sheets a player cannot
read; the mode goes through the address (`&mode=joueur`) and follows the GM arriving from a sheet open in
Player mode (« Rechercher », a label).

| State | What is seen | Available actions |
|---|---|---|
| empty | spaces-only input is not sent: the initial state stays; no input or filter: « Cherchez un nom, un alias ou un mot. »; no results: « Aucune fiche ne correspond. » | change input, remove a filter |
| loading | « Recherche… » below the field, previous results stay dimmed; on opening, the label row waits for its call (no chips, rest of screen usable); loading « Charger la suite »: button dimmed and reads « Chargement… » | — |
| error | « La recherche n'a pas abouti. Réessayez. » (field and filters kept); « Charger la suite » failure: « Impossible de charger la suite. », results stay; label-row failure: absent, no message; input exceeding 100 characters (paste, or `?q=` address: field does not block typing but refuses submission): « Erreur : 100 caractères au plus. » | « Réessayer » (only for « La recherche n'a pas abouti. »; other errors are corrected by changing input, or disappear at the next search) |
| connection lost | shell's connection-lost banner (text in the common-texts section); field stays, search is not sent; displayed results stay readable, « Charger la suite » disabled | — |
| refusal | account without a role: « Page introuvable. »; an unreadable sheet is never a result, a label carrying only unreadable sheets is not offered | — |
| long content | 501 results: 100 then more; long title truncated with « … » and tooltip; 120-character alias and 40-character label truncated with « … » and tooltip; more than 4 labels on one row: « +N »; chip rows wrap; on a phone (390 px) the type row scrolls horizontally within itself, never the page | same |

*Criteria.*
- Given the word « sous-main » present only in the GM block of « Port-Sel », when Léa
  searches « sous-main », « Port-Sel » is not a result; when Antor searches it, it is.
  When Antor searches it in Player mode, « Port-Sel » is not a result.
- Given « Savoir » disabled in « Lame d'Ébène » and « Chronique de l'Âge d'Ombre » (lore
  readable by Léa), when Léa searches « chronique », it is a result under « Tous », and no
  « Savoirs » chip is offered.
- Given « Le Pendu Joyeux » with subtype « Taverne », when Léa searches « taverne »,
  « Le Pendu Joyeux » is a result; under the « Lieux » chip, only locations are results.
- Given the link text « La Guilde des Brumes » written in « Histoire » (read by Léa) targeting a
  sheet Léa cannot read, when Léa searches « guilde », « Port-Sel » is a result and « La
  Guilde des Brumes » is not (this link is seeded by `kanevas-import-liens`, delivered before search in the plan order but not its dependency: the criterion is played at the epic's overall acceptance, P-12 step 4).
- Given « Port-Sel » with alias « Salport », when Léa searches « salport », « Port-Sel » is
  a result, with « alias : Salport ».
- Given the « Côte des Brumes » label on « Port-Sel » and « Cercle des Cendres »
  (unreadable by Léa), when Léa filters by it, only « Port-Sel » is returned.

### Search — what `kanevas-import-recherche` builds

- **File and address**: `frontend/src/ecrans/recherche.tsx` (an `Ecran` in the registry), address `/univers/:id/recherche`. The « Rechercher » (`search`) entry is in the bar block of `menu.ts` (`LIGNES_UNIVERS`), before the tools of the universe, and appears only with the screen registered. The `/` shortcut (outside an input field, open dialog or editor) is installed once by the shell (`useRaccourciRecherche`, called in `Cadre.tsx`) and opens E-44 (AD-ouverture-4); the above address is the target of E-44's « full search » line; outside a universe it does nothing.
- **Input**: search starts 300 ms after the last keystroke or on Enter, and at every chip change; input shorter than 1 meaningful character is not sent; the address follows state (`?q=&type=&etiquette=&mode=`, history entry replacement, no stacking). Only one request is in flight: the latest wins.
- **Type chips**: « Tous » then **enabled** types (product list order); one at a time. Label chips: those returned by `GET /api/univers/:id/etiquettes` (name, case-insensitive alphabetical order), one at a time; pressing the active chip again removes it. An address naming unknown or unavailable types or labels ignores them (no error).
- **Player mode**: the shell toggle (`cadre-contexte`), which stays displayed with the GM's navigation; the mode is sent as `?mode=joueur` on every request of this slice (list, offered labels, label writes); the GM arriving from a sheet in Player mode keeps the mode (`&mode=joueur` set by the « Rechercher » link and E-9's label chips). A non-GM has no toggle and the `mode=joueur` address changes nothing for them.
- **Dialog aliases and labels**: on save, « Enregistrer » is dimmed and reads « Enregistrement… » until the response; no loading state on opening (dialog opens with already-read values); 20 aliases of 120 characters and 20 labels of 40: chips wrap and dialog scrolls vertically; permission: the dialog does not exist for a player or in Player mode (menu without the entry, nothing to refuse).
- **`/` key**: it opens E-44, not this screen (AD-ouverture-4); it does nothing in a field, editor, open dialog or outside a universe.
- **Result**: link to E-9; an alias is shown only if the **title does not match** the words and an alias does (first alphabetically); the sheet's labels follow, each reapplies the filter. Offered label chips and a sheet's label chips never count an unreadable sheet.
- **E-9**: below the title « Aussi appelée … » and label chips (links to E-17 `?etiquette=`); the « Alias et étiquettes… » dialog saves both lists at once (« Enregistrer » / « Annuler »; refusals: « Erreur : 20 alias au plus. », « Erreur : 20 étiquettes au plus. », « Erreur : 120 caractères au plus. », « Erreur : 40 caractères au plus. »; case-insensitive duplicates are ignored during input); toast « Alias et étiquettes enregistrés. ». It is hidden from a player and the GM in Player mode.
- **Dialog states**: empty (sheet without aliases or labels): two empty fields, « Enregistrer » active (nothing to write = no call); server refuses save: « L'action n'a pas abouti. Réessayez. », input stays; connection lost with dialog open: banner, « Enregistrer » disabled, input stays; « Annuler » or Escape discards unsaved input without asking. The dialog is described only here (no separate mockup: a dialog in E-9's family, `e09-fiche-importee.html`).
- **Stub seed** (`KANEVAS_STUB=1`, universe « Lame d'Ébène »): aliases « Salport » and « Port-aux-Sels » on « Port-Sel »; label « Côte des Brumes » on « Port-Sel » and « Cercle des Cendres » (unreadable by Léa); readable lore « Chronique de l'Âge d'Ombre » (subtype « Récit »); word « sous-main » only in the GM block of « Port-Sel » (seeded by `kanevas-import-secrets`); subtypes « Taverne » (« Le Pendu Joyeux ») and « Récit » come from `kanevas-import-types` and this seed.

### E-18 API access (GM)

*Finished mockup*: `docs/maquettes/e18-acces-api.html` (states `#etat-nouveau`, `#etat-jeton-montre`,
`#etat-lot`, `#etat-vide`, `#etat-perdue`).

*(`kanevas-synchro`: what follows on tokens — list, « Nouveau jeton », the box showing the token, « Révoquer » — moves to E-23 and E-5; E-18 keeps the batches, see « E-18 Accès par API — batches only ».)* Reached through « Univers ▸ Accès par API » (`key-round`), GM only. The mockup's « Demander à Kanevas » button belongs to the assistant, present on all screens (B-26, E-12), with nothing specific to E-18. A one-line introduction:
« Un jeton permet à un script d'écrire dans cet univers avec vos droits, par l'API d'import. » and
the **base address** to copy (`https://kanevas.berard.me/api/import/v1/univers/<id>`, « Copier »,
toast « Adresse copiée. »). Two panels.

1. **Tokens** — « Nouveau jeton » (`plus`). One row per token, active first then revoked and expired
   (the last 20): name, « créé par antor le 11 oct. 2026 », « dernier usage il y a 3 min » or
   « jamais », « expire le 10 nov. 2026 » or the « Révoqué » (danger) / « Expiré » (neutral) chip, information separated by « · » on desktop; « Révoquer » on
   hover (visible on touch). *New token*: « Nouveau jeton » dialog — « Nom » (1 to 80 characters,
   required), « Durée » (segmented toggle « 7 jours », **« 30 jours »**, « 90 jours », « 1 an »), « Créer le
   jeton », « Annuler »; then the same dialog shows the token name as a label and the token alone, monospace, full width, then the notice (`circle-alert`) « Il ne sera plus jamais affiché. Rangez-le dans la configuration de votre
   script. », and at the foot « Copier » (toast « Jeton copié. ») and « J'ai copié le jeton » — while the token is shown, only this button closes the dialog
   (neither Escape nor overlay); the token row then arrives at the top of the list. A token whose GM no longer has that role (B-46) remains listed, with the « Inactif » chip
   and tooltip « Son créateur n'est plus MJ de cet univers. » (on touch, the same sentence appears below the row); it remains among active tokens, sorted with them by creation date; « Révoquer » stays possible. During « Créer le
   jeton » and « Révoquer le jeton » the button is disabled and reads « Création… » / « Révocation… » (no double submission); « Annuler » and dialog closing are also disabled until the response. The mockup draws neither « Inactif » nor these buttons: this text is authoritative (neutral chip in `--texte-2`; « Révoqué » has danger tint, « Expiré » neutral). *Revoke*: dialog « Révoquer « Script Kanka — Mac » ? Le script
   qui l'utilise ne pourra plus rien écrire. », « Révoquer le jeton » (`--danger`) / « Annuler »; toast « Jeton révoqué. ».
2. **Import batches** — the last 20 batches, newest first: opening date, token, state (« En
   cours », « Clos », « Abandonné » — open with no write for more than 24 h), and counters
   **per object nature**, in sequence separated by « · », natures without objects omitted: « Fiches : 498 créées ·
   3 refusées », « Fichiers : 1 140 créés »,
   « Relations : 324 créées », then « 6 liens et références en attente » and « 1 avertissement ». Within a
   nature, each form (« créée(s) », « mise(s) à jour », « inchangée(s) », « refusée(s) ») is written only
   if nonzero: a replay with nothing new reads « Fiches : 1 inchangée » (the API report
   returns all counters, `creees: 0`), and a zero pending or warning count is omitted
   (the mockup shortens it to « 6 en attente »; this text is authoritative). A refused `PUT` (400) with its batch
   counts one refusal and records its origin key and reason (for example, « type « monstre » inconnu de Kanevas »); without a batch it leaves no trace here. A
   row expands:
   refusals and warnings, each with the origin key, what is affected and the reason
   (« section « Vérité » : 112 000 caractères, 100 000 au plus »; « parent lieu:les-docks inconnu :
   fiche écrite sans parent »; « section « Notes » modifiée dans Kanevas depuis le dernier import : non
   écrasée »; « titre modifié dans Kanevas : non écrasé »), in two groups titled with their count (« 3 refusées », « 2 avertissements »), at most 200
   then « … et 37 autres ». A batch without refusals or warnings does not expand. The token,
   address and origin keys use monospace (system `ui-monospace` stack, charter).
   File warnings also include « fichier vide : 0 octet, refusé », « visibilité modifiée
   dans Kanevas : non écrasée » and « nom modifié dans Kanevas : non écrasé ». *(`kanevas-synchro`: the « modifié dans Kanevas » warnings disappear with B-48; a refusal by fingerprint reads « modifiée depuis la lecture ».)* A pending
   reference warns « fichier « img:quais » inconnu : référence en attente ».


*(`kanevas-synchro`: the token rows of this table — « Aucun jeton », « Nouveau jeton », « Révoquer », the role message — move to E-23 and E-5; E-18 keeps the batches, see « E-18 Accès par API — batches only ».)*

| State | What is seen | Available actions |
|---|---|---|
| empty | « Aucun jeton. Créez-en un pour qu'un script écrive dans cet univers. » (no tokens at all; with only revoked or expired tokens, the list shows them without this text); « Aucun lot d'import pour l'instant. » | « Nouveau jeton » |
| loading | skeletons of both panels | — |
| error | « Impossible de charger cette page. »; empty name: « Erreur : le nom est obligatoire. »; failed creation or revocation: « L'action n'a pas abouti. Réessayez. », nothing changed (no half-created token) | « Réessayer » |
| connection lost | banner; « Nouveau jeton » and « Révoquer » disabled; if the dialog shows a token, it stays displayed until « J'ai copié le jeton » | copy |
| refusal | Player, account without a role, admin without a role: item absent, « Page introuvable. »; role removed while viewing: « Vous ne pouvez plus gérer l'accès par API de cet univers. » at the next action | « Mes univers » |
| long content | 80-character name truncated with « … » and tooltip; batch of 501 refusals: 200 then « … et 301 autres »; more than 20 tokens: last 20, always all active ones | same |

*Criteria.*
- Given Antor, GM, when he creates « Script Kanka — Mac » for 30 days, the token is shown
  once; after « J'ai copié le jeton », the row shows the name, « jamais » and expiry, and the
  value is no longer anywhere on screen or in an API response.
- Given this token revoked, when the script calls the import API with it, it receives 401
  and no batch appears.
- Given a closed batch with 3 refusals, when Antor expands the row, he reads the 3 origin keys
  and their reasons.
- Given Léa, Player, when she opens E-18's address, she sees « Page introuvable. »
  and the item is absent from her sidebar.

### E-14 and E-15 — « Types de fiche »

*Finished mockup*: `docs/maquettes/e14-types-de-fiche.html` (E-14 panel, E-15 panel,
states `#etat-sans-systeme`, `#etat-confirmer`, `#etat-joueur`, `#etat-supprimer-univers`).

**E-15 (system)**: a fourth « Types de fiche » tab after « Règles », « Créatures », « Objets ». One row
per type in the product list (except session report): icon, name, and an **« Activé » switch**
(column titled « Système »).
Below the list: « Utilisé par N univers. Un univers peut forcer un type à activé ou désactivé dans ses
paramètres. » Toggling saves immediately (toast « Vaisseau désactivé pour CoF Mini. » or « Vaisseau activé pour CoF Mini. »); any universe
following the system sees it on the next load. Player: list, read-only switches
(« Lecture seule »).

**E-14 (universe)**: a fourth « Types de fiche » panel, after « Créer un système ». One row per
type: icon, name, number of sheets of this type in the universe (« Aucune fiche », « 1 fiche », « 201 fiches »), and a **three-option
segmented toggle**: « Système · activé » (or « Système · désactivé »; « Par défaut · activé »
for a universe without a system), « Activé », « Désactivé ». An override carries an accent dot to the
left of the name; if the override contradicts the system, the row says « Le système le désactive. » (or « Le système
l'active. »). Saved on change, toast « Vaisseau : activé dans Lame d'Ébène. » (« désactivé »,
« suit le système »). Disabling (by override or inheritance) a type with sheets asks for
confirmation: « Désactiver « Lieu » dans Lame d'Ébène ? Les 201 lieux restent ; on les atteint par un
lien, la recherche ou l'arbre. » (singular: « Le seul événement reste ; … »), buttons
« Désactiver » / « Annuler ». The « Supprimer l'univers » panel ends the page, separated by a
`--danger` rule: « Supprimer l'univers » opens a dialog « Supprimer « Lame d'Ébène » ? Tout son contenu —
fiches, sections, fichiers de la médiathèque, campagnes, cartes, jetons — sera effacé, pour tous ses membres. Le
système de jeu reste. »; a « Tapez le nom de l'univers pour confirmer » field; « Supprimer
l'univers » (`--danger`) activates only if the typed name matches exactly (including case). Afterwards: E-1, toast
« Univers supprimé. ».

| State | What is seen | Available actions |
|---|---|---|
| empty | not applicable: product list is never empty; universe without a system: « Par défaut · activé » column | override |
| loading | panel skeleton; other panels load independently | — |
| error | failed change: « L'action n'a pas abouti. Réessayez. » above the panel, toggle reverts; failed deletion: message in dialog, universe stays | « Réessayer » |
| connection lost | banner; toggles, switches, « Supprimer l'univers » disabled | read |
| refusal | E-14: Player — page not found (unchanged); E-15: Player — read only; GM who no longer has a role: « Vous ne pouvez plus modifier ces paramètres. » | — |
| long content | E-15: same states as this row and previous rows of this table (tab skeleton, « L'action n'a pas abouti. Réessayez. », connection-lost banner disabling switches, one column on a phone); 13 configurable types: list fits without scrolling on desktop, one column on a phone (toggle moves below name); 80-character universe name in dialog: wraps | same |

*Criteria.*
- Given « CoF Mini » disabling « Vaisseau » and « Lame d'Ébène » overriding it to « Activé »,
  when Antor opens « Lame d'Ébène », « Vaisseaux » is in his sidebar; when Mira opens « Les
  Landes grises » (following the system), it is absent.
- Given « Lame d'Ébène » following the system for « Note », when the system enables « Note » again,
  « Notes » appears in « Lame d'Ébène »'s sidebar on the next load.
- Given a universe whose GM disables « Lieu », « Lieux » leaves the sidebar and creation,
  and a link to a location still opens its sheet.
- Given Antor typing « lame d'ébène » in « Lame d'Ébène »'s deletion dialog,
  « Supprimer l'univers » stays inactive; with the exact name, the universe is deleted, and Léa opening
  one of its addresses sees « Page introuvable. ».

#### Types — what `kanevas-import-types` builds

E-14's « Supprimer l'univers » panel belongs to `kanevas-import-tenir`;
this slice builds the « Types de fiche » panel and tab above, and the following.
The type list (identifier, address, labels, icon) is the server's (AD-120): screens
read it through `GET /api/univers/:id/types`, keeping no copy. Icons (Lucide):
character `users-round`, location `map-pin`, faction `shield`, item `gem`, event `hourglass`, quest
`scroll-text`, creature `paw-print`, race `dna`, ship `ship`, lore `lightbulb`, story `book-open`,
rule `scale`, note `sticky-note`; E-8 addresses: `/univers/:id/fiches/<pluriel>` (`creatures`,
`races`, `vaisseaux`, `savoirs`, `recits`, `regles`, `notes`).

**Sidebar.** The « Lore » section is built from the response: enabled types, in list
order. During loading, three skeleton rows below the « Lore » title; on error, the
« Impossible de charger les types. » row and « Réessayer » instead — the rest of the sidebar stays unchanged.
If no type is enabled (all disabled), the section shows « Aucun type de fiche activé. » (and, to the GM,
the « Régler les types » link to E-14). Connection lost: sidebar keeps the last read list; without a
previously read list, this is the error state.
After a setting change (E-14, E-15) in another tab, the sidebar updates on return to the tab or on the
next load, never in the middle of input.

**E-8 — creation and subtype.** The creation dialog's « Type » list offers only enabled
types; the « Sous-type » field (optional, at most 60 characters, « Erreur : 60 caractères au plus. »)
suggests, while typing, subtypes already used for the chosen type (title « Sous-types de lieu déjà
employés »); changing type in the dialog clears the field. If another GM just disabled the
type, « Créer » answers « Ce type est désactivé dans cet univers. » in the dialog, nothing is created. The
« Sous-type » filter appears only if at least one readable sheet of this type has one; while
loading it is disabled (« Sous-type : … »); on failure, « Sous-types indisponibles. » replaces it
and the grid stays usable. If « Créer » fails: « L'action n'a pas abouti. Réessayez. » in the dialog, input kept. Long content: 40
distinct subtypes: filter list scrolls; a 60-character subtype is truncated with an ellipsis, full text
in its tooltip. A filtered subtype with no remaining sheet (renamed meanwhile) returns
« Aucune fiche de ce sous-type. » with « Voir tous les lieux ».

**E-9 — inline subtype.** The GM (outside Player mode) clicks the badge's subtype: field, completion
list, Enter saves, Escape cancels (mockup `#etat-sous-type`). Saving: field
disabled (no label). Failure: « Le sous-type n’a pas été enregistré. Réessayez. » below the field, typed value
kept. Saved: toast « Sous-type enregistré. »; an emptied field removes the sub-type (« Sous-type retiré. »). Connection lost: editing disabled (subtype stays readable). Long content: 60 characters, truncated with
an ellipsis in the badge, full text in the tooltip. A player reads the subtype as
plain text; a sheet without a subtype shows nothing to a player.
*(kanevas-sous-type-dialogue)* **The sub-type shows that it is editable** (GM, outside player mode; mockup
`#etat-sous-type-survol`). At rest, nothing changes. On hover of the sub-type, and when it receives
keyboard focus (it is a button, reached with Tab after the type badge), it takes the
`--surface-3` background (4 px radius) and a pencil icon (`pencil`, 12 px, decorative) appears
after its text — on that background, the pencil and the « Sous-type » label turn `--texte-2` (the charter never puts
`--texte-3` on `--surface-3`); the pointer is the text cursor; keyboard focus adds the charter's focus ring
(2 px `--focus`, offset 2 px). The tooltip says « Modifier le sous-type »; the accessible name is
« Sous-type : Port. Modifier le sous-type » (without a sub-type: « Ajouter un sous-type »).
Where there is no hover (touch screen, `(hover: none)`), the pencil is always visible (charter,
« Les actions secondaires se révèlent au survol et au focus »). A sheet without a sub-type: the label
« Sous-type » in `--texte-3` at rest, with the same hover and the same pencil. The pencil does not push the title:
its room (12 px plus a 4 px gap) is counted in the badge's width, which does not move on hover.
A player, or the GM in player mode: no background, no pencil, no focus — the sub-type is text.
Connection lost: the banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. »; the sub-type is disabled (`disabled`): no background or
pencil on hover, ordinary cursor, Tab no longer stops on it; everything returns with the connection.
Saving in progress: not applicable to hover — the edit field replaces the sub-type while saving
(field disabled, above), and the modal box « Changer le type… » covers it.
Hover and keyboard focus are two distinct states: hover shows the background and the pencil, without the
ring; keyboard focus shows them with the ring (mockup `#etat-sous-type-survol` and `#etat-sous-type-focus`).

**E-9 — « Changer le type… »** (GM, outside Player mode; absent for a session report): mockup
`e09-fiche-importee.html#etat-changer-type`. « Changer le type de « Port-Sel » » dialog: a
single-choice type list, enabled types first, then the « Autres types » title with
disabled ones (« désactivé » in `--texte-3`), current type checked and marked « (actuel) »; choosing
« Personnage » opens the « PJ / PNJ » choice (NPC by default); the « Sous-type » field (empty by default for a
different type, with subtypes already used for the chosen type). If the sheet has a subtype, the dialog says:
« Le sous-type « Port » sera retiré. » until the field is filled. Buttons « Changer le
type » and « Annuler » (for the sub-type alone, see below: « Changer le type » is disabled until something differs). Afterwards: sheet reloads under its
new type, toast « Type changé : Note → Savoir. », breadcrumb and sidebar follow; its sections,
relations, map placements and proposals stay intact.
*(kanevas-sous-type-dialogue — changing the sub-type alone; mockup `#etat-changer-sous-type`.)* On
opening, the current type is ticked and the « Sous-type » field holds the sheet's current sub-type
(empty if it has none), with the completion of the current type. While the type stays the current one:
- the box does not say « … sera retiré. » (that warning exists only for another type, if the sheet has a
  sub-type and while the field stays empty);
- the button stays **« Changer le type »** — the sub-type is part of the type (Monsieur's decision of
  2026-10-29: a label « Enregistrer le sous-type » was proposed and refused); it is disabled while the field, trimmed,
  equals the current sub-type (case counts: « capitaine » replaces « Capitaine »); it enables as soon as
  it differs, an emptied field included when the sheet had a sub-type;
- it sends `PATCH …/fiches/:fid` `{sousType}` (the trimmed text, or `null` for an empty field) — the
  existing route (AD-120), nothing else; on success: the box closes, the header reloads, toast « Sous-type
  enregistré. » (« Sous-type retiré. » for an empty field), the same as the in-badge edit;
- PJ / PNJ is not shown, « Personnage (actuel) » included (it is not changed here, see below).
Choosing another type gives the behaviour of a type change: field emptied, « … sera retiré. » if the
sheet has a sub-type, button « Changer le type ». Going back to the current type restores the field with the
current sub-type and the button « Changer le type » (disabled while nothing differs). Saving in
progress: the button shows its waiting mark « … » (as every button) and the box is frozen. `PATCH` failure: « Le sous-type n'a
pas changé. Réessayez. » in the box, which stays open with the input; 403: the box closes and
« Vous ne pouvez plus modifier cette fiche. » shows; 404: « Introuvable. » in the box; connection lost:
the banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. », button disabled, input kept. A sub-type over 60 characters: « Erreur : 60 caractères au plus. »
under the field, nothing is sent. Loading: while the types list is not read, the « Sous-type » field is
already there, holding the current sub-type and editable, with « Chargement des types… » shown, and the button stays
disabled even if the field already differs; it enables only once the list is read (its failure: « Impossible de charger les types. »,
above, button disabled). No empty state of its own: the field is filled from the sheet already read, and the types list is
never empty. Failure drawn: mockup `#etat-changer-sous-type-echec`. A Player has neither the « ⋯ » menu nor
the box (hidden, as for « Changer le type… »).
The PC / NPC choice appears only when **becoming** a character; an existing character's PC / NPC status
cannot be changed here. Loading: until the type list is read, the dialog's list says « Chargement des
types… » and « Changer le type » stays disabled. Long content: a 120-character title wraps in
the dialog title; a 60-character subtype is truncated with an ellipsis in the badge, full text in its
tooltip and field. Failures: « Le type n'a pas changé. Réessayez. » in the dialog (it stays open); a GM who no longer has a
role: « Vous ne pouvez plus modifier cette fiche. »; connection lost: banner, button disabled.
Saving: button becomes « … » and dialog is frozen. Type-list read failure:
« Impossible de charger les types. » and « Réessayer » replace the list, button disabled.
The 14-type list scrolls within the dialog (bounded height) on desktop and on a phone, where the dialog fills
the screen. A subtype exceeding 60 characters entered in the field: « Erreur : 60 caractères au plus. ». The
empty case is not applicable: the type list is never empty (fourteen configurable types).
**E-9 — inline subtype.** The completion list scrolls beyond eight entries; with no subtype already
used for this type, it does not appear and the field stays free-form.
**E-8 — filter count.** The « Port (N) » count stays visible, up to 9,999; beyond that the
chip says « Port (9 999+) ».
**E-14 — type toggle.** Toast, like E-15's (same component, mockup `e14`: `.toast`):
« Vaisseau : activé dans Lame d'Ébène. » / « … : désactivé dans … » / « … : suit le système. ».
**E-15 — « Types de fiche ».** « Utilisé par 0 univers » and « Utilisé par 1 univers » (singular) below the list;
an 80-character system name wraps in the header.
**Roles (kanevas-import-types).** Player: E-9 shows the subtype read only; « Changer le type… » is
**hidden**; creation's « Sous-type » field is **absent** (creation is not offered); the sidebar's
« Régler les types » link is **hidden**. Instance admin without a role in the universe: no
« Lore » section (the sidebar belongs to no universe for them).

The `e08-liste-fiches.html` mockup is not redrawn for subtype: the text above says where it goes
(below the card title, `--texte-3`; filter beside search).

*Slice criteria* (the screen criteria above still apply).
- *(kanevas-sous-type-dialogue)* Given an NPC « Capitaine » in Lame d'Ébène, when Antor (GM, outside player
  mode) opens « Changer le type… », leaves « Personnage (actuel) », replaces the sub-type with « Amiral » and
  clicks « Changer le type », then the box closes, the toast says « Sous-type enregistré. » and the badge
  shows « PNJ · Amiral »; the sheet is still an NPC, under « Personnages ».
- *(kanevas-sous-type-dialogue)* Given that same NPC, when Antor opens « Changer le type… », then the field
  holds « Capitaine », the « Changer le type » button is disabled and the box does not say « … sera
  retiré. »; it stays so while neither the type nor the sub-type changes, and enables as soon as he empties the field.
- *(kanevas-sous-type-dialogue)* Given that same NPC, when Antor empties the field and saves, then the toast
  says « Sous-type retiré. » and the badge shows « PNJ » alone.
- *(kanevas-sous-type-dialogue)* Given that same NPC, when Antor picks « Lieu » then goes back to
  « Personnage », then the field holds « Capitaine » again, « Changer le type » is disabled and the warning is gone;
  picking « Lieu » had emptied the field and shown « Le sous-type « Capitaine » sera retiré. ».
- *(kanevas-sous-type-dialogue)* Given Antor on that NPC, when he hovers the sub-type « Capitaine » of the
  badge, then reaches it with the Tab key, then the `--surface-3` background and the pencil appear (and,
  with the keyboard, the focus ring); Enter opens the in-place edit. Given Léa (player), when she
  hovers « Capitaine », then nothing changes and Tab does not stop on it.
- *(kanevas-sous-type-dialogue)* Given the NPC « Capitaine » and a `PATCH` that fails (500), when Antor
  saves « Amiral » from « Changer le type… », then the box stays open with « Le sous-type n'a pas
  changé. Réessayez. », the field still holds « Amiral », and the badge still says « PNJ · Capitaine ».
- *(kanevas-sous-type-dialogue)* Given the connection lost, when Antor has the box open with « Amiral »
  typed, then the banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant
  qu'elle ne revient pas. » shows, « Changer le type » is disabled and the input stays; with the box
  closed, the badge's sub-type is disabled: no background or pencil on hover, Tab does not stop on it.
- *(kanevas-sous-type-dialogue)* Given the types list not yet read, when Antor opens « Changer le
  type… », then the « Sous-type » field is already there holding « Capitaine » and can be typed in,
  « Chargement des types… » shows, and « Changer le type » stays disabled — even once « Amiral » replaces
  « Capitaine » — until the list is read.
- *(kanevas-sous-type-dialogue)* Given the box open on that NPC, when Antor types 61 characters and
  saves, then « Erreur : 60 caractères au plus. » shows under the field, nothing is sent and the badge
  still says « PNJ · Capitaine ».
- Given « Les Cristaux d'Ombre » (« Savoir · Ressource »), when Antor changes it to « Note », it is
  in « Notes » without a subtype, and the dialog had announced this.
- Given « Lame d'Ébène » where « Note » is disabled, when Antor opens « Changer le type… » on a
  sheet, « Note » is under « Autres types » and choosing it works.
- Given a disabled type, when Antor opens its list address, it opens with « Ce type
  est désactivé dans cet univers. » and no creation button.

### E-7, E-13, E-5

- **E-7** and **E-15** entries: the Markdown editor and rendering above, with what each
  text allows (Depending on the text): E-7 keeps « Lien vers une fiche »; neither E-7 nor E-15 has
  « Fichier » or « Bloc MJ »; E-15 has no sheet link.
- **E-13**: order is the sheet's creation date, which is its **original date** if the import
  provided one (B-50); the row shows that date.
- **E-5** (B-51, last slice): a « Jeton de l'assistant » panel below the universe
  list — « Aucun jeton posé. » or « Jeton posé le 11 octobre 2026. » (never the value);
  « Connecter l'abonnement » shows the authorization address (« Ouvrir », « Copier ») and a
  « Code » field with « Valider »; the window expires after 10 minutes (« La connexion a expiré.
  Recommencez. »); a refused code: « La connexion n'a pas abouti. Recommencez. », old token stays.
  States and mockup: the slice.

### Closure of `kanevas-import` (scope)

- **Every need has a screen**: B-32 E-9, E-7, E-15 · B-33 E-9 · B-34 E-9 (and E-17, E-12 for what
  they do not show) · B-35 E-9, E-8 · B-36 E-9 · B-37 E-17 · B-38 E-9, E-17 · B-39 E-9 · B-40 E-9 ·
  B-41 E-14 · B-42 E-14, E-15, sidebar · B-43 E-9 · B-44 E-9 · B-45, B-46, B-49 E-18 · B-47, B-48: **no
  screen, by decision** — the action is the script, its result is read on E-18 (B-49); AD-53 holds:
  an import's screen is E-18 · B-50 E-9, E-13 · B-51 E-5 · B-52 E-8, E-9, E-17 · B-53, B-54 E-19 ·
  B-55 E-9 (both add paths), E-19 (the picker) · B-56: no screen (the script), result on E-19 and E-18 — holds.
- **Every screen is reached by a journey**: E-17 (P-12), E-18 (P-10, P-11), E-14 and E-15 (P-13,
  P-10), E-9 (P-12, P-14, P-16), E-8 (P-12), E-5 (P-15), E-19 (P-16, P-10) — holds.
- **Every role has its column**: GM, Player, Instance admin for E-17, E-18 and E-19 (matrix); the import
  script is not a role: it acts as the token's GM, on the API alone — holds.

## Screen details for `kanevas-import-jeton-assistant`

> **E-5** gets a panel, nothing else (B-51, P-15). Finished mockup:
> `docs/maquettes/e05-administration.html` (main states: empty, set, connecting, failure, expired, read error; others are described by the table below). Common texts
> (loading, error, connection lost, refusal) are those of E-5 above.

**Location.** A full-width « Jeton de l'assistant » panel, **below** both areas (universe
list, members), visible regardless of universe selection (unchanged addresses:
`/administration`, `/administration/univers/:id`); the token belongs to the instance, not a universe.
Selecting a universe does not reset the panel, a connection in progress survives a universe
change. The panel **never** shows the token value: neither in a response, the DOM,
nor an error message.

**What is seen.** Title; a status line, in this priority order: « Jeton posé le 11 octobre
2026. » (token from the volume file, date set), « Jeton fourni par le déploiement. » (no
file, nonempty `CLAUDE_CODE_OAUTH_TOKEN` variable: the panel does not know since when),
« Aucun jeton posé. »; the « Connecter l'abonnement » button (« Reconnecter l'abonnement » once a token is set, from file
or deployment, in all states below). An admin also belonging to a universe sees the panel like the others. Clicking starts the connection: the authorization address, read only, with « Ouvrir »
(new tab, `rel="noopener noreferrer"`) and « Copier » (« Copiée. » 2 s); a « Code » field and
« Valider »; « Annuler »; the notice « Cette connexion expire dans 10 minutes. » followed by « Reste 9 min. »
(whole minutes rounded up, « Reste moins d'une minute. » below one minute; refreshed every second, without spoken
announcement; at 0 the expiry sentence replaces the field). Reloading the page does not reopen the connection: the panel restarts from the read state, without an address or « Code » field; the server's
connection lives until expiry. When an admin clicks « Connecter » (the same admin after reload, or a second admin), the
server starts a new one replacing the previous one, and the old one's « Valider » then receives « La connexion a expiré.
Recommencez. ». « Valider » is disabled while the field is empty. The pasted code is not kept: the
field is cleared after every validation. The set token takes precedence over the variable: a volume token is
replaced through a new connection, never through an input field (there is none).

| State | What is seen | Available actions |
|---|---|---|
| empty (no token) | « Aucun jeton posé. »; below the title: « L'assistant est indisponible tant qu'aucun jeton n'est posé. » (shown only if the assistant truly has no way to answer; under the stub, where the assistant already answers, nothing) | « Connecter l'abonnement » |
| set | « Jeton posé le 11 octobre 2026. » (or « Jeton fourni par le déploiement. »); « L'assistant est disponible sur tous les univers. » (the token belongs to the instance: intentional also for the deployment token) | « Reconnecter l'abonnement » |
| loading | « Chargement de l'état du jeton… » (reading state); « Connexion en cours… » during startup (button disabled, `aria-busy`) | — |
| connecting | address, « Ouvrir », « Copier », « Code » field, « Valider », « Annuler », remaining time | paste code, validate, cancel |
| validating | « Validation… », field and buttons disabled | — |
| just set | « Jeton posé le 11 octobre 2026. » (`role="status"` region), field disappears; assistant available without redeployment or restart | « Reconnecter l'abonnement » |
| failure | refused code: « La connexion n'a pas abouti. Recommencez. »; old state (set or not) stays displayed, field cleared, ongoing connection ended server-side | « Connecter l'abonnement » (« Reconnecter » if a token is set) |
| other validation failure (server unreachable, 5xx) | « L'action n'a pas abouti. Réessayez. »; field cleared, connection stays open until expiry | paste again, cancel |
| expired | after 10 minutes, or server restarted: « La connexion a expiré. Recommencez. »; old state stays | « Connecter l'abonnement » (« Reconnecter » if a token is set) |
| read error | « Impossible de charger l'état du jeton. » with « Réessayer »; rest of page stays usable | « Réessayer » |
| startup error | « La connexion n'a pas pu démarrer. Réessayez. » (`claude` or `script` program absent, or no address returned in 30 s); no technical detail | « Connecter l'abonnement » (« Reconnecter » if a token is set) |
| connection lost | banner; « Connecter l'abonnement » (« Reconnecter » if a token is set), « Valider » and « Annuler » disabled; loaded state stays | read |
| refusal | any account outside the group: entire page is « Page introuvable. » (E-5 above); a panel route without the group answers 404 like an unknown address | « Mes univers » |
| long content | authorization address (more than 200 characters) wraps across lines in a scrolling area without widening the page; « Code » field accepts at most 500 characters | same |

**Keyboard and screen reader.** The panel is a titled `section`; opening the connection places
focus on the « Code » field; on expiry or failure focus returns to the « Connecter
l'abonnement » button; status messages are in an `aria-live="polite"` region, except remaining time.

*Criteria.*
- Given Admin (`parents` group) and a stub without a token, when they open `/administration`, the
  panel says « Aucun jeton posé. »; when they click « Connecter l'abonnement », they see an authorization
  address, a « Code » field and disabled « Valider ».
- Given the connection open, when Admin pastes `bouchon` and validates, they see « Jeton posé le
  <date du jour>. »; assistant availability, read **without** `KANEVAS_STUB` (injected config),
  is `claude-agent`, without restart; no panel-route response contains the token
  value (the test searches for the dummy value in every body and the log).
- Given the connection open, when Admin pastes another code, they see « La connexion n'a pas
  abouti. Recommencez. » and the previous state (set or not) is unchanged; a second valid attempt opens.
- Given the connection open and the clock advanced beyond 10 minutes, when Admin validates, they
  see « La connexion a expiré. Recommencez. »; the process is stopped.
- Given a token set through the panel and a different `CLAUDE_CODE_OAUTH_TOKEN` variable, the
  assistant uses the file's token; after deleting the file, the variable takes over.
- Given an open connection, when Admin reloads the page, the panel shows the read state (« Aucun jeton posé. » or « Jeton posé… ») without an address or « Code » field; when they click « Connecter l'abonnement », a new address appears; and « Valider » in a second tab left on the old connection says « La connexion a expiré. Recommencez. ».
- Given the panel displayed, when the network is cut, « Connecter l'abonnement » (or « Reconnecter »), « Valider » and « Annuler » are disabled and the banner appears; when the network returns they reactivate.
- Given Léa (outside the group), when she calls a panel route, she receives 404.

## Screen details for `kanevas-connexion-codex`

> **E-5** gets a second panel, nothing else (P-15 bis). Finished mockup: `docs/maquettes/e05-administration-codex.html`
> (every state below). It reuses the panel, the buttons, the notices and the `aria-live` region of « Jeton de l'assistant » above:
> no new component, no new token (design-system guardian verdict: 12 elements, all existing — `Panneau`, `Bouton`, `Alerte`, `Bandeau`, `Chargement`, `ValeurCopiable`; the address's and the code's own CSS is not copied from `jeton-assistant.tsx`). Common texts (loading, error, connection lost, refusal) are those of E-5.

**Location.** A full-width « Moteur d'images » section **directly below** « Jeton de l'assistant » (above « Limites »), visible
regardless of the universe selection, same addresses. The engine belongs to the instance. The panel **never** shows anything of
`auth.json` (not its content, not a path, not an account).

**What is seen.** Title; a status line: « Moteur connecté le 1 décembre 2026. » (the file's date) or « Moteur non connecté. »; the
sentence below it: connected — « La génération d'images est disponible : « Génération » de la battle map et l'assistant. »; not
connected — « Sans moteur, la génération d'images est absente. » (the criteria below play the stub with `KANEVAS_STUB_CODEX=connexion`, where the engine depends on the file like the real one); the « Connecter le moteur » button (« Reconnecter le moteur » once connected) and, once connected, « Déconnecter le moteur ».
Clicking « Connecter » starts the session (AD-codex-3): the section shows « 1. Ouvrez cette adresse » with the address read only,
« Ouvrir » (new tab, `rel="noopener noreferrer"`) and « Copier »; « 2. Saisissez ce code » with the code in a
monospaced block, « Copier » beside it (both are `ValeurCopiable` without `secret`, 13 px, no variant; the confirmation is its toast, no second inline « Copiée. » zone); « Annuler »; and « En attente de votre connexion… » (`role="status"`) followed by « Cette
connexion expire dans 15 minutes. Reste 14 min. » (rounded up, « Reste moins d'une minute. » below one, refreshed every second, not
announced). There is **no field and no « Valider »**: the screen polls the session every 3 s and, when it is `connectee`, replaces
the block with « Moteur connecté le … » in a `role="status"` region. Reloading the page restarts from the read state (no address, no code); the server's session lives until its
expiry; a second « Connecter » replaces it, and the first tab then reads « La connexion a expiré. Recommencez. » at its next poll.
« Déconnecter le moteur » opens a confirmation (inline, same pattern as « Révoquer le jeton » of E-5): « Déconnecter le moteur
d'images ? La génération d'images sera indisponible jusqu'à une nouvelle connexion. » with « Déconnecter » and « Annuler »; while it runs « Déconnexion… ».

| State | What is seen | Available actions |
|---|---|---|
| loading | « Chargement de l'état du moteur… » | — |
| not connected | « Moteur non connecté. » + « Sans moteur, la génération d'images est absente. » | « Connecter le moteur » |
| connected | « Moteur connecté le 1 décembre 2026. » + « La génération d'images est disponible : … » | « Reconnecter le moteur », « Déconnecter le moteur » |
| starting | « Connexion en cours… » (button disabled, `aria-busy`); up to 30 s, then « startup error »; nothing can be cancelled in this state | none |
| waiting | address, code, « En attente de votre connexion… », remaining time | « Ouvrir », « Copier » ×2, « Annuler » |
| just connected | « Moteur connecté le … » (`role="status"`), address and code gone | « Reconnecter », « Déconnecter » |
| failure | « La connexion n'a pas abouti. Recommencez. »; old state stays | « Connecter » (« Reconnecter » and « Déconnecter le moteur » if connected) |
| expired | after 15 minutes, a replaced or unknown session, a restarted server: « La connexion a expiré. Recommencez. »; old state stays | same as failure |
| startup error | « La connexion n'a pas pu démarrer. Réessayez. » (`codex` absent, nothing printed within 30 s, exit before the code); no detail | same as failure |
| cancelled | « Annuler » stops the session; address and code go, the previous state (status line and sentence) is shown again, no message | same as failure |
| poll error | a poll answering an error other than an expiry: address and code stay, « La connexion n'a pas pu être suivie. » under them; the next poll (3 s) clears it | « Annuler » |
| confirming | confirmation text above | « Déconnecter », « Annuler » |
| disconnecting | « Déconnexion… », buttons disabled | — |
| disconnection failed | « La déconnexion n'a pas abouti. » + the state read afterwards | « Reconnecter le moteur », « Déconnecter le moteur » if still connected, else « Connecter le moteur » |
| read error | « Impossible de charger l'état du moteur. » with « Réessayer »; the rest of the page stays usable | « Réessayer » |
| connection lost | banner (the state shown may be stale until the network returns); « Connecter/Reconnecter », « Déconnecter » and « Annuler » disabled; the loaded state stays | read |
| refusal | any account that is not the instance admin (GM or Player of a universe, or no role): the page is « Page introuvable. »; a panel route answers 404 | « Mes univers » |
| long content | the address (more than 200 characters) or the code wraps in a scrolling area without widening the page; the date follows the interface language | same |

**Keyboard and screen reader.** The panel is a titled `section`; opening the connection places focus on « Ouvrir »; on expiry,
failure or cancellation focus returns to the « Connecter » button; after confirming, to the status line; status messages are in
an `aria-live="polite"` region, except the remaining time; the code block is selectable text, read letter by letter (`aria-label`
« Code : B O U C … »).

**Needs.** No new `B-n`: this is the instance-level connection of the same kind as B-51 (the assistant's token), for the image engine of AD-88. Léa, in the criteria, is a Player of a universe and not the instance admin.

**Elsewhere (E-14).** Réglages › « Outils » (E-14) lists « Génération » only while an engine exists (AD-88, decided at each read): connecting or
disconnecting changes the list at the next load, with no restart. A GM sees « Génération » only while an engine exists; a Player does not open Réglages. Nothing else of E-14 or of the battle map changes.

*Criteria.* (Under `KANEVAS_STUB=1` with `KANEVAS_STUB_CODEX=connexion`, AD-codex-5.)
- Given Admin and a stub without an engine, when they open `/administration`, the panel says « Moteur non connecté. »; « Génération » is not listed in Réglages › « Outils » of a universe where `battlemap` is enabled.
- Given the panel, when Admin clicks « Connecter le moteur », they see the address `https://auth.openai.com/codex/device`, the code, « En attente de votre connexion… » and no field; within a few seconds, with no gesture, « Moteur connecté le <date du jour>. » replaces the block.
- Given the engine connected, « Génération » is listed in Réglages › « Outils » (no restart); after « Déconnecter le moteur » and its confirmation, the panel says « Moteur non connecté. » and « Génération » is gone.
- Given a program that exits 1, that prints nothing, or whose address is outside `openai.com`/`chatgpt.com`: « La connexion n'a pas abouti. Recommencez. » / « La connexion n'a pas pu démarrer. Réessayez. »; the old state stays. Given the clock moved past 15 minutes: « La connexion a expiré. Recommencez. » and the program is stopped.
- Given an open session, when Admin reloads, the panel shows the read state without an address or code; a second « Connecter » replaces the session and the first tab reads the expiry.
- Given the panel displayed, when the network is cut, the buttons are disabled and the banner appears; when it returns they reactivate.
- Given Léa (a Player, not the instance admin), every route of the panel answers 404 exactly like an unknown route.
- Given « Connecter le moteur » just clicked, « Connexion en cours… » shows with the button disabled and no « Annuler »; given « Annuler » clicked while waiting, address and code go and the previous status line is shown again with no message.
- Given a poll that answers an error while waiting, the address and the code stay with « La connexion n'a pas pu être suivie. », cleared by the next good poll; given a disconnection that fails, « La déconnexion n'a pas abouti. » shows and the state read afterwards is the one displayed; given a state read that fails, « Impossible de charger l'état du moteur. » with « Réessayer » shows and the rest of the page works.
- Given a GM or a Player of a universe, or an account with no role, `/administration` reads « Page introuvable. ».
- Given an address or a code of more than 200 characters, it wraps in a scrolling area and the page does not widen.
- No response, log line or error of the routes contains anything of the program's output other than the address and the code of the start answer, nor anything of `auth.json`.

## Screen details for `kanevas-outils` (scope)

> **Superseded in part by `kanevas-espace-systeme`**: on a system, « Outils » is no longer a tab of E-15 but a block of « Paramètres » (with « Responsable » and « Transférer la responsabilité »), under the rules of that section; E-14 keeps its tab. The card, its states and the refusals below are unchanged.

> **Built so far (`kanevas-outils-cadre`):** the « Outils » tab of E-14 and E-15 without catalogue at that point (`kanevas-outils-catalogue` then adds « Importer un catalogue… » and « Voir les éléments »; « Supprimer les données de l'outil… » is added by `kanevas-outils-retrait`, below), the system's responsible and « Transférer la responsabilité », the sidebar's « Outils » section; E-21 (read side: see « What `kanevas-outils-galaxie-lire` builds of E-21 and E-10 » below), E-22 and removal are other slices and not built.
>
> Scope proposed on 2026-10-16 (`epic/kanevas-outils`). Needs B-57 to B-79, journeys P-17 to P-21,
> decisions AD-121 to AD-137. Key screens, with finished mockups: **E-20** (`docs/maquettes/e20-outils.html`,
> key moment of P-17), **E-21** (`e21-carte-galaxie.html`, P-18), **E-22** (`e22-concepteur-vaisseaux.html`, P-19,
> with E-9's managed section). Common texts (loading, error, connection lost, refusal) are those of
> `kanevas-premiere-fiche`. **Format**: both tools work on phones and tablets as on
> desktop (B-70): below 760 px, one column, panels below the map, hover gestures become taps.

### What a tool brings to the interface

Three entry points, according to the tool type's contract (AD-122): a **dynamic map** lives in the
maps section (E-10) and opens on its screen; a **generator** has its own screen (E-22) and **managed sections** on
sheets; a **play aid** would have its own sidebar entry (none here). A tool's code loads
only when its screen opens or when a sheet shows one of its sections (AD-133). No screen is
added or modified manually in the router: a module declares its entry point.

### E-20 — Tools (E-14 and E-15 tab)

**Content**: a card per applicable tool (name, one line, « Système · activé/désactivé », « Univers · suit /
forcé »), its **dependencies**, **visibility** (two checkboxes, GM and Players), **settings** (each: effective
value, its source, « Remplacer pour l'univers »), **catalogue** (version, element count per
nature, « Importer un catalogue… », « Voir les éléments »), and at the foot « Supprimer les données de l'outil… ». At the top, on E-15, the
system's **responsible** and « Transférer la responsabilité ».

| State | What the user sees | Text |
|---|---|---|
| empty | system has no applicable tool | « Aucun outil ne s'applique à ce système de jeu. » |
| loading | card skeletons | « Chargement des outils… » |
| error | list does not arrive | « Impossible de charger les outils. » + « Réessayer » |
| offline | banner; all writing actions disabled | « Connexion perdue. » |
| refusal | a player: « Page introuvable. »; a GM who is not the system's responsible: read only, actions **hidden** | — |
| long content | 6 tools: scrolling list; 300-line import report: truncated to 50 refusals with « Voir tout » | « 237 autres refus… » |

*Settings of the ship designer (`kanevas-concepteur-vaisseaux`, B-92, H-5).* No new control: the card of the designer lists, with its existing settings (jump range…), three more in the same form (effective value, source, « Remplacer pour l'univers »): **« Diviseur de prix »** (1, 2 or 4; 1 by default), **« Cadence du chantier »** (credits of work per day, 25 000 by default; the installation days of E-22 follow it), and the two daily rates of the crew **« Solde par jour »** and **« Vivres par jour »** (credits per head per day; 100 and 20 by default). A value outside its set or below 0 is refused with the existing setting refusal; `cadence_chantier` is a whole number from 1 to 1 000 000 (0 would divide the installation days) and `solde_jour`, `vivres_jour` whole numbers from 0 to 100 000. Changing one makes the designs « Calculée avec d'anciens réglages » (the existing state, E-22 and E-9); nothing is rewritten before a recalculation.

Criteria:
- Given a test tool depending on another disabled tool, when Antor, GM and responsible, attempts to enable it,
  it stays disabled and the screen says « <Outil> demande <autre outil> : activez-le d'abord. » (no SWN tool has a dependency).
- Given Mira, GM of an attached universe but not the system's responsible, when she opens E-20 on the system, she sees
  tools and their values and neither « Activer », « Importer » nor « Supprimer les données ».
- Given a catalogue file where a weapon lacks mass, when Antor imports it, the preview lists
  « 1 refusée » with the key and `masse` field, the rest is offered for application, and nothing is written before « Appliquer ».
- Given Léa, Player, when she forces E-20's address, she reads « Page introuvable. ».

**What `kanevas-outils-cadre` builds of E-20** (everything above except the catalogue block, « Voir les éléments » and « Supprimer les données de l'outil… », which `catalogue` and `retrait` add; the card leaves no empty slot for them). Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-cadre` ».
- **Where**: one component `PanneauOutils` (`frontend/src/ecrans/outils/`), mounted as the « Outils » tab beside « Types de fiche » in E-14 (`niveau: 'univers'`, GM only, like the rest of that page) and in E-15 (`niveau: 'systeme'`); it follows the pattern of `ecrans/types-reglage/`. Tab content loads on opening the tab (`GET …/outils`).
- **Top of E-15**: « Responsable : <nom> » (« vous » when it is the viewer; « Aucun responsable : tout MJ d'un univers rattaché agit » when none: unchanged, the tools and the catalogue stay with the responsible, or with any GM of an attached universe when there is none; the system's GMs as such manage neither) and, for the responsible or any GM when none, the button « Transférer la responsabilité » opening a dialog: a list of the GMs of the attached universes (name only), « Transférer » / « Annuler », and the sentence « <Nom> pourra activer les outils et régler le système ; vous gardez vos droits de MJ. ». Refusal when the target stopped being a GM meanwhile: « Ce compte n'est plus MJ d'un univers de ce système. ».
- **Card of a tool**: title, « <Type> · <Module> » (« Carte dynamique », « Générateur », « Aide de jeu »), the description. A switch row: on the system tab « Activé » / « Désactivé » (« Système · activé »); on the universe tab a three-way choice « Suit le système (Activé) », « Activé », « Désactivé ». Two checkboxes « MJ » and « Joueurs » (on the universe tab with « Suit le système » as a third state each, shown as the inherited value in grey). Dependencies: « Demande : Essai A » with the dependency's current state. Each setting: its label, effective value, origin « Système · Oui » or « Univers · Non » (or « Par défaut »), and on the universe tab « Remplacer pour l'univers » (opens the field with « Enregistrer » / « Annuler » and, once overridden, « Revenir à la valeur du système »). A setting reserved to the universe has no system row on the system tab. « Réglages communs · <Module> » is a card above the module's tools, same rows.
- **Refusals in the card**: the dependency text « <Outil> demande <autre outil> : activez-le d'abord. » (or « <Autre outil> demande <Outil> : désactivez-le d'abord. ») shown under the switch, which stays where it was; a stale value: « Ce réglage a changé depuis que vous l'avez ouvert. » + « Recharger »; a value out of its shape: the field's own message under the field. A non-responsible GM on the system tab sees every value and none of the switches, checkboxes, « Remplacer » or « Transférer » (hidden, not disabled), plus the line « Seul le responsable du système règle ces valeurs. ».
- **Sidebar « Outils »** (section heading, as « Lore »): one entry per tool enabled **and** visible to the viewer, in the order of the registry; absent altogether when there is none. It opens the tool's screen at `/univers/:id/outils/:module/:outil`. A tool turned off or hidden meanwhile: the address answers « Page introuvable. » at the next load; the bar refreshes after a change made on E-20 in the same session.
- **Phone and tablet** (B-70): below 760 px a card is one column, switches and checkboxes are 44 px targets, the origin text wraps under the value.
- **States the slice shows** (the grid's six, for what it builds; the table above keeps the catalogue and report rows for the slices that add them):
  - *Long content*: a tool name or a setting value of 80+ characters wraps inside the card (no horizontal scroll, the switch stays visible); the transfer dialog lists up to 8 GMs and scrolls beyond.
  - *Waiting*: after a click the switch, checkbox or field shows its new value at once, is disabled until the answer, then shows the server's value; on a failure it returns to the previous value and the card says « Enregistrement impossible. » + « Réessayer » (network or server). Activation and visibility are last-write-wins (no `version`); only settings conflict (« Ce réglage a changé… »).
  - *Transfer dialog*: loading « Chargement… »; empty (no other GM of an attached universe, the viewer is never listed) « Aucun autre MJ d'un univers de ce système. » with « Annuler » only; error « Impossible de charger les MJ. » + « Réessayer »; offline « Connexion perdue. » with « Transférer » disabled.
  - *Offline*: « Connexion perdue. » disables every writing control of the card (the mockup shows the banner alone; this text wins).
  - *Universe without a game system* (« Essai Kanka »): E-14 has the « Outils » tab with the empty state « Aucun outil ne s'applique à ce système de jeu. » replaced for this case by « Cet univers n'a pas de système de jeu. » ; E-15 does not apply.
  - *Sidebar*: while the entries load the section is absent (no placeholder); on a load error it stays absent and the rest of the bar is unaffected (the next navigation retries).
  - *Tool screen of the trial module* (`/univers/:id/outils/essai/a`): title « Essai A », its description, then « Pas de charges de carburant : <Oui|Non> » with its origin; « Chargement de l'outil… » while the code loads; « Page introuvable. » when the description answers 404; on a network error « Impossible de charger l'outil. » + « Réessayer ».
- **Roles on E-20, made explicit** (the matrix cell mixes them): *responsible* (or any GM when the system has none): writes at both levels; *GM of an attached universe, not responsible*: reads the system tab, writes at universe level only; *Player* (E-14 and E-15 alike): the « Outils » tab is **absent** and its address reads « Page introuvable. » — E-15's read-only access to the system does not extend to the tab; *instance admin* who is not a GM of an attached universe: tab absent, address « Page introuvable. »; an admin who is such a GM follows the GM rows.
- **Where the mockup and this text differ, this text wins** (`docs/maquettes/e20-outils.html` is the epic's reference for the SWN tools and the catalogue, drawn before this slice): the universe-tab switch has three values (« Suit le système (…) », « Activé », « Désactivé ») and each visibility checkbox a « Suit le système » third state; « Revenir à la valeur du système » replaces « Retirer la surcharge »; the refusal reads « …activez-le d'abord. »; the read-only line is « Seul le responsable du système règle ces valeurs. »; « Transférer la responsabilité » is a button; the catalogue block and its « Réglages » header are not drawn for a tool without catalogue or settings; the word is « Responsable » everywhere; the footer name of Mira's mockup is Mira.
- **B-59 and B-60 in this slice**: a tool that is disabled or hidden is absent from the bar, from its address and from the assistant's catalogue (tested); search (E-17) indexes no tool in this slice, so nothing is to hide there until a tool has indexed content. A protected setting is guarded by the service (`confirmation_requise`); the trial module declares none, so no confirmation dialog exists before `kanevas-outils-vaisseaux-regles`/`galaxie-tenir` use it (their screens carry the sentence that says what the change moves).
- **Journey**: the transfer of responsibility and the sidebar entry are exercised by the exit criteria of the slice's tasks (they extend P-17 step 1 with the checkboxes « MJ » / « Joueurs » and the « Responsable : » line); `docs/parcours.md` is not amended, the epic's journeys being the framing Monsieur read.
- **Criteria added by the slice** (the numbers of the feature's exit criterion): Given « Essai A » enabled and visible to GMs only, when Léa looks at her sidebar, no « Outils » section appears; when Antor ticks « Joueurs » on the system tab, Léa's bar shows « Essai A » after her next load. Given Antor on the universe tab choosing « Désactivé » for « Essai A » while the system enables it, the origin text says « Univers · désactivé » and Léa loses the entry. Given Antor transferring the responsibility to Mira, Antor's system tab shows no switch and Mira's does.

**Catalogue elements** (« Voir les éléments », on E-14; Monsieur's decision of 2026-10-17): list by
nature, each element with its origin (« Système », « Univers », « Remplacé pour l'univers », « Retiré de
l'univers ») and, for a universe element, « Visible des joueurs » / « MJ seul ». Universe GM actions:
« Masquer aux joueurs » and « Rendre visible » on a universe element; « Retirer de cet univers » and
« Rétablir » on a system element. On E-15 (system), the list is read without any of these actions.
The one-line summary of a ship element carries its mass as E-22 writes it (`kanevas-outils-format-evolue`,
B-80): « masse 0,5 · coût 4 », the comma only when the mass has a decimal, never « 0.5 » nor « 1,0 ».
- Given the trial catalogue's element of mass 0.5, when Antor opens « Voir les éléments », then its line
  reads « masse 0,5 · coût 4 » and an element of mass 8 reads « masse 8 ».
- Given an import file carrying an element of mass 0.3, when the GM chooses it in the import dialog, then
  the preview (step 4, before « Appliquer ») lists « Arme « … », champ `masse` : multiple de 0,5 attendu. »
  (the reason of a mass that is a number but not a multiple of 0.5; « nombre attendu » stays the reason of a
  missing or non-numeric mass) and the catalogue does not change.
- Given the universe weapon « Lance d'Orak'Ziel » hidden by Antor, when Léa opens the designer,
  it appears in no list, and nothing says an element is missing; Antor sees it, marked « MJ seul ».
- Given Léa's design already carrying the « Lance d'Orak'Ziel », when Antor hides it, Léa still sees it
  on her ship and saves again without warning; she can no longer add it elsewhere.
- Given the system's « Laser à impulsion » overridden for « Éneria d'essai » then hidden, when Léa opens the
  designer, no « Laser à impulsion » appears in her list (neither universe nor system element);
  a design carrying it is calculated with the universe's values.
- Given the system hull « Corvette » removed from « Éneria d'essai », no account in that universe
  sees it in the designer; the system's other universe sees it; « Rétablir » brings it back.

### E-21 — Galaxy map

**Content**: a hexagonal canvas (pan, zoom, pinch), legend, selected-system panel
(name, size, readable notes, routes, shareable link), measurement on hover (touch: tap), the
« Trajet » tool (departure, arrival, routes: all / public, drive → distance and duration), system search
(among readable systems). GM: « Placer un système », « Promouvoir », « Tracer une route », « Dessiner une zone »,
« Renommer », « Supprimer la galaxie… » (confirmation: « Les 214 systèmes, 52 routes et 6 zones de cette galaxie seront effacés. »), « Graine… », « Document MJ… » (choose the sheet, or create one of type Savoir; the tool writes the GM-only « Document MJ » managed section there), Player mode. The view requests only the blocks it shows.

| State | Text |
|---|---|
| empty | GM: « Aucun système défini. Placez-en un ou promouvez un système généré. »; Player: « Rien à voir sur cette carte pour l'instant. » |
| loading | « Chargement de la carte… » (blocks arrive progressively) |
| error | block not arriving: block stays empty, « Impossible de charger une partie de la carte. » + « Réessayer » |
| offline | displayed view stays, « Connexion perdue. » banner, writes disabled |
| refusal | map not visible to role, or tool invisible: « Page introuvable. » (GM in Player mode on hidden map: E-11 notice) |
| long content | 500 defined systems, 52 routes: name labels collapse on zooming out; 80-character names truncated |
| conflict | « Ce système a changé depuis que vous l'avez ouvert. » + « Recharger » |

Criteria:
- Given Léa, Player, when she searches « Station fantôme » (a GM ghost system), search finds
  nothing, with no trace of hiding, and no route or zone leads there on her map.
- Given Léa at 390 px width, when she taps « Vael », the panel opens below the map with
  name, distance and « Trajet depuis ici ».
- Given the « Port-Sel » → « Vael » journey of 7 hexes with drive 2, when Léa calculates it, she reads « 4,5 jours ».
- Given Antor, GM, switching to Player mode, the private route and secret territory disappear from the
  map, journey and search.
- Given two visits to the same anonymous hex, the same system is generated; changing the seed asks for
  confirmation stating that all undefined systems change position.

**What `kanevas-outils-galaxie-lire` builds of E-21 and E-10** (the read side; the GM's writing gestures — « Placer un système », « Promouvoir », « Tracer une route », « Dessiner une zone », « Renommer », « Supprimer la galaxie… », « Graine… », « Document MJ… », the Player-mode toggle of the screen, the conflict state — are `kanevas-outils-galaxie-tenir`: the screen leaves no empty slot for them). Mockup: `docs/maquettes/e21-carte-galaxie.html` (the document wins). Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-galaxie-lire` » (G-1 to G-9). Format: web, desktop and phone/tablet (390 px is the proof width). This section stays the read slice as it was built, its « arrives with `galaxie-tenir` » included; the write controls are those of « What `kanevas-outils-galaxie-tenir` builds » below, which wins.

*Entry.* **E-10** lists the galaxies of the universe among the maps, after the illustrated maps, with a « Galaxie » badge; a GM also sees the « MJ seul » badge (amber, as on the other maps) on one that is not visible; a player sees only visible ones; none when the tool is disabled or invisible to the role. The thumbnail is a neutral hex-grid tile (no image); with no galaxy readable the list says nothing more than for any universe without maps. The address is `/univers/:id/outils/swn/galaxie/:galaxieId` (`?systeme=<cle>` for a system link). The galaxy is reached through « Cartes » only, as the epic's framing says (the « Outils » sidebar section lists the tools that have no map); creating a galaxy (« Nouvelle carte ») is `kanevas-outils-galaxie-tenir` (B-71), this slice's galaxy comes from the stub seed.

*Layout.* From 760 px: the map on the left, a 320 px column on the right holding, from top to bottom, the search field, the selected system's panel and the « Trajet » tool. Below 760 px: the map under the title (60 % of the viewport height), then the same three blocks stacked below it, in the same order; selecting a system scrolls its panel into view and leaves the map in place. The map has « + », « − » and « Recentrer » buttons (44 px) besides pinch and wheel; the map opens as wide as the block cap allows and stays hidden until its opening view is set, then frames the known zone — every readable defined system and zone, however far, within the cap — and keeps framing it while blocks still arrive, until the reader moves the view or a system link has centred it; « Recentrer » frames it again; the legend (system, selected, departure/arrival, route, zone, and one line per star class with its colour) folds into a « Légende » button on a phone.

*Gestures.* Drag pans; wheel/pinch zooms; tapping a system selects it (panel + distance in hexagons from the reference system, written « 7 cases »); on a mouse, hovering shows the same name and distance in a tag. The reference system is the **departure** set by « Trajet depuis ici » in the panel, else by default the galaxy's first readable defined system (lowest identifier: the one the GM seeded first, « Port-Sel » in the trial galaxy), and the distance is written « 7 cases depuis Port-Sel » (the reference comes with the galaxy's answer, `reference`, so it is known even when its block is not loaded); selecting the reference itself shows no distance. Tapping an empty hexagon selects nothing; tapping a generated (undefined) system opens a panel « Système non défini » with its coordinates and its distance, and no journey button (a journey joins defined systems). The « Trajet » block has « Départ » and « Arrivée » (each a search field over readable systems, or « Trajet depuis ici » / « Trajet vers ici »), « Moteur » (1 to 6, default 2), « Routes » (« Toutes » / « Publiques », shown to a GM only) and « Calculer » (disabled until both ends are chosen, « Calcul… » while it runs). The result: « 7 cases · 4,5 jours », the list of stops, the highlighted path on the map; « Effacer » clears it. « Copier le lien » in the panel copies the address of the system and says « Lien copié » for two seconds (if the clipboard is refused: the address selected in a field).

| Who | Sees and can do |
|---|---|
| Léa (Player, galaxy visible) | the map without secret systems, routes marked « MJ seul » or secret zones; search, measure, journey on public routes, copy a link; **no** writing control, no visibility badge, and no « Routes » choice (the control is absent, not disabled) |
| Roxane (Player) | same as Léa |
| Antor, Mira (GM) | what a player sees plus secret systems (badge « MJ seul »), non-public routes (dash-dot, « MJ seul ») and secret zones (« Secret »), « Routes: Toutes »; their writing controls are those of the writing section below |
| A GM in Player mode | exactly what a player sees, with no « Routes » choice. In this slice the mode is the product's existing toggle (the one of E-9 and E-11, read as `?mode=joueur`); the screen only reads it, its own toggle in the header is described in the writing section below. On a hidden galaxy: the E-11 notice for Player mode, « Cette carte n'est pas visible des joueurs. » |
| Teo (no role), a player on a hidden galaxy, an invisible tool | « Page introuvable. » (hidden, no distinction between *absent* and *forbidden*) |

States (the shared ones are those of the E-21 table above; this slice adds):

| State | What the user sees | Text |
|---|---|---|
| journey, no path | the result block, no highlighted path | « Aucun trajet avec ce moteur. » |
| journey, same system | nothing computed | « Choisissez deux systèmes différents. » |
| journey, an end missing | « Calculer » disabled, no text | — |
| journey, computing | « Calcul… » on the button, the previous result stays | — |
| journey or search, server error | under the field or the block, a « Réessayer » | « Le calcul a échoué. » / « La recherche a échoué. » |
| connection lost | the view stays; « Calculer » and the search are disabled; « Copier le lien » still works | « Connexion perdue. » |
| right removed while the map is open (galaxy hidden, tool disabled) | the next request answers 404: the whole page | « Page introuvable. » |
| long content | notes wrap and the panel scrolls beyond 40 % of the viewport; the list of stops scrolls beyond 8 lines; long route and zone names wrap | — |
| journey, system unreadable (address kept after a change of rights) | the field cleared | « Ce système n'existe plus ou n'est plus visible. » (one text for both) |
| search, no match | under the field | « Aucun système ne correspond. » (never « masqué ») |
| search, too short | nothing | — (from 2 characters) |
| system link, unreadable | whole page | « Page introuvable. » |
| link, readable | map centred on the system, panel open | — |
| blocks loading | the grid and what is already loaded stay; missing blocks hatched — asked while the view moves, with a margin of half the view around it, so the hatching only shows when the connection cannot keep up (`carte-allure`) | « Chargement de la carte… » once, at first load only |
| zoomed out to the limit | « − » disabled | — |
| 80-character name | truncated to 24 on the map, in full (wrapped) in the panel | — |

Criteria:
- Given Léa at 390 px on « Galaxie d'essai », when she taps « Vael », then the panel opens below the map with « Vael », « 7 cases depuis Port-Sel » (the default reference, no departure chosen) and « Trajet depuis ici ».
- Given the trial galaxy, when Léa calculates Port-Sel → Vael, engine 2, public routes, then she reads « 7 cases · 4,5 jours » and the path is highlighted.
- Given Léa and Antor asking Port-Sel → Hesper, engine 2, when each calculates (Antor with « Toutes »), then Antor reads « 6 cases · 4 jours » through the private route and Léa « 13 cases · 8,5 jours » through Vael, with no segment of the private route.
- Given Léa, when she types « fant » in the search, then nothing is listed and the text is « Aucun système ne correspond. »; the map shows no route, zone or hexagon marked as hidden.
- Given Antor in Player mode, when the map reloads, then the secret system, the private route and the secret zone are gone from map, search and journey, and block (−2,0), which overlaps the secret zone, is the one Léa sees.
- Given a mouse, when the pointer rests on « Hesper » with « Vael » as departure, then a tag reads « Hesper · 6 cases ».
- Given Teo (no role in the universe) or Léa on a hidden galaxy, when they open the address, then « Page introuvable. » and the tool's code is not requested (no request for the tool's code in the browser's log, for either).
- Given Antor on the list of maps, then « Galaxie d'essai » carries the « Galaxie » badge; made invisible, it carries « MJ seul » for him and is absent for Léa.
- Given Léa opening a galaxy by address while the tool is disabled, then « Page introuvable. ».
- Given Léa pasting `…/galaxie/1?systeme=station-fantome`, then « Page introuvable. »; with `?systeme=vael`, the map is centred on « Vael » with its panel open.
- Given the connection lost after the first view, then the displayed view stays, « Connexion perdue. » shows, « Calculer » and the search are disabled, and panning to unloaded blocks leaves them hatched with « Impossible de charger une partie de la carte. » and « Réessayer ».
- Given the assistant asked « Combien de temps de Port-Sel à Vael avec un moteur 2 ? » by Léa, then, through the tool `swn_galaxie_trajet`, it answers with the screen's result « 7 cases · 4,5 jours » (proved on the tool in `src/outils/swn/routes.test.ts`; the stub's keyword assistant has no rule for it, so it is not playable in stub mode).

**What `kanevas-outils-galaxie-tenir` builds of E-21 and E-10** (the write side, on the screen `galaxie-lire` built). Mockup: `docs/maquettes/e21-ecriture.html` (the document wins); the frames of `e21-carte-galaxie.html` for the GM, Player mode and the seed stay valid. Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-galaxie-tenir` » (T-1 to T-10). Format: web, desktop and phone/tablet (390 px is the proof width).

*Creating the galaxy (E-10).* For a GM, « Nouvelle carte » offers, in « Forme », « Carte illustrée », « Graphe » and **« Carte de la galaxie »** when the tool is enabled and visible to him. Choosing it hides « Image de fond » and keeps « Titre » (1 to 80 characters, same errors as the other maps). « Créer » leads to E-21 of the new galaxy, **not visible** (« MJ seul »), empty, with a seed drawn by the server. A galaxy of the list carries « Rendre visible » / « Cacher aux joueurs » like the other maps; a hidden one is absent for players on their next load and its address answers « Page introuvable. ».

*The header of E-21 (GM).* The title, the shell's « Mode MJ » / « Mode Joueur » toggle (the product's own, mounted here; in Player mode the page becomes exactly the read-only page of `galaxie-lire`: every control below is **absent**, not disabled), then the write controls: « Placer un système » (primary), « Tracer une route », « Dessiner une zone », and a menu « Galaxie ▾ » with « Renommer », « Rendre visible » / « Cacher aux joueurs » (same words as the list of E-10), « Document MJ… », « Graine… » and, apart and in the danger colour, « Supprimer la galaxie… ». Below 760 px the controls fold into one « Modifier la carte ▾ » (44 px, same items). Léa and Roxane see none of it, and the toggle is absent for them.

*Gestures.* Each is a mode of the map with one instruction line above it and « Annuler » (or `Échap`) to leave:

| Gesture | Instruction | Then |
|---|---|---|
| Placer un système | « Touchez un hexagone. » | an empty hexagon opens the form « Nouveau système »; a **generated** one (« Système non défini » in the panel) opens « Promouvoir ce système » (same form, title only differs: it keeps the hexagon); an hexagon already holding a system selects it instead |
| « Tracer une route » | « Touchez le système de départ, puis celui d'arrivée. » | the form « Nouvelle route »: « De Port Noir à Vael », « Longueur : 6 cases » (shown, calculated, not an input), « Type de lien (facultatif) » (the `Champ` text field, the word « facultatif » written in its label — the component's own « facultative » tag is not used, it agrees in the feminine; 40 characters at most, empty by default; the helper « 40 caractères au plus » in its `compteur` slot), « Route publique » switch (on by default), « Tracer » |
| « Dessiner une zone » | « Touchez les sommets du contour, puis « Terminer ». » | the outline is drawn as the vertices are tapped; « Annuler le dernier point », « Terminer » (enabled from 3); then the form « Nouvelle zone »: « Nom », « Couleur », « Densité de systèmes » (a percentage, empty: the zone does not change the density), « Secrète » switch (off by default) |

*The system form* (also « Modifier » in the panel of a defined system): « Nom » (1 to 80), « Taille » (three segmented buttons « Petite », « Moyenne », « Grande »; « Moyenne » by default), « Couleur » (six swatches, each named in text for assistive technology), « Notes » (plain text, 2 000 characters), « Secret (MJ seul) » switch, « Hexagone (4, −2) » read-only with « Déplacer » (the map then asks « Touchez le nouvel hexagone. »; the routes of the system are recomputed and the form says so: « Ses 2 routes seront recalculées. »). The panel of a defined system gains, for the GM, « Modifier » and « Retirer » (confirmation: « Retirer « Vael » ? Ses 2 routes seront effacées. »); a route and a zone, selected on the map, open a panel with « Modifier » (visibility and type of link for a route, every field for a zone) and « Retirer ». The route's panel and form carry the **type of link** (B-81): the panel adds the line « Type : Pirate » under the length when there is one (no line otherwise); « Modifier » shows the same field as the creation form, and emptying it removes the label. The map marks, for the GM only, secret systems (« MJ seul »), non-public routes (dash-dot, « MJ seul ») and secret zones (« Secret »), as `galaxie-lire` did.

*Type of link on the map (`kanevas-outils-format-evolue`, B-81).* A route that has a type shows it as a small SVG text (the secondary-label style of the map, `--texte` with the halo of the system names, not the GM colour) at the middle of the segment, kept horizontal and pushed off the segment **along its normal** (downwards) by half of its own extent on that axis plus 6 px, so that the oblique route never crosses the text, whatever its slope, on a halo of the background colour (as the graph labels, below) — « Privée » stays 6 px above the line, so a private typed route reads « Privée » over the line and « Pirate » under it; the labels fold away with the system names when the map is zoomed out and a click on a label selects its route (it is the route's, never a second target); the full type is the label's tooltip. Everyone who can read the route sees the label (Léa on a public route, the GMs on all); a private route is absent for a player and so is its label. The label and the panel's « Type : … » line both read the `type_lien` carried by the route in the block reading of G-6 (`galaxies/:gid/blocs`, the same filtered rows for each level; a private route is absent from the player's response as a whole). The route panel is the GM's only (a player gets no route panel), so the label on the map is the player's single place to read it; the « Trajet » tool is unchanged. A route without a type looks exactly as before. Refusals: a type of 41 characters or more stops at the field, « Le type de lien fait 1 à 40 caractères. », nothing is sent; the form sends an empty or blank field as « none » (nothing is written), while the service, the route and the import refuse a blank string. The GM document (T-7) says the type after the length (`Port-Sel — Vael · 7 cases · Pirate`, before « privée » when both apply).

*States added by the type of link (E-21).* Long content: a 40-character type is the longest the label can be; it stays on one line, centred on the segment, and is cut with « … » (tooltip: the full type) beyond 14 characters on the map, so it never passes under the system names; the panel line wraps. Error: saving a route whose type is refused keeps the form open with its input and the sentence under the field; a version conflict on the route reads « Cette route a changé depuis que vous l'avez ouverte. » with « Recharger »; a refused write (role lost, tool disabled) reads « Action refusée. » and keeps the input — the lines every write form of E-21 already has. Empty, loading, connection lost: unchanged (a route without a type draws no label and no panel line).

- Given Antor, GM, tracing a route Port-Sel → Vael with the type « Pirate », when he saves, then the label « Pirate » is on the map under the middle of the segment and the route panel reads « Type : Pirate ».
- Given that public route, when Léa opens the map, then she reads « Pirate » on it; when Antor makes it private, then Léa's `galaxies/:gid/blocs` response holds neither the route nor its type, Antor's holds `type_lien` in both states, and Antor in Player mode does not see it either.
- Given Antor typing 41 characters in « Type de lien (facultatif) », then « Le type de lien fait 1 à 40 caractères. » shows under the field and nothing is sent; given routes drawn before this slice, then they show no label and no « Type : » line, exactly as before.
- Given a route typed with 40 characters, when the map is shown at 390 px, then the label is cut with « … » and the panel line wraps.

*API import.* Pushing a galaxy by the import API has no screen of its own in this slice: its batch report (« 0 refusé, n créés », each refusal with its field) is read in the batches of E-18, which `kanevas-outils-catalogue` extends to tool batches; the galaxy reached by E-21 shows the imported elements.

*Dialogs.*
- **« Renommer »**: « Titre », « Enregistrer ».
- **« Graine… »** (protected setting, B-64): shows the current seed, « Nouvelle graine » (1 to 64 characters, « Tirer au hasard »), then « Changer la graine » opens the confirmation « Tous les systèmes non définis changent de place. Les 5 systèmes que vous avez placés ou promus gardent la leur. » with « Changer la graine » and « Annuler » (focus on « Annuler »). 
- **« Supprimer la galaxie… »**: « Les 5 systèmes, 4 routes et 2 zones de cette galaxie seront effacés. » (the counts are read when the dialog opens; if they changed meanwhile: « Cette galaxie a changé : relisez le décompte. » with the new counts), and, when a document exists, « Sa section « Document MJ » de la fiche « Notes MJ » sera retirée. » ; « Effacer la galaxie » / « Annuler ». Singular and plural follow the count (« 1 système », « 1 route », « 1 zone »; « 0 route »).
- **« Document MJ… »**: with no document, two choices — « Choisir une fiche » (a search field over the universe's sheets) or « Créer une fiche de type Savoir » (« Titre », « Galaxie — notes MJ » by default) — and « Écrire le document » (the section is GM only; the dialog says « Seul le MJ lit ce document. »). With a document: « Document dans « Notes MJ » », « Ouvrir la fiche », and its state — « À jour. », or « Le document n'est plus à jour. » — the write that made it stale has already filed the GM's proposal (S-5), so the dialog says « Proposition en attente — à appliquer dans les propositions » with a link to it, and offers « Proposer la mise à jour » only when the state is out of date and he has **no** pending proposal (he abandoned it) — the section changes only when the GM applies the proposal.

| State (adds to the table of E-21) | Text |
|---|---|
| conflict, system | « Ce système a changé depuis que vous l'avez ouvert. » + « Recharger » (fields replaced by the stored ones) |
| conflict, route / zone / galaxy | « Cette route a changé depuis que vous l'avez ouverte. » / « Cette zone a changé… » / « Cette galaxie a changé depuis que vous l'avez ouverte. » + « Recharger » |
| hexagon taken | « Cet hexagone porte déjà un système. » (under « Hexagone ») |
| outside the map | « Cet hexagone est hors de la carte. » |
| name | « Erreur : le nom est obligatoire. » / « Erreur : 80 caractères au plus. » |
| route, same system | « Choisissez deux systèmes différents. » |
| route, already there | « Ces deux systèmes sont déjà reliés. » |
| zone, too short / crossing | « Un contour compte au moins 3 points. » / « Ce contour se croise. Corrigez-le. » |
| loading | a write in flight: the button shows « Enregistrement… » and the form is frozen; a dialog reading at opening (counts of « Supprimer la galaxie… », current seed of « Graine… », state of « Document MJ… », search of « Choisir une fiche »): « Chargement… » in its body, its confirm button disabled; if the reading fails: « Impossible de lire. Réessayez. » + « Réessayer » |
| error, texts | « Renommer » empty or over 80: the « name » texts below; « Graine… » empty or over 64: « Erreur : la graine fait 1 à 64 caractères. », stale: the conflict text; notes over 2 000: « Erreur : 2 000 caractères au plus. »; density outside 0–100: « Erreur : entre 0 et 100. »; zone, 65th vertex: « Un contour compte 64 points au plus. »; « Document MJ… » with a chosen sheet deleted or unreadable meanwhile: « Cette fiche n'est plus disponible. », and a document already put there by the other GM: « Cette fiche porte déjà un document. »; the sheet search with no result: « Aucune fiche. »; E-10 « Créer » failing: « L'enregistrement a échoué. Réessayez. », the tool disabled meanwhile: « Cet outil est désactivé. »; « Rendre visible » in version conflict: « Cette galaxie a changé depuis que vous l'avez ouverte. » + « Recharger » |
| refused while the screen is open | a write refused for the role (GM demoted, tool disabled, galaxy hidden meanwhile): the form stays with its input and says « Action refusée. » for a role lost, or the screen turns to « Page introuvable. » when the galaxy is no longer readable; switching to « Mode Joueur » with a gesture or form in progress cancels it and discards the input (the player view is exactly the read page) |
| write failed | « L'enregistrement a échoué. Réessayez. » (the form keeps its input) |
| connection lost | every write control disabled, « Connexion perdue. » (already shown); an open form keeps its input; a gesture in progress (vertices already tapped) keeps its points; the confirm buttons of an open dialog (« Effacer la galaxie », « Changer la graine ») are disabled until the connection returns |
| nothing defined (GM) | the empty text of E-21 stays, with « Placer un système » highlighted |
| long content | a zone of 64 vertices, 80-character names (panel wraps), a document listing 500 systems (the sheet scrolls; the list is cut under the section ceiling with « … n systèmes de plus non listés. ») |

**A zone that is a set of hexagons** *(`kanevas-outils-format-zones`, B-84, Z-6).* A zone the import wrote as a set of hexagons (up to 5 000; drawing one by hand is not offered) is drawn as one block: the fill follows the hexagons exactly, with no line between two hexagons of the zone, and the outline runs only along the outer edge (around an island or a notch too). Colours and the secret hatching (`--mj-trame`, dashed edge) are those of a polygon zone; the label shows from a hexagon radius of 12 px (a polygon zone's name has no zoom threshold) and sits on the member hexagon nearest to the mean of the members. Selecting it (click on the fill) opens the panel « Zone sélectionnée » whose line reads « Hexagones » and the count (« 800 ») instead of « Sommets ». « Modifier » opens the same form (name, colour, density, secret); it has no outline to correct. The shape is computed once per zone version and kept: panning or zooming the map moves it without recomputing. In Player mode, and for Léa, a secret zone leaves no shape, label or hatching. A zone of 64 vertices drawn before looks and selects as before.

Criteria:
- Given Antor on « Galaxie d'essai » (4 systems, 3 routes, 1 zone), when he places « Port Noir » on an empty hexagon, traces a private route from it to « Vael » and draws a second secret zone, then Léa's map, search and journeys show none of the three, and the route's length is the grid distance (never typed).
- Given Antor switching to Player mode, then « Port Noir », the route, the zone and every write control are gone, and the toggle still offers « Mode MJ ».
- Given Antor and Mira both on « Vael », when Antor moves it one hexagon and Mira then saves her form with the version she read, then Mira reads « Ce système a changé depuis que vous l'avez ouvert. » and « Recharger » shows the moved system.
- Given a generated system tapped in « Placer un système », when Antor names it « Relais » and saves, then it is at the tapped hexagon, defined; and when he changes the seed after the confirmation, « Relais » stays and an undefined system elsewhere has moved.
- Given Antor opening « Document MJ… » and creating a sheet, then the sheet holds the section « Document MJ », Léa cannot read it, and a system placed afterwards makes the dialog say « Le document n'est plus à jour. » with « Proposition en attente » (no « Proposer » button, the proposal exists) while the text is unchanged; accepting the proposal updates it; abandoning it brings « Proposer la mise à jour » back.
- Given Antor on E-10 creating « Galaxie neuve » by « Carte de la galaxie », then it is « MJ seul », Léa does not list it; renamed « Galaxie du bord » and made visible she lists it; hidden again she reads « Page introuvable. » on its address.
- Given 5 systems, 4 routes and 2 zones, « Supprimer la galaxie… » says the sentence above and deletes them after « Effacer la galaxie ».
- Given Léa at 390 px, no write control is rendered; given Antor at 390 px, « Modifier la carte ▾ » holds the gestures and the form opens under the map.

### E-22 — Ship designer

*The complete designer (`kanevas-concepteur-vaisseaux`, B-88 to B-93, H-1 to H-10).* E-22 gets **no new screen**: the workshop follows its existing layout (the mockup `docs/maquettes/e22-concepteur-vaisseaux.html` is **not** updated by this epic and carries none of the blocks below — « Visée », « Capacités », « dont joueurs/robots », crew cost, refit; it stays the reference of the layout and the charte only, and the text wins; the blocks below are drawn by the slices that build them, as `kanevas-outils-format-vaisseaux-*` did, with the guardian's verdict). What changes:

- **The target of a mod, on the line (B-89).** A modification line whose effect aims (specialised mountings, overcharge, oversized mountings) shows « Visée » under its quantity: **one row per installation**, each a choice among the weapons (and fittings, for specialised and oversized mountings) **already on the design**, grouped « Arme » / « Aménagement », the same element offered again for another installation, except for specialised mountings: an element already aimed by one of them (on this line or another) is refused, see below. A line with an installation without a target shows the blocking alert « Choisissez l'élément visé » (« … (1 installation sur 3) » when the line has several). A mod that aims at nothing (compact magazines) shows no « Visée » row. Two further alerts, texts fixed here: the **blocking** « Cet élément est déjà visé par un montage spécialisé » (`cible_deja_visee`, shown once under the line's rows; the server decides, the row offers the element and the alert says why it is refused), and the **non-blocking** watch alert « Cet effet n'a rien à modifier sur cette conception » (`effet_sans_objet`: drill velocity on a system drive or a hull with no Spike drive, oversized mountings on an element the hull already accepts), the line staying saved. The target is saved with the design and printed in the section as `(→ <name>)`, one per installation, grouped when equal (« → Laser multifocal ×2 »).
- **Capacities and effect line (B-91).** Under the results, a block **« Capacités »** lists what the fittings give (« Fret caché 4 t », « Équipage maximum 12 », « Provisions 4 mois », « Canots de sauvetage 1 »), one line each, absent when none; every chosen element shows its `effet_jeu` as a grey line under its name in the list and in the choice dialog (a long line wraps, the figures do not).
- **Crew costs and settings (B-92).** The crew field is followed by « dont joueurs » and « dont robots » (whole numbers, 0 by default); the results show « Équipage : 640 cr/jour » and, on its own line, « Robots : 3 000 cr (une fois) » (the one-off cost is never inside the daily total, H-5) and, when the price divisor is not 1, the price reads « 305 000 cr (÷2) ». The settings themselves are in E-20, with the module's other settings.
- **Mods: components, installation, Maintenance, refit (B-93).** The results show « Composants prétech : 6 », « Installation : 12 jours d'équipage, 2 jours avec chantier »; the engineer block (« Réparation », already there) gets « Modificateurs Int + Con » and shows « Maintenance : 7 » with the alert « À surveiller · 9 mods entretenus, Maintenance 7 »; a mod line has « dont intégrées à la coque » (0..quantity), the results « Refonte : 750 000 cr, 12 composants » and the watch alert « Plus de mods intégrés que 2 × Réparation ».
- **Speed.** A negative speed reads « −1 » with the watch alert « Vitesse négative : malus aux jets de Pilotage ». The Speed line is not shown until the hull's catalogue figures are read (no flash of a wrong « 0 » on a station). A station reads « Vitesse : N/A » and offers neither Spike drive nor system drive (the choice lists do not show them; if a saved design still has one, the blocking alert `moteur_sur_station` names it: « <name> : une station n'a pas de moteur de saut ni de moteur système. »).
- **Weapon class, count tied to a weapon.** A weapon above the hull's class raises the existing blocking alert `classe_inadaptee`, « <name> » : classe de coque 3 au moins. (and no longer passes); an auto-targeting system beyond the number of weapons reads « Limite dépassée : 3 système(s) d'auto-ciblage pour 2 arme(s) ».
- **Supersedes the « Élément visé » select of the earlier slices (H-8).** The per-line select « Élément visé » and its muted line « Aucun élément à viser dans cette conception. » of the slices `-effets`, `-suite` and `-regles-livre` below are **replaced** by the « Visée » rows above for the effects that aim at an element chosen on the design (three in H-8: `montages_specialises`, `surcharge_cumulable`, `surdimensionne`); the effects `soutes_optimisees`, `montage_specialise` and `surcharge_arme` no longer exist in the model (W-1, H-8) and get no row; `soutes_optimisees_livre` (the book's cargo mod, W-1, H-8) stays and aims at no element, so it gets no row either. **Two exceptions, stated:** `soutes_doublees` (B-83) **keeps** its single select, its eligible lines (fittings stating a cargo), its empty state and its blocking alert, as today; `magasins_doubles` **loses** its select and its alert: it aims at no element (every ammunition weapon's magazine doubles, H-8 (4)). With no weapon on the design, a « Visée » row for a mounting or an overload reads the muted line « Aucune arme à viser dans cette conception. » (« Aucune arme ni aucun aménagement… » for oversized mountings) and the blocking alert of the row shows. The catalogue-import refusals of the target (« champ `vise` : élément visé exigé » and « … paramètre réservé à son effet. ») are **withdrawn** (see E-20 below): a catalogue never states a target, `vise` in a file is ignored. A design saved with one target for a whole line opens with it repeated on each installation (the criterion above).
- *States.* Loading, empty and error are those of the existing workshop; a design saved before the epic **opens as stored** (its stored result and alerts, like every design of the workshop: nothing is recalculated before a change or « Recalculer », and nothing is rewritten before « Enregistrer »); the new rules apply at the first change or recalculation, and the only new alerts they can raise on an old design are those they truly find (weapon class, auto-targeting limit, a drive on a station); it says nothing about the fields it never had. A reader who is not the author has no « Recalculer »: he reads the stored result and its stored alerts, the new rules reaching him with the next save of the author. The weapon-class alert reads the server's text, « <name> » : classe de coque 3 au moins. (`classe_inadaptee` has one text per case: « au moins », « au plus », « seulement »); a weapon's choice row does not show its class (not built here).
- Given a design with three installations of specialised mountings, two aimed at the laser and one at the cannon, then each installation's target needs only the halved amount of power and mass (`max(1, ⌊P/2⌋)`, H-8 (1)), so the power and mass used drop and the free power and mass rise by the difference of each installation, the section lists « → Laser ×2 · Canon ×1 » and no alert asks for a target.
- Given the same design with only two targets chosen, then the line shows « Choisissez l'élément visé (1 installation sur 3) », saving is refused and the results ignore the third installation.
- Given the trial catalogue's cruiser « Croiseur F3 » (mass 30, mass factor 3) carrying three times « Atelier » (an element whose mass 0,5 is multiplied by the hull factor: 1,5 → 2 per installation), then the free mass reads « 24 » (30 − 6, never 25,5); on « Frégate F2 » (mass 30, factor 2) one « Atelier » leaves « 29 ». The screen shows no « mass used »: the free mass is what is read.
- Given a hull of speed 0 and a defence of speed bonus −1, then the speed reads « −1 » and the results list « Vitesse négative : malus aux jets de Pilotage » among the watch alerts; the armour never reads below 0.
- Given a station (a hull with no Spike drive), then the speed reads « Vitesse : N/A », the choice dialogs of the drive and the system drive offer nothing, and the alert « Aucun moteur de saut : ce vaisseau ne peut pas voyager. » does **not** appear (H-2); a saved design that carries a drive on a station, once recalculated (a change or « Recalculer »), shows the blocking « <name> : une station n'a pas de moteur de saut ni de moteur système. », and « Enregistrer » is refused.
- Given a weapon of class 3 on a hull of class 2, then (the trial catalogue names them « Canon C3 » and « Frégate C2 », since the choice rows do not show a class) the blocking alert « Canon C3 » : classe de coque 3 au moins. is on the weapon's line and « Enregistrer » is refused until it is removed; on a hull of class 3 it passes.
- Given two auto-targeting systems and one weapon, then the **blocking** alert « Limite dépassée : 2 système(s) d'auto-ciblage pour 1 arme(s) » shows and « Enregistrer » is refused; a second weapon removes it.
- Given a design with a stored specialised-mountings line aimed at one weapon for the whole line, then it opens with the target repeated on each installation and saves unchanged.

*What `kanevas-concepteur-vaisseaux-capacites-equipage` builds (B-91, B-92; `ARCHITECTURE.md` H-4, H-5, H-capacites-1).* No new control and no new component: the existing grey line under an element, the result lines and alerts of the workshop, and the existing setting rows of E-20 carry everything.

- **« Capacités » block, exact lines** (order of H-4; a capacity with value 0 or with no max crew gives no line; the block is absent when empty): « Fret caché 4 t » (a decimal reads with a comma: « 0,2 t »), « Équipage maximum 12 » (shown only when a `equipage_max_pct` fitting raised it, the hull's own max stays in the crew field), « Provisions 4 mois » (always months), « Hydroponie 24 personnes », « Sommeil froid 12 personnes », « Colons de l'exode 1 000 », « Canots de sauvetage 1 », « Cabines de luxe 2 », « Colonie 60 personnes ». The value is read from `capacites` of the result; the browser formats and computes nothing (V-5). A design stored before the slice has `capacites` at `null`: the block is absent and **no** line is invented until the next recalculation.
- **Effect line.** `effet_jeu` appears under the name of a chosen element and in the choice dialog (existing grey-line style, wraps); in the section text of the sheet it is the indented line under the element.
- **Crew field and costs.** « Équipage » is followed by « dont joueurs » and « dont robots » (whole numbers, 0 by default, 0 to the crew); « dont robots » is disabled with the muted line « Aucun système d'automatisation sur cette conception. » while no line carries `support_automatisation`. Results: « Équipage : 640 cr/jour » (pay and food, H-5), then « Robots : 3 000 cr (une fois) » on its own line, only when `robots` > 0; nothing when no crew is chosen. Price: when the divisor is not 1 it reads « 305 000 cr (÷2) »; the upkeep and the yard days follow the displayed price: « Chantier : 13 jours » (`⌈price / cadence⌉`).
- **Blocking alerts** (texts of H-capacites-1 (1)), saving refused: « Des robots exigent un système d'automatisation. », « Au moins un membre d'équipage doit rester vivant. », « Plus de personnages-joueurs que de membres d'équipage vivants. »; the line of the alert is the crew field.
- **E-20.** The card of the designer shows the four settings in the existing row form: « Diviseur de prix » (a choice 1, 2, 4), « Cadence du chantier », « Solde par jour », « Vivres par jour »; the refusals are the existing ones: a number outside its bounds, empty or not whole is refused with « Valeur hors limites. » under the row (`cadence_chantier` 1 to 1 000 000; `solde_jour` and `vivres_jour` 0 to 100 000), the value shown before the change is kept; the divisor is a choice among 1, 2, 4 and cannot be mistyped (a server refusal shows « Valeur hors limites. » under the row). A GM who is not the system's owner reads the four rows as text, with no field and no button, like the other settings.
- **Terms.** « Chantier : N jours » is the yard time of the whole design (`⌈price / cadence⌉`); « Installation : … jours avec chantier » (B-93, a later slice) is the time of the modifications alone — the two lines never merge. « Équipage maximum » in « Capacités » is the figure raised by the fittings; the field « Équipage » shows the hull's own range.
- **« dont robots » stays editable while it is above 0**, even when the automation fitting has just been removed: the blocking alert « Des robots exigent un système d'automatisation. » shows on the crew field and Léa lowers the figure to 0 (or adds the fitting); only at 0 with no automation is the field disabled with its muted line.
- **Reader (Roxane, read-only; a GM in player mode too).** « dont joueurs » and « dont robots » read as plain text beside « Équipage », with the costs and the « Capacités » block; no field, no « Enregistrer ».
- *States.* Offline: « dont joueurs » and « dont robots » are locked with the rest of the choices (« Connexion perdue. »), the stored figures stay; loading: the existing « Chargement du concepteur… ». Long content: a crew of 100 000 gives a daily cost of eight digits, written with thousands separators like every price and kept on one line, and an `effet_jeu` of 200 characters wraps (the figures do not); an element with no `effet_jeu` shows no grey line, and the choice dialog no empty line. Otherwise unchanged from the workshop; after an E-20 change the design is « Calculée avec d'anciens réglages » and shows its stored numbers until « Recalculer ».
- *Criteria.* Given a test hull of maximum crew 6 with one extended life support and one lifeboat bay, then « Équipage maximum 12 » and « Canots de sauvetage 1 » read. Given 2 extended stores, then « Provisions 8 mois ». Given a crew of 10 with 2 players and 3 robots and an automation fitting, then « Équipage : 640 cr/jour » (100 × (10 − 2 − 3) + 20 × (10 − 3), defaults 100 and 20) and « Robots : 3 000 cr (une fois) ». Given the divisor at 2 on a 610 000 cr design, then « 305 000 cr (÷2) ». Given robots 1 and no automation fitting, then the blocking alert and « Enregistrer » refused. Given Léa (player) on a design, she reads the block and the costs but E-20 stays « Page introuvable. » for her. Given the default pace (25 000 cr) and a 610 000 cr design at divisor 2, then « Chantier : 13 jours »; at a pace of 50 000, « Chantier : 7 jours ». Given 3 robots and the automation fitting just removed, then « dont robots » is still editable, the blocking alert shows on the crew field, and lowering it to 0 clears the alert and disables the field with its muted line. Given Roxane (reader) on the design, then « dont joueurs » and « dont robots » read as plain text with the costs, and neither « Enregistrer » nor a field. Given the connection lost, then the two fields are locked, « Connexion perdue. » shows and the stored figures stay. Given a crew of 100 000, then the daily cost reads on one line with thousands separators, and an `effet_jeu` of 200 characters wraps.

*Masses (`kanevas-outils-format-evolue`, B-80).* A mass — the hull's, an element's, a line's, the free mass in the results, the amounts in a « Masse insuffisante : … » alert and in the choice lists — is a multiple of 0.5 and **shows its decimal with a comma, only when it has one**: « 1,5 », « 7 », « −0,5 ». Nothing else moves: same blocks, same places, the quantity stepper stays integer. The mock-up shows the choice « Coupleur d'essai · masse 0,5 ». One formatter serves the results and the lists (a support file of `frontend/src/outils/swn/vaisseaux/`, not a component of `ui/`). Example: in the trial catalogue, a design that takes an element of mass 0.5 three times has a free mass that reads the exact remainder (no « mass used » is added to the results). The one-line summary of an element in E-20's « Voir les éléments » panel (« masse 0,5 · coût 4 ») uses the same formatter; the catalogue import dialog reports a mass that is not a multiple of 0.5 as a refusal of the field `masse` (« multiple de 0,5 attendu »).

**What `kanevas-concepteur-vaisseaux-mods-livre` builds (B-93; `ARCHITECTURE.md` H-9, H-10 (1), H-mods-1).** No new component, no new control family. *Design-system verdict (guardian, conception): six elements, all existing, no token.* The two fields are the numeric stepper `Equipage` of `frontend/src/outils/swn/vaisseaux/` (the one « Compétence de réparation » already uses; never a second `.vx-stepper`, which is the quantity's): « Intégrées à la coque » takes `maximum` = the line's quantity, **which may change** — the component must follow it, the value clamping down when the quantity falls (a behaviour added to its spec, not a new component); « Modificateurs Int + Con » is the same component with a **`minimum` (0 by default; here −10) that accepts the typographic « − »**, its refusal line reading « un nombre entier de −10 à 10 » where the existing one reads « de 0 à N ». « Maintenance » is the `.vx-lu` text of the block; the reader's texts are `.vx-lu` and `Equipage` in `lecture`; the results rows are those of `Resultats.tsx` with the workshop's formatter (`format.ts`: plural, thousands separator); the alerts are `.vx-alerte.surveiller`. `Equipage` has no spec in `docs/charte.md`: the `minimum` variant enters it with the code that creates it (task `-atelier`). Nothing is computed in the browser (V-5): the server returns the figures, the screen formats them.

- **Line field « Intégrées à la coque ».** On every modification line, under its quantity (and under « Visée » when the line has rows), a stepper labelled « Intégrées à la coque » from 0 to the line's quantity, 0 by default (the stepper's value reads « 2 », the label carries « sur 3 » beside it); lowering the quantity below the value clamps it (the value follows the quantity, nothing else moves); a reader (Roxane, a GM in player mode) reads « Intégrées à la coque : 2 sur 3 » in plain text, or nothing when it is 0 (a line with nothing refitted says nothing).
- **Repair block.** The existing block « Compétence de réparation » (`-suite`: below the crew block, with its stepper) is now **also present as soon as the design has a modification line** (it was present only when an element asks for the skill or the design carries a skill above 0); it gets, under the skill, a whole-number field « Modificateurs Int + Con » (−10 to 10, 0 by default, typed or `−`/`+`) and the read-only row « Maintenance : 7 » (`mod_int_con + 3 × skill`, not below 0, a maintenance of 0 reads « Maintenance : 0 »). A reader sees the three as text, **« Modificateurs Int + Con : 0 » included** (the skill and this modifier are inputs and always read; only the refit count, which is a result of a choice, stays silent at 0). The mockup does not draw the block: the text wins.
- **Results.** After the existing rows: « Composants prétech : 6 » (the row is absent when no line states components, the figure never 0 for a design without pretech mods), « Installation : 12 jours d'équipage, 2 jours avec chantier » (absent when the design has no modification; « 1 jour » singular), « Refonte : 750 000 cr, 12 composants » (absent when `Σ integre` is 0), figures with the workshop's thousands separator.
- **Alerts (watch, non-blocking, « Enregistrer » stays permitted, shown in the existing alerts list).** « 9 mods entretenus, Maintenance 7 » (`maintenance_depassee`, « 1 mod entretenu, Maintenance 0 » in the singular; the « À surveiller » label is the alert's level, shown as for every watch alert, not part of its text; when the installations not refitted are above the score; equal is silent) and « Plus de mods intégrés que 2 × Réparation » (`refonte_depassee`, when `Σ integre` is above twice the Repair skill; with Repair 0 any refit raises it). Both disappear on the next calculation once the figures allow it.
- **Input refusals.** A typed `integre` outside 0..quantity or a `mod_int_con` outside −10..10 is clamped by the stepper; a forced write is refused by the server (`integre_invalide`, `mod_int_con_invalide`, the screen only shows the save error, « L'action n'a pas abouti. Réessayez. », above « Enregistrer » as for every write of the workshop, nothing saved).
- **A design saved before the slice (B-94).** Opens with `integre` 0 and `mod_int_con` 0 on every line, no block of results it never had (« Composants » is absent until a catalogue states them), and the alerts only if the figures truly raise them.
- *States.* Loading: the « Calcul… » of the workshop (E-22 `-vaisseaux`, same text, same place, in small type by the results): after a change of « Intégrées à la coque » or « Modificateurs Int + Con » the fields keep their values and the results their last figures until it ends. Empty (no modification): no new row, no refit field. Error: a failed save reads « L'action n'a pas abouti. Réessayez. » (above « Enregistrer », the fields keep their values, nothing saved); a failed calculation is the existing « Impossible de calculer ce vaisseau. » + « Réessayer ». Connection lost: « Connexion perdue. » of the table below, the steppers and the field are locked with the rest of the choices, the figures already shown (Maintenance, Installation, Refonte) stay readable. Refusal: as the table below — a reader sees plain text and no control; a GM outside Player mode who is **not** the author may write both fields like any other of the design (the matrix line « all the universe's designs; create, edit »). Long content: a line of 99 refitted reads « 99 » on one line, a refit of seven figures (« 12 345 678 cr, 99 composants ») wraps with its figure whole, « Maintenance : 0 » with ten installations reads « 10 mods entretenus, Maintenance 0 ». 390 px: the stepper and its label stack on two lines, a result row wraps and its figure does not.
- *Criteria.* Given a modification of 20 000 cr, then « Installation : 4 jours d'équipage, 1 jour avec chantier » (`cadence_chantier` 25 000). Given Repair 1 and « Modificateurs Int + Con » 0, then « Maintenance : 3 » (in the repair block); four installations not refitted raise the watch alert « 4 mods entretenus, Maintenance 3 », and refitting two of them removes the alert. Given three refitted installations with Repair 1, then « Plus de mods intégrés que 2 × Réparation » shows and saving stays permitted. Given a pretech mod per hull class (2 components) on a hull of class 2 (rank 2), two installations read « Composants prétech : 8 ». Given a modification of 5 000 cr with `cadence_chantier` 25 000, then « Installation : 1 jour d'équipage, 1 jour avec chantier » (singular). Given a modification line, then the « Refonte » row appears only once one installation is refitted. Given Roxane on Léa's design with « Intégrées à la coque » 2 of 3 and « Modificateurs Int + Con » 0, then she reads « Intégrées à la coque : 2 sur 3 » and « Modificateurs Int + Con : 0 », with no stepper nor field; with 0 refitted the first reads nothing. Given a design saved before the slice, then it opens with « Modificateurs Int + Con » 0, no refit anywhere and no « Refonte » row. Given a single installation not refitted with Maintenance 0, then the alert reads « 1 mod entretenu, Maintenance 0 ». Given a modification of 10 000 cr with 3 fixed components and Repair 1, two installations refitted, then « Refonte : 100 000 cr, 12 composants ». Given a GM who is not the author, outside Player mode, then he sets « Intégrées à la coque » and saves. Given a change of « Intégrées à la coque », then « Calcul… » shows by the results while the fields and last figures stay. Given a design with no modification, then no « Installation », « Refonte » nor « Composants prétech » row and no refit field show. Given a line of 99 refitted, then « 99 » reads on one line, and « 12 345 678 cr, 99 composants » wraps with its figure whole. Given a failed save, then « L'action n'a pas abouti. Réessayez. » shows above « Enregistrer » and every field keeps its value; given the connection lost, then « Connexion perdue. » shows, the steppers are locked and the figures stay.

*States added by the masses (E-22).* Long content: a free mass like « −12,5 » and a line of 99 × 0,5 (« 49,5 ») stay on one line in the results block and in an alert (the alert wraps, the figure does not); lists keep their one-column phone layout. Error, empty, loading, connection lost, refusal: unchanged (a mass is displayed, never typed on this screen).

- Given the trial catalogue and a design that takes the element of mass 0,5 three times, then the free mass of E-22 reads « coque − 1,5 » exactly (a hull of mass 7 gives « 5,5 »), with no block or value of mass used added; a free mass that is a whole number reads « 7 », without comma.
- Given a design whose mass exceeds the hull by half a unit, then the alert reads « Masse insuffisante : −0,5 » and saving is refused; given a free mass of exactly 0, then there is no alert.
- Given the choice list of the engines, then the trial element reads « Coupleur d'essai · masse 0,5 ».

**Content**: the **list** of readable designs (name, hull, class, price, alerts) and a design's **workshop**: on the
left, choices by nature (hull, drive, fittings, defenses, weapons, modifications) taken from the system
catalogue supplemented by the universe's (a local element is marked « Univers »); on the right, results
(price, HP, AC, free power and mass, shipyard, the yearly « Entretien » — not the engineer's « Maintenance », which is read in the repair block) and **alerts** (« Bloquante » / « À surveiller »),
« Enregistrer », « Recalculer » when the design is « calculée avec d'anciens réglages »; GM: « Générer les fiches de règles… » (creates missing rule sheets, one per nature, and the examples sheet; updates the others, managed sections). On E-9, the managed
section shows its banner and an « Ouvrir dans l'outil » link styled as a button (`kanevas-outils-sections-gerees`).

| State | Text |
|---|---|
| empty | list: « Aucune conception. » (GM: « Créez une fiche de vaisseau, puis ouvrez-la ici. »); catalogue without elements: « Le catalogue du système est vide. Importez-en un (Outils). » |
| loading | « Chargement du concepteur… » |
| error | « Impossible de calculer ce vaisseau. » + « Réessayer » (never a partial result) |
| offline | choices locked, « Connexion perdue. » |
| refusal | unreadable design: « Page introuvable. »; non-author: read only, « Enregistrer » and « Annuler » absent (there is no « Modifier » button) |
| long content | 40 fittings: list filterable by nature; design with 30 alerts: blocking first |
| conflict | « Cette conception a changé depuis que vous l'avez ouverte. » + « Recharger » |
| stale | « Calculée avec d'anciens réglages. » + « Recalculer » (nothing recalculated without the action) |
| removed element | « Bloquante » alert « Élément retiré de cet univers » on the choice row; « Enregistrer » refused until replaced; section text does not change (B-62, Monsieur's decision of 2026-10-17) |

Criteria:
- Given Léa, author of « Caractéristiques » on « Vent d'Orak », when she adds a weapon exceeding power,
  a blocking « Puissance insuffisante » alert appears and « Enregistrer » is refused with the reason.
- Given Léa on sheet E-9, « Caractéristiques » shows « Générée par le concepteur de vaisseaux » and no editor.
- Given Antor changing jump range in a universe setting, Léa's design shows « Calculée avec d'anciens
  réglages » and its text has not changed until someone recalculates.
- Given the designer disabled, the sheet shows « Caractéristiques » as text with « Outil désactivé ».
- Given Teo, without a role in the universe, when he forces a design's address, « Page introuvable. ».

**What `kanevas-concepteur-vaisseaux-cibles` builds (B-89, B-94; `ARCHITECTURE.md` H-8, H-10 (2) to (4), H-cibles-1).** No new component and no new control: a « Visée » row is the existing `Champ` in its `liste` form (the select of « Élément visé » today, `Effets.tsx`), repeated once per installation; the alerts and the grey lines are the workshop's.

- **Rows.** Under the quantity of a line whose element has `montages_specialises`, `surcharge_cumulable` or `surdimensionne`, one row per installation, labelled « Visée 1 », « Visée 2 »… (« Visée » alone for a single installation), each a choice « Choisir un élément » then the elements already on the design grouped « Arme » / « Aménagement » (weapons only for the overcharge). Raising the quantity adds an empty row, lowering it removes the last rows with their choice; the stepper and the rows move together and nothing is saved before « Enregistrer ». A design with 99 installations shows 99 rows in a column that scrolls with the page (the line does not truncate them). `soutes_doublees` keeps its single « Élément visé » select unchanged; `magasins_doubles` and `moteur_niveau` show no row.
- **Alerts of the rows** (existing blocking and watch styles, at most one alert of each kind per line, shown under the line's rows and tied to them by `aria-describedby`): blocking « Choisissez l'élément visé » for a line of one installation and « Choisissez l'élément visé (1 installation sur 3) » for a line of several (`cible_invalide`, the count of installations without a target, « 2 installations sur 3 » in the plural), blocking « Cet élément est déjà visé par un montage spécialisé » (`cible_deja_visee`, once per line, even when 99 rows aim at the same element, and on the line that comes second when two lines aim at it; the server decides, the browser marks no row), watch « Cet effet n'a rien à modifier sur cette conception » (`effet_sans_objet`, under the line, saving allowed).
- **Empty and impossible.** With no weapon, the rows of a mounting or an overload read the muted line « Aucune arme à viser dans cette conception. » and the blocking alert shows; with neither weapon nor fitting, the oversized mounting reads « Aucune arme ni aucun aménagement à viser dans cette conception. ». A target removed from the design after being chosen leaves its row empty with the blocking alert (the choice is never kept silently).
- **Results and section.** The halved or overcharged target shows its delta where the earlier slices show it (the muted `ajuste` line of the target); the sheet's section prints `(→ Laser ×2 · Canon)` after the line (`×n` only when n > 1), `(→ Laser)` for one installation; the browser formats and computes nothing (V-5).
- **Reader (Roxane, the player of P-19 who reads Léa's design « Étoile du soir » and cannot write; a GM in player mode too).** The rows read as plain text « Visée : Laser », one per installation, no choice, no « Enregistrer »; a row never chosen reads « Visée : — » like a removed target; offline, nothing changes for her (the banner shows, no row to lock); the muted « Aucune arme à viser… » line (a line for who chooses) is not shown to a reader, the blocking alert of the line stays (alerts are part of the results everybody reads); a target removed from the design reads « Visée : — ».
- **A design saved before the slice (B-94).** Opens with the single stored target on one row per installation; totals unchanged; nothing saved until the user saves; saved unchanged, it writes `cibles`. No alert comes from the reading itself, except the blocking « Choisissez l'élément visé » of a line that had no target: the line of specialised mountings of the earlier slices was limited to one installation (`limiteUne`), so it opens as one row; an overcharge line of several installations opens as several rows on the same weapon, which an overcharge accepts.
- **Two labels, two gestures.** « Visée » (a row per installation, the target of each) and « Élément visé » (the single select of `soutes_doublees`) stay apart: a cargo doubling is one gesture on one fitting whatever its quantity (B-83), and a mounting or an overcharge is one gesture per installation (B-89); the label tells which one the line is.
- **Guardian's verdict (reported).** Every element exists: the row is `Champ` in its list form (`ui/composants.tsx`, today's « Élément visé » of `Effets.tsx`, `.vx-vise`), the alerts are `.vx-alerte.bloquante` / `.surveiller`, the muted line is the workshop's, the delta is `ligneAjuste`, the reader line is `.vx-lu`, the stepper is `.vx-stepper`. Three variants are inscribed in `docs/charte.md` § 4 (Field): the numbered label, the alert placed under its row, the shared muted line; each alert is tied to its select by `aria-describedby`. No mock-up is drawn for the rows (the epic leaves `e22-concepteur-vaisseaux.html` as it is).
- *States.* Loading: while « Calcul… » shows, the rows keep their choices and the results keep their last figures. Empty: the muted lines above. Error: a failed save reads « L'action n'a pas abouti. Réessayez. » above the results, a failed calculation keeps the last results; in both the rows keep their choices, nothing is lost. Connection lost (« Connexion perdue »): the rows are locked with the rest of the choices, the stored targets stay. Refusal: « Enregistrer » is refused while a blocking alert of the rows stands, and a reader sees no choice at all. A catalogue element with a very long name wraps inside the row and the choice list keeps its one-column phone layout (390 px).
- *Criteria.* Given the trial catalogue with a laser (power 3, mass 3) and a cannon (power 5, mass 5), three installations of specialised mountings cannot all be saved: a second installation on the laser reads « Cet élément est déjà visé par un montage spécialisé » and saving is refused; two installations, one per weapon, read « → Laser · Canon », the power used drops by 2 and 3 and the mass used by 2 and 3. Given an overload (+50 %) aimed twice at a weapon of power 4, then the power used rises by 4 and the section reads « → Lance ×2 ». Given a class-2 weapon on a class-1 hull, the blocking « Classe de coque inadaptée » shows, and an oversized-mounting installation aimed at it lifts it; with the installation aimed at a weapon the hull accepts, « Cet effet n'a rien à modifier sur cette conception » shows and saving stays allowed. Given a design stored with one `vise` on a line of one overload, then it opens with one row holding that weapon and the same totals. Given Roxane reading Léa's « Étoile du soir » with that line, then she reads « Visée : Lance », no choice, no « Enregistrer ». Given no weapon on the design, then Léa sees the muted line « Aucune arme à viser dans cette conception. » and the blocking alert, Roxane only the alert. Given a chosen target removed from the design, then its row is empty and the alert shows, and « Enregistrer » is refused. Given a line of three installations lowered to two, then the last row disappears with its choice, and raised again it comes back empty. Given three installations with one target chosen, then the line reads « Choisissez l'élément visé (2 installations sur 3) ». Given the connection lost, then Léa's rows are locked. Given 99 installations of specialised mountings aimed at the same weapon, then one alert « Cet élément est déjà visé par un montage spécialisé » shows once, not 98 times.

**What `kanevas-outils-format-vaisseaux-fiches` builds of E-22** (B-82: the rules a catalogue says about hulls and elements). Mockup: the last frame of `docs/maquettes/e22-concepteur-vaisseaux.html` (the document wins). Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-format-vaisseaux-fiches` » (F-1 to F-8). Format: web, desktop and phone/tablet (390 px is the proof width). **Every addition below appears only when the catalogue states the value**: a catalogue that says nothing renders exactly as before, no empty slot, no « — » placeholder in a choice row.

- *Crew.* A block « Équipage » between the hull and the first nature, **present when the chosen hull states a minimum or a maximum, or when the design already carries a crew**: a number stepper (integer, 0 to 100 000, `−` / `+` and a typed value, 44 px targets at 390 px) prefilled with the hull's minimum for a new design; changing the hull while the field is untouched refills it with the new hull's minimum, and a field the user has touched is kept. The number is saved with the design. Its bounds are written under it in the muted style: « 6 à 20 » (« 6 au moins » / « 20 au plus » when one only). Read-only for a reader who cannot write (the figure shown, no stepper). Design-system verdict (guardian): the one new component is this stepper, a numeric `Champ` (34 px, 44 px at 390 px) between two `−` / `+` icon buttons (Lucide `minus`, `plus`, 14 px, `--texte-3`), digits `tabular-nums`, bounds in 12 px `--texte-3`, disabled at 45 % opacity, no new token; it is a `role="group"` named « Équipage », the field an `input type="number"` with `aria-describedby` on the bounds line, ↑ / ↓ step by 1, and a typed value out of 0–100 000 (or not a whole number) is refused without losing what was typed: the field is marked invalid and the line « Équipage : un nombre entier de 0 à 100 000. » replaces the bounds line until the value is valid. **Empty cases**: no hull chosen, the block is absent (unless the design already carries a crew) and no element shows the « Classe » mark; a hull that states no bound, with a crew already on the design, shows the stepper without a bounds line and raises no crew alert; the block never shows an empty bounds line. The crew of an example is a catalogue value read by the API only: it has no screen. It is local to `frontend/src/outils/swn/vaisseaux/` (beside `.vx-stepper`, whose 99 ceiling differs); the « Classe » mark is the existing neutral `Pastille`, the captions and the `condition` line the existing `.vx-sous`.
- *Results.* The block gains the rows « Vitesse », « Armure » and « Équipage » (after « Portée de saut »), each only when the result states it.
- *Choice rows.* The caption of a hull adds « vitesse 3 · armure 5 · équipage 6 à 20 »; of an engine, fitting or defence « classe 2 à 3 » (« classe 3 au moins », « classe 2 au plus », « classe 2 seulement »), its `condition` as a second muted line (plain text, wraps) and, for a defence, « vitesse +1 »; of a weapon « dégâts 1d8 · PA 3 · qualités : Bruyant · NT 3 » (each part only when stated). An element whose class range excludes the **chosen hull** shows a « Classe » mark beside its name (the same mark as « Univers », a neutral badge, never a colour alone) and stays selectable: choosing it raises the blocking alert. The same mark shows on an already chosen line carrying a `classe_inadaptee` alert (after the hull changes).
- *Alerts.* The texts are exactly « « Hangar d'essai » : classe de coque 3 au moins. », « … classe de coque 3 au plus. », « … classe de coque 2 seulement. » (blocking), « Équipage insuffisant : 4 sur 6 au moins. » and « Équipage excessif : 21 sur 20 au plus. » (watch). The three new codes of F-3 appear in the existing alerts list, with the existing blocking / watch presentation; `classe_inadaptee` carries the row (`ligne`) like the other per-line alerts, and « Enregistrer » is refused while it stands. `equipage_insuffisant` / `equipage_excessif` do not block the save.
- *States.* Loading, error, offline, refusal, conflict, stale, removed element: unchanged. Offline: the crew stepper is disabled with the other controls. **Long content**: a condition of 200 characters wraps inside the row on its own lines, a damage text of 40 characters wraps without widening the column (390 px), 40 fittings and a filter behave as before. A stored result of before the slice shows no new row (nothing to compute in the browser).
- *Rule sheets and E-9.* The sheets generated by « Générer les fiches de règles… » print the new columns **only when one row of the table states the value**, after the existing columns, a row that does not state it printing « — »: hulls « Vitesse », « Armure », « Équipage min », « Équipage max »; engines, fittings, defences « Classe min », « Classe max », « Condition » (defences also « Bonus de vitesse »); weapons « Dégâts », « Perforation », « Qualités », « Niveau tech. »; E-9's « Caractéristiques » prints the rows « Vitesse », « Armure », « Équipage » after « Portée de saut », each only when the result states it. E-20's « Voir les éléments » summary is unchanged (not in this slice).

*Criteria (the slice's, in the plan).* Given a hull that states speed 3, armour 5 and crew 6 to 20, a defence with a speed bonus of 1 and a design on it, when Léa opens the workshop, then the results read « Vitesse 4 » and « Armure 5 » and the crew field reads « 6 »; at 5 an « Équipage insuffisant : 5 sur 6 au moins. » watch alert appears and « Enregistrer » stays available; at 21 « Équipage excessif : 21 sur 20 au plus. »; at 6 and at 20 no crew alert. Given a fitting of minimum class 3 on a class-2 hull, then a blocking alert names the fitting and saving is refused; on a class-3 hull it passes; the fitting shows the « Classe » mark while the class-2 hull is chosen. Given the trial catalogue (which states none of this), then the workshop, E-9 and the rule sheets are unchanged. At 390 px the crew block is one column above the first nature and the results stay above the choices. Given Roxane, who reads Léa's design and cannot write, then the crew figure is shown with no stepper. Given the connection lost, then the stepper is disabled with the other controls. Given a typed crew of 100 001, then the field is marked invalid, the line « Équipage : un nombre entier de 0 à 100 000. » shows and the typed value stays. Given a condition of 200 characters at 390 px, then it wraps on the row's second line without horizontal scroll. Given a design on a hull that states no crew bound and no crew, then no crew block and no crew row appear. Given the rule sheets of a catalogue whose hulls state speed, armour and crew, then the hull table gains the columns « Vitesse », « Armure », « Équipage min », « Équipage max », and a catalogue stating none prints the tables as before.

**What `kanevas-outils-format-vaisseaux-effets` builds of E-22** (B-83: modifications at a percentage of the hull, their effects in play, the system engine). Mockup: the last frame of `docs/maquettes/e22-concepteur-vaisseaux.html` (the document wins). Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-format-vaisseaux-effets` » (X-1 to X-8). Format: web, desktop and phone/tablet (390 px is the proof width). **Every addition appears only when the catalogue or the chosen elements state it**: a catalogue that says nothing renders exactly as before.

- *Repair skill.* A block « Compétence de réparation » below the crew block (or below the hull when there is none), **present when a chosen element asks for a skill (`reparation_min`) or the design already carries a skill above 0**: the same numeric stepper as « Équipage » (0 to 20), prefilled with 0, saved with the design, read-only for a reader who cannot write. A typed value out of 0–20 marks the field invalid with « Compétence de réparation : un nombre entier de 0 à 20. ».
- *Choice rows.* A modification's caption adds « 10 % de la coque », its effect in words (« armure +2 », « vitesse −1 », « soutes doublées », « magasins doublés », « réparation 2 au moins », « puissance → masse, jusqu'à 5 points ») and, when it has a percentage, « Ligne : 30 000 cr » on a second muted line. A fitting with a system engine reads « moteur système · rend puissance 4 et masse 2 » for the chosen hull's class (nothing when no hull), a fitting with a cargo « soutes 10 ».
- *Points exchanged.* Under a chosen line whose modification exchanges points: the label « Points échangés », the same stepper (0 to the modification's maximum, `−` disabled at 0 and `+` at the maximum, a typed value out of range refused with « Points échangés : un nombre entier de 0 à 5. », what was typed kept), and the muted line of the consequence « 3 points : −3 puissance, +1,5 masse » (written from the line's `echange` deltas in the server's result; no figure is computed in the browser).
- *Target element (superseded for `magasins_doubles` and, by the « Visée » rows, for the targeted effects; only `soutes_doublées` keeps it — see « The complete designer » above).* Under a chosen line with a doubling: the label « Élément visé » and a **select** listing the design's lines eligible for that effect, filtered on fields the server sends, validity staying the server's alert (fittings stating a cargo for « soutes doublées », weapons for « magasins doublés »), by name, with the placeholder « Choisir un élément » while none is chosen; with no eligible line, the select is replaced by the muted line « Aucun élément à viser dans cette conception. » and the blocking alert shows. Removing the targeted line leaves the select empty and raises the alert (no silent retarget).
- *Results.* The block gains the row « Soutes » (after « Équipage »), only when the result states it; « Vitesse » and « Armure » include the effects.
- *Alerts.* Texts exactly as X-5: « Un seul moteur système par vaisseau. », « « Cale d'essai » : choisissez l'élément visé. » (and its two variants), blocking; « « Blindage d'essai » : réparation 2 au moins (1 choisie). », watch, not blocking the save.
- *Import refusals.* The catalogue import dialog (E-20) and the import report name the field as for `masse`: « Modification « … », champ `effet` : effet inconnu. », « … champ `points_max` : nombre entier requis (échange de points). », « … champ `cout_pct` : nombre entier de 1 à 1 000 attendu. ». A refused entry is never stored, so the workshop never meets an unknown effect nor a missing maximum: there is no workshop state for them.
- *Roles and states.* A reader who cannot write (another reader; a GM in Player mode on a design he does not author; Roxane) sees **no stepper and no select — absent, not disabled** — and reads text: « Points échangés : 3 » with its consequence line, « Élément visé : Soute d'essai » (« Élément visé : aucun » when none is chosen), « Compétence de réparation : 1 »; the server refuses a forced write. **Many**: several lines exchanging points or aiming at an element each carry their own block, in the order of the lines; the target select scrolls past 12 options, without a filter. Unchanged: loading, error, offline (steppers and selects disabled with the other controls), refusal, conflict, stale, removed element: unchanged. **Long content**: a 200-character condition and an effect caption wrap inside the row; at 390 px the steppers and the select are on their own line, 44 px targets, no horizontal scroll. A stored result of before the slice shows no new row.

**What `kanevas-outils-format-vaisseaux-ecarts` changes of E-22** (B-85, `ARCHITECTURE.md` Y-1 to Y-6): **captions only — no new control, no new screen state, so no new mockup frame** (the frames of the effects slice are the reference; the document wins). A catalogue that states none of it renders exactly as before. *Refused (relecture UX, mandate decision):* giving these captions their own Given/When/Then here — the criteria of the slice stay in the plan, as in every sibling slice of the workshop; and printing « + » on a positive speed bonus in the rule sheets (E-9) to match the signed caption of E-22 — the caption shows the designer's signed bonus, the sheets keep the identity of a catalogue without gaps (Y-5). Phone/tablet: the longer captions wrap inside the row, as the effect captions do (390 px is the proof width).

- *Defence row.* The speed bonus caption reads « vitesse −2 » / « vitesse +2 » (the sign is written for a non-zero bonus, U+2212 for the minus; a bonus of 0 reads « vitesse 0 »).
- *Modification row.* A modification asking a repair skill adds « réparation 2 au moins » to its caption, **after** its effect (« armure +2 · réparation 2 au moins »); an effect `reparation_min` alone reads as before. The repair-skill block (« Compétence de réparation ») is present when a chosen element asks for a skill **by either way**.
- *Fitting row.* A cargo per class reads « soutes 20 » for the chosen hull's class (nothing when no hull is chosen, as for the system engine's gift); a system engine with a reduction reads « moteur système · rend puissance 3 et masse 1,5 · coût −10 % », and the muted second line « Ligne : 36 000 cr » appears for it as for a percentage line (the server's `cout` of the line). The « Élément visé » select lists fittings stating a cargo by either field.
- *Import refusals (E-20).* Same presentation, new texts: « … champ `soute_par_classe` : quatre nombres entiers de 0 à 1 000 000 attendus (classes 1 à 4). », « … champ `reduction_cout_pct` : nombre entier de 1 à 100 attendu. », « … champ `reduction_cout_pct` : réduction du coût réservée au moteur système. », « … champ `reparation_min` : nombre entier de 1 à 20 attendu. », « … champ `reparation_min` : déjà dit par l'effet. », « … champ `bonus_vitesse` : nombre entier de −9 à 9 attendu. ».
- *Rule sheets (E-9).* The sheets of R-3 gain the columns of Y-5, only when a row states them; a negative speed bonus reads « −2 » (U+2212), a positive one as before, without « + ».
- *Roles and states*: unchanged (a reader who cannot write reads the same captions; loading, error, offline, refusal, conflict, stale, removed element, long content: unchanged).

*Design-system verdict (guardian): everything exists, nothing new.* The repair skill and the points are the crew stepper of the fiches slice with its bounds as a parameter (still local to `frontend/src/outils/swn/vaisseaux/`; the invalid-value line carries the field's own name); the consequence line replaces the bounds line, muted like it; « Élément visé » is `Champ` with `liste` (native `<select>`, `htmlFor`, `aria-invalid` when the blocking alert shows; the mockup's inline select is not the render reference); captions use the muted line of the crew captions; the « Soutes » row and the alerts are the existing results row and alert presentations. No token.

*Criteria (the slice's, in the plan).* Given a hull of cost 300 000 and a modification at 10 % with armour +2, when Léa chooses it, then « Ligne : 30 000 cr » shows, the price and the upkeep do not move (a modification's cost stays on its own line, § 13.1 of `vaisseaux-regles.md`; it feeds the install days and the refit cost only) and « Armure » reads 7. Given a points exchange with a maximum of 5, then the stepper stops at 5, 6 typed is refused and the consequence line follows the number. Given a doubled-cargo modification with no target, then the blocking alert shows and saving is refused; with the fitting chosen as target, « Soutes » doubles. Given a repair skill of 1 against a minimum of 2, then the watch alert shows and « Enregistrer » stays available; at 2 it goes. Given a second system engine, then « Un seul moteur système par vaisseau. ». Given the trial catalogue (which states none of this), then the workshop, E-9 and the rule sheets are unchanged. At 390 px the new controls are one column, 44 px high. Given Roxane, or Antor in Player mode, who reads Léa's design, then points, target and skill are text only, with the labels above and no control in the page. Given a catalogue file whose modification names an unknown effect, then the import report says « champ `effet` : effet inconnu » for it and applies the rest.

**What `kanevas-outils-format-vaisseaux-suite` changes of E-22** (B-86, `ARCHITECTURE.md` Z-1 to Z-7): **captions and one display filter only — no new control, no new screen state, so no new mockup frame** (the frames of the effects slice are the reference; the document wins; the criteria of the slice stay in the plan, as in the sibling slices). A catalogue that states none of it renders exactly as before. Phone/tablet: the longer captions wrap inside the row (390 px is the proof width).

- *Fitting row.* A system engine whose reduction is on the hull reads « moteur système · rend puissance 3 et masse 1,5 · coût −10 % de la coque », with « Ligne : 10 000 cr » on the second muted line (the server's `cout`); on the fitting's own cost it reads as before.
- *Modification row.* After the existing wording: « soutes −10 % de masse » (`soutes_optimisees`), « armure +2 » (`armure_par_classe`, the value of the chosen hull's class; nothing before a hull is chosen, as the system engine's gift), « emports −1 » or « emports +1 » (`montage_specialise`), « puissance de l'arme +50 % » (`surcharge_arme`); a rounded exchange adds « arrondi par installation ». The consequence line of the points stepper reads the server's `echange`: « 3 points : −3 puissance, +1 masse ».
- *Target element.* The « Élément visé » select also serves the three targeted effects: fittings stating a cargo for « soutes −10 % de masse », weapons for the mounting and the overload — a display filter on fields the server sends, validity staying the server's alert. Under a targeted line the muted line of the consequence reads the server's `ajuste` (« masse −1 », « emports −1 », « puissance +5 »).
- *Points.* A rounded exchange may be taken several times: the points stepper keeps its bounds (0 to the modification's maximum, per installation).
- *Import refusals (E-20).* Same presentation, new texts: « … champ `effet_pct` : nombre entier de 1 à 100 attendu. » (and « … de 1 à 1 000 … » for the overload), « … champ `armure_par_classe` : quatre nombres entiers de 0 à 9 attendus (classes 1 à 4). », « … champ `echange_arrondi` : « installation » attendu. », « … champ `reduction_base` : « coque » ou « amenagement » attendu. », « … champ `reduction_base` : base réservée à la réduction du coût. »; the targeted effects reuse « limite 1 attendue »; three more cases: a parameter on another effect reads « … champ `<paramètre>` : paramètre réservé à son effet. », an effect without its parameter « … champ `<paramètre>` : paramètre requis par l'effet. », and a mounting's `valeur` of 0 or beyond ±9 « … champ `valeur` : nombre entier de −9 à 9, sauf 0, attendu. » (the server writes them; the browser prints them).
- *Rule sheets (E-9).* The sheets of R-3 gain the columns of Z-7, only when a row states them.
- *States (the criteria of the plan test them).* Error: a targeted modification of this slice with no target, or whose target is not one of the design's lines or cannot be aimed at, raises the blocking alert of the effects slice with its three texts (« « Montage d'essai » : choisissez l'élément visé. », « … : l'élément visé n'est pas dans cette conception. », « … : cet élément ne peut pas être visé. »), the modification's name in the quotes. Empty: while the target is not chosen, the muted line under a targeted row reads nothing (no `ajuste` key, no placeholder). Extreme: a reduction larger than the line's cost reads « Ligne : 0 cr » (the excess is lost, never carried over) and the caption keeps saying « coût −10 % de la coque »; percentages round half up and the rounded exchange rounds its mass **down** per installation, both as the server computes them (« 3 points : −3 puissance, +1 masse »), the browser only prints; a mounting that cannot lower the emports further, or an armour of 0 for the hull's class, reads no `ajuste` line and no « armure » caption (the server's `ajuste` is the signed change actually applied); the overload's bound reads « 1 000 % » with the app's usual thousands separator; when a design has no fitting stating a cargo (or no weapon), the « Élément visé » list is empty and the blocking alert « choisissez l'élément visé » stays. Read-only (Roxane, Antor in Player mode): the same captions, the muted `ajuste` line and « arrondi par installation » are text, with no control. Loading, offline, conflict, stale and removed element: unchanged (no new control).
- *Wording.* « emports » is the word of the captions and of the effect's label « Montage spécialisé » (the label names the effect, the caption the figure it changes), as « Emport » in the mockup's columns; the results block's « hardpoints » is the same quantity (the document wins, and the caption of this slice says « emports »).

*Design-system verdict (guardian): everything exists, nothing new.* No component, no token and no mockup is added; the select and the stepper are those of the effects slice.

**What `kanevas-outils-format-vaisseaux-regles-livre` changes of E-22** (B-87, `ARCHITECTURE.md` W-1 to W-7): **captions and the same display filter only — no new control, no new state (the one new case of an existing block is the repair skill below), no mockup frame**; it replaces the captions of the four effects of the previous slice. A catalogue that employs none renders as before.

- *Modification row.* « soutes −10 % de masse libre, fret ×2 » (`soutes_optimisees_livre`), « armure +2 et réparation, −1 puissance, −1 masse » (`blindage_renforce`, the value stated; the result block reads the sum with the repair skill she entered; the point of power and of mass is the effect's cost, AD-blindage-1), « puissance et masse de l'arme visée ÷ 2 » (`montages_specialises`), « puissance de l'arme +50 % par installation » (`surcharge_cumulable`).
- *Target element (superseded by the « Visée » rows of « The complete designer », H-8: one target per installation, none stated by the catalogue).* For the four new effects, the « Élément visé » select serves the mounting and the overload (weapons) only; the two doublings of B-83 (« soutes doublées », « magasins doublés ») keep their select, their eligible lines, their empty state (« Aucun élément à viser dans cette conception. ») and the blocking alert. With no weapon in the design, the select of a mounting or an overload reads that same muted line and the same alert shows.
- *Consequence line.* Under the targeted rows and the two untargeted ones, the muted line reads the server's `ajuste`, signed as the server sends it: mounting « masse +1, puissance +5 » (a laser of power 10, mass 1), overload « puissance +10 » (two installations at 50 % on that laser), reinforced armour « masse +1, puissance +1, armure +5 » (value 2 and repair skill 3; the point of power and of mass are always there), optimised holds « masse −2 » (a free mass of 20); a free mass of 0 or below reads no `ajuste` line. A reinforced armour of value 0 reads « armure +0 et réparation, −1 puissance, −1 masse » and its `ajuste` line reads « masse +1, puissance +1 » plus the armour once the repair skill entered is above 0.
- *Repair skill.* The block « Compétence de réparation » is also present as soon as a chosen element is a reinforced armour (`blindage_renforce`), prefilled with 0, same stepper, same read-only text for a reader who cannot write.
- *Wording.* **Supersedes** the previous slice's captions of the four old effects (« soutes −10 % de masse », « armure +2 » by class, « emports ±1 », « puissance de l'arme +50 % » and « arrondi par installation » as it stood) and its « Wording » note on « emports »: only the captions of this paragraph are read; the mounting no longer says « emports ».
- *Roles and states.* Unchanged: loading, error, offline, refusal, conflict, stale, removed element, read-only (the same captions as text, no control). **Long content**: the longest captions (« soutes −10 % de masse libre, fret ×2 », « puissance de l'arme +50 % par installation ») wrap inside the row, no horizontal scroll at 390 px.
- *Import refusals (E-20).* The old codes read « effet inconnu : <code> »; new texts: « … champ `valeur` : nombre entier de 0 à 9 attendu. », « … champ `effet_pct` : paramètre réservé à son effet »; « … champ `puissance` » or « … champ `masse` : paramètre réservé à son effet » on a reinforced armour row that carries a value other than 0 (AD-blindage-1); « … champ `limite` : limite 1 attendue » for the three effects other than the overload (optimised holds, reinforced armour, mounting), none for the overload. Also: « … champ `limite` : nombre entier de 1 ou plus attendu. » (overload). **Withdrawn by `kanevas-concepteur-vaisseaux` (H-8):** « … champ `vise` : élément visé exigé » (mounting, overload) and « … champ `vise` : paramètre réservé à son effet. » (a catalogue never states a target: `vise` is tolerated and ignored, never refused), and « … champ `limite` : limite 1 attendue » for the mounting (`montages_specialises` is repeatable: no limit imposed).
- *Rule sheets (E-9).* The sheets state each rule in words (W-6), with no figure of a real game.

## What `kanevas-outils-retrait` builds (E-20 deletion dialog)

Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-retrait` » (D-1 to D-8). Mockup: `docs/maquettes/e20-suppression.html` (states `#etat-univers`, `#etat-systeme`, `#etat-galaxie`, `#etat-vide`, `#etat-changement`, `#etat-refus`); where it and this text differ, this text wins. Format: desktop and phone — below 760 px the dialog is a full-height sheet and its buttons are 44 px high, stacked, the destructive one last. Disabling needs no screen of its own: it is the toggle of the card (`kanevas-outils-cadre`), and the banner of a managed section is E-9's (`kanevas-outils-sections-gerees`).

### « Supprimer les données de l'outil… » (structuring screen: a dialog from the card's foot)

- **Where and who**: at the foot of each tool card that declares data, on the universe tab (E-14) and on the system tab (E-15), always apart from the toggle, in the destructive style, with the line « Désactiver garde tout ; supprimer efface. » above it. *Universe tab*: any GM of the universe, outside Player mode, even when the tool is disabled. *System tab*: only the system's responsible (or any GM when there is none); another GM of an attached universe sees neither the button nor the line (**hidden**, not in the DOM, not a refusal); a Player never sees the tab.
- **A card with nothing to erase** (no `donnees`, no catalogue) shows no button. A card whose data are empty keeps the button active (never dimmed) and opens the empty state below, so that the user learns that there is nothing rather than guessing.
- **Opening** reads the summary (`GET …/suppression`) — never the card's list, which may be stale. While it loads, the dialog shows « Lecture des données de l'outil… » and the confirmation button is absent.
- **Content, universe level** — title « Supprimer les données de « Carte de la galaxie » ? » (the tool's name); the sentence « 14 conceptions, 3 éléments locaux de catalogue seront effacés. » (the lines of the summary, comma-separated, the count first, singular for 1, no line at 0, « et » before the last line when there are three or more); a reassurance line « Les fiches et leur texte sont conservés : leurs sections ne seront plus gérées par l'outil. » shown only when the summary's `sectionsGerees` is above 0; « Cette action est définitive. » ; the buttons « Supprimer les données » (destructive) and « Annuler ». The activation, visibility and settings of the tool are not touched, and the dialog does not say otherwise.
- **Content, system level** — same title and sentence about the system catalogue (« 4 coques, 8 armes du catalogue du système seront effacées. » is written as one sum line: « 12 éléments du catalogue du système seront effacés. »), then, when `encoreUtilise` is not empty, a block « Encore utilisé par : » listing the universes (« Univers voisin ») and, after them, one line for all of them together (« Ensemble : 3 conceptions. » — the designs of the listed universes, counted as a whole), and the sentence « Ces univers perdent les éléments du système : leurs conceptions seront à recalculer. ». The system level never erases an element of a universe, a design or a sheet: the block informs, it does not extend the deletion.
- **Galaxy tool** — the universe level says « Les 4 systèmes, 3 routes et 1 zone de cette galaxie seront effacés. » (the sentence of E-21's « Supprimer la galaxie… », counted the same way); its system level has no data and no button.
- **Frame** (`docs/charte.md` § Dialog): a `trash-2` badge (danger on danger background) before the title, 440 px wide at most, footer « Annuler » (neutral) then « Supprimer les données » (danger) on the desktop; on the phone the buttons are stacked full width, the danger one last.
- **Confirmation**: no typed name (the sentence is read and counted; the typed name is reserved for the universe itself, AD-119). While the deletion runs the button reads « Suppression… » and the dialog cannot be closed. The result replaces the content: « Données supprimées : 14 conceptions, 3 éléments locaux de catalogue. » and « Fermer »; the card refreshes its counts (« aucun catalogue importé », no design in the list).

| State | What the user sees | Text |
|---|---|---|
| empty | the recount is zero everywhere | « Cet outil n'a aucune donnée à supprimer. » + « Fermer »; no destructive button |
| loading | summary being read | « Lecture des données de l'outil… » |
| error | the summary or the deletion does not answer (5xx) | « L'action n'a pas abouti. Rien n'est supprimé. » + « Réessayer » (replays the summary read, then asks again: the lines shown are always those just read) |
| offline | the connection drops | banner « Connexion perdue. », the destructive button disabled; during the deletion: « Connexion perdue pendant la suppression. Rien n'est supprimé à moitié : rouvrez la fenêtre pour voir l'état. » |
| changed meanwhile | the recount differs from the lines read (`contenu_change`) | « Les données ont changé depuis que vous avez ouvert cette fenêtre. » + the new lines + « Recharger » (re-reads; nothing is erased until the user confirms the new lines) |
| refusal | the role was lost meanwhile (no longer GM, no longer responsible, Player mode) | « Vous ne pouvez plus supprimer ces données. » + « Fermer »; the address of a player or non-member: « Page introuvable. » |
| long content | 14 000 conceptions; a universe name of 80 characters in the system block | counts with thin spaces (« 14 000 conceptions »); names wrap, the block scrolls beyond 6 universes with « … et N autres » |

*Criteria.*
- Given « Éneria d'essai » with 2 designs and 2 local catalogue elements (« Lance d'essai » and one more), when Antor opens « Supprimer les données de l'outil… » on « Concepteur de vaisseaux », then he reads « 2 conceptions, 2 éléments locaux de catalogue seront effacés. », and when he confirms he reads « Données supprimées : 2 conceptions, 2 éléments locaux de catalogue. »; the designer list is empty and the two ship sheets are still in « Vaisseaux », their « Caractéristiques » section shown as ordinary text, without banner.
- Given « Univers voisin », which holds one design, when Antor erased « Éneria d'essai »'s data, then that design is intact.
- Given Antor who disabled the designer, when he re-enables it without deleting, then the same 2 designs and the same managed sections are there (counts before and after are equal).
- Given Antor, responsible of « Système d'essai », when he first disables the designer on the system tab and then opens the deletion there, then the dialog adds « Encore utilisé par : » « Univers voisin », which forced the tool « Activé », and not « Éneria d'essai », which follows the system and so now has the tool disabled.
- Given Mira, GM of an attached universe but not responsible, on the system tab, then neither the button nor its line exists in the DOM; on the tab of her own universe she has them.
- Given the galaxy tool of « Éneria d'essai » (4 systems, 3 routes, 1 zone), when Antor opens the deletion, then the dialog reads « Les 4 systèmes, 3 routes et 1 zone de cette galaxie seront effacés. »; once confirmed, the galaxy no longer appears in E-10.
- Given Antor with the dialog open while Mira adds a design, when he confirms, then the dialog reads « Les données ont changé depuis que vous avez ouvert cette fenêtre. » with 3 designs, and nothing was erased.
- Given Léa, Player, who forces the address of the tab or of the summary, then she reads « Page introuvable. ».
- Given Antor in Player mode, when he forces the deletion, then the tab is absent and the call is refused.
- Given the network cut while « Supprimer les données » is pressed, then the dialog reads « Connexion perdue pendant la suppression. Rien n'est supprimé à moitié… » and the rows are all there or all gone.
- Given Antor deleting the universe « Éneria d'essai » (AD-119), then no `swn_*` row of that universe remains and « Univers voisin » is intact.

**What `kanevas-outils-vaisseaux` builds of E-22 and E-9** (the first designer: list, workshop, creation, save, share link, the E-9 component and the assistant's calculation; **not** built here, and leaving no empty slot: the stale banner and « Recalculer », « Générer les fiches de règles… » and the rule and example sheets — `kanevas-outils-vaisseaux-regles`). Mockup: `docs/maquettes/e22-concepteur-vaisseaux.html` (the document wins; its « calculée avec d'anciens réglages » state belongs to the later slice). Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-vaisseaux` » (V-1 to V-12). Format: web, desktop and phone/tablet (390 px is the proof width).

*Entry.* The « Outils » sidebar item « Concepteur de vaisseaux » (declared by the tool, shown only when the tool is enabled and visible to the role) opens the **list** at `/univers/:id/outils/swn/vaisseaux`; a design opens at `…/vaisseaux?fiche=<ficheId>` (the share link: copy button « Copier le lien »; the address is kept in sync, nothing else in it). On E-9 the banner link « Ouvrir dans le concepteur » opens the same address. A sheet or a section the account cannot read gives « Page introuvable. », identical to a missing address.

*List.* One row per readable design: title (link), hull and class, price, a « N bloquante(s) » / « N à surveiller » badge when there are any, the author's name. Empty: « Aucune conception. » (GM: « Créez une fiche de vaisseau, puis ouvrez-la ici. »). The tool without any catalogue element: « Le catalogue du système est vide. Importez-en un (Outils). » (the GM sees the link to E-20; a player sees the sentence only). The GM has « Nouvelle conception » (absent for a player and for a GM in Player mode).

*« Nouvelle conception » (GM).* A dialog: the **sheet** (sheets of type Vaisseau without a design, by title; none: « Aucune fiche de vaisseau sans conception. », the button is disabled), the **hull** (from the catalogue, filterable), the **author** (a member who reads the sheet, or « Personne » : only GMs write; Léa in the seed). « Créer » creates the section « Caractéristiques » (managed, empty of choices but for the hull) and opens the workshop; « Annuler » closes. A refused creation says why in the dialog (`conflit` / `deja_concue`: « Cette fiche a déjà une conception. »).

*Workshop.* From 760 px: choices on the left (hull, drive, fittings, defences, weapons, modifications; a block per nature, a quantity stepper on each chosen line, « Ajouter… » opening the catalogue of that nature, a filter field above the long lists), results on the right in a 320 px column: price, shipyard time labelled « Chantier » (« 28 jours »), upkeep labelled « Entretien » (« 34 250 cr / an »), the labels of the text version (V-6), HP, AC, jump range (« 15 cases », « — » without engine), free power and free mass, hardpoints (« 2 / 3 »), then the alerts, blocking first (red, « Bloquante »), then watch (amber, « À surveiller »), then « Enregistrer » and « Annuler » (back to the last saved state, with a confirmation only when the draft differs). Every change recalculates (V-12); a figure that changes stays on screen until the answer comes (no blink to empty). « Enregistrer » is disabled while a blocking alert shows (the reason is the alert itself, repeated under the button: « Enregistrement refusé : Puissance insuffisante (−2). »), and after a successful save the screen says « Conception enregistrée. » and E-9's « Caractéristiques » shows the new text. Choices: each catalogue line shows its name, its key figures (« puissance 6 · masse 2 »), the origin tag « Univers » for an element of the universe's catalogue (a replaced system element shows « Univers » too) and, for a GM, « Masqué » on a masked one; a masked element is **not offered** to a player, and stays on a design that carries it, shown like any other, without alert. A withdrawn element stays on its line with the red tag « Élément retiré de cet univers » and the line's figures are those of the last save; the alert says what to replace; « Enregistrer » stays disabled until it is replaced or removed (« Changer de coque » / « Retirer » on the line).

*Roles.* **GM** (outside Player mode): everything; writes any design. **Author** (a player with « L'auteur l'écrit »): workshop and « Enregistrer » on her own design; reads the others she may read. **Another reader**: the workshop opens read-only (choices without steppers, no « Enregistrer », no « Annuler »), results and alerts visible, « Copier le lien ». **No role / unreadable**: « Page introuvable. ». A GM in Player mode sees what a player sees (no « Nouvelle conception », no masked elements offered, read-only on a design he does not author).

*States.* The table of E-22 above applies, but for the stale row and for the « Générer… » entries. Additions of this slice: **loading** (list) « Chargement du concepteur… »; **calculating** a small « Calcul… » beside the results title, never a blank; **calculation error** « Impossible de calculer ce vaisseau. » + « Réessayer », the last good result kept dimmed, « Enregistrer » disabled; **save refused by the server** (blocking alert the screen did not know, because the catalogue changed meanwhile) the reason in place and the results refreshed; **offline** the steppers and « Ajouter… » are disabled, « Enregistrer » too, « Connexion perdue. » at the top, nothing of the draft lost; **long content** 40 fittings: filter above the list, 50 shown per page with « Afficher la suite »; a design with 30 alerts: blocking first, the list scrolls inside its panel; **conflict** « Cette conception a changé depuis que vous l'avez ouverte. » + « Recharger » (the draft is replaced after confirmation by « Recharger »; until then it stays on screen).

*E-9.* The section « Caractéristiques » shows the banner « Générée par le concepteur de vaisseaux » and a framed table of the results (the display component, loaded only when the sheet has such a section; fallback: the text version with « Mise en forme indisponible — version texte affichée. »), no editor. Tool disabled: the text version with « Outil désactivé ». Offline: the section as last loaded stays readable, « Connexion perdue. » is the common banner, and « Ouvrir dans le concepteur » stays a plain link (navigation only; the designer then says « Connexion perdue. » and locks its choices). The stale banner of the section is the core's (sections-gerees): it offers « Recalculer » and works through the same write as the designer (V-4).

*Added by the UX review (texts that the tester looks for).* **List**: the row shows title, hull, price and author's name; the badge is « N à surveiller » (a saved design never carries a blocking alert, except a withdrawn element: « N bloquante(s) » then); loading « Chargement du concepteur… »; failure to load « Impossible de charger les conceptions. » + « Réessayer »; offline: the last loaded list stays, « Connexion perdue. » at the top, « Nouvelle conception » disabled; 200 designs: 50 per page with « Afficher la suite », a long title is cut on one line (full in the tooltip); at 390 px one column, the price below the title. **« Nouvelle conception »**: while loading, « Créer » is disabled and the fields show « Chargement… »; a catalogue without hull: « Le catalogue du système n'a aucune coque. » and « Créer » disabled; offline: « Connexion perdue. », « Créer » disabled, the choices kept; any other server failure: « Impossible de créer la conception. » in the dialog, the choices kept. **Workshop**: a freshly created design (hull only) shows the watch alert « Aucun moteur de saut : ce vaisseau ne peut pas voyager. » and the empty block of a nature reads « Aucun choix » with « Ajouter un moteur » / « Ajouter une arme » (per nature); the blocking alerts' help texts under the alert are « Retirez une arme ou changez de moteur. » (power) and « Remplacez-le pour enregistrer. » (withdrawn element); « Résultats enregistrés » heads the saved figures; offline the choices read « Les choix sont verrouillés. » under « Connexion perdue. »; a save that fails on the network keeps the draft and says « Enregistrement impossible : connexion perdue. »; a disabled tool reached by the design's address says « Page introuvable. » (as for the galaxy); « Ouvrir la fiche » in the header leads to the sheet's E-9. **Link**: « Copier le lien » shows for every reader, author included. **List, refusal**: the list shows only the designs the account reads, and says nothing of the others (no count, no placeholder); an account without role in the universe gets « Page introuvable. » for the whole screen. **E-9**: while the component loads, the text version shows; an unreadable design shows the text version without banner. **Phone** (390 px): the list rows and the dialog fields are one column; the read-only workshop has the results above the choices. The results panel is whole in the flow there (not sticky, no inner scroll: figures, alerts, « Enregistrer » and its reason all readable); from 760 px it is the right-hand column, sticky under the frame bars. The E-9 table scrolls sideways inside its frame with edge shadows while columns are hidden. **Assistant (B-69)**: the answer is the text version of V-6 in the thread, and « Introuvable. » for an unreadable design (no event). **Author**: the author is chosen at creation; changing or removing it afterwards is not built in this slice (no new screen).

*Criteria (the slice's, in the plan).* Given « Vent d'Orak » and Léa, when she adds a second « Lance d'essai », « Puissance insuffisante : −2 » appears, « Enregistrer » is disabled and the server also refuses; she removes it, saves: E-9 shows the figures of V-11 (685 000 cr, 28 jours). Given Roxane, « Étoile du soir » opens read-only and « Vent d'Orak » is « Page introuvable. ». Given Antor withdrawing the éclaireur hull from the universe, « Étoile du soir » keeps its text, E-22 says « Élément retiré de cet univers » and refuses to save until the hull is changed. Given Antor masking « Lance d'essai », Léa still sees it on « Vent d'Orak », saves without alert, and does not find it in her choices. At 390 px the catalogue is one column and the results stay above it.

**What `kanevas-outils-vaisseaux-regles` builds of E-22 and E-9** (the stale design and « Recalculer »; « Générer les fiches de règles… »; the rule and example sheets). Mockup: the frames « calculée avec d'anciens réglages », « la liste », « Générer les fiches de règles… » and « les fiches générées » of `docs/maquettes/e22-concepteur-vaisseaux.html` (the document wins). Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-vaisseaux-regles` » (R-1 to R-9). Format: web, desktop and phone/tablet (390 px is the proof width).

*Stale design (workshop).* When the sources a design was calculated with have moved (a setting of the universe or the system, a catalogue import; a mask or a withdrawal alone does not make a design stale), the workshop shows, **above the results**, an amber band (`role="status"`): « Calculée avec d'anciens réglages. » and the second line « Le texte de la fiche n'a pas changé. Enregistrer ou recalculer le met à jour. ». The results column keeps its title « Résultats » and shows the **stored** result (the one the section holds), with no extra label; as soon as the reader edits a choice, the column shows the live calculation (« Calcul… » then the figures). « Recalculer » sits in the band, under the text, as a small button of its natural width for who has the usage `concevoir` and the right to write the section (the GM, the author with « L'auteur l'écrit »), outside Player mode; another reader sees the band and no button. With an unsaved draft, « Recalculer » opens a dialog « Recalculer cette conception ? » — « Vos modifications non enregistrées seront abandonnées. » — « Recalculer » / « Annuler »; without a draft it acts at once. While it runs, the button reads « Recalcul… » and is disabled; success: « Conception recalculée. », the band disappears, E-9's section carries the new text. Nothing else moves: the choices are untouched.

| State | Text |
|---|---|
| stale, reader | band « Calculée avec d'anciens réglages. », no button |
| stale, writer | band + « Recalculer » |
| up to date | no band |
| recalculating | « Recalcul… », button disabled, the stored result stays |
| recalculation refused, element withdrawn | in the band: « Élément retiré de cet univers : Éclaireur. Remplacez-le dans le concepteur. » — nothing moved, the band stays |
| recalculation conflict (the section changed meanwhile) | « Cette conception a changé depuis que vous l'avez ouverte. » + « Recharger » |
| usage lost | « Vous ne pouvez plus recalculer cette conception. », the button removed |
| offline | « Connexion perdue. », « Recalculer » disabled |
| failure | « Impossible de recalculer cette conception. » + « Réessayer », nothing moved |
| tool disabled or invisible | the screen is « Page introuvable. »; on E-9 the section reads « Outil désactivé » |

*List.* A row of a stale design carries the badge « Anciens réglages » beside its alert badge; nothing else changes (no count of stale designs in the header). The GM has, beside « Nouvelle conception », the button « Générer les fiches de règles… » (absent for a player and for a GM in Player mode, absent when the tool is disabled).

*« Générer les fiches de règles… » (GM).* A dialog lists the seven sheets with their state: « Règles — Coques », « Règles — Moteurs », « Règles — Aménagements », « Règles — Défenses », « Règles — Armes », « Règles — Modifications », « Exemples de vaisseaux », each « À créer », « À jour », « À mettre à jour » or « Mise à jour proposée » (a link to the proposal on E-12), with the sheet as a link when it exists. Above the list: « Les fiches montrent le catalogue tel que les joueurs le voient : les éléments masqués n'y figurent pas. » and, when a sheet exists: « Les fiches existantes seront réécrites. ». Buttons « Générer » and « Annuler » (« Générer » is disabled while everything is « À jour » and nothing is stale, with the reason « Les fiches sont à jour. »). While it runs: « Génération… ». Success: « 7 fiches créées. » / « 3 fiches mises à jour, 4 inchangées. » (singular « 1 fiche créée. »), the list refreshed. A catalogue without any element: the sheets are generated all the same, the six nature sheets each saying « Aucun élément dans le catalogue. » and the examples sheet « Aucun exemple. », and the dialog shows « Le catalogue est vide : les fiches seront vides. ». Failure: « Impossible de générer les fiches. » + « Réessayer », nothing created (one transaction). Offline: « Connexion perdue. », « Générer » disabled. A GM who removed a rule sheet's section by hand sees « À créer » for it, with the note « Une nouvelle fiche sera créée ; l'ancienne reste telle quelle. ».

*The sheets (E-9).* Each is an ordinary sheet of type Règle with one managed section; E-9 shows the core's banner with the name « Générée par le concepteur de vaisseaux », no editor, the text version as a table (the Markdown of R-3 rendered; no display component, so the fallback sentence never appears). Stale (a catalogue import, a mask, a setting for the examples): « Calculée avec d'anciens réglages. » and, for the GM, « Proposer un recalcul » or « Voir la proposition » (the core's, `kanevas-outils-sections-gerees`). A reader sees the text and the banner without actions. A player reads them like any sheet; a masked element, a withdrawn one and any example that uses either are absent, with no trace.

*Roles.* **GM** (outside Player mode): « Recalculer » on any design, « Générer… », proposals. **Author** (player): « Recalculer » on her own design when she has « L'auteur l'écrit »; reads the rule sheets. **Another reader**: the band without a button. **No role**: « Page introuvable. ». A GM in Player mode sees what a player sees: no « Générer… », no « Recalculer ».

*Criteria (the slice's, in the plan).* Given Antor changing the jump range, Léa's « Vent d'Orak » shows « Calculée avec d'anciens réglages. » on E-22 and E-9, 685 000 cr and its text unchanged; she confirms « Recalculer » and E-9 shows the new range. Given Antor importing the universe catalogue with a changed weapon, the same state. Given Antor in the dialog, « Générer » creates seven sheets, and « Générer » is then disabled (« Les fiches sont à jour. »); the same generation sent again by the route reports « 7 inchangées ». Given Antor masking « Lance d'essai », E-20 says « Les fiches de règles montrent encore cet élément : acceptez la mise à jour proposée. », « Règles — Armes » proposes its update and Léa still reads the old text until he accepts. At 390 px the band stays above the results and the dialog is one column.

## What `kanevas-outils-catalogue` builds (E-20 catalogue block, E-18 scope)

Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-catalogue` » (K-1 to K-8). Mockups: `docs/maquettes/e20-catalogue.html` (states `#etat-apercu`, `#etat-refus`, `#etat-resultat`, `#etat-elements`, `#etat-elements-systeme`) and `docs/maquettes/e18-portee-outil.html` (`#etat-nouveau-outil`, `#etat-lot-outil`); where a mockup and this text differ, this text wins. Format: desktop and phone — below 760 px the dialog is a full-height sheet, tables become stacked rows, buttons are 44 px targets (B-70). The block appears only on a tool that **declares a catalogue**; the card of a tool without one shows no catalogue line at all (the old mockup's « Pas de catalogue » sentence is dropped).

### The catalogue block of a tool's card (E-20, both tabs)

- **Content**: « Catalogue du système · version 2026-11-essai · 4 coques · 8 armes » and, on the universe tab, a second line « Catalogue de l'univers · version 2026-12-orak · 1 arme » (each count is the rows **of that level**; « aucun catalogue importé » when the version is empty). Two buttons: « Importer un catalogue… » and « Voir les éléments ».
- **Who** (the table « Roles, made explicit for the catalogue » below crosses the roles): *universe tab* — any GM of the universe imports for the universe, even if the tool is disabled; *system tab* — only the responsible (or any GM when there is none) sees « Importer un catalogue… »; a non-responsible GM sees the line, « Voir les éléments » (read only) and, under the buttons, « Seul le responsable du système importe le catalogue. »; a Player never sees the tab.
- **Which level**: « Importer un catalogue… » on the system tab writes the system's catalogue, on the universe tab the universe's. The dialog says it in its title: « Importer le catalogue du système » / « Importer le catalogue de l'univers ».

### The import dialog (structuring screen)

Opened by « Importer un catalogue… »: a header with the title and « Fermer » (disabled while an application runs), a file field (« Choisir un fichier JSON ») accepting `.json`, « Annuler ». Choosing the file reads it in the browser, sends it to the preview route and shows, **before anything is written**:

1. « Fichier : catalogue-essai.json · version 2026-11-essai » (the version the file declares).
2. A summary sentence: « 11 ajoutés, 0 modifié, 1 refusé » (singular when 0 or 1, plural otherwise: « 0 modifié », « 1 modifié », « 2 modifiés »; « inchangés » likewise), then « N inchangés » only when non-zero; on the universe tab « dont N remplacent un élément du système » when non-zero.
3. A table by nature (Nature · Ajouté · Modifié · Inchangé · Refusé), natures labelled by the tool (« Coques », « Armes »).
4. The refusals, in a list of 50 at most, one line each: « Arme « laser-lourd », champ `masse` : nombre attendu. Cet élément n'est pas appliqué. » (key and field in monospace); beyond 50, « 237 autres refus… » and a « Voir tout » button that unfolds all of them (the server sends at most 1 000; past that the line reads « … et N autres »).
5. « Les éléments qui ne sont plus dans le fichier restent dans le catalogue. » and, when non-zero, « N éléments du catalogue ne sont pas dans ce fichier. ».
6. The buttons « Appliquer (11 éléments) » (the count of added plus modified; disabled when it is 0, with the line « Rien à appliquer. ») and « Annuler ».

« Appliquer » sends the same file to the application route; while it runs the button reads « Application… » and the dialog cannot be closed. The result replaces the preview in the same dialog: « Catalogue appliqué · version 2026-11-essai » with the summary sentence of the *application* (« 11 ajoutés, 0 modifié, 1 refusé »), « Fermer »; the card's line refreshes (counts, version). A replay of the same file reads « 0 ajouté, 0 modifié, 11 inchangés » and the version line does not change.

| State | What the user sees | Text |
|---|---|---|
| empty | no file chosen yet | « Choisissez un fichier de catalogue (JSON). » |
| loading | after choosing the file, while the preview is computed | « Lecture du fichier… » (the buttons except « Annuler » disabled) |
| invalid file | not JSON, wrong tool, no version, unknown section, over 5 000 elements | « Ce fichier n'est pas un catalogue valide. » + the cause in small text (« Ce catalogue est pour « Essai G », pas pour « Essai A ». », « Section inconnue : `canons`. », « Ce catalogue dépasse 5 000 éléments. ») + « Choisir un autre fichier »; over 8 MiB: « Ce fichier est trop volumineux (8 Mio au plus). » |
| error | the preview or the application does not answer (network, 5xx) | « L'action n'a pas abouti. Rien n'est appliqué. » + « Réessayer », which replays the call with **the file already chosen** (kept in memory until « Fermer ») |
| connection lost | **during the preview**: banner « Connexion perdue. », « Appliquer » disabled, the chosen file kept; **during the application**: the dialog keeps the preview, « Appliquer » enabled again | « Connexion perdue pendant l'application. Rien n'est appliqué à moitié : relancez l'aperçu pour voir l'état du catalogue. » |
| changed meanwhile | the catalogue changed between the preview and the application (another import, another GM): the application's counts differ from the previewed ones | the result shows the application's counts under « Le catalogue a changé depuis l'aperçu : voici ce qui a été appliqué. » (the import is by key, nothing is refused, so no « Recharger » exists here) |
| refusal | the role lost meanwhile (no longer responsible / GM) | « Vous ne pouvez plus importer ce catalogue. » (the dialog closes on « Fermer ») |
| long content | 300 refusals; a 80-character key; a reason of 200 characters | 50 shown + « 250 autres refus… » + « Voir tout »; keys and reasons wrap, no horizontal scroll |

*Criteria.*
- Given Antor, responsible of « Système d'essai », when he chooses the 12-element file with an arme « laser-lourd » lacking `masse` on the system tab, then the dialog reads « 11 ajoutés, 0 modifié, 1 refusé » (masculine: the dialog counts elements; the older « 1 refusée » of the epic's first criterion is superseded) and « Arme « laser-lourd », champ `masse` : nombre attendu. », and the card still says « aucun catalogue importé » (nothing written).
- Given that preview, when he presses « Appliquer (11 éléments) », then the dialog reads « Catalogue appliqué · version 2026-11-essai » and the card says « 4 coques · 7 armes »; choosing the same file again reads « 0 ajouté, 0 modifié, 11 inchangés ».
- Given a text file that is not JSON, then the dialog reads « Ce fichier n'est pas un catalogue valide. » and « Appliquer » does not exist.
- Given a file of 300 faulty elements, then 50 refusals are listed with « 250 autres refus… » and « Voir tout » lists the 300.
- Given the network cut while « Appliquer » is pressed, then the dialog reads « Connexion perdue pendant l'application. Rien n'est appliqué à moitié… » and a new preview shows the real state (all or nothing).
- Given Antor on E-18 with « Outils » chosen, when the list of offerable tools does not arrive, then « Impossible de charger les outils. » and « Réessayer » show and « Créer le jeton » is disabled; when the connection drops while he creates the token, then the dialog keeps its fields and shows « Connexion perdue. Réessayez. » with « Réessayer ».
- Given Antor who lost the responsibility while « Voir les éléments » is open, when he masks an element, then the panel shows « Vous ne pouvez plus gérer ce catalogue. » and nothing is written.
- Given Antor in Player mode, when he opens the « Outils » tab of E-14 or E-18 by address, then the tab is absent and the address answers « Page introuvable. ».
- Given Mira, GM of an attached universe but not the responsible, on the system tab, then the card shows the catalogue line, « Voir les éléments » and « Seul le responsable du système importe le catalogue. », and no « Importer un catalogue… » (absent from the DOM).
- Given Antor on « Éneria d'essai », when he imports a file whose weapon « laser » has the key of a system weapon, then the dialog says « dont 1 remplace un élément du système »; « Univers voisin » still shows the system's.

### « Voir les éléments » (structuring screen: a panel under the card)

A panel titled « Éléments · <tool> » (« Éléments · Essai G ») listing the **resolved** catalogue (K-2) of the tool, loaded when opened: a segmented control of the tool's natures (« Coques · 4 », « Armes · 8 » — counts of the resolved list the user is allowed to see), then rows of 50, « Afficher la suite » at the end. A row: the name, the key in monospace, the module's one-line summary (« masse 12 · coût 4 »), an origin chip and, for a universe row, a visibility chip.

- **Origin chips (GM only)**: « Système », « Univers », « Remplacé pour l'univers », « Retiré de l'univers » (a withdrawn system element, shown dimmed; it appears **only** to a GM). Visibility chip on an « Univers » / « Remplacé » row: « Visible des joueurs » or « MJ seul ».
- **Actions, universe tab, GM (not in Player mode)**: on an « Univers » or « Remplacé » row, « Masquer aux joueurs » (when visible) / « Rendre visible » (when « MJ seul »); on a « Système » row, « Retirer de cet univers »; on a « Retiré » row, « Rétablir ». A « Remplacé » row has no withdrawal (the replacement is the row). No action exists to hide a system element. Each action asks no confirmation (every one is undone by its opposite) and, while it runs, the row's button is disabled; the row then shows its new chip.
- **System tab (and a non-responsible GM, and any read-only view)**: the same list with « Système » chips only, **no action**, and under the panel title the sentence « Lecture seule : seul le responsable importe. »; E-15 shows the system's own rows (no universe, no withdrawal).
- **A Player** has no panel (the tab is absent); the same list is what the designer's choice lists show later, with neither chip.

| State | What the user sees | Text |
|---|---|---|
| empty | the tool has no element | « Aucun élément dans ce catalogue. » (+ « Importer un catalogue… » for who may); a nature with none: « Aucun élément de ce type. » |
| loading | row skeletons | « Chargement des éléments… » |
| error | the list does not arrive | « Impossible de charger les éléments. » + « Réessayer »; a failed action: « L'action n'a pas abouti. » + the row back to its previous chip |
| connection lost | banner, the displayed list stays, actions disabled | « Connexion perdue. » |
| refusal | role lost meanwhile (no longer a GM, switched to Player mode) | the action answers « Vous ne pouvez plus gérer ce catalogue. » and the panel reloads as a player's read (no chip, no button); a Player has no panel (the tab is absent) and forcing the catalogue route returns 404 |
| conflict | the element changed meanwhile (another GM, an import) | « Cet élément a changé depuis que vous l'avez ouvert. » + « Recharger » (the list reloads) |
| long content | 300 elements; a 120-character name | 50 per page; the name wraps, the chips stay visible |

*Criteria.*
- Given the universe weapon « Lance d'essai » masked by Antor, when Léa's session reads the catalogue route (a Player has no catalogue screen in this slice; the designer that shows these lists comes with `kanevas-outils-vaisseaux`), then it is nowhere, with no count or gap; Antor reads it with « MJ seul » and « Rendre visible », and once visible Léa reads it.
- Given the system hull « Corvette » withdrawn for « Éneria d'essai », then no one in that universe reads it, Antor sees it dimmed as « Retiré de l'univers » with « Rétablir », « Univers voisin » reads it as « Système »; « Rétablir » brings it back.
- Given the system weapon « Laser » replaced for the universe then masked, then Léa reads neither the replacement nor the system's « Laser ».
- Given Antor masking an element on a version another GM already changed, then he reads « Cet élément a changé depuis que vous l'avez ouvert. » and « Recharger »; he masks an element, then re-applies the file that contains it: the element stays « MJ seul ».
- Given Mira on the system tab, then the list has « Système » chips and no button.
- Given a connection cut, then « Connexion perdue. » shows and every action is disabled; a 120-character name wraps without hiding its chips.

### E-18 — the scope of a token and tool batches

- *(Superseded by « Ce que le jeton peut faire » of `kanevas-jeton-unique` (E-23, B-jeton-1): the « Portée » choice, the row label « Portée : … », the disabled « Créer le jeton » and « Cochez au moins un outil. » of this section and its criteria no longer hold — the row reads « … · contenu + outils : … », the button stays active, the message is « Cochez au moins une permission. ». The 401 rules still hold for a token without the permission the route asks.)* **« Nouveau jeton »** gains a **« Portée »** choice below « Durée »: « Contenu de l'univers » (default: sheets, files, campaigns… as before) or « Outils », which lists the tools of the universe's system that have a catalogue as checkboxes (« Essai G · Générateur · Module d'essai »; none checked by default; at least one is required). A tool token writes **only** those tools' data and no content; the dialog says it: « Un jeton d'outil n'écrit que le catalogue des outils cochés. Il n'ouvre ni fiches ni fichiers. » An universe whose system has no tool with a catalogue shows « Outils » disabled with « Aucun outil de ce système ne reçoit de catalogue par l'API. ». A scope cannot be changed afterwards (create another token).
- **A token row** shows its scope after its dates: « Portée : contenu » or « Portée : Essai G » (several: « Essai G, Essai X »; a tool no longer offered keeps its key as label, and so does the title of its batches).
- **A tool batch** (E-18's second panel) is titled with its tool — « Essai G » — instead of the date alone, and its counters read **by the tool's natures**: « Coques : 4 créés · Armes : 7 créés, 1 refusé » (the elements are masculine); its refusals expand like the others (nature, key, reason with the field: « armes · laser-lourd : champ `masse` : nombre attendu »), 200 then « … et N autres ». Content batches are unchanged.
- **States added to the dialog** (the rest of E-18's grid stands): *the list of offerable tools is loading* — « Outils » shows « Chargement… » and « Créer le jeton » is disabled while « Outils » is chosen (« Contenu de l'univers » stays usable); *connection lost while creating the token* — the dialog keeps its fields and shows « Connexion perdue. Réessayez. » with « Réessayer »; *the list of offerable tools does not arrive* — « Impossible de charger les outils. » + « Réessayer » in the « Outils » choice, « Créer le jeton » disabled; *none offerable* (a universe without a game system such as « Essai Kanka », or a system whose tools have no catalogue) — « Outils » disabled with « Aucun outil de ce système ne reçoit de catalogue par l'API. »; *validation* — « Créer le jeton » stays disabled with the dialog's error line « Cochez au moins un outil. » while « Outils » is chosen and nothing is checked; *a tool no longer offered after the token was created* — the row keeps its scope under the tool's key and the script's import receives 401.
- Additional criteria —
  - Given Antor creating « Script catalogue » with scope « Outils » and « Essai G » checked, then the row reads « Portée : Essai G », and with nothing checked « Créer le jeton » is disabled with « Cochez au moins un outil. ».
  - Given that token used to import a 12-element file with one refusal into a batch, then E-18 shows « Essai G » with « Coques : 4 créés · Armes : 7 créés, 1 refusé » and the expanded refusal.
  - Given a content token calling the tool route, or that tool token calling a sheet route, then the script receives 401 and no batch appears.
- Roles: unchanged — GM only, absent for players; a GM in Player mode is treated as a Player on E-18 (absent from the sidebar, « Page introuvable. » by address), like any E-18 screen; the roles table below has no E-18 line because this slice adds none.

### Roles, made explicit for the catalogue

| Role | System tab (E-15) | Universe tab (E-14) |
|---|---|---|
| Responsible (or any GM when none) | catalogue line, « Importer un catalogue… », « Voir les éléments » (read) | the GM row |
| GM of an attached universe, not responsible | line and « Voir les éléments », **no import** (the button is absent, the sentence « Seul le responsable du système importe le catalogue. » explains) | import and every element action for the universe |
| GM in Player mode | **tab hidden** on E-14 and E-15, as for a Player (the catalogue is read by the route as a player reads it: no masked or withdrawn element, no chip) | no panel, no import, no action: « Page introuvable. » by address |
| Player, foreigner, instance admin without a role | tab absent, « Page introuvable. » | tab absent, « Page introuvable. » |

### Journey

`docs/parcours.md` carries the detail of P-17 step 3 (elements panel, tool-scoped token, batch named after the tool); P-17 step 2 (system catalogue, with its refusal wording) and step 3 (universe catalogue) are what the criteria above play, with the trial module standing for « Stars Without Number révisé » until `kanevas-outils-vaisseaux`. The two catalogues of the epic's journey are those two dialogs; the withdrawal and masking gestures are those of B-62.

## Screen details for `kanevas-outils-sections-gerees`

Mockup: `docs/maquettes/e09-section-geree.html` (the banner in its five states, desktop and 360 px). Decisions: `ARCHITECTURE.md`, « Detail of `kanevas-outils-sections-gerees` » (S-1 to S-8). The slice changes only the **section panel of E-9**; the rest of the sheet, the audience controls, « Monter », « Descendre » and « Retirer la section » are those of E-9.

### E-9 — a managed section

A managed section is a panel like the others: its title, its audience badge (« MJ seul » for the GM), then, **above the text**, a **banner** of one line (wrapping on a phone) and the content. There is **never an editor**: no « Modifier », for the GM either, and the section's audience controls stay (the audience is the GM's, the content is the tool's). The content is the rendered text version (AD-95); when the tool has a display component for this section (`geree.composant`), the component replaces the text, loaded only then (S-7).

**Banner** — always visible, above the content, violet-tinted band (a neutral grey band when the tool is disabled). « Ouvrir dans l'outil » is a link styled as a button (it navigates); « Recalculer », « Proposer un recalcul » and « Voir la proposition » are buttons. In the code the class is `.bandeau-gere`: `.bandeau` already names the page messages (connection lost, Player mode). Its parts (the mockup tints the band in the violet of the tool badges and carries no badge of its own; the frame and the legend « Composant de l'outil » around the component are mockup annotations: the product draws no frame or legend of its own, the component draws itself):

- **Name**: « Générée par <libellé de l'outil> », a link to the tool's entry (`geree.lien`) when the reader can open the tool; « Générée par un outil » (no link) when the tool exists but is not visible to the reader's role; **« Outil désactivé »** (no name, no link) when the tool is disabled or unknown.
- **State**, to the right of the name, when the tool is open to the reader: nothing when up to date; **« Calculée avec d'anciens réglages. »** (amber, `role="status"`) when stale. The text and `version` have not moved.
- **Actions** (buttons on the banner's row): « Ouvrir dans l'outil » (GM outside Player mode, and the section's author); « Recalculer » when stale, of type `geste`, for who has the tool's usage and the right to write the section; for a `proposition` section: « Voir la proposition » (the GM who requested it; leads to the proposal on E-12) or « Proposer un recalcul » (GM without pending proposal). Nothing else.

| Who | Sees |
|---|---|
| GM (outside Player mode), tool open to them | banner, state, « Ouvrir dans l'outil »; when stale: « Recalculer » (type `geste`) or « Proposer un recalcul » / « Voir la proposition » (type `proposition`), if the tool's usage allows it |
| GM in Player mode | what Léa would see; no action (absent from the DOM) |
| Author (player) who can open the tool | banner, state, « Ouvrir dans l'outil »; « Recalculer » only with the tool's usage and « L'auteur l'écrit » |
| Player who is not the author | banner and state only, no action (even with the usage: the right to write the section is also needed) |
| Author or player without the tool's usage | banner and state; « Ouvrir dans l'outil » for the author; no « Recalculer » (Essai G's usage is GM only) |
| Reader whose role cannot see the tool (enabled but hidden from them) | « Générée par un outil », no link, no state, **no action, « Ouvrir dans l'outil » included, even for the author** |
| Tool disabled, for everyone (the GM too) | « Outil désactivé », the text, no action |
| A reader of a GM-only managed section | nothing: the section does not exist for them (no title, no banner) |
| Account without a role | « Page introuvable. » as for any sheet |
| A GM who did not request the pending proposal | does not see it; « Proposer un recalcul » is offered if the section is stale |

*Hidden versus refused*: an action the role cannot take is **absent from the DOM**; the server refuses it anyway (`refuse`, or `introuvable` when the reader cannot see the section).

| State | Text / behaviour |
|---|---|
| up to date | banner with the name only |
| stale | « Calculée avec d'anciens réglages. » + the action of the role; the text stays, nothing rewritten (AD-128) |
| recalculating | the button reads « Recalcul… », disabled; the text stays until the answer; focus stays on the button |
| recalculated | the text and the state update in place; the banner reads the name only; a polite live region says « Section recalculée. » |
| proposal filed | « Voir la proposition » replaces « Proposer un recalcul »; the text is unchanged until the proposal is applied (E-12) |
| tool disabled | « Outil désactivé »; the text version only; no action; no regeneration |
| error | under the banner, « Le recalcul n'a pas abouti. Réessayez. » (`role="alert"`), the button back; the text unchanged |
| conflict | « La section a changé depuis que vous l'avez ouverte. Rechargez-la pour voir la nouvelle version. » with « Recharger la section » (the words of the other sections) |
| usage lost | « Vous ne pouvez plus recalculer cette section. », the button removed |
| offline | « Connexion perdue. », « Recalculer » and « Proposer un recalcul » disabled |
| component unavailable | the text version, with « Mise en forme indisponible — version texte affichée. » |
| long content | the text scrolls with the page like any section (up to 100 000 characters); a tool label of 80 characters wraps inside the banner (no truncation); from 760 px down the banner is one column, the buttons below its text, full width, 44 px high (360 px is the checked width) |
| loading the component | the text version shows at once, in place; the component replaces it when loaded (no empty frame, no layout jump larger than the component) |
| error reading the sheet | the existing E-9 error (« Impossible de charger cette fiche. » with « Réessayer »); the banner is part of the section view and is never shown alone |
| offline, reading | the page already loaded stays readable; banner actions disabled; the stale state shown may be out of date until the connection returns |
| very wide or tall component | it scrolls inside its own area (horizontal and vertical), never widening the page; the banner stays above it |
| empty text | not a state: a managed write refuses an empty text (`invalide`), so a managed section always has text |
| proposal already pending by another GM | « Proposer un recalcul » is offered to a GM who has none of their own: proposals are per requester (AD-79), the other GM's is invisible to them |

**Accessibility**: the banner is a `<div role="group" aria-label="Section gérée par un outil">`; the state is `role="status"`; the name link and the buttons are reached by keyboard in that order, before the content; the amber of the stale state is never the only signal (the words carry it).

**Order of the section list on E-9 in an edit**: unchanged. Other sections of the sheet remain editable beside a managed one (a sheet mixes both, B-66).

### E-12 — a proposal that recalculates

The proposal screen shows, for a proposal with `source = 'recalcul'` (no report), the line « Recalcul proposé après un changement de réglage — <libellé de l'outil> » where a report proposal shows « Depuis le compte-rendu … », then the same side-by-side view and « Appliquer » / « Ignorer ». « Appliquer » on a disabled tool gives « Introuvable. » (the proposal stays). Applying updates the text and the banner's source.

### Criteria

- Given a managed section, when Antor or Léa sends `PUT …/contenu`, then `refuse` with `code: 'section_geree'`, whatever the role.
- Given Léa reading « Vaisseau d'essai », « Caractéristiques » shows « Générée par le générateur d'essai » and no « Modifier »; her view carries no source.
- Given Antor changing « Marge d'essai », when Léa reloads, then « Calculée avec d'anciens réglages. » and the same text; Antor's « Recalculer » updates the text, and the state disappears.
- Given the generator disabled, then « Outil désactivé » and the text; a write is `introuvable`.
- Given a `proposition` section and Antor changing the setting, then « Voir la proposition » appears for Antor only; « Ignorer » leaves the text, « Appliquer » replaces it.
- Given 360 px width, the banner wraps and no action is cut off.
- Given Antor clicking « Recalculer », when the answer is pending, then the button reads « Recalcul… » disabled and the text is unchanged; when it arrives, the new text shows and « Section recalculée. » is announced.
- Given the recalculation answering an error, then « Le recalcul n'a pas abouti. Réessayez. » shows under the banner and the text is unchanged.
- Given another GM having changed the section meanwhile, when Antor recalculates, then « La section a changé depuis que vous l'avez ouverte… » with « Recharger la section ».
- Given Antor's usage removed meanwhile, when he clicks « Recalculer », then « Vous ne pouvez plus recalculer cette section. » and the button disappears.
- Given the connection lost, then « Connexion perdue. » and the recalculation buttons are disabled.
- Given the component failing to load, then the text version and « Mise en forme indisponible — version texte affichée. ».
- Given Antor having filed a proposal, then « Voir la proposition » replaces « Proposer un recalcul » and the text is unchanged.
- Given the tool disabled, then « Outil désactivé » and no action for the GM either.
- Given a tool enabled but hidden from players, then Léa reads « Générée par un outil » with no link, no state and no action.
- Given a component wider than the column, then it scrolls inside its area and the page does not widen.
- Given a failed sheet load, then « Impossible de charger cette fiche. » and no banner alone.
- Given the component still loading, then the text version shows in place and the component replaces it when loaded.
- Given the connection lost while reading, then the loaded page stays readable and the actions are disabled.
- Given a tool label of 80 characters, then it wraps inside the banner, untruncated.
- Given Mira, a GM who did not file the pending proposal, then she does not see it and « Proposer un recalcul » is offered if the section is stale.
- Given Roxane, a player who is not the author, then she reads the banner and state and has no action, the tool's usage notwithstanding.
- Given a GM-only managed section, Léa sees neither its title nor its banner.
- Given Antor in Player mode, then no banner action is in the DOM.

## Screen details for `kanevas-scenarios`

> Decision of Monsieur, 2026-10-25: campaigns and scenarios are sheets of the « Aventure » type
> (B-58 to B-62). No new screen: E-8 and E-9 gain what the type needs, E-6 and E-7 are retired,
> E-3 and E-13 read adventures. Same six states and common texts as the other screens. New text
> in English, as the repository's canon asks; the labels shown to the user stay French.

**Format.** Web, desktop and phone, as the rest of Kanevas; nothing specific to the type.

**Information architecture.** One object for the user: an **aventure** (his words: « ma
campagne », « le scénario de samedi »). The type's name is « Aventure » (decision of Monsieur, 2026-10-25) — a campaign, a scenario
and a one-shot are all one, and « Aventures » reads well in the bar next to « Personnages » and
« Lieux »; « Intrigue » (narrower) and « Partie » (a session, not a story) were set aside. A campaign holds scenarios (the tree: a scenario's
parent is its campaign); a one-shot stands at the root. An adventure has a **status** (« En
préparation », « Prête », « En cours », « Terminée »), sections like any sheet, and two blocks of
its own: « Préparation » and « Comptes-rendus ». Vocabulary: « Aventures » in the bar, « Campagne »
and « Scénario » as sub-types, « Statut » for the play status (never « état », which the sheets'
sections use for their audience).

**Navigation.** The « Campagnes » entry of the bar disappears; « Aventures » (`flag`) appears in
the Lore bar like every activated type (it is `reglable`, activated by default); « Comptes-rendus »
stays. The addresses `/univers/:id/campagnes`, `/univers/:id/campagnes/:cid` and
`/univers/:id/scenarios/:sid` answer « Page introuvable. » (the data moved: the migration gives
the adventure's sheet address to nobody, there is no redirection table — decided, no production
campaign exists).

### E-8 — the « Aventures » list

The list of the type, as for any type, with these specifics:

- **Default view: the tree.** The first visit shows the tree (campaigns at the root, scenarios
  under them); the Grille/Arbre choice is remembered per type as today. A sub-type, status or
  search filter renders the grid.
- **Creation window** « Nouvelle aventure »: « Titre » (1 to 120), « Sous-type » with the
  suggestions « Campagne » and « Scénario » (free text, as B-52), « Dans » — the parent, an
  adventure of the universe, optional —, and « Visible des joueurs » (a checkbox, **unchecked by
  default whatever the sub-type**: an adventure in preparation is the GM's alone — decision of
  Monsieur, 2026-10-25 —; checked, it opens the first section « Présentation » to the players,
  « Les joueurs la lisent »; the section is created empty in both cases, and the GM opens or closes
  it later from the section's audience, as for any sheet). « Créer l'aventure » leads to E-9 (the window sends one call: the parent and the empty « Présentation » section ride with the creation, AD-128 — a failure leaves nothing created). The
  status is « En préparation » at birth, never asked here.
- **Card and tree line**: the status badge (`Pastille`, neutral for « En préparation », the
  charte's accent for « Prête », success for « En cours », muted for « Terminée »; label the
  status itself), next to the sub-type; on a card **and on a tree line**, for the GM in GM mode,
  the badge is a menu that sets the status in place (the four values; the card or the line
  redraws; « L'action n'a pas abouti. Réessayez. » on failure, status unchanged). A player sees
  the badge, never the menu.
- **« Statut » filter**, next to « Sous-type », for every reader: « Tous », then the four
  statuses; kept in the address (`?statut=en_cours`), combined with the sub-type, the search and
  the visibility filter (B-57); a filtered status renders the grid; empty: « Aucune aventure avec
  ce statut. » with « Voir toutes les aventures ».

| State | What is shown | Available actions |
|---|---|---|
| empty | GM: « Aucune aventure pour l'instant. » and « Nouvelle aventure »; player: « Aucune aventure à voir pour l'instant. » | GM: create |
| loading | « Chargement des fiches… » | — |
| error | « Impossible de charger les fiches. » ; status change failed : « L'action n'a pas abouti. Réessayez. », badge unchanged | « Réessayer » |
| offline | the banner; « Nouvelle aventure », the status menus and the filters disabled | open a listed sheet |
| refusal | a player: adventures he reads only (a scenario with no open section is absent) ; the status menu: absent (**hidden**) ; `?statut=` with an unknown value in the screen's address: ignored (« Tous »; the API answers 400) | — |
| long content | 100 then « Charger la suite » ; a campaign with 60 scenarios: the tree node pages like any node ; a 120-character title: the card and the tree line wrap it, the badge and the sub-type stay on their own line | same |
| writing | a status menu between the choice and the server's answer: disabled, the old badge kept; the new badge appears only on success | — |
| GM in player mode | the player's column: no status menu on a card or a tree line, no « Nouvelle aventure » | read |
| no results | a search or a sub-type, alone or combined with a status, that matches nothing: « Aucune aventure ne correspond. » with « Voir toutes les aventures »; « Aucune aventure avec ce statut. » only for a status alone (the search wins when both apply) | same |

*Creation window, states.* « Titre » empty or over 120 characters: « Donnez un titre de 1 à 120 caractères. », « Créer l'aventure » disabled. While the creation is sent: « Créer l'aventure » disabled, the input kept. « Dans » lists the adventures the GM reads (a title of 120 characters is cut with an ellipsis, the full title in its tooltip; with 200 adventures the field is a search-as-you-type list showing 20 at a time; an universe with none: the field reads « Aucune aventure » and stays empty, optional). Creation failed (server or lost connection): « L'action n'a pas abouti. Réessayez. », the window stays open with its input, nothing created (AD-128); while lost, « Créer l'aventure » is disabled. A scenario readable by a player whose campaign is not: the tree shows it at the root, as for any sheet whose parent is unreadable (the tree rule of E-8), never its parent's title.

*Coexistence.* Delivered: the type, E-8, the status line of E-9, the blocks « Préparation » and « Comptes-rendus », the retirement of E-6, E-7 and of the « Campagnes » entry, E-3 (« Campagnes en cours », « Préparation »), the « Campagne » line of E-13 and the deletion report (`kanevas-scenarios-suivi`). The mock-up `e09-aventure.html` shows a few details this text does not keep (status badge « Acte II · Prête » and a count in « Contient », « MJ seul » and « 4 à faire » on « Préparation », author and date per CR line, title « Statut de l'aventure »): the document prevails.

*Criteria.* Given Antor, GM, when he creates « La Couronne brisée » (sub-type « Campagne », « Visible des
joueurs » left unchecked), E-9 opens a sheet « En préparation » whose
« Présentation » section is closed to players, and Léa does not see it in « Aventures »; when he
opens « Présentation » to players, Léa sees it with its status. Given Antor, when he creates « Acte II — Le sceau brisé »
(sub-type « Scénario », in « La Couronne brisée »), the sheet is created under the campaign in the tree, its
section closed to players, and Léa sees it in neither the tree nor the grid. Given
Antor, when he chooses « En cours » in the menu on the « La Couronne brisée » card, the
card shows « En cours » without reloading and « Statut » ▸ « En cours » lists only that adventure. Given
Léa, player, when she opens « Aventures », she sees « La Couronne brisée · En cours » and
no status menu.

### E-9 — an adventure's sheet

The sheet of any type, with:

- **The status in the header**: a line « Statut : En cours » (registry of the header lines, by
  type) — for the GM in GM mode, a menu that sets it in place, the same four values, written
  whole (no version: the last write wins, two tabs show the last one at their next reload); for a
  player, the badge alone. The sub-type badge stays where it is.
- **Two blocks of the sheet**, above the sections, in this order — the mechanism is a registry
  of **sheet blocks by type** (AD-124), distinct from the section blocks:
  - « **Préparation** » — GM only, hidden in player mode: the five categories, « Ajouter »
    (label of 1 to 200 characters, category), tick and untick (open tasks by ascending id within a category), « Cochées (n) » folded; empty:
    « Rien à préparer pour l'instant. ». On a scenario as on a campaign.
  - « **Comptes-rendus** » — every member: the CR that name this adventure, most recent first,
    100 then « Charger la suite », each a link to its sheet; « Nouveau compte-rendu » (title,
    text) creates it as before (AD-61) and opens it; empty: « Aucun compte-rendu pour
    l'instant. » with the button. A player sees the CR he reads.
- **« Contient »** (the existing children block, after the sections and the two blocks above — not before « Présentation » as the mock-up has it) lists the scenarios of a campaign, each as the type icon, the title and « · sub-type »: nothing to
  add; « Déplacer sous… » moves a scenario to another campaign.
- Deleting an adventure follows the sheets' rule (E-9 ⋯ Supprimer, AD-119): the confirmation
  counts, besides what every sheet counts, « n tâches de préparation supprimées », « m scénarios
  qui passent à la racine » and « k comptes-rendus qui resteront sans aventure »; its scenarios
  go to the root (the tree's `ON DELETE SET NULL`), its tasks go with it, its comptes-rendus stay
  and show « Aventure supprimée » in their « Campagne » line — **to the GM only** (a GM in player mode reads it as a player does, so nothing): the server names a
  deleted adventure (an id that matches no sheet) to a GM, and sends nothing for it to anyone else, so
  a player cannot tell a deleted adventure from one closed to him (no existence leaks, AD-64).

| State | What is shown | Available actions |
|---|---|---|
| empty | a new adventure: its empty « Présentation » section, « Préparation » empty (GM), « Comptes-rendus » empty with the button | write, tick, create a CR |
| loading | the sheet's ; each block « Chargement… » in place | — |
| error | the sheet's ; a block that fails: « Impossible de charger ce bloc. » with « Réessayer », the rest of the sheet readable ; status change failed: « L'action n'a pas abouti. Réessayez. » ; « Ajouter », tick or untick that fails: the same text under the block, the field and the tick unchanged ; « Nouveau compte-rendu » that fails: « Le compte-rendu n'a pas pu être créé. Réessayez. », title and text kept in the window (an empty title: « Donnez un titre. » ; a text over 100 000 characters: the ceiling's message) | « Réessayer » |
| offline | the banner; status menu, « Ajouter », ticks and « Nouveau compte-rendu » disabled, an open « Nouveau compte-rendu » window keeps its text and its « Créer » disabled ; the blocks shown stay as last read, not marked stale | read |
| refusal | a player on a scenario with no open section: « Page introuvable. » (the sheet's rule) ; « Préparation » absent for a player and in player mode (**hidden**) ; the status menu absent for a player (**hidden**) | — |
| writing | the status menu between the choice and the answer: disabled, the old status kept | — |
| GM in player mode | the player's view: the status as a badge, no menu, no « Préparation » | read |
| deactivated type | an existing adventure keeps its status line, its menu and its blocks; the type's entry is out of the bar and « Nouvelle aventure » does not exist (as for any deactivated type, on E-8 too) | same |
| long content | a 120-character title with the status line: the line wraps under the title ; 300 tasks: « Cochées (n) » stays folded ; a CR list of 1 000: pages | same |

*Criteria.* Given Antor on « La Couronne brisée », when he adds « Plan de la crypte »
(category « Cartes ») and ticks it, it moves under « Cochées (1) » without reloading, and Léa, on the same
sheet, sees no « Préparation » block. Given Léa on « La Couronne brisée », when she
writes « Séance 12 » through « Nouveau compte-rendu », the report opens (E-9) with « Campagne : La
Couronne brisée », and appears first in the « Comptes-rendus » block and E-13. Given Antor
in player mode on « Acte II », when no section is readable by players, he sees « Aucune section
n'est visible des joueurs. » and no « Préparation » block.

### E-3, E-13, E-12 and E-17

- **E-3**: « Campagnes actives » becomes « **Campagnes en cours** »: the adventures of sub-type
  « Campagne » with status « En cours » that the reader reads, by title, each with its status
  badge; empty: « Aucune campagne en cours. ». « Derniers comptes-rendus » unchanged, except that
  the adventure of a CR is named only to a reader who reads it (the same guard as E-13). « Préparation »
  (GM): the open tasks of the adventures « En cours », grouped by adventure, five per adventure,
  as before; empty: « Rien à préparer pour l'instant. ».
- **States of E-3 and E-13** (the old states of `kanevas-suivi` are the reference, with these texts): E-3 blocks
  « Campagnes en cours » and « Préparation » each load in place (« Chargement… »), fail alone
  (« Impossible de charger ce bloc. », « Réessayer », the other blocks readable), are inert offline
  (the bandeau, links still open); E-13: « Chargement des comptes-rendus… », « Impossible de charger les comptes-rendus. »
  with « Réessayer », offline the list stays and « Charger la suite » is disabled; a CR whose adventure is deleted shows « Aventure
  supprimée » in the column to a GM and an empty column to anyone else; a player's E-13 column is empty (**hidden**) for every CR
  whose adventure he does not read.
- **E-13**: the column « campagne » shows the adventure the CR names (campaign or scenario), as
  a link to its sheet — **to a reader who reads that adventure**; otherwise the column is empty
  for that CR and the « Campagne » line of its sheet (E-9) is absent: the title of a scenario
  closed to the players never leaks through a CR (rule 3 of `docs/donnees.md`), the CR itself stays
  readable. The filter by adventure of the route stays (`?campagne=<fiche id>`), for an adventure
  the caller reads (404 otherwise, like the sheet); *(`kanevas-cr-aventure`)* filtering by an adventure also returns the reports of all its descendant scenarios (same filter as the block of E-9), the column of each row naming its own adventure.
- **Type deactivated** (E-14/E-15, AD-122): exactly what deactivating any type does, nothing
  more — the « Aventures » entry leaves the bar, creating an adventure is refused (E-8; the import warns `type_desactive`); existing adventures stay readable and writable by their
  address and in the search, with their blocks « Préparation » and « Comptes-rendus » and their
  status menu (no data is hidden); the E-3 blocks keep listing the adventures « En cours ».
- **E-12**: the GM creates an adventure through `creer_fiche` (AD-126), with optional sub-type and parent. Its « Fiche « X » créée » block opens E-9; it starts « En préparation », closed to players. The player has no creation tool. To find an adventure the assistant searches with the type « Aventure ».
- **E-17**: adventures are searched like any sheet, their status badge on the result card (a result the reader may not read is absent; a long title wraps with the badge on its own line; the states are E-17's, the badge adds none).

### Mockup

`docs/maquettes/e09-aventure.html` — the sheet of « La Couronne brisée » for the GM: the header
with the sub-type badge and the status menu, the blocks « Préparation » and « Comptes-rendus »
above « Présentation », « Contient » with a plain list of titles (icon, title, sub-type), after the sections. The E-8 tree and
the badges reuse the existing mockup `e08-liste-fiches.html` and the charte's audience badge;
this text is authoritative where they differ.

### Closure

- Each need has a screen: B-58 → E-8, E-9 ; B-59 → E-8, E-9, E-17, E-3 ; B-60 → E-9, E-3 ;
  B-61 → the import API (no screen, E-18 shows the lots) ; B-62 → E-12. Covered.
- Each screen is reached by a journey: E-8/E-9 of adventures by P-3 and P-6 ; the CR block by
  P-4 ; E-3 by P-3 ; E-12 by P-3. Covered.
- Each role has its column: GM and player above ; instance admin: nothing new. Covered.

## Screen details for `kanevas-fiches-liees`

> Decisions of Monsieur, 2026-10-25 (B-63 to B-69, AD-130 to AD-134 and AD-136). No new screen: E-9 (the
> « Relier » form, a block « Fiches liées », the dead mark), E-8 and E-17 (a mark, two filters, an
> advanced mode), E-11 (labels). New text in English (canon); user-facing labels French. Same six
> states and common texts as the other screens.
>
> **Built so far** (`kanevas-fiches-liees-natures`): the « Relier » form (nature, qualifier), the relation line, the
> E-11 labels and « Familles ». The block « Fiches liées » (slice `-bloc`), the advanced mode of E-17, the
> filters and the dead mark are built (sections below).

**Format.** Web, desktop and phone, as the rest of Kanevas.

**Information architecture.** Two notions for the user: a **relation** now says *what* it is
(its nature: « se situe à », « membre de », « détient »…) and *how* (its qualifier,
free); and the **linked sheets** of a sheet — what points to it by a nature, read backwards. The
vocabulary: « nature » for the finite kind, « qualificatif » for the free text (never « type »,
which names the type of sheet), « Fiches liées » for the block, « sous-lieux compris » for the
aggregation through the tree, « vivant » / « mort » for the mark.

### The natures (AD-136)

The product's list, in code like the types (decision of Monsieur, 2026-10-25: these five to
start — « dirige » was set aside, « dirige » is a qualifier of « membre de » ; a nature is added by a
line, never removed once used) :

| Nature (key) | Read from the source | Read from the target | Source types → target types |
|---|---|---|---|
| `se_situe` | se situe à | s'y trouvent | personnage, créature, objet, faction, famille, vaisseau → lieu |
| `membre` | membre de | membres | personnage, créature → faction, famille |
| `detient` | détient | détenu par | personnage, faction, famille, lieu → objet, vaisseau |
| `allie` *(symmetric)* | allié de | allié de | faction, famille, personnage ↔ faction, famille, personnage |
| `ennemi` *(symmetric)* | ennemi de | ennemi de | faction, famille, personnage ↔ faction, famille, personnage |

A **symmetric** nature reads the same from both sides and is stored once, on the side that
entered it: both sheets list the other in « Fiches liées », under the section's audience of the
side that holds it (AD-136 (3)).

A relation without nature is « sans nature » (free, as today). The place-in-place relation is the
tree, never a nature (« se situe » is not offered for lieu → lieu). Aventures (`kanevas-scenarios`)
take no nature in this epic (reopened with the first need): their « Relier » form has « Qualificatif » alone, required, and « Type de fiche » lists every enabled type.

### E-9 — « Relier à une fiche », with a nature

The form of the Relations block (`kanevas-relier-chercher`) gains a first step: **« Nature »**, a
list of the natures whose source types include this sheet's type, read from the source, plus
« Sans nature » (the first nature is preselected; « Sans nature » alone when the list is empty, last otherwise); choosing a nature restricts
« Type de fiche » to the nature's target types (the select shows them only); then the sheet
picker as today; then **« Qualificatif »** (1 to 80; optional with a nature, **required without one** — « Le qualificatif est obligatoire sans nature. » —, replaces the former free « Type de
relation » field, same place, placeholder « habite, capitaine… »). « Relier » refuses a nature
that does not fit the pair (400 `nature_incompatible`, « Cette nature ne relie pas ces deux types
de fiches. ») — the screen never offers it. A relation line reads « se situe à · **Port-Sel** —
habite » (nature, target, qualifier in grey); a free relation reads its qualifier alone as today.
The relation lines in the block and the lines of « Fiches liées » show the « gone » mark on a
target that carries it (B-67). Nothing changes for the audience: the relation belongs to its
section.

**The form, state by state** (slice `kanevas-fiches-liees-natures`).

| État | Ce qu'on voit | Ce qu'on peut faire |
|---|---|---|
| loading | the list of natures loads with the types: « Chargement… » in place of the « Nature » field | — |
| error | « Impossible de charger les natures. » with « Réessayer »; the form stays usable with « Sans nature » alone | « Réessayer », relier sans nature |
| empty | a sheet whose type is the source of no nature (événement, quête, race, savoir…): the « Nature » field is not shown, the form is the former one (qualifier required) | relier sans nature |
| connection lost | the banner; « Relier » disabled, the entries stay | read |
| refused | « Le qualificatif est obligatoire sans nature. » (checked by the screen before sending, and by the server: 400 `invalide`; more than 80 characters: « Erreur : 80 caractères au plus. »); « Relier » refused by the server (`relation_existante`, `limite_relations`, `nature_incompatible`): « Cette relation existe déjà. », « Une fiche ne se relie pas à elle-même. » (`auto_relation`), « Cette section porte déjà 100 relations. », « Cette nature ne relie pas ces deux types de fiches. », the entries stay | corriger |
| vide de recherche | the sheet picker without a result: « Aucune fiche pour cette recherche. » (« Aucune fiche de ce type. » when the type has none), « Relier » stays disabled | changer de type ou de recherche |
| long content | a 80-character qualifier wraps in the line; on the graph the label is cut at 40 characters with an ellipsis, whole in the tooltip | same |

Changing the nature after a sheet was picked keeps the pick if its type still fits, else empties it.
The error texts and the accessible names of the block say « qualificatif » and « relation », never
« type de relation »; the line reads « se situe à · Port-Sel — habite » where the former text read
« membre de → Lames Grises » (the older criteria are read that way). A symmetric nature (« allié de »)
entered on one sheet is listed by that sheet's section, and by « Fiches liées » on the other side (`kanevas-fiches-liees-bloc`); the same fact entered from the other side with the same qualifier is refused as
`relation_existante` (« Cette relation existe déjà. », the other side holding it). Roles: the GM outside player mode relates; a player, and the GM in player mode,
never see « Relier », the « Nature » field or « Nouvelle famille » (hidden); the list « Familles »
is read like any list of E-8, empty state « Aucune famille pour l’instant. » with « Nouvelle famille » for the GM.

*Criteria.* Given Antor, GM, on « Dame Ombeline de Val-Fortin », when he links « se
situe à » → Port-Sel with « habite », then the line reads « se situe à · Port-Sel — habite »; when he
links « Sans nature » without a qualifier, then « Le qualificatif est obligatoire sans nature. » and nothing
is written. Given the map « Carte de la côte » (E-11), when Antor opens it, then the link
from Aldric to Port-Sel is labelled « se situe à — habite » and his free link « maître de port ».

### E-9 — the block « Fiches liées » (B-64, AD-131)

On every sheet whose type is the target of at least one nature, a sheet block placed **after « Contient » and before**
« Mentionnée dans » (a row with a grey label like theirs, not a framed panel; registry of the sheet blocks by type, AD-124): one group per nature read
backwards, in the natures' order, each with its counts by type (« S'y trouvent : Personnages (12),
Créatures (3) ») — counts of what the reader reads —, folded beyond five lines per group
(« Afficher les 12 »), each line the card line of E-8 (vignette, title, badge, sub-type, the dead
mark) and the qualifier in grey; on a **place**, a toggle **« sous-lieux compris »** (off by default,
remembered per browser) adds the sheets linked to its descendants in the tree (bounded by the
tree's depth, AD-130), each line then saying its place in grey (« — Les Docks »); the mock-up also draws a grey line naming the sub-places read, which is not built; a group has a
link **« Chercher parmi »** to E-17 with the filters pre-filled (lié à, nature, sous-lieux). A group
with nothing readable is absent; the block is absent when every group is. « Mentionnée dans »
keeps the links and the free relations only.

**Block, not side panel** (decision of Monsieur, 2026-10-25: « on commence par un bloc et on
verra à l'usage »). Kanka shows the linked entities in a right-hand panel; here a block of the
sheet, like « Contient » and « Mentionnée dans » — one place to read a sheet, the same on a phone,
the charte's folding and counts. A side panel on desktop (≥ 1200 px) that folds into this block
stays a possible evolution, drawn as the state `#etat-volet` of `e09-lieu-liees.html`; it is not
built.

| État | Ce qu'on voit | Ce qu'on peut faire |
|---|---|---|
| empty | the route gives, per group, the totals with and without descendants (AD-131) : nothing readable either way, the block is absent ; nothing at the place's own level but something below, the block shows with « sous-lieux compris » checked and disabled, and a line « Rien à ce niveau ; N fiches dans ses sous-lieux. » | — |
| loading | « Chargement… » in the block, the sheet readable; it also shows while the universe's list of types is still loading, so that no group is drawn under the raw type (« personnage (2) ») — if that list fails, the groups show with the raw type | — |
| error | « Impossible de charger les fiches liées. » with « Réessayer », the rest of the sheet readable | « Réessayer » |
| connection lost | the banner of the other blocks (the text of the connection-lost state above, B-29); the loaded content stays readable, the toggle and « Afficher les 12 » (which ask the server) are disabled | read |
| refused | a player: only the relations whose section and source sheet he reads, counts included; the block is absent (no trace) when nothing is readable; the toggle is shown to every role on a place; in player mode the GM sees the same | — |
| rafraîchissement | after the toggle or « Afficher les N »: the previous content stays, dimmed, controls disabled; a failed re-read keeps it, the toggle back in the state the shown content answers (not the one just clicked), and shows « Impossible de charger les fiches liées. » with « Réessayer » | « Réessayer » |
| long content | a place with 300 characters: « Personnages (300) », five shown, « Afficher les 300 » pages by 50 (the button then reads « Afficher les N suivants », N the lines left) ; a depth of 50 sub-places: the toggle says « sous-lieux compris (50 niveaux au plus) » | same |

*Criteria (states).* Given « Port-Sel » loading, then « Chargement… » in the block and the rest of the sheet readable. Given the route failing, then « Impossible de charger les fiches liées. » and « Réessayer » reads it again. Given the connection lost, then the banner, the loaded content readable, the toggle and « Afficher les 12 » disabled. Given a re-read that fails after a click on the toggle, then the previous content stays, the checkbox goes back to its previous state, and « Impossible de charger les fiches liées. » with « Réessayer ». Given Léa on a place of which nothing is readable to her, neither at its own level nor below, then the block is absent, without trace. Given 50 levels of sub-places, then the toggle says « sous-lieux compris (50 niveaux au plus) ». Given Antor (GM), a place with no relation at its own level and a single readable sheet in its sub-places, then « Rien à ce niveau ; 1 fiche dans ses sous-lieux. », the checkbox checked and disabled. Given Antor on « Les Sphères » (nothing at its own level, Port-Sel below), then the toggle is checked and disabled with « Rien à ce niveau ; 4 fiches dans ses sous-lieux. » (Aldric, « le Prieur masqué », Suie, « Le Kraken des Cales »); Léa cannot read « Les Sphères » (GM only), the block does not exist for her there. Given « Port-Sel » and a click on the toggle or on « Afficher les 12 » whose re-read is under way, then the previous content stays, dimmed, the toggle and « Afficher les 12 » disabled; if the re-read of « Afficher les 12 » fails, then the five previous lines stay, with « Impossible de charger les fiches liées. » and « Réessayer ». Given a group of 300 sheets, then « Personnages (300) », five lines, « Afficher les 300 » by pages of 50. Given the GM in player mode on « Port-Sel », then he reads like Léa. Given an 80-character qualifier on a phone (360 px), then the line wraps and the whole text is in the tooltip.

*Criteria.* Given Antor, GM, and « Port-Sel » where « Maître Aldric » and « Le Prieur masqué »
are located, when he opens the sheet, then « Fiches liées » says « S'y trouvent : Personnages (2) »
with the two cards; when he ticks « sous-lieux compris », then « Suie » (located at the Docks,
in Port-Sel) is added with « — Les Docks », and « Le Kraken des Cales » (Créatures (1), « — La Taverne du Kraken ») on its own type line of the same group. Given Léa, Player, when she opens
« Port-Sel », then she reads « Personnages (1) »: Maître Aldric; « Le Prieur masqué », whose relation is
in « Secret — MJ seul », is neither named nor counted. Given Antor on « La Guilde des
Brumes », when he opens the sheet, then « Membres : Personnages (2) » shows « Maître Aldric —
trésorier » and « Dame Ombeline de Val-Fortin — dirige »; « Dirige » is not a nature: Aldric « membre de » the Guilde with the qualifier « trésorier », Ombeline « membre de » with « dirige ». Given the family « Les Corvalis »
(type Famille), when Antor opens its sheet, then « Membres : Personnages (2) » shows « Bran
Corvalis — aîné » and « Dame Ombeline de Val-Fortin — veuve » (Bran carries the « mort » mark once
the gesture of « Marquer mort » is played, not before).

### E-17 — the advanced search (B-65, AD-130)

Under the field and the two filter rows, a disclosure **« Recherche avancée »** (open when the
address carries one of its parameters): **« Lié à »** (a sheet picker, the E-8 list as in
« Relier » ; a chip « Port-Sel ✕ » once chosen), **« Par »** (the natures whose target types include
the chosen sheet's type, read backwards: « s'y trouvent », « membres », « détenu par »…, the symmetric ones
whichever side holds them, plus « toute relation » by default), **« sous-lieux compris »** (shown when the chosen sheet is a place), and the « gone » filter of the type (the three words of the type's row in the table below — « Vivants / Morts / Tous » for Personnage, « Vivantes / Mortes / Toutes » for Créature, « Intacts / Détruits / Tous » for a lieu…, shown when the type filter is one that carries the mark). Address :
`&lie=<id>&nature=<key>&descendants=1&etat=la|disparu`. The results are the E-17 list (the row of E-8 with its aliases and labels), same
order, same rights (a relation counts only if its section, the sheet that holds it and the sheet it points to are all readable by the
searcher: a hidden sub-place such as « Le Repaire » does not count for Léa; in player mode, as a player). « sous-lieux compris » descends only through sheets of the same type as the chosen one (a descendant of another type is ignored). With « Lié à » set, the words become optional (the search starts with the filters alone, as a label does today ; the field reads « Cherchez un nom, un alias ou un mot — facultatif avec « Lié à ». » and E-17 has no « Chercher » button). With « sous-lieux compris », a row found through a sub-place says it in grey under the title (« Les Docks » for Suie): its `via`, the place the relation points to — never an intermediate place. The text is authoritative; the mockup shows the layout, minus the nature sub-line (« se situe à — habite », which belongs to `-bloc`: this list shows only the grey `via`) ; the « gone » filter it draws (« Vivants / Morts », `etat=`) is delivered by `kanevas-fiches-liees-disparu`, not by the slice that builds this volet, and its address line is the browser's, not a component. « Chercher parmi » from a « Fiches liées »
group opens E-17 so pre-filled.

| État | Ce qu'on voit | Ce qu'on peut faire |
|---|---|---|
| empty | « Aucune fiche liée à « Port-Sel » pour ces critères. » — with « Lié à » set this text wins over « Aucune fiche ne correspond. », words or not ; without « Lié à » and without words: E-17 asks for a word, as today | retirer un filtre |
| loading | as E-17 (the previous results stay, dimmed, until the new ones arrive) ; the picker shows « Chargement… » | — |
| error | as E-17 ; a failed picker call reads « Impossible de charger les fiches. » inside the picker | « Réessayer » |
| connection lost | as E-17 ; the picker disabled, « Hors connexion » in its field | read |
| `nature` / `descendants` that do not fit the chosen sheet (a nature whose target types exclude it, `sous-lieux` on a person) | the address is cleaned by `replace` and the list runs without them | — |
| empty picker | « Aucune fiche. » under the field when the typed words match no sheet the caller reads | edit the input |
| read error of the sheet or the natures | the chip reads « Impossible de charger la fiche. », or « Par » reads « Impossible de charger les natures. », each with « Réessayer » ; the list still runs | « Réessayer » |
| refused | a player or player mode: the sheet picker lists what he reads ; `?lie=` on a sheet the caller does not read (a player, **or the GM** on a deleted sheet or one of another universe): the chip reads « Fiche introuvable » (✕ kept) and the search still runs with it: the API answers an empty page, the list reads « Aucune fiche liée pour ces critères. » ; « Par » then offers « toute relation » only and « sous-lieux compris » is hidden | — |
| long content | a tree deeper than 50 levels is searched down to the 50th, without a word about it ; « Par » holds five natures at most ; the filters wrap on two rows under 760 px ; a picked title of 120 characters is cut with an ellipsis in the chip and in the empty sentence, whole in the chip's tooltip | same |

*Criteria.* Given Antor, when he searches « lié à Port-Sel », « s'y trouvent », sub-places
included, type Personnage, then the list holds Aldric, the Prieur and Suie; with « Vivants » *(`kanevas-fiches-liees-disparu`, not this slice)*, the
Prieur (dead) disappears. Given Léa, when she opens the same address, then the list holds
Aldric and Suie only, and the mode switch is absent.

### E-8, E-9, E-17 — the « gone » mark (B-67, AD-132)

One mark, `disparu`, carried by the types that can be gone, each with its word (decision of
Monsieur, 2026-10-25) :

| Type | Word (badge) | Menu entry | Filter | Glyph |
|---|---|---|---|---|
| personnage | Mort | Marquer mort · Marquer vivant | Vivants / Morts / Tous | `skull` |
| créature | Morte | Marquer morte · Marquer vivante | Vivantes / Mortes / Toutes | `skull` |
| famille | Éteinte | Marquer éteinte · Marquer vivante | Vivantes / Éteintes / Toutes | `skull` |
| faction | Détruite | Marquer détruite · Marquer active | Actives / Détruites / Toutes | `shield-off` |
| lieu, objet, vaisseau | Détruit | Marquer détruit · Marquer intact | Intacts / Détruits / Tous | `flame` |

The other types (événement, quête, savoir, récit, règle, note, compte-rendu, aventure) carry no
mark. The grammatical gender of the word follows the type's label (« Détruite » for a faction,
« Détruit » for a lieu), never the sheet's content.

- **Header of E-9**: for the GM in GM mode, the menu entry of the table in the « ⋯ » menu of the
  header (the reverse entry when gone), written whole; the header then carries the badge with the
  word (`Pastille` neutral, the type's glyph) next to the type badge, and the illustration takes the
  mark below. A player sees the badge, never the entry.
- **The mark on the image**: on the vignette of a card (E-8, E-17) and on the illustration of E-9, a sober mark — the image desaturated at 60 %
  and the type's glyph in a small round chip at the bottom-left of the frame; on the drawn fallback,
  the glyph alone. Never a cross over a face, never a red overlay (the charte's restraint). Built today: « Contient » and the
  relation lines are text lines with no image, so they carry no mark; « Fiches liées » renders its lines with the marked component.
- **Filter** of the table (« Tous » by default) on E-8 for the types that carry the mark, next to
  « Sous-type », kept in the address (`?etat=la|disparu` — the two values are the same for every
  type, the words differ); a filtered state renders the grid; empty: « Aucun personnage mort. »,
  « Aucun lieu détruit. »… with « Voir tous les … ».
- **Import**: `disparu: true|false` on a sheet of a type that carries the mark (default false); refused with `champ_inconnu` on another type.

**Values and words.** `?etat=la|disparu` : `la` is « there » (alive, intact, active : the mark absent), `disparu`
is the mark set ; the words of the table are what is shown, never the key. The filter is offered, for the seven
types, on E-8 (the grid of the type) and in the advanced volet of E-17 once the chosen type carries the mark.
Without a type, E-17 offers no filter. The mark is public : the filter and the badge are the same for a player.

**States** (the gesture and the filter) :

| State | What is shown |
|---|---|
| marking, waiting | the entry is disabled while the write is in flight, the header stays as it was ; no optimistic badge |
| marking, done | the badge, the mark on the illustration and the reverse entry appear together, with the toast « Fiche marquée : Mort. » (the word of the type, capitalised ; « Marque retirée. » for the reverse) |
| marking, failed | not a toast : an inline message under the header, « Impossible de modifier la fiche. Réessayez. », the sheet unchanged ; the message is `role="alert"`, stays until the next attempt or a reload, and the « ⋯ » menu is closed on click (the header shows the entry disabled while waiting) ; a network cut mid-gesture reads the same sentence (« Connexion perdue » is only shown when the browser is offline before the gesture) ; if the sheet was deleted meanwhile, « Fiche introuvable. » and the screen leaves for E-8 ; if the caller lost the GM role meanwhile, the same sentence (the write is refused, the sheet is re-read and the entry is gone) |
| GM in player mode | the entry is absent (the mode reads the sheet as a player) |
| offline | « ⋯ » is disabled as for every write of E-9 (« Connexion perdue ») ; a filtered list shows the generic offline state of its screen |
| filter, loading | the grid keeps its skeleton cards under the control, which stays usable |
| filter, no sheet of the type | the control stays (it is the type's, not the list's) and the list shows the type's usual empty state |
| filter, load error | the control stays, the grid is replaced by the screen's generic error line with « Réessayer » ; the filter chosen is kept |
| extreme content | a title of 120 characters is cut with an ellipsis on the card, whole in its tooltip ; the chip never covers more than the frame's corner ; the header badge keeps the word on one line (the words are short) ; a grid wholly marked is a grid of marked cards, nothing more |
| filter, empty | « Aucun personnage mort. », « Aucune créature morte. », « Aucune faction détruite. », « Aucune famille éteinte. », « Aucun lieu détruit. », « Aucun objet détruit. », « Aucun vaisseau détruit. » (the other state reads « Aucun personnage vivant. », « Aucune créature vivante. », « Aucune faction active. », « Aucune famille vivante. », « Aucun lieu intact. », « Aucun objet intact. », « Aucun vaisseau intact. » ; on E-17, with a type and a state and nothing found, the screen's own « Aucune fiche pour ces critères. »), with « Voir tous les <pluriel du type>. » that clears `etat` |
| mark, accessibility | the chip carries `aria-label` = the word (« Mort ») and a `title` ; the badge is text, the mark never the only carrier of the meaning |
| mark on a fallback | the glyph of the type's mark replaces the chip : a gone character shows the skull where the live one shows the initial and the type icon ; the badge or the card's word tells which |

*Criteria.* Given Antor on « Bran Corvalis » (alive in the seed, « Apparence » read by
players), when he chooses « Marquer mort », then the header carries « Mort », the portrait takes the
mark, and so does his card in the grid at the next read of the list; « Vivants » no longer lists him;
Léa sees the mark on his sheet and card, but not the menu entry. Given Antor on
« Le Phare aux Sels » (place), when he chooses « Marquer détruit », then the header carries
« Détruit » with the flame, and « Intacts » no longer lists it; on a quest, the menu has no
entry. Given Bran marked dead, when
Antor chooses « Marquer vivant », then the badge and the mark disappear and « Vivants » lists him again;
« Morts » lists the dead only; on « La Guilde des Brumes » (faction), the entry is « Marquer détruite » and the
badge « Détruite » with `shield-off`; on « Les Corvalis » (family), « Marquer éteinte » and « Éteinte ». The mark
shows on the Prieur's line (dead in the seed) in an E-17 « Morts » search (type Personnage); in « Contient » and
in « Fiches liées », it comes from the same component. Given Antor
in player mode, when he opens Bran, then the menu entry is absent. Given the PATCH fails,
when Antor chooses « Marquer mort », then the message « Impossible de modifier la fiche. Réessayez. » appears under
the header and the sheet has neither badge nor mark. Given the places grid with no destroyed place, when Antor chooses
« Détruits », then the list says « Aucun lieu détruit. » with « Voir tous les lieux. »; when a read of the filter fails,
the control stays and the grid shows the error line with « Réessayer ». A 120-character title is cut on the
marked card, whole in the tooltip.

### E-11 and « Mentionnée dans » (B-69)

The graph labels a link with the nature's label read from the source (« se situe à ») and the
qualifier after a dash; a free relation keeps its qualifier as label. « Mentionnée dans » drops the
natured relations (they are in « Fiches liées ») and keeps the links and the free relations.

**Where a graph label sits** (one rule, the same on desktop and at 390 px, light and dark):
- Each link is drawn once, as its own stroke. Parallel links between the same two nodes are
  spread by a perpendicular step (18 px, tightened to 26/(n−1) px from three links on a pair, so that
  every stroke still meets both discs) around the node axis, **once**: the offset moves the
  stroke, and the label is placed from the offset stroke, never offset a second time.
- A label starts centred on the middle of **its own** stroke, just above it, on a halo of the
  background colour, so the stroke never crosses the text. It slides along that stroke (steps of 2 %,
  up to 40 % of its length) until its box meets no pill and no other label; failing that, it moves off
  the stroke in steps of 20 px, trying either side of it (the other side included, with the full slide). The rendered test requires it within 16 px of its
  nearest stroke.
- **Stroke geometry** (same at 390 px): a stroke runs from the **edge** of its source node's disc to the
  edge of its target node's disc, on the line parallel to the node axis shifted by the step above
  (the ends are the intersections of that parallel with the two discs, not the disc centres shifted);
  the arrowhead touches the target disc without covering it. With a step of 18 px and a disc radius of
  15 px two parallel strokes both meet both discs. A node's pill sits below or above its disc, whichever
  is crossed by fewer strokes (measured on the real pill boxes); if both are crossed, the pill stays
  crossed — the case is not met on the seeded map.
- A label overlaps no node pill and no other label. When the middle of the stroke is covered by a
  pill, the label slides along its stroke as said above.
- Testable on the rendered boxes: for the two Aldric–Port-Sel links, the label's box is within 16 px of its nearest stroke,
  no stroke segment crosses a label box, and no label box meets a pill box or another
  label box — checked at 1440 px and at 390 px on « Carte de la côte » (the two Aldric–Port-Sel
  links).

**The « Relier » picker list** (E-9): the bounded list (max 176 px, scrolling) is a **complete frame** —
a visible border on all four sides, rounded bottom corners, as in `docs/maquettes/e09-fiche.html`;
a row clipped by the frame's bottom edge is allowed — it is the scrolling cue, and the height is not rounded to whole rows — and the selected row is highlighted. The gap between « Type de
fiche » and the search field is the form's field gap (`var(--e-2)`), with no extra margin on the search field.
Code: `frontend/src/ecrans/fiche/blocs/relations.tsx` and `relations.css`; the graph is `frontend/src/ecrans/carte/cadre-graphe.tsx`.

### Mockups

`docs/maquettes/e09-lieu-liees.html` — « Port-Sel » for the GM: the block « Fiches liées » with
« S'y trouvent » folded, « sous-lieux compris », a dead mark on a line; `#etat-volet` shows the
side-panel alternative; `#etat-joueur` what Léa sees. `docs/maquettes/e17-recherche-avancee.html`
— E-17 with the disclosure open, « Port-Sel » chosen, « s'y trouvent », sous-lieux compris,
« Vivants ». The E-9 « Relier » form reuses `e09-fiche.html`; the mark itself (header badge, « ⋯ » entry, desaturated
illustration, E-8 filter, the states below) is `e09-marque-disparu.html`; this text is authoritative.

### Closure

- Each need has a screen: B-63 → E-9 (Relier) ; B-64 → E-9 (Fiches liées) ; B-65 → E-17 ; B-66 →
  E-8/E-14 (the type's list) ; B-67 → E-9, E-8, E-17 ; B-68 → the import API (E-18 lists the lots) ;
  B-69 → E-11, E-9. Holds.
- Each screen is reached by a journey: P-17 (E-9, E-17), P-3 step 4 (Relier), P-6 step 6 (Léa). Holds.
- Each role has its column: GM and player above ; instance admin: nothing new. Holds.

## Screen details for `kanevas-battlemap` (scope)

Tool module `battlemap` (AD-150): tools `battlemap/assets` (type *aide*: E-25…E-27, bar entry « Bibliothèque »),
`battlemap/generation` (type *generateur*, depends on `assets`, absent without an image engine) and `battlemap/cartes`
(type *carte*: composed maps join E-10 — « Nouvelle carte » ▸ « Carte composée » — and open E-28/E-29/E-30). Addresses:
`/univers/:id/outils/battlemap/assets` (tabs `?onglet=direction|generation`),
`/univers/:id/outils/battlemap/cartes/:cid` (editor), `…/:cid/jeu` (E-29), `…/:cid/affichage` (E-30). All follow the
charter (`docs/charte.md`, both themes, 1440 / 768 / 390 px); the GM-only content uses the amber hatching; touch
targets 44 px on a phone.

### E-25 — Asset library
**Content**: the five categories as segments (Objets, Vaisseaux, Décors, Sols, Murs) with counts, a search box and tag
filters; a grid of cards (picture on a checkered background, name, footprint « 2×1 », a « Vue de dessus » mark absent when
the asset is not top-down, « Brouillon » on a draft, « MJ » for a GM-only asset). **GM**: « Ajouter des images » (a drop zone
and « Choisir dans la médiathèque »; a dialog asks the category of the drop), a selection bar (category, footprint,
top-down, tags, visibility, « Retirer… »), a card side panel for one asset. **Player**: the grid without any write control.
A draft card (left over from a batch) offers « Accepter » and « Écarter » only; « Retirer… » on a draft is « Écarter » (the same service function, so its batch line becomes `ecarte`). Removing says « Utilisé sur 3 cartes » (counted when the dialog opens by reading the universe's map documents through the core, nowhere else) and, on confirm, deletes the asset; the placed elements become placeholders for the GM
and vanish for players.

| State | Text |
|---|---|
| empty (GM) | « Aucun asset. Déposez des images ou lancez une génération. » |
| empty (player) | « La bibliothèque est vide. » |
| loading | « Chargement de la bibliothèque… » |
| error | « Impossible de charger la bibliothèque. » + « Réessayer » |
| refused file | « <nom> n'est pas une image. » (the others go through) |
| full | « Bibliothèque pleine (5 000 assets). » |

### E-26 — Art direction
**Content**: a Markdown text area (the style: palette, light, material, what to avoid; up to 5 000 characters), the
reference images (up to 8, dropped or chosen from the media library, with captions; a file chosen from the library becomes GM-only through the visibility function of `services/fichiers.ts` (the E-19 gesture), and the screen says so), « Enregistrer », « Demander à l'assistant » (opens E-12 with a
prefilled request), and after an assistant change a banner « Texte modifié par l'assistant » with « Annuler » (one step).
GM only: a player gets « Page introuvable. ». States: empty « Aucune direction artistique. La génération et l'assistant
travailleront sans style. »; stale version « Ce texte a changé depuis que vous l'avez ouvert. » + « Recharger ».

### E-25 / E-26 — detail of `kanevas-battlemap-assets` (owner of both screens)
Mockups: `docs/maquettes/e25-bibliotheque.html` (GM canonical with the side panel, player, drop with a refused file, removal, states, phone), `e26-direction.html` (GM, empty, stale / limits, player « Page introuvable. »). Components: charte, « Components of `kanevas-battlemap-assets` ».
- **Address and bar.** `/univers/:id/outils/battlemap/assets`, `?onglet=direction` for E-26; the screen answers only when the tool is enabled and visible to the role (`reply.callNotFound()` family of C-5 for the API; the screen « Page introuvable. »). The tabs are « Assets » and, for the GM only, « Direction artistique »; the third (« Génération ») belongs to the generation slice.
- **Drop.** The dialog lists the files and asks the category once (default: the active segment); each image becomes an asset named from its file (extension removed, 80 characters), visible to players, without footprint (`1×1` for `objet`, `vaisseau`, `decor`; none for `sol`, `mur`). The files go one request each: a refused file (not an image, SVG) gives « <nom> n'est pas une image. » and does not stop the others (no size limit is applied to the bytes; the library stops at 5 000 assets); the toast counts the added ones. « Choisir dans la médiathèque » lists the images of the library not already backing an asset; the chosen files keep their visibility.
- **Selection.** Check boxes and shift-click; the bar edits the selection at once (category, footprint, top-down, tags, visibility); a footprint on a `sol` / `mur` is refused. « Retirer… » opens the confirmation with « Utilisé sur N carte(s) » — « 0 carte », « 1 carte », « N cartes » (0 while no map exists); on confirm the rows are deleted, **the files stay** in E-19.
- **Visibility.** The asset's visibility is that of its file (« MJ » mark = file `mj`); changing it goes through `modifierFichier`. A file backing an asset cannot be deleted from E-19 (« Ce fichier est utilisé par la bibliothèque d'assets. »).
- **Search** is on name and tags (substring, case-insensitive, accents folded in code on the rows read); tag filters are an AND.
- **E-26.** « Enregistrer » writes the text with the version read (stale → « Ce texte a changé depuis que vous l'avez ouvert. » + « Recharger »), the previous text kept one step (`texte_precedent`, read by the assistant tool of the assistant slice). A reference image dropped here is added as a `mj` file; one chosen from the media library is turned `mj` with `modifierFichier` and the screen says so; the 9th is refused (« 8 images au plus. »). « Demander à l'assistant » is shown disabled (45 %) until the assistant slice.
- **Player.** E-25 without tab bar, selection, check boxes, add / choose buttons or panel (the card opens nothing); GM-only assets and drafts are absent from the list and from the counts.
- **Phone / tablet.** One column, 2-column grid, 44 px targets, panel as a full-screen sheet, selection bar sticky at the bottom; at 768 px the panel overlays the grid.
- **Panel vs bar.** The selection bar saves at once (toast). The side panel of one asset has its fields (name, category, footprint, tags) saved with « Enregistrer »; its visibility switch and « Retirer… » act at once.
- **More states.** E-25: a search or filter with no result — « Aucun asset ne correspond. » + « Effacer les filtres »; offline — the `Banner` « Connexion perdue » of the shell and the write controls disabled; a failed drop, save or removal — an `Alerte` « Impossible d'ajouter <nom>. », « Impossible d'enregistrer. », « Impossible de retirer. » with « Réessayer », the selection kept; extreme content — a name of 80 characters is cut with an ellipsis on the card and whole in the panel, 10 tags wrap; a full library disables the add buttons (« Bibliothèque pleine (5 000 assets). »). E-26: loading « Chargement de la direction artistique… », error « Impossible de charger la direction artistique. » + « Réessayer », offline as E-25, a text of 5 000 characters scrolls inside its area; the empty state offers the two fields as they are (nothing to press first).
- **Roles.**

| | GM | GM in Player mode | Player | Instance admin (not a member) |
|---|---|---|---|---|
| E-25 | grid, search, filters, category segments; add (drop, media library), select and edit by the bar, panel, remove; sees GM-only assets and drafts | reads as a player: grid, search, filters only, counts of what he sees, no tab bar (the « Direction artistique » tab is absent) | grid, search, filters, counts of what he sees; no write control, no tab bar, GM-only assets and drafts absent (hidden, not refused) | « Page introuvable. » |
| E-26 | everything above | « Page introuvable. » (Player mode hides the GM-only screens) | « Page introuvable. » | « Page introuvable. » |

  The API answers a write of a non-GM `introuvable` and one of a GM in Player mode `refuse` (AD-battlemap-assets-5); a hidden tool answers like an unregistered path.
- **Texts added.** E-25 empty state while the generation tool is absent or disabled: « Aucun asset. Déposez des images. » (the full cadrage text, with « ou lancez une génération », once E-27 exists); one category empty: « Aucun asset dans cette catégorie. »; a footprint on a floor or wall: « Un sol ou un mur n'a pas d'empreinte. ». E-26: the counter turns to the danger tint at 5 000 and typing stops there; no reference: « Aucune image de référence. »; removing a reference (icon button « Retirer la référence <légende> ») acts at once with a toast; offline, the typed text is kept and « Enregistrer » is disabled. « Annuler » of an assistant change (B-98) is built by the assistant slice, not here. The tool hidden from a role is absent from the bar and the screen answers « Page introuvable. ». Vocabulary: « Bibliothèque » is the screen, an *asset* an image of it, the *direction artistique* the E-26 tab.
- **Messages.** The ninth reference: « 8 images au plus. ». Choosing from the media library lists the library's images that back no asset (`GET assets/fichiers-disponibles`).
- **P-26 detail.** Léa opens « Bibliothèque » (step 5 of P-26 as detailed in `docs/parcours.md`); the removal, the stale text and the limit of 8 are the failure paths of steps 1 and 2.

### E-27 — Asset generation
**Content**: left, the **list** (one line = name, category, footprint, optional hint; add, remove, paste lines;
« Lancer le lot » up to 20 lines); right, the **batch**: one row per line with its state (En attente, En cours, Brouillon
prêt, Échec, Interrompu, Accepté, Écarté) and, for a draft, the picture on a neutral grid with « Accepter », « Régénérer… » (a
remark) and « Écarter ». A banner reminds the art direction in force (link to E-26). The tab shows the last batch until every line is accepted or discarded (a draft or a failed line keeps « Accepter / Régénérer / Écarter » or « Réessayer » here; « Régénérer » and « Réessayer » put the line back to waiting and the batch back to running); a batch built by the assistant waits here, *Préparé*, editable, until the GM presses « Lancer le lot »; « Reprendre » (one button for the batch) restarts the *Interrompu* lines; « Arrêter le lot » discards **every line not yet accepted** (waiting, interrupted, draft, failed — the line running ends first and is discarded too), which closes the batch and frees the universe for a new list; a failed line has « Réessayer » and, to give it up alone, « Écarter ». States: no image engine — the tab is
absent; no art direction — « Sans direction artistique, les images seront génériques. » (the batch still starts); engine busy
— « Le moteur d'image est occupé, votre lot attend son tour. »; failure line « Échec : <cause fixe> » + « Réessayer ».

### E-27 — detail of `kanevas-battlemap-generation` (owner of the screen)
Mockup: `docs/maquettes/e27-generation.html` (list being written, batch running, drafts, failure and interruption, prepared batch without art direction, engine busy, extremes, E-25 draft cards, phone, loading and error). Components: **none new**. The slice takes the existing ones and the ones the assets slice specified (charte, « Components of `kanevas-battlemap-assets` »): `Onglets` for the tab, `Pastille` for the state words and « Préparé », `Segments` « count », the asset card's checkerboard thumbnail for a draft, `Alerte` (neutral `avertissement` for the busy engine, danger for a failure), `Banner`, `Champ`, `Menu` / select, `Bouton`, `Dialogue`; no token is added. The design-system guardian could not rule (the repository declares no `design_system` in `.sdlc.yaml`): this list is the author's, to be checked at assembly.
- **Address and tab.** The third tab « Génération » of E-25 (`?onglet=generation`), for the GM outside Player mode only and only while the tool `generation` is accessible (an image engine exists and the tool is enabled and visible to the role); otherwise the tab is absent and `?onglet=generation` shows the first tab. A player, a GM in Player mode and a non-member never see it. The empty state of E-25 gains its full text « Aucun asset. Déposez des images ou lancez une génération. » when the tab exists.
- **The list (left).** One line per asset: name (required, 80), category (the five, as a select), footprint (two numbers 1–20, absent for a floor or wall), hint (optional, 200 characters, « une couchette double, draps froissés »). « Ajouter une ligne », a remove button on each line (« Retirer la ligne <nom> »), and « Coller des lignes » (a text area, one line per asset, `nom ; catégorie ; LxH ; indication`, unreadable lines reported with their number and the others kept). 20 lines at most (« 20 lignes au plus. » and the add buttons disabled). The list is saved while it is edited (state `prepare`, AD-battlemap-generation-8) so a reload keeps it. « Lancer le lot » is disabled with no line or a line without a name, and says « Lancer le lot (N) ».
- **The batch (right).** One row per line: name, category, footprint, the state word (En attente, En cours, Brouillon prêt, Échec, Interrompu, Accepté, Écarté) as a status pill — never colour alone — and, once started, the list on the left becomes read-only text (the lines are the batch's). A draft row shows the picture (a 4:3 thumbnail on the neutral checkerboard of the asset card) with « Accepter », « Régénérer… » and « Écarter »; « Régénérer… » opens a small field « Remarque (« plus usé ») » with « Régénérer » and « Annuler ». A failed line says « Échec : <fixed cause> » and has « Réessayer » and « Écarter »; an accepted line links to the asset in E-25; a discarded line is greyed. A line in progress shows a `role="status"` « Génération de <nom>… ». Progress: « 3 sur 12 » above the rows (lines `brouillon`, `accepte`, `ecarte`, `echec` count as handled).
- **Batch actions.** `prepare`: « Lancer le lot », with « Préparé » (badge of the assistant, shown whatever built it) and the list still editable. `en_cours`: « Arrêter le lot » (a confirmation, « Les lignes non acceptées seront écartées, leurs brouillons supprimés. »). With an `Interrompu` line: « Reprendre » (one button for the batch) and the banner « Le serveur a redémarré pendant le lot. Reprenez-le quand vous voulez. ». `termine`: the tab goes back to an empty list with « Le dernier lot est terminé. » and the list ready for a new one.
- **Banner.** Above the list: the art direction in force (the first 140 characters of the text and « Modifier » to E-26) or, with none, « Sans direction artistique, les images seront génériques. » with « Écrire une direction » — the batch still starts.
- **Drafts in E-25.** A draft is also a card of E-25's grid for the GM, marked « Brouillon » (neutral pill), with only « Accepter » and « Écarter » (no selection box); the card opens no side panel. The category counts of E-25 do not count drafts for a player and count them for the GM in a « Brouillons » segment beside the five (`Segments` « compte ») that shows only when one exists.
- **Live update.** The tab polls `GET lots` every 2 s while a line is `attente` or `en_cours` (the stream of AD-159 belongs to the table), and every 15 s otherwise; a draft appears in its row without a reload. Focus is kept; a new draft is announced by the row's `role="status"`.
- **States.** Loading « Chargement du lot… »; error « Impossible de charger le lot. » + « Réessayer »; offline: the `Banner` « Connexion perdue » of the shell and the actions disabled; engine busy « Le moteur d'image est occupé, votre lot attend son tour. » (neutral `Alerte`, on the running line); a stale click (the line moved meanwhile) « Cette ligne a changé. » and the batch reloads; a library of 5 000 assets: « Accepter » says « Bibliothèque pleine (5 000 assets). ». A failed write of the list: « Impossible d'enregistrer la liste. » + « Réessayer ».
- **Texts and edge cases (the tester's list).**
  - *Empty.* An empty list: « Aucune ligne. Ajoutez-en une ou collez-en plusieurs. »; the « Lot » panel with no batch: « Aucun lot. Écrivez la liste puis lancez. »; a `prepare` batch not started: « Ce lot est préparé, il n'est pas lancé. Relisez la liste puis lancez. » (the rows exist only once started). The counter above the list says « N lignes »; « N sur M » is the batch's progress only. After a restart the tab shows the interrupted batch with the banner of « Batch actions ».
  - *Fixed failure causes* (word for word, from AD-battlemap-generation-3): « Échec : le moteur d'image n'a pas répondu. », « Échec : le moteur d'image a dépassé le délai. », « Échec : le moteur d'image n'a pas rendu une image. », « Échec : la bibliothèque est pleine (5 000 assets). », « Échec : plus de moteur d'image. ».
  - *Loading and refresh.* The 2-second poll replaces the rows in place and keeps the previous content on screen (no spinner); a button whose request is in flight is disabled and says « … » until the answer. A failed action (Lancer, Accepter, Régénérer, Écarter, Arrêter, Reprendre, Réessayer): the `Alerte` « L'action n'a pas abouti. » above the batch, the state reloaded. A draft picture that does not load: « Impossible de charger l'image. » on its row, « Écarter » still offered.
  - *Offline.* The last rows stay displayed, marked « Données peut-être périmées. », and the polling resumes on reconnection.
  - *Tool no longer accessible during a session* (engine removed, tool disabled, role changed): the next poll answers `introuvable`; the tab shows the first tab of E-25 and the batch stays stored, untouched.
  - *Extremes.* A name of 80 characters or a hint of 200 is cut with « … » in a card and wraps in its field; 20 drafts scroll in the right pane (the pane, not the page); « Coller des lignes » reports « Ligne <n> illisible : <raison>. » for each unreadable line and keeps the others.
  - *Interrupted line.* « Interrompu » pill and « Le serveur a redémarré pendant ce lot. »; no gesture of its own (the batch's « Reprendre » or « Arrêter le lot » acts on it).
  - *Stop.* After « Arrêter le lot » is confirmed, the tab shows the empty list and « Lot arrêté. » (instead of « Le dernier lot est terminé. »). A write refused because the batch is no longer in the right state (started elsewhere, already stopped): « Ce lot a changé. » and the batch reloads.
  - *Engine lost mid-batch.* The `plus de moteur` failure reads « Échec : plus de moteur d'image. » on the lines, but the tab is then absent (no engine): E-25 shows its first tab with the `Alerte` « La génération n'est plus disponible. » once; the batch stays stored.
  - *Paste syntax.* One line per asset, `nom ; catégorie ; LxH ; indication`, the category being one of « objet », « vaisseau », « décor », « sol », « mur » (case and accents ignored; footprint left out for a sol or mur); any other category makes the line unreadable (« Ligne <n> illisible : catégorie inconnue. »).
  - *E-25 segments.* « Tous » then the five categories; the « Brouillons » segment (count) comes last and only for the GM.
  - *Failed picture.* P-26's failure line also covers « Impossible de charger l'image. ».
  - *Labels.* The tab labels of E-25 are « Assets », « Direction artistique », « Génération »; an accepted line links « Voir dans la bibliothèque » (opens the asset in E-25).
  - *Not in a journey step.* « Arrêter le lot » and the busy engine are states of step 3 of P-26, not steps of their own; the interrupted-server case is P-26's failure line.
- **Roles.** The tab is the only screen entry; every gesture (Lancer, Accepter, Régénérer, Écarter, Réessayer, Arrêter, Reprendre, the list) belongs to the GM outside Player mode alone, and the « Brouillon » cards of E-25 follow the same line. An instance administrator who is not a member is a non-member.

| | GM | GM in Player mode | Player | Non-member |
| tab « Génération » and its gestures | everything above | absent (reads E-25 as a player) | absent | « Page introuvable. » |
| « Brouillon » cards and segment in E-25 | seen, with « Accepter » / « Écarter » | absent | absent | « Page introuvable. » |
| API `…/lots` | all | `refuse` for a write, `introuvable` for a read | `introuvable` | `introuvable` |

- **Phone / tablet.** The list above the batch in one column, the rows as cards, 44 px targets; at 768 px the two panes stack.
- **P-26 detail.** Step 3: the drafts arrive one by one in their rows; step 4: a `prepare` batch is shown « Préparé » and started by « Lancer le lot » (its creation by the assistant is the assistant slice's, E-27 shows it from a test fixture here).

### E-28 — Map editor
**Layout**: centre, the canvas (grid, floors, walls, elements) with zoom and pan; left, the **tool column** (Sélection, Sol,
Mur, Porte, Poser un asset, Gomme; an « Aimanter à la grille » switch); right, tabs **Bibliothèque** (E-25 grid, searchable, drag to place), **Calques** (list, « Nouveau calque » with a name and a type Sol / Mur / Objet, rename, delete with confirmation — its content goes with it —, eye (editor view only, players never read it), lock, « MJ seul », order) and **Propriétés** (the selected element: position, rotation, mirror, scale, layer, linked sheet; « Dupliquer », also Ctrl+C / Ctrl+V on a multiple selection);
top bar: map name (editable), size and cell size (editable, « Des éléments sont hors des nouvelles limites. » when refused), undo / redo, « Jouer ». The editor is GM only (a player gets « Page introuvable. »). Deleting the map is done from E-10 (row menu « Supprimer… », confirmation; its table state, tokens and owners go with it by `ON DELETE CASCADE`). Resizing a map that has a table state: the fog is extended with hidden cells or cropped, and a token outside the new limits refuses the change with the same message as an element. On a phone the editor is read and move only (drawing needs a pointer; a
banner says so). Writes are the document commands of the core (AD-153), saved as they happen with the version of AD-154.
States: loading « Chargement de la carte… »; save failing « Enregistrement impossible, nouvelle tentative… » (changes kept
locally until saved); stale « Cette carte a changé » + « Recharger »; full « Carte pleine » (limits AD-163); placeholder
« Asset retiré ». Mockup: `docs/maquettes/e28-editeur-carte.html`.

### E-28 — detail of `kanevas-battlemap-editeur` (owner)
Mockup: `docs/maquettes/e28-editeur-carte.html` (editor with the three tabs, the states, light / dark, phone). Components: charte, « Components of `kanevas-battlemap-editeur` ».
- **Address and guard.** `/univers/:id/outils/battlemap/cartes/:cid`; a GM outside Player mode only. A player, a GM in Player mode, a non-member and an unknown or hidden-to-him map all get « Page introuvable. ». The tool disabled: the same, and E-10 lists no composed map.
- **Opening.** The screen loads `GET /:cid` and shows « Chargement de la carte… » until the document is parsed by the core; a read failure is an `Alerte` « Impossible de charger la carte. » + « Réessayer ». The view starts fitted to the map (zoom to fit); zoom 10–400 % by wheel, pinch or the `+` / `−` / « Ajuster » buttons at the bottom right of the canvas; pan by space-drag, middle-drag or two fingers.
- **Tools.** Sélection (V) selects one element by click, several by shift-click or a rubber band, moves them by drag (snapped when « Aimanter » is on, free otherwise), rotates by 90° with R, mirrors with M, deletes with Suppr. Sol (F) paints the active layer's cells with the asset chosen in the library panel (drag to paint, shift-drag a rectangle); the active layer must be of type Sol. Mur (W) draws cell-edge segments by drag, snapped always, with the chosen wall asset; Porte (D) toggles a door on a wall segment (click on it). Poser un asset (A) places the asset chosen in the library panel at each click (or by drag from the panel), on the active layer of type Objet, by its footprint, rotated by the current rotation. Gomme (E) removes what the active layer holds under the pointer (a floor cell, a wall segment, an element). A tool that does not fit the active layer (e.g. Sol on an Objet layer) is **not refused**: the editor switches the active layer to the first of the right type and says so in the live region; if there is none, « Créez d'abord un calque de ce type. ». A locked layer refuses the tool: « Ce calque est verrouillé. » (live region and a tooltip at the pointer).
- **Panels.** Bibliothèque: the E-25 grid (card, search, category segments, tag chips), valid assets only, GM-only ones included with their mark; choosing a card arms the Sol / Mur / Poser tool matching its category (`sol` → Sol, `mur` → Mur, others → Poser); empty library: « Aucun asset. Ouvrez la bibliothèque pour en ajouter. » with a link to E-25 (or none if the tool is absent). Calques: the list top-down = front-to-back, « Nouveau calque » (name 1–40, type Sol / Mur / Objet), per row eye, lock, menu (Renommer, Monter, Descendre, « MJ seul » switch, « Supprimer le calque… »); the 21st is refused (« 20 calques au plus. »); new maps start with the layers « Sol », « Murs », « Objets ». Deleting a layer confirms with what goes with it (« 12 éléments seront supprimés. ») and is undoable. Propriétés: nothing selected — the map's own fields (name, size, cell size); one element — asset name, position (x, y in cells, fraction ≤ 0.5), rotation 0 / 90 / 180 / 270, mirror, scale 0.25–4, layer, linked sheet (« Lier une fiche… » opens a search of readable sheets; « Ouvrir la fiche » and « Délier »), « Dupliquer », « Supprimer »; several — only layer, « Dupliquer », « Supprimer ». Fields act at once (one command each).
- **Top bar.** Name (editable in place, 1–80), size « 30 × 20 » and cell size « 70 px » editable in a popover with « Appliquer » (refused with « Des éléments sont hors des nouvelles limites. » under the field; over 200 « 200 cases au plus. »), visibility of the map to players (the E-10 switch; a hidden map shows the amber `Pastille` « Masquée aux joueurs »), « Annuler » / « Rétablir » (Ctrl+Z / Ctrl+Maj+Z, disabled when empty), a saving indicator (« Enregistré » / « Enregistrement… »), « Jouer » — present, **disabled** with the tooltip « Disponible avec le jeu à table. » until the table slice.
- **Shortcuts** are listed in a « Raccourcis » popover (`?`). Ctrl+C / Ctrl+V copy and paste the selected elements on the same layer, offset by one cell.
- **States.** Beyond the cadrage: « Carte pleine » shows as an `Alerte` with « Retirez des éléments ou agrandissez la carte. » and the offending gesture is rolled back; « Asset retiré » is a hatched-neutral placeholder the size of the footprint with the label, selectable and deletable, never a broken image; an element whose sheet is gone — « Fiche introuvable » in Properties; offline — the shell `Banner` « Connexion perdue » and the queue kept; empty map — a hint « Choisissez un outil à gauche, puis cliquez sur la grille. » that vanishes at the first command.
- **Phone / tablet.** ≥ 1024 px: canvas + tool column + side panel. 768 px: the panel is an overlay opened by a « Panneau » button. 390 px: read, zoom, pan and select / move only; drawing tools are hidden and a `Bandeau` says « Le dessin demande un pointeur : utilisez un écran plus large. »; targets 44 px.
- **Roles.** GM outside Player mode: everything. Others: « Page introuvable. » (the document a player sees comes only through E-29 and E-30).
- **E-10 morceau.** « Nouvelle carte » ▸ « Carte composée » opens a `Fenetre` with the name (1–80), width and height in cells (1–200, defaults 30 × 20 from the E-20 setting `taille de case par défaut` for the cell size only) and creates the map, then opens E-28; the row of a composed map shows its size; its title opens E-28 (GM); the row menu « Supprimer… » confirms with the map name (« Cette carte sera supprimée avec ses calques et ses éléments. ») — the table slice adds the table state to the message.
- **E-20 morceau.** `battlemap/cartes` setting « Taille de case par défaut » (integer 20–300 px, default 70), read at creation only; a map keeps its own.

### E-29 — Play
*Target description of the whole screen: what `kanevas-battlemap-table` builds is ruled by the note « Built so far » below and by the detail section after E-30.*

**GM**: the map full width, a tool strip (Pions, Brouillard: Révéler / Masquer, pinceau / rectangle / pièce, Vue partagée), a
side list of tokens (show / hide, owner, remove), a status « Écran joueurs connecté / Aucun écran joueur connecté » (from the displays connected to the stream, AD-159), a
« Écran joueurs » button (copies / opens the E-30 address), a **Calques** menu (one switch per layer shown to the players), « Ajouter un pion » (a dialog: a sheet by search, an asset of the library, or a plain disc; a name; an optional owner among the members), on a token « Lier une fiche… », « Ouvrir la fiche » on any element or token that carries a readable one (opens it in a panel, for the GM and the players), « Pièce » reveals the room around the clicked cell (walls and doors close it), « Réinitialiser la table… » (confirmation). He sees the fog as an
amber hatched veil over the full map (GM view), so he can see what the players cannot. **Player**: the revealed map only, her
tokens drag-movable, « Suivre le MJ » toggle (default on, kept in the browser, nothing stored server-side); with remote play off (E-20) she sees the tokens move but cannot drag them, a connection badge. States: not started « La partie n'a pas
commencé. » (map hidden or no table state yet: the table state is created when the GM first opens « Jouer »; every layer not GM-only is shown to the players by default, including a layer created later — the table stores the layers the GM hides, not those shown); connection lost « Connexion perdue. » (map kept, actions disabled); token
not hers « Ce pion n’est pas à vous. » (built by `kanevas-battlemap-distance`, « A token that is not hers » below). Mockup: `docs/maquettes/e29-jeu.html`.
*Built so far:* the table slice built the screen, `kanevas-battlemap-distance` the player's drag, the « Jeu à distance » setting and « Ce pion n’est pas à vous. » (detail below); « Calques » is a tab of the right panel, not a menu. The detail section below (« E-29 / E-30 — detail of `kanevas-battlemap-table` ») rules.

### E-30 — Table display
Chrome-less, read-only, black ground, the shared view of the GM with the revealed area; no tokens list, no control; a discreet
« En attente du MJ » when no view has been shown; it re-joins by itself and fades a small « Reconnexion… » badge. Opened by any member
account (the GM uses a second window or a table account); it shows what a player sees, never more; for a map hidden from players the display answers « Page introuvable. » like E-29 does.

### E-29 / E-30 — detail of `kanevas-battlemap-table` (owner of E-29 and E-30)
Mockups: `docs/maquettes/e29-jeu.html` (GM tool strip, tokens list, fog veil, the states, light / dark, phone) and `docs/maquettes/e30-affichage.html` (the display, its two states). Components: only existing ones (`Fenetre`, `Onglets`, `Interrupteur`, `Pastille`, `Segments`, the avatar); the slice adds no component to the charte, so `docs/charte.md` has no section for it.
- **Addresses and guard.** E-29 `/univers/:id/outils/battlemap/cartes/:cid/jeu`, E-30 `…/affichage`. Any member who reads the map opens E-29 (GM outside Player mode: the GM view; everyone else: the player view) and E-30 (always the player view). A non-member, an unknown id, a map hidden from the caller and a disabled tool get « Page introuvable. » on both. Opened by the GM, E-29 creates the table state if it has none (first « Jouer »).
- **« Jouer » (morceau de E-28).** The editor's button becomes active and opens E-29 on the same map; E-29 has « Modifier la carte » in its bar to go back.
- **E-29 GM.** Top bar: map name, the status (« Écran joueurs connecté » with a teal dot / « Aucun écran joueur connecté » grey, never an error), « Écran joueurs » (opens E-30 in a new window; the menu entry « Copier l'adresse »), « Réinitialiser la table… » (a `BoiteDialogue` that names what goes: « Les pions, le brouillard et la vue partagée seront effacés. »), « Modifier la carte ». Left, the tool column: Pions (move, select), Révéler, Masquer (each with a mode: pinceau 1 / 2 / 3 cases, rectangle, pièce), Vue partagée (a toggle: while on, each pan or zoom of the GM, 300 ms after it settles, is the shared view; off, the display keeps the last one; « Effacer la vue » returns it to « En attente du MJ »). Canvas: the full map, the fog as an amber hatched veil (`--mj-trame`) over what players do not see, tokens as discs or asset images with their name below, a hidden token translucent with a crossed-eye mark, a selected token ringed. Right panel, two tabs: **Pions** (list: name, owner or « Sans propriétaire », eye, menu with « Lier une fiche… » / « Délier », « Ouvrir la fiche », « Propriétaire… », « Retirer le pion »; « Ajouter un pion » at the top) and **Calques** (one switch per layer of the document: « Visible des joueurs »; a GM-only layer is shown locked on « MJ seul »). « Ajouter un pion »: a `Fenetre` with three entries (Fiche — a search among the readable sheets, then the name defaults to its title —, Asset — the E-25 grid, valid assets —, Disque — name only), a name 1–40, an optional owner among the members; the token lands on the free cell nearest the centre of the view. « Ouvrir la fiche » (on a token or an element that carries a sheet) opens the sheet in a side panel (title and sections as E-9 gives the reader), for the GM and for players. *(`kanevas-navigation-univers`, B-167: this panel **is** the annex panel E-43, not a second one; every « Ouvrir la fiche » of E-28 / E-29 that opens it — on a selected token or element, in the Pions list menu, in Propriétés — becomes « Fiche », and « Ouvrir la fiche » lives only inside E-43, where it leads to E-9. A player reaches it by clicking a token or element (it selects, as for the GM), then « Fiche »: the same access as today, one click more; the matrix rule — absent when the caller does not read the sheet — is unchanged.)* A token is moved by drag, snapped to whole cells; movement is free (walls and fog do not stop it, for the GM and — `kanevas-battlemap-distance` — for the players).
- **E-29 player.** The revealed map and the visible tokens, no tool column, no tabs but the « Ouvrir la fiche » panel (E-43, opened by « Fiche » on a selected token: B-167); a « Suivre le MJ » switch (default on, kept in the browser): on, the view is the GM's shared rectangle when there is one; off or none, the player zooms and pans freely. A player drags her own tokens (« Her token » below).
- **E-30.** Black ground, no chrome, the cursor hidden after 3 s without movement; the player view fitted to the GM's shared rectangle (letterboxed on black); « En attente du MJ » in discreet text at the centre when there is no view; « Reconnexion… » small badge in a corner while the stream is down. Nothing is clickable.
- **States.** Loading « Chargement de la partie… » (E-29, E-30 the black ground only); « La partie n'a pas commencé. » for a player or the display when the map has no table yet (or the GM has not opened « Jouer »); « Connexion perdue. » on E-29: the map stays, the tools are disabled, the state is refetched on reconnection; « Cette table a changé » with « Recharger » after a second stale write; a token over a removed asset draws a disc with its name (the GM also sees « Asset retiré » in the list); a 200-token table: « Table pleine » `Alerte` and the add refused; a reveal or token outside the map is impossible by the tools (no message).
- **Roles.** GM outside Player mode: everything. GM in Player mode, player, table account: the player view, read-only. The status « Écran joueurs » is for the GM only.
- **Roles matrix (E-29 / E-30).** Tool column, Pions and Calques tabs, « Ajouter un pion », « Réinitialiser la table… », « Écran joueurs » status, « Effacer la vue »: GM outside Player mode only; for anyone else they are **absent** (not disabled), and a GM-only layer's title is never sent to a player. « Ouvrir la fiche » (« Fiche » opening E-43 with `kanevas-navigation-univers`, B-167): present for everyone on a token or element whose sheet the caller reads; when the caller does not read it the entry is **absent** (no refusal, no hint that a sheet exists). « Suivre le MJ »: player view only. The table account is an ordinary member (player view). A GM in Player mode leaves it with the existing Player-mode toggle of the bar (no new control). « Ce pion n’est pas à vous. » does **not** exist in this slice (no player moves a token); the detail of `kanevas-battlemap-distance` replaces this and the drag lines.
- **More states (E-29 / E-30).** *Empty*: no token → the Pions tab shows « Aucun pion. » with the « Ajouter un pion » button; a map fully under fog → the player and the display show the black ground inside the map frame, no message (« En attente du MJ » is about the view only). *First load failed*: « Impossible de charger la partie. » with « Réessayer » (E-29), the black ground only (E-30, it retries by itself). *A write fails* (drop, reveal, add, reset): an `Alerte` « L'action n'a pas abouti. », the token returns to its cell, the add dialog keeps its input. *Offline*: the last image stays displayed; on E-29 « Connexion perdue. » replaces the display status for the GM (the status could be false) and the tools are disabled; on E-30 the « Reconnexion… » badge is the same state; after reconnection the state is refetched and replaces what was shown. *Extreme*: a token name (40 characters) and an owner name are ellipsised under the disc and in the list (full name in the tooltip); stacked tokens are drawn in creation order; at 390 px the list stays scrollable at 200 tokens. « Table pleine » `Alerte`: « Cette table est pleine (200 pions). » — the add button is disabled, nothing else changes.
- **Vocabulary.** « partie » is the session as the people at the table live it (loading, not started); « table » is the saved state (reset, changed, full). Both stay as written; « Calques » is the right-panel tab (the older paragraph's « menu » is superseded).
- **Out of scope.** Getting the TV's browser to the address and signed in without a keyboard (casting, QR code, device pairing) is not delivered here: the table account is opened once by any means the household has (kept in B-105's « any member account »).
- **Mockups.** `e29-jeu.html` and `e30-affichage.html` are indicative sketches; where they differ from this text (no « Modifier la carte », « Ajouter un pion », sub-modes, owner menu, the « Masqué aux joueurs » / « visible » wording, the white-ringed token), this text rules; « Suivre le MJ » sits at the bottom right of the canvas and the « Connexion perdue. » band at the top of it.
- **Phone / tablet.** ≥ 1024 px: canvas + tool column + panel. 768 px: the panel is an overlay (« Panneau »). 390 px (GM): the canvas, the tool column at the bottom as a bar of 44 px targets, the panel as a bottom sheet; revealing and moving by touch work; a two-finger gesture pans and zooms.
- **E-10 morceau.** For a player, the title of a composed map opens E-29; for the GM it still opens E-28. The row menu « Supprimer… » now says « Cette carte sera supprimée avec ses calques, ses éléments, sa table de jeu et ses pions. » and the deletion cascades.

### E-29 player / E-20 — detail of `kanevas-battlemap-distance` (adds to E-29; E-20 morceau)
Mockup: `docs/maquettes/e29-joueur.html` (one frame per state of the player's E-29: her token, the guard's refusal, the connection badge, remote play off, no token; dark and light, phone width). Placement: the « Suivre le MJ » switch bottom right, the `Alerte` bottom centre, the badge top right. Components: charte, « Components of `kanevas-battlemap-distance` ». Rules: ARCHITECTURE.md, AD-battlemap-distance-1 to 5.
- **Inherited states.** The base states of the table slice (« Chargement de la partie… », « La partie n'a pas commencé. », « Impossible de charger la partie. » with « Réessayer ») apply to the player as they are; this section adds to them.
- **Her token.** On the player view of E-29, when remote play is on and she owns at least one visible token, every visible token can be grabbed (mouse, finger or stylus); the tokens in `mesPions` (hers) carry a ring in the accent colour so she finds them. A token always lands on whole cells (snapped), keeps its footprint inside the map (the drag stops at the edge, nothing is sent outside) and may be dropped anywhere else, walls and fog included. While she holds it, it follows the pointer and a dashed outline shows the cell it will take; on the drop the token stays on the dropped cell, dimmed (60 %), until the server answers (no local change of the state, AD-battlemap-distance-4): then it shows at its confirmed cell, and the others see it move (≤ the table slice's bound). When two tokens lie under the pointer, hers is taken first, else the last drawn; two of hers on one cell: the one created last. The grab zone is at least 44 px on screen at any zoom. On a phone the token is dragged by a long press of 250 ms (a short move pans the map, as before). By keyboard: Tab to a token, Enter grabs it, the arrows move it one cell, Enter drops it, Esc cancels (charte, `PionTable`).
- **No token.** She owns no visible token (or only hidden ones): no ring, no grab and no hint; with remote play on, no line either — the screen is the table slice's player view. With remote play off she sees the line « Seul le MJ déplace les pions. » like everyone else.
- **A token that is not hers.** She may try: the screen holds no rule, the server decides. The drop is refused, the token goes back to its cell and an `Alerte` « Ce pion n’est pas à vous. » shows for 4 s (the same for a token the GM re-assigned, hid or deleted meanwhile). The same `Alerte`, 4 s, carries « L’action n’a pas abouti. » for any other failure.
- **Remote play off.** The rings and the drag are absent (not disabled, no hint); a quiet line under the bar, « Seul le MJ déplace les pions. », tells why. She still sees the tokens move and the fog open. If it is switched off while she holds a token, the drop is refused (`jeu_a_distance_coupe`): the token returns without a message and the line appears after the refetch. The same refetch (stream event, reconnection or reload — never a timer) brings every change made while her screen is open: remote play switched back on (the rings and the drag come back), a token given to her or taken from her (the ring appears or goes), a token deleted (it leaves the map).
- **Her connection.** While the stream is down (AD-battlemap-table-6), the player's E-29 shows the small badge « Reconnexion… » top right (the badge of E-30, same component) instead of the GM's « Connexion perdue. » band; her drag and the rings of her tokens are withdrawn, the map stays as it was; on reconnection the state is refetched, the badge fades and the rings and the drag come back. Nothing is lost, nothing to click. If the connection drops while she holds a token, the pointer is released and the token returns to its cell; a drop that fails on the network gives the `Alerte` « L'action n'a pas abouti. ».
- **Hidden map, stale version.** A map hidden by the GM (E-10) answers « Page introuvable. » to the player at her next read (refetch, reconnection or reload), and to a drop made meanwhile (the screen is replaced by « Page introuvable. », as for a read); the table's « Cette table a changé » band is never shown to a player: a stale move is refetched silently (AD-battlemap-distance-4).
- **Roles matrix (replaces the table slice's for the drag; the rest of that matrix stands).**

| Role | Remote play on | Remote play off |
|---|---|---|
| Player owning ≥ 1 visible token | rings on hers; drag on every visible token, only hers accepted (else « Ce pion n’est pas à vous. ») | no ring, no drag; line « Seul le MJ déplace les pions. » |
| Player owning none (the **table account** included: an ordinary member with no token — nothing else makes it read only) | read only, no ring, no hint | read only; the line |
| GM in Player mode | as the player he plays (his own tokens: none unless assigned), line shown when off | same |
| GM outside Player mode | unchanged: moves any token, sets the owners, no line | unchanged |
- **E-20 (morceau).** The card of `battlemap/cartes` shows the switch « Jeu à distance » (on by default), with the helper « Les joueurs déplacent eux-mêmes leurs pions sur la table. », at the universe level only (no system value, unlike « Taille de case par défaut »), always visible and saved on the flip (no « Remplacer » step); nothing else is built for E-20.
- **Phone / tablet.** The ring is a 44 px target at 390 px (the grab zone is 44 px at any zoom); the line « Seul le MJ déplace les pions. » wraps under the bar.

### Closure
- B-96/B-97 → E-25; B-98 → E-26 (+E-12); B-99 → E-27; B-100 → E-12 (skills); B-101/B-102 → E-28; B-103 → E-12 → E-28; B-104 → E-10, E-28; B-105 → E-29, E-30; B-106/B-107 → E-29; B-108 → E-29; B-109 → E-29; B-110 → E-20. Holds.
- Screens **modified**: E-10 (« Carte composée » entry, whose creation dialog asks a name and a size, the composed maps in the list, and a « Supprimer… » row menu for the GM; the title of a composed map opens E-28 for the GM and E-29 for a player), E-20 (the three tools and their settings: default cell size, remote play on/off), E-12 (blocks for the events of the tools), E-9 (a sheet linked from a token: nothing to change), the bar (the « Bibliothèque » entry).

### E-12, E-26, E-27, E-28 — detail of `kanevas-battlemap-assistant`
Owner of nothing new: **no screen**, and one component (`BandeauAnnulable`, charte § 4); it adds three blocks to E-12's registry, the « Demander à l'assistant » button and the « Annuler » banner to E-26, and the arrival points of the links. Mockup: `docs/maquettes/e12-battlemap.html`. `bm_lancer_lot` **prepares** a batch and never starts it: starting is the GM's gesture in E-27 (the stub's answer says so: « Il reste à le lancer depuis la génération. »).
- **E-12 blocks** (under the answer, one line per event, like « Écrit par l'assistant »; the existing block shape): « Direction artistique modifiée » + « Ouvrir » (E-26 `?onglet=direction`); « Lot préparé : 10 assets » + « À lancer par vous. » + « Ouvrir » (E-27); « Carte « Cantine » composée » + « Ouvrir » (the answer's text, not the block, gives the size and says the map is hidden from players) (E-28). One block per composed map even if several batches were applied. Link followed → the panel closes on a phone.
  - *Block states.* Loading: none (the block is drawn with the answer, from the event). Empty: no event, no block (a refused write shows the refusal in the answer's text only). Error/Offline: « Ouvrir » is a plain link — the target screen shows its own state (offline: the browser's, then the screen's « Connexion perdue »). Target gone (map deleted, tool disabled or hidden since): the target's own « Page introuvable. ». Extreme: a long map or batch name wraps inside the block (never truncated); a batch of 20 lines is one block, « Lot préparé : 20 assets ». A full map (« Carte pleine ») is a refusal in the answer, no block.
- **Refusals in the answer** (no event, no block; the assistant restates them in its own words): « L'asset <id> n'existe pas dans la bibliothèque… » (it names the missing thing and builds the rest); « Le texte a changé depuis que vous l'avez lu. Relisez-le. »; « Un lot est déjà préparé ou en cours. Ouvrez-le dans la génération. »; « Introuvable. »; the map's limit (« Carte pleine »). Only assets of the library are ever placed: the check is the refusal above, and E-28's library panel (where the GM sees what is on the map). A player asking for a map, a direction or a batch has only `bm_lister_assets`: the assistant answers it cannot (the stub names the tool: « … ne fait pas partie de ceux dont vous disposez »; a real model words it its own way) and nothing is written; the absence of a block and of a write is what a test checks, not the free text.
- **E-26.** « Demander à l'assistant » (GM, next to the title of the Direction tab) opens E-12 with a prefilled, unsent request (text per AD-battlemap-assistant-7); the panel already open with a conversation or a typed draft keeps it: the request is **added** to the field after the draft, never sent and never replacing. Assistant unavailable (no token, `assistant_indisponible`): the button is absent, like E-12 itself. After an assistant write: a banner under the title « Texte modifié par l'assistant » + « Annuler » (`BandeauAnnulable`, charte § 4 « Reversible notice »; not the `Bandeau`) shown while the server says `source = 'assistant'`, so it survives a reload. States of the banner: *Default* as above; *Loading*: « Annuler » disabled with its label « Annulation… » until the answer; *Done*: « Texte précédent rétabli. » (status line), the banner goes; *Error* (other than a stale version): « L'annulation a échoué. Réessayez. » + « Annuler » enabled again; *Stale version*: « Ce texte a changé depuis que vous l'avez ouvert. » + « Recharger »; *Offline*: « Annuler » disabled, with « Connexion perdue : « Annuler » est désactivé. »; a hand save also removes it. GM only; a player has no E-26.
- **E-27.** A batch built by the assistant shows the badge « Préparé » on its header (a header badge, not a line state: the batch is Préparé until the GM starts it). Without an image engine E-27 is absent (tab hidden), so is the block's « Ouvrir » target: if the engine goes after the preparation, « Ouvrir » leads to « Page introuvable. » and the lot stays until the engine is back. Names of 20 lines wrap.
- **E-28.** A map composed by the assistant is hidden from players (E-10 shows « MJ seul »; the answer says « cachée aux joueurs »), editable like any other; it opens with no particular mark.
- **Roles** (the matrix, E-12 row, carries the same): GM: the eight tools, all three blocks, the button, the banner. Player: `bm_lister_assets` only — no block, no button, E-26/E-27/E-28 « Page introuvable. ». Account with no role: no assistant (E-12 absent, hidden).
- **Closure.** B-98 → E-26 + E-12; B-100 → E-12 (skills, no screen); B-103 → E-12 → E-28; P-26 step 4 → E-12 → E-27; P-27 step 3 → E-12 → E-28. Deviation from scope: none.

## Screen details for `kanevas-carte-spatiale` (scope)

> Scoping proposed on 2026-11-11 (`epic/kanevas-carte-spatiale`). Format: web, desktop and phone, pointer or touch; the map is a canvas
> (2D), the rest is the usual layout. Vocabulary: « système », « astre » (star, planet, moon, comet), « élément » (ship, city, station, base: not celestial), « zone » (ring or cloud), « orbite », « heure », « ancrer ».
> Visual bar (Monsieur, 2026-11-11): the system map and the illustrations must be **more beautiful than Éneria's today** (`carte-interactive/systeme.html`, `astres.py`); each celestial body is drawn on the map with its engine illustration, never as a plain disc. The recette judges on captures, compared with Éneria's.
> Mockups: `maquettes/e23-carte-systeme.html` (E-23), `maquettes/e24-reglages.html` (E-24, `kanevas-carte-spatiale-reglages`).

### Information architecture

Objects: a **galaxy** (E-21) holds **systems**; a system holds **bodies** (star, planet, moon, comet — `astre`), **zones** and **elements** (non-celestial: ship, city, station, base — `élément`, B-96); a body, zone or element may link to a **sheet**. A system is
**drawn** (nobody wrote it: the generator gives it) or **defined** (it has a row, its interior is stored and edited by the GM; « Ancrer ce système » is the act that defines a drawn one). Screens:

| Screen | Reached from | Serves to |
| E-21 (amended) | the tool, as today | « Ouvrir le système » on the panel of a star, drawn or defined; « Réglages du générateur… » (GM); the existing « Secret (MJ seul) » switch on a system, drawn or defined (B-97) |

**What `kanevas-carte-spatiale-etoiles` changes on E-21** (no new control, no new text): the drawn stars are those of the Rust core, at Éneria's places (one star at most per block of 5 × 5 hexagons, AD-etoiles-1), so the same dots appear on the same hexagons for the two bindings and for every visit. Around a defined system that is not promoted, the six neighbouring hexagons hold no drawn star, for the GM and for a Player alike; around a promoted system nothing moves. States, texts and roles are those of E-21 above.
| E-9 Sheet (amended) | the sheet, as today | gains the block « Sur la carte spatiale » (below) |
| E-23 System map | E-21; the « Sur la carte spatiale » block of a sheet (E-9); a shareable link | read the system, see and open the illustrations, follow links; GM: move, name (« Modifier… »), link, add a body, a zone or an element, remove, set the transition radius, anchor, hide an element |
| E-24 Generator settings | E-21 (GM) | settings and catalogue of aspects of the galaxy |

#### Deep link (`kanevas-carte-rendu-liens-profonds`, B-119, P-29 « Share a place »)

- Address: `/univers/:id/outils/swn/galaxie/:gid/interieur/<q>/<r>/astre/<cle>`, a second path of the E-23 screen (a file of `ecrans/` of its own, no router edited, AD-16); the screen hands the `cle` to the system page, which selects that body and opens its panel on arrival.
- The copied address carries the numeric universe id (`/univers/5/…`); the server redirects it to the readable form of the universe (`/univers/<name>/…`, AD-146), so the address bar after opening differs from the copied one: the same page.
- « Copier l'adresse » sits in the panel of a body (a small `Bouton` with the `Copy` icon, no new component) and copies the address above with the **origin of the page**, never the player mode (`?mode=joueur` is not in it); the confirmation is the toast « Adresse copiée. » (charte, Feedback), and where the browser refuses the clipboard the address is shown in the panel in a `ValeurCopiable` to copy by hand (no toast: a failure is never a toast).
- Unknown `cle` in a readable system, hidden or unknown system, no role: the same « Page introuvable. » as an unknown id, same bytes (the page of `ui/PageIntrouvable`); no body has a secret of its own, so a body is unreadable only when its system is.
- A body chosen on the map does not rewrite the address (only the copied link carries it); the back button leaves the system as before.
- Wording: the gesture is « Copier l'adresse » everywhere (the mockup `e23-rendu.html` shows it so); the English « Copy the address » elsewhere in this file names the same gesture.
- Roles: « Copier l'adresse » is offered to whoever reads the panel — Player, GM, GM in Player mode (the copied address is the same, never `?mode=joueur`); no role and a hidden system see « Page introuvable. » before any panel. A visitor with no session is sent to the sign-in page; after signing in she lands on the home page, not on the address (the sign-in keeps no return address: a limit of the app, not of this slice).
- States of the arrival:

| State | What is seen |
|---|---|
| loading | « Chargement du système… » (as E-23); the panel of the body opens as soon as the system is read, with no flash of another body |
| error | the core not loading: the list of bodies replaces the canvas; the body of the address is selected in that list, its panel is open and « Copier l'adresse » stays offered |
| unknown `cle` | « Page introuvable. » of the whole page, same bytes as an unknown system (a test compares them) |
| offline | « Connexion perdue. »; « Copier l'adresse » stays active (it copies locally, writes nothing) |
| clipboard refused | the panel shows the label « Adresse de l’astre » with the address in a `ValeurCopiable`, selected, no toast |
| empty | not applicable: an address always names a body |
| long content | a long body name wraps in the panel (the toast is the fixed « Adresse copiée. », it holds no name); a nameless body reads « Astre sans nom »; the address in `ValeurCopiable` wraps at 390 px, no horizontal scroll |

- Criteria:
  - Given the address of Clyra II copied from its panel, when it is opened in a new page, then Clyra opens with Clyra II chosen and its panel open.
  - Given Léa and the address of a body of a hidden system, when she opens it, then she reads « Page introuvable. », byte for byte as for an unknown system.
  - Given a `cle` that is no body of a readable system, when the address is opened, then the page is « Page introuvable. ».
  - Given a clipboard that refuses, when « Copier l'adresse » is pressed, then the address appears in the panel and no toast shows.
  - Given the GM in Player mode, when he copies an address, then it holds no `?mode=joueur`.
  - Given a slow read, when the address is opened, then « Chargement du système… » shows and the body's panel opens at the end with no flash of another body.
  - Given the core failing to load, when the address is opened, then the list of bodies replaces the canvas, the body of the address is selected and « Copier l'adresse » stays offered.
  - Given a lost connection, when « Copier l'adresse » is pressed, then it still copies the address and « Connexion perdue. » stays shown.
  - Given a body with a very long name, when its panel opens at 390 px, then the name wraps and the page has no horizontal scroll.
  - Given a visitor with no session, when she opens the address, then she is sent to the sign-in page, and after signing in she lands on the home page (no return address is kept).

### Roles × screens

| Screen | Player | GM | GM in Player mode | No role |
| E-23 | reads every body and zone, the elements the GM left readable, illustrations included; follows the links of readable sheets (text version, `-systeme`: a hidden system « Page introuvable. », no action); « Copier l'adresse » in the panel of a body | all, plus: move, name, modify, link, transition radius, add, remove, anchor; for an element: « Déplacer », « Poser sur un astre », « Modifier… », « Réservé au MJ », « Retirer »; « Illustrer la fiche » | as Player | « Page introuvable. » (hidden, not refused) |
| E-9 block « Sur la carte spatiale » | lines of readable elements, bodies and systems only; no block when none | as Player, plus the lines of « Réservé au MJ » elements with the badge « MJ seul » | as Player | « Page introuvable. » (the sheet is not readable) |
| E-24 | « Page introuvable. » (the entry is not shown) | reads and edits | the entry is shown, the screen opens read-only with « Mode joueur actif. » | « Page introuvable. » |

**Visibility (decision of Monsieur, 2026-11-11).** Everything the draw produces — stars, planets, moons, belts, comets, nebulae, anomalies — and the celestial zones are **always visible** in a system the reader sees: no body has a secret. What hides is (1) a **whole system**: for a Player its hexagon on E-21 is an empty cell (no star, no name), the routes towards it are gone, and its address answers « Page introuvable. » (B-97); (2) one **non-celestial element**, marked « Réservé au MJ »: absent for a Player — no slot, no count, no line in the list, no link from a sheet. The interior of a drawn system is readable by whoever reads its star on E-21 (confirmed by Monsieur).

### E-23 — System map

**Content**: a canvas with the star at the centre (companions at their orbit and hour), one orbit ring per body, at its own orbit, a moon's around its planet (checkbox « orbites »), the 12 hours (checkbox « heures »; 12 at the top, 3 at the right), bodies and
moons drawn as their engine illustration (a lit sphere with its surface, atmosphere and shadow, a star with its corona; the sprite is redrawn by the core at the size of the body, which is the same at every zoom: only its position follows the zoom, AD-echelle-1), ring and cloud zones, the elements (an icon of the kind on a coloured ring, a label; an element placed on a body is drawn round it when it orbits — a station, a ship, a field of asteroids, or any element given a rank round the body (`carte-allure`) — and is otherwise on its surface, not drawn; either way it is listed under « Lieux » in the body's panel, CS-9), the transition circle with the exits towards neighbouring systems (one per route readable by the reader as on E-21 — public, or any for the GM outside Player mode — towards a system readable by the reader, at the hour of the neighbour; a private route or a secret neighbour draws nothing, leaves no gap and no count), a side panel (below the
map on a phone) and a list of the bodies (text alternative, also the fallback when the core cannot run). Panel of a body: illustration, its name (visible to every reader of the system; only a body without a name (drawn nobody named, or defined without one) reads « Astre sans nom », for everyone), type, « Orbite 4 · 7 h » (and the
hexagon `q, r` of the system), link to the sheet or nothing, its description (plain text), « Voir l'illustration » (dialogue, high definition, zoom), and for the GM: « Déplacer », « Modifier… » (name, description, type from the catalogue, size, aspect preset and seed; for a zone, its parameters), « Lier à une fiche… »,
« Illustrer la fiche », « Retirer ». Panel of an element: name, kind, place (« Orbite 4 · 7 h » or « Sur Vael II »), description, link, and for the GM « Déplacer », « Modifier… », « Lier à une fiche… », « Réservé au MJ » (the `secret` switch: the only one on this screen), « Retirer ». The header menu of a system holds « Rayon de transition… » (GM). Two bodies may share an orbit and an hour: the map draws them side by side, nothing is refused. Header: system name or « Système sans nom (q, r) », mark « Tiré » or « Défini ». GM: « Ancrer ce système » (dialogue: « L'intérieur de ce système sera figé tel que vous le voyez ; les réglages du générateur ne le
changeront plus. »), « Ajouter un astre », « Ajouter une zone », « Ajouter un élément ». Any first edit of a drawn system asks the anchoring first.

| empty | a defined system with no element: GM « Ce système est vide. Ajoutez un astre. » ; Player « Rien à voir dans ce système pour l'instant. » (a drawn system is never empty: the generator draws 4 to 12 bodies; a system placed by hand starts empty) |
| loading | « Chargement du système… » (the core loads first; each body appears with a blurred low-resolution version of its illustration, then the sharp one: never a flat disc held on screen) |
| error | illustration not arriving: the body shows the low-resolution version, « Illustration indisponible. » + « Réessayer » ; core not loading: the list of bodies replaces the canvas, « La carte ne peut pas s'afficher ici. » |
| offline | the view stays, « Connexion perdue. » banner, writes disabled, illustrations already seen stay |
| refusal | system not readable: « Page introuvable. » ; a write by a non-GM is not offered |
| long content | 12 bodies, 4 moons each, 5 companions: labels collapse at the zoom-out; 80-character names truncated; a very high orbit extends the canvas, the view fits it |
| conflict | « Cet astre a changé depuis que vous l'avez ouvert. » + « Recharger » |

Criteria:
- Given Antor, GM, on a drawn system of the Éneria seed, when he opens it twice, he sees the same star, the same bodies at the same orbits and hours, marked « Tiré ».
- Given Antor moving a planet of a drawn system, then the anchoring dialogue appears first; once confirmed the mark reads « Défini » and the planet is at its new hour after a reload.
- Given Léa, Player, on a system where Antor set a station « Réservé au MJ », she sees all the bodies, anomaly included, and neither the station, nor a blank place, nor a count, in the map, the list or the sheet links; in Player mode, Antor sees what she sees.
- Given Antor hiding the drawn system (3, −5), Léa sees on E-21 an empty cell there, no route towards it, and its address answers « Page introuvable. »; in Player mode, Antor sees the same.
- Given Antor placing a ship on a planet, then moving the planet, the ship follows it; removing the planet asks the confirmation « Retirer Vael II ? Son élément (1) sera retiré. ».
- Given the captures of E-23 at desktop and 390 px in every theme, each body is drawn with its engine illustration and the map is judged more beautiful than Éneria's system map, side by side.
- Given the captures of E-23 at 390 px (and at desktop) on a system with 12 bodies, moons, a belt and elements, no label overlaps a body, an element or another label (labels move off, shorten or collapse at zoom-out, never overlay); « Aubépine (ville) » never covers « Vael II », nor a ship's label the belt.
- Given Antor named a planet « Vael IV », Léa reads « Vael IV » on the map, in the list and in the panel; the same planet drawn and never named reads « Astre sans nom » for both. A name is never a per-body secret.
- Given the recette, the captures of the system map and of the illustrations (every theme, desktop and 390 px) are laid side by side with Éneria's `carte-interactive/systeme.html` and its `astres.py` thumbnails; the recette fails if the new rendering is not judged more beautiful.
- Given a planet linked to a sheet Léa cannot read, she sees the planet without link; given one linked to a readable sheet, she follows the link, and the sheet shows « Sur la carte spatiale ».
- Given the body's panel at 390 px width, when Léa taps a planet, the panel opens below the map with its illustration, name, « Orbite 4 · 7 h ».
- Given the core failing to load, the list of bodies shows with the message and every panel action stays usable.
- Given Antor, « Illustrer la fiche » on a linked body adds the image to the sheet's illustration through the media library, visible as the sheet's own rules decide.

### E-23 — elements (`kanevas-carte-spatiale-elements`, B-96, P-22.4, P-22.5, P-26)

*Drawing.* An element is an icon of its kind (`vaisseau`, `ville`, `station`, `base`, `autre`) on a coloured ring, with a label (the name, truncated at 80 characters); a field of asteroids (`amas`) has no icon and no ring: 30 lit rocks of its materials round its place. Placed by orbit and hour it sits on the orbit. Placed on a body (`carte-allure`, amending CS-9), a station, a ship, a field, or any element with a rank round the body, turns round the body as the reference map draws its satellites: at the body's drawn radius × 1.45, plus one moon step per rank, plus half the mark, at its bearing (hour 0 up), its orbit a faint circle once zoomed in as a moon's; without a rank, the rank after the body's moons and a bearing spread among the body's drawn elements. Another element on a body (a city, a base without a rank) is on its surface: **not drawn**, listed under « Lieux » in that body's dialog. Labels never overlay a body, a belt or another label: they move off, shorten or collapse at zoom-out (E-23 criteria); at 390 px an element's label appears on selection only when the map holds more than 8 elements the reader reads (the elements « Réservé au MJ » count for the GM only, never for a Player, so the display betrays none). The list of bodies (text alternative) lists elements after the bodies, one line each: name, kind, place.

*Panel of an element* (the panel of a body is unchanged): name, kind, place (« Orbite 4 · 7 h » or « Sur Vael II »), description (plain text), link to the sheet when it is readable. *Amended by `carte-allure` (2026-12-17): a field of asteroids (`amas`) shows, under its name, its **photograph** in the 4/3 frame of a formation, labelled « Illustration de <nom>, champ d’astéroïdes »: a belt's, from its rocks and its `aspect.photo`, its planet large in the bottom right corner when it sits on one, lit by that planet's star (else the first star); the other kinds have no picture.* GM outside Player mode: « Déplacer » (by orbit and hour, or « Poser sur un astre » choosing among the bodies (elements excluded; a system with no body is not offered the choice: the item does not appear, no disabled item, no text)), « Modifier… » (name, kind, description, icon and colour from the core's list; a field of asteroids keeps its rocks and its photograph whatever the GM changes, and moved to another kind it is saved without them, with the usual toast « Enregistré. » and no other message; the form shows neither, AD-modifier-aspect-1), « Lier à une fiche… » (the dialog of `-liens`), « Réservé au MJ » (a switch, the only one on this screen; on, the panel and the list show the badge « MJ seul »), « Retirer ». « Ajouter un élément » (system menu, GM) opens the same form: name (required), kind, place; on a drawn system the anchoring dialog of `-edition` comes first. A Player or the GM in Player mode is offered none of these.

*Components (verdict of the design-system keeper).* Existing, reused as they are: the switch (« Réservé au MJ »), the audience badge in its GM sense (« MJ seul »), the button, the dialog box, the menu, the window with its fields, the segments (kind), the list of bodies of `-systeme`. Two are new: the **element mark** on the map and the **icon and colour picker**. The mark is a 2 px ring around the icon of its kind (Lucide), a colour token of its own defined for the light and the dark theme; an element « Réservé au MJ » is drawn with a dashed ring and a small lock; the hit target is at least 24 px, the mark is reachable and operable with the keyboard (focus ring, Enter opens the panel), and the orbit of an element placed on a body is not animated under `prefers-reduced-motion`. The picker is a `radiogroup` of 28 px swatches (icon, colour), the colours being those of the core's list, each swatch carrying a readable name (« Ambre », « Vaisseau »…), never colour alone. The side panel's shell is delivered by `-systeme` / `-carte`, on which this slice depends through `-edition` and `-liens`: it is reused, never created here. The repository declares no `design_system` block in `.sdlc.yaml`: the verdict rests on the existing components and the charte.

*Removing a body that carries elements.* The confirmation counts them: « Retirer Vael II ? Son élément (1) sera retiré. » / « Ses éléments (2) seront retirés. » (the GM's count includes the elements « Réservé au MJ »; a Player never removes anything). Removing an element asks « Retirer Aube-Brisée ? ».

*Picker defaults.* « Ajouter un élément » opens the picker on the icon of the chosen kind and the first colour of the core's list; changing the kind moves the icon while it has not been picked by hand. An element imported without icon or colour (the import API sets none) is drawn and shown in the panel with those same defaults, the GM changes them with « Modifier… ».

*Extremes.* Several elements on the same body or at the same orbit and hour sit side by side, as bodies do, none refused; their labels collapse into the selection rule above. A description is limited to 2 000 characters (counter shown at 1 800; beyond, « Description trop longue (2 000 caractères au plus). », nothing saved); a system has no ceiling of elements (the data model sets none), the map only collapses labels.

*Errors and connection.* A failed write (add, move, edit, « Réservé au MJ », remove) reads « Impossible d'enregistrer l'élément. » + « Réessayer »; the typed values are kept and the element is unchanged on the map. When the connection drops, the « Connexion perdue. » banner appears, the open form keeps its values and its buttons are disabled until the connection returns; nothing is sent. When the GM switches to Player mode with an element's panel or form open, the panel closes and the switch is not offered; an element she can no longer read is no longer selected.

*States added.* Saving: buttons disabled, « Enregistrement… ». System deleted meanwhile: « Ce système n'existe plus. », the map reloads. Conflict: « Cet élément a changé depuis que vous l'avez ouvert. » + « Recharger ». Element removed meanwhile: « Cet élément n'existe plus. ». Empty name: « Donnez un nom à cet élément. ». Astre gone while choosing: « Cet astre n'existe plus. ». System not readable: « Page introuvable. » (never the message above, which is for the GM who reads the system).

*Reading by role.* A defined system whose only elements are « Réservé au MJ » reads for a Player as a system without element: the list shows the bodies, or « Rien à voir dans ce système pour l'instant. » if it has none. A Player reads every element not marked « Réservé au MJ », on the map, in the list and in the sheet block; hidden ones are absent: no empty place, no hole in the list, no count, no link from a sheet, no label on the body they sit on. The GM in Player mode reads what she reads.

*Sheet block (E-9).* The line « <nom> — système <nom>, sur <astre> » (or « …, orbite 4 · 7 h ») covers elements as it does bodies; a hidden element or a system the reader cannot read gives no line for a Player or the GM in Player mode; the GM outside Player mode reads the line of a « Réservé au MJ » element with the badge « MJ seul » after it; the block disappears when no line is left.

*Criteria.*
- Given Antor placing the ship « Aube-Brisée » on a planet and then moving the planet, the ship follows it after a reload.
- Given an element placed by orbit and hour, when Antor chooses « Poser sur un astre », its place reads « Sur Vael II » and `orbite`/`heure` are no longer stored.
- Given the station « Réservé au MJ », Léa reads all the bodies and neither the station, nor a blank place, nor a count, nor a sheet link; in Player mode, Antor sees the same.
- Given a planet with one element, « Retirer » asks « Retirer Vael II ? Son élément (1) sera retiré. »; after confirmation both are gone.
- Given a drawn system, when Antor adds an element, the anchoring dialog appears first, then the mark reads « Défini » and the neighbouring drawn systems have not moved.
- Given an element added on a system deleted meanwhile, then « Ce système n'existe plus. »; on a hidden system Léa cannot read, « Page introuvable. ».
- Given 12 bodies, moons, a belt and 8 elements at 390 px and at desktop, no label overlaps a body, an element or another label.
- Given the same atlas with one element imported twice, the response of the import API and the batch report (E-18) read « créée » then « inchangée » for the element; E-23 shows the same element, same version, after both.
- Given a field of asteroids imported with its rocks and its photograph, when Antor changes by « Modifier… » its name, then its description, then its icon, then its colour, then after each « Enregistré. » the API reads the same `materiaux` and `photo`, and its panel still shows « Illustration de <nom>, champ d’astéroïdes ».
- Given that field, when Antor moves it by « Modifier… » to the kind « Vaisseau », then « Enregistré. » shows, no error message, and the API reads neither `materiaux` nor `photo`; the panel shows no photograph.

#### E-23 — what `kanevas-carte-spatiale-systeme` builds first (text version)

Address `/univers/:id/outils/swn/galaxie/:gid/interieur/:q/:r` (a drawn system has no row, so the hexagon is the address). Until `-carte` the screen is the header and two lists, **« Corps (n) »** and **« Zones (n) »** (the section is hidden when it has no line)
(`docs/maquettes/e23-liste-corps.html`). The header: system name or « Système sans nom (q, r) », « Hexagone q, r », the mark « Tiré » or « Défini », and the link « ← Galaxie » (back to E-21). Each line: name or « Astre sans nom » / « Zone sans nom »
(any body or zone without a name, drawn or defined without one, reads so, for everyone), type (« Lune · Rocheux » for a moon, which sits right under its planet; « Étoile jaune », « Compagne · Étoile naine rouge » for a companion, « Comète », « Anomalie »; a zone: « Anneau », « Nuage »), and its place: « Orbite 4 · 7 h » (a moon, which has no orbit of its own: « Autour de sa planète · 9,8 h »; a zone that is a ring: « Orbite 2,9 à 3,3 »; the star: « Orbite 0 · 0 h »).
Order of « Corps »: the star, its companions, then each planet followed by its moons by increasing orbit, then the comets and anomalies by increasing orbit. Numbers: French decimal comma, at most two decimals for an orbit and one for an hour, no trailing zero (« 4 », « 1,02 », « 3,4 h »).
Line layout, for everyone: the name on the left of the first row, the place on its right, the type under the name. « n » counts every line of the section (star, companions, planets, moons, comets, anomalies for « Corps »; every zone for « Zones »); zones come by increasing orbit, a nebula after the rings. Planet types are those of the core's catalogue (« Rocheux », « Tellurique », « Gazeuse », « Glace », « Lave », « Verrouillée »; a type the screen does not know is written as the server sends it, capitalised), the mark coming from `etat` of the answer (`tire`, `defini`) and the Player mode of a GM from `?mode=joueur` of the address. The header (name, « Tiré » / « Défini », « Hexagone q, r », « ← Galaxie ») shows once the system is read, so in no state of loading, error or refusal. Vocabulary: « Corps » is the name of the section, « Astre sans nom » that of one of its lines without a name (star, companion, comet and anomaly alike); no other word. Marks (« Tiré », « Défini ») and the banner « Connexion perdue. » use the neutral colours of the app: amber, the GM's colour, appears nowhere here, so no role reads them differently.
In this tranche a Player and a GM read the same list (nothing to write yet); the GM in Player mode reads what a Player reads.

States: empty (« Ce système est vide. » for the GM, « Rien à voir dans ce système pour l'instant. » for a Player; only a defined system can be empty, which no screen of this tranche produces: the test sets it by rows in the database), loading, error and refusal are those of the tool's own screen (`frontend/src/ecrans/outil.tsx`: the tool's `verifier` is the read of the system, and the list is requested only once it answered): loading « Chargement de l'outil… », error « Impossible de charger l'outil. » + « Réessayer » (also when the server no longer answers at the opening of the address), refusal « Page introuvable. » with the link back of that screen (to the universe, not to the galaxy): unknown hexagon, no star at the hexagon, hidden for a Player or for the GM in Player mode; an address opened without a session goes through the sign-in like every address of the app. Offline: once the list is shown, the browser reporting that the network is gone adds the banner « Connexion perdue. » above it, which goes away by itself when the network returns. The list is read once per opening of the address: there is no reload inside the screen, so no « Impossible de lire ce système. » banner. Not built in this tranche, to come with `-carte` if wanted: a dedicated loading and error wording, a header « Système » before the name is known, a « Retour » to the galaxy, keeping the old list during a reload,
long content (12 bodies with 4 moons each and 5 companions: the page scrolls, nothing collapses; a name is at most 80 characters, so it is never cut, a long one wraps). The map's texts (« Illustration indisponible. », « La carte ne peut pas s'afficher ici. ») and the conflict do not belong to this tranche. No panel, no action: they come with `-carte` and `-edition`.
On E-21 the panel of a readable star gains « Ouvrir le système » (the same words as E-3 and E-14 use for a game system, which is another screen and another object; here it sits on a star panel of the galaxy tool, where the other reading cannot arise).

- Given Antor, GM, on a drawn system of the neutral seed, when he opens it twice, then he reads the same lines in the same order, marked « Tiré », with « Hexagone q, r » in the header.
- Given Léa, Player, on a visible system, when she opens it, then she reads the same bodies and zones as Antor, anomaly included, marked as they are.
- Given a defined system with no row in `swn_astres`, then the GM reads « Ce système est vide. » and Léa « Rien à voir dans ce système pour l'instant. ».
- Given an unknown hexagon, or a hidden system for Léa or for Antor in Player mode, then « Page introuvable. ».
- Given a server that does not answer at the opening, then « Impossible de charger l'outil. » + « Réessayer »; once the list was read and the connection drops, the list stays under « Connexion perdue. ».
- Given a system of 12 bodies with 4 moons each and 5 companions, then every line is listed in order.

#### E-23 — what `kanevas-carte-spatiale-carte` builds (the canvas)

The canvas replaces nothing of the header: it sits **between the header and the lists**, which stay below as the text alternative (and alone when the core cannot load). Controls row above the canvas: the checkboxes « orbites » and « heures » (`Case`, both checked), the buttons « + », « − » and « Recentrer » (`BoutonIcone` with an accessible name). The canvas: the star at the centre with its corona, companions at their orbit and hour, planets and moons drawn by their illustration (moons in a small orbit around their planet), comets, anomalies, rings (a belt: thousands of grains over its orbit range, see « The sky of a system ») and clouds (a nebula: soft gas with asteroids, same section), each labelled with its name or « Zone sans nom » (the words of the lists: « Anneau », « Nuage »; « ceinture » and « nébuleuse » are the names of the *planet types* « Astéroïdes » and of the catalogue, never a label), the transition zone (a legended halo, see « Jump points and transition halo ») and the exits towards neighbours (an arrow on the circle at the neighbour's hour, in the colour of its route, labelled with its name or « Système sans nom (q, r) » and its distance; click opens that system). Sky colours are `--ciel`, `--ciel-trait`, `--ciel-halo`.
Desktop: canvas on the left, **panel** on the right (320 px). 390 px: the canvas full width, the panel below it. Touch and pointer: one finger or the mouse drag moves the view, pinch or wheel zoom it between 0,5× and 4× (« + » and « − » step by 1,5×), « Recentrer » fits every body. The mockup `e23-carte-systeme.html` gives the direction only (sky, sprites, panel): its GM actions (« Déplacer », « Modifier… », « Lier à une fiche… », « Illustrer la fiche », « Ajouter… »), its non-celestial elements, its « éléments » checkbox, its amber mark « Défini » and its 300 px panel belong to later slices or are superseded by this text; the controls row, the lists under the canvas and « ← Galaxie » are in the text only. The mark « Tiré » / « Défini » stays that of `-systeme` (neutral colours, same for every role). A comet without a name reads « Astre sans nom ». Selecting a body (click, tap, Enter) opens its panel: illustration (4/3), name or « Astre sans nom », type, « Orbite 4 · 7 h », « Hexagone q, r », description (plain text; empty), « Voir l'illustration ». Tapping the empty sky closes the panel. The GM actions are those of `-edition` and `-liens` (below); the Player sees none of them.
« Voir l'illustration » opens a dialog with the high-definition image (zoom « + » / « − », Esc or « Fermer » to close, focus back on the button). Opening it is the same guard as the system's: the dialog has no row of its own in the role matrix.
*Light of a body (`kanevas-carte-rendu-aspects-socle`, B-114, AD-aspects-socle-1).* On the map, in the panel and in the dialog the lit side of a body faces its star (the star it turns round; a moon, its planet's star) and the picture is tinted by that star's light; the dialog shows the same lit side as the map, whatever the zoom. A body that has no star (a system whose star is not drawn) keeps the light of its aspect. A body without a `palette` of its own shows its type's palette; one with a named palette of its own (1 to 16 colours) shows that one. No new control, no new state: the dialog's states above are unchanged.

**Jump points and transition halo** (`kanevas-carte-rendu-habillage-sorties`, B-115, P-27; amends the dotted circle and the plain mark of `-carte`). *The halo and the arrows below are superseded by the night rendering (E-21 section « Night rendering »).*
- *Transition zone.* Where the system has a transition radius, the disc it bounds is a **halo**: a radial gradient of `--accent` from transparent at two thirds of the radius to a low alpha at the edge, the dotted `--accent` line of `-carte` kept on the edge, and a **legend** « Zone de transition » (a label of `placerEtiquettes`, `--texte-2` italic like a zone's, on the circle at its upper left, never over a body, a name or an arrow; it yields to them and may collapse at 390 px before any name does). The halo is behind the bodies and takes no click. No transition radius: no halo, no legend, no jump point (as today).
- *Jump point.* One per readable neighbour (the list of `lireSorties`, which a Player sees without a route she cannot read (« MJ seul » or hidden) or a hidden neighbour: no gap, no placeholder, no count). On the circle at the neighbour's hour (12 at the top, clockwise) a **filled arrow** 14 px long and 12 px wide, pointing outward along that bearing, in the colour of its route's type (`--route-public`, `--route-private`, `--route-pirate`, `--route-autre` for no type or any other text; a thin `--ciel` outline keeps it readable on the halo), the same size at every zoom. Two arrows whose hours are closer than 16 px along the circle are pushed apart symmetrically (their direction stays the true bearing). Its label is one line, « <name> · 3 cases » (« 1 case » for one; the name is « Système sans nom (q, r) » for a nameless neighbour), `--texte` over `--ciel-halo` like every name; it is placed by `placerEtiquettes`, which also takes the arrows and the halo as obstacles. The label is shown **whole or not at all** (never shortened for want of room, which would lose the distance); only a name over 24 characters is cut, by « … », before placement. The arrow is the one control: a button (hit area 24 px, 44 px where the pointer is coarse), focusable, `aria-label` « Aller au système <name>, <n> cases » followed by « , route <type> » when it has one (the type is also its `title`; the colour is never the only carrier of the type), Enter or click opens that system as today (`-apercus` later puts a card in between).
- *States.* The exits not yet loaded: the halo and its legend show, no arrow (as today). The read of the exits failing: no arrow and no message (the lists below stay); the system's own read keeps its states. The type texts that take a token, accents and case ignored: « Publique » (or « public ») `--route-public`, « Privée » (or « privé ») `--route-private`, « Pirate » `--route-pirate`. A route whose type is empty or unknown to the three tokens takes `--route-autre` (neutral, `--texte-2`-like), never an error. Dark and light theme: the four tokens have a value in each; the sky stays dark in both, so the contrast measured is arrow over `--ciel`. No readable neighbour (a transition radius, but every neighbour hidden or private for the reader): the halo and its legend show, no arrow, no text: nothing tells the Player that a neighbour exists. Extreme contents: a distance of 0 reads « 0 cases », two digits read as they are (« 12 cases »); a long name is cut to 24 characters with « … » in the label (the `aria-label` keeps it whole); six arrows or more on the same stretch of the circle are each pushed apart, never stacked; **At every canvas width, when the transition circle holds the whole fit** (transition at least as large as the extent), the fit keeps a 30 px reserve so the « 12 h » mark and the exit labels stay inside the sky (the bodies shrink by that reserve, on a desktop canvas too); when the transition circle is at least 3 U the hour marks sit 26 px (not 14) past the circle, clear of the arrows; a label that finds no place is dropped, the arrow stays (its `aria-label` and the lists below carry the name). The exits lost after being shown (offline): the arrows already drawn stay as they are, as the rest of the canvas does, until the system is opened again (the exits are read once per opening, nothing retries them); no message and no sign of age (the canvas is a view, not a live feed). The route type « Privée » (`--route-private`) is a type, read by anyone who reads the route; a route the GM alone reads (« MJ seul », a visibility) is read like any route by the GM: its type, or `--route-autre` for a type outside the three. The type is carried in text by the `aria-label` and the `title` only; the lists below the canvas stay the readable path for a touch screen (the mockups `e23-rendu.html` and `e23-points-de-saut.html` give the direction only and this text prevails: it writes the type on a second line, draws bigger arrows with hard-coded colours, a brown dotted circle with no halo or legend « Zone de transition », arrows away from the circle, the neighbour's card that belongs to `-apercus`, and its English words (« pirate route », « Enter the system ») where the screen speaks French).
- *Roles.* The same for the GM and the Player (reading, not writing); a GM in Player mode sees what a Player sees.

**Comets** (`kanevas-carte-rendu-cometes`, B-116, P-27; amends the plain sprite of `-carte`).
- *Amended by `carte-allure` (2026-12-16; Monsieur: the comet as the reference map draws it).* The comet is **traced**, as the reference traces it: a curved, cream dust tail and a straight, thin blue gas tail, both away from its star and fading out, the dust bending to the side of the orbit already run, and a small bright head; its shape and colours are its own settings (`longueur`, `ouverture`, `courbure`, `tete`, `poussiere`, `gaz`, `couleur`). Its size is the one the reference gives its comet's picture: larger inside the transition circle, the same from just past it on, never under the reference's floor on a phone; it no longer depends on the zoom otherwise. A click along its tail chooses it as its head does; chosen, it has a gold ring. Its trajectory is the reference's ellipse, out to just past the transition; a comet **without a perihelion** has no line but a faint dashed ring at its orbit, which stays faint when it is chosen. The chosen line is 1 px, the reference's gold (`--nuit-orbite-choisie`). Where this paragraph and the ones below disagree, this one prevails (the coma, the 48 px base and « shorter when farther out » beyond the transition are gone).
- *Tail.* The comet's picture is turned about its head so that its **tail points away from the star** it turns round (AD-cometes-1) and is **longer near the star**: a comet near the centre trails a long tail, the same comet far out a short one; the tail fades to nothing, never ends in a cut. Whatever the distance, at least 32 px of it show beyond the 12 px coma (a readable base of 48 px on screen, to which the distance's length is added), at 1440 px as at 390 px. Same size at every zoom (orbit units, never the zoom).
- *Trajectory.* Every comet shows its **trajectory**: a very long ellipse from its perihelion with the star at a focus, in the sense of its settings (`sens`), cut where it leaves the system (AD-cometes-2); the comet is on its line, at the place the map draws it. Of the others: a thin dashed line in the sky's trait colour. The **chosen** comet's trajectory is drawn whole, continuous and in **gold** (`--ciel-or`, the gardien's token); the map's text alternative says « Trajectoire de <nom> affichée » while it is chosen. The line is not clickable and not in the tab order; the comet's own button stays the target.
- *Readability.* The head is never under 4 px; when the comet's picture is under 24 px a coma (its colour) keeps it visible at the zoom-out (AD-cometes-3). Labels keep clear of the tail as turned.
- *Choosing.* A comet is chosen like any body: click, tap, or Enter on its own button (Tab reaches it, as the other bodies); its panel opens and its trajectory turns gold. It is released by choosing another body (the gold line goes, the trajectory returns to dashes) or by tapping the empty sky (panel closed, same). The line is never the target.
- *States.* A system without comet: nothing changes. Loading, offline and error are those of the system (« Chargement du système… », « Connexion perdue. »): a comet, its tail and its trajectory appear together with the system, never apart. A comet whose `perihelie` is missing, greater than its orbit or 0: the perihelion is bounded between 0,1 orbit unit and its orbit (AD-cometes-2, and raised when too small so that the far end of the line reaches the comet's own distance), the line is drawn all the same. A comet on top of its star (distance 0): the tail points straight up. The core unavailable: the lists only, as before. Several comets in one system: every trajectory is drawn in dashes, the chosen one alone in gold and on top; tails and lines may cross, which is read as it is (no collision handling), and labels still keep clear of their own comet's tail. Companion stars: the comet turns round the star its `etoile_rang` names. No body has a secret (Visibility above): a Player, a GM and a GM in Player mode see the same tails and lines, and the same text alternative.
- *Roles.* Reading: the same for everyone, nothing is written by this section. The GM's drag of a body (Create / edit, `-edition`) is not changed here: when it moves a comet, its tail and its trajectory follow it at once and are redrawn from the new place; the Player has no drag. Mockup: `docs/maquettes/e23-cometes.html` (direction only; the document wins; its labels « Comète (choisie) » and « Autre comète » are annotations of the mockup, the screen writes the comet's name; its sky `e23-rendu.html` draws a comet's line in amber, which is superseded: the lines are `--ciel-trait` and `--ciel-or`, amber being the GM's colour).

| State | Text |
|---|---|
| loading | « Chargement du système… »; once the core is there, every body shows its blurred version, then the sharp one (160 ms fade, none under reduced motion), drawn alone once faded in (`carte-allure`) — never a flat disc |
| illustration unavailable | the body keeps its blurred version, the panel its preview (`carte-allure`); in the panel « Illustration indisponible. » + « Réessayer »; in the dialog the same text, « Réessayer » and « Fermer » (Réessayer asks the route again; offline it stays enabled and fails the same way). If the system became hidden meanwhile, the route answers `introuvable` and the dialog reads « Page introuvable. » with « Fermer » |
| dialog loading | the dialog opens at once on the panel's picture, else its preview (`carte-allure`), « Chargement de l'illustration… » under it, « Voir l'illustration » disabled until the sharp image replaces it (a render may take seconds); Esc and « Fermer » work meanwhile |
| core not loading | « La carte ne peut pas s'afficher ici. » above the lists, which show alone; the panel opens from a row |
| offline | as `-systeme`: the view stays under « Connexion perdue. »; illustrations already seen stay, a new one that cannot arrive is « Illustration indisponible. » (a network loss is the banner's word, not the illustration's: « Réessayer » stays active and works again when the network returns) |
| long content | 12 bodies, 4 moons each, 5 companions: labels collapse at zoom-out (moons and zones first), names cut at 80 characters with the whole name in the row's `title`; a very high orbit extends the canvas, « Recentrer » fits it |
| empty, error, refusal | those of `-systeme` (the canvas is not drawn without a system) |

Criteria (this slice):
- Given the fixture system of 12 bodies, moons, a belt and companions, at 390 px and at 1280 px, no label overlaps a body or another label.
- Given Léa, Player, and Antor, GM, on a system, they see the same map; in Player mode Antor sees what she sees.
- Given Léa on a hidden system, the address and the illustration route answer the same « Page introuvable. » / `introuvable`.
- Given a route whose visibility is « MJ seul » or a neighbour hidden from Léa, the circle shows no exit for Léa, no gap and no count; a route of type « Privée » that Léa can read does show its exit, in `--route-private`.
- Given a system with a transition radius and every neighbour hidden for Léa, the halo and « Zone de transition » show, with no arrow and no text.
- Given routes of type « Publique », « Privée », « Pirate », « Contrebande » and none, the arrows take `--route-public`, `--route-private`, `--route-pirate`, `--route-autre` and `--route-autre`, and each `aria-label` ends with « , route <type> » except the last.
- Given a neighbour at 0 cases, at 12 cases and one named over 24 characters, the labels read « … · 0 cases », « … · 12 cases » and the name cut with « … », the `aria-label` keeping it whole.
- Given exits read once and the network gone, the arrows stay drawn, with no message, until the system is opened again.
- Given a comet of a system, its tail points away from the star and is shorter when the comet is farther out inside the transition (`carte-allure`); choosing it draws its whole trajectory in gold in both themes, through the comet, and choosing a planet removes the gold line; a comet's `sens` −1 draws the mirror line (B-116); the map's text alternative says « Trajectoire de <nom> affichée » only while that comet is chosen.
- Given a comet whose `perihelie` is absent, and a comet on top of its star, each is drawn with its tail (straight up for the second) and its orbit — a faint ring for the first (`carte-allure`), its line for the second —, no error; for Léa (Player) the lines and tails are those of Antor (GM).
- Given a comet at 390 px zoomed out, its head and coma stay visible and no label lies on its tail.
- Given the core made unavailable, « La carte ne peut pas s'afficher ici. » and the lists, with the panel still opening.
- Given a body whose illustration cannot be rendered, the blurred version stays with « Illustration indisponible. » and « Réessayer », in the panel and in the dialog; never a flat disc.
- Given Léa opening « Voir l'illustration », the dialog shows the blurred version and « Chargement de l'illustration… » then the sharp image; Esc closes it and the focus is back on the button.
- Given the network gone after a system was read, the map stays under « Connexion perdue. ».
- Given a touch screen, a drag moves the view, a pinch zooms it within 0,5× to 4×, and a tap on the empty sky closes the panel.
- Given two renders of one aspect, the same image; a changed aspect, another image (Rust and route tests).
- Given the recette's captures (every theme, 1280 and 390 px), each body is drawn by its illustration and the map is judged more beautiful than `systeme.html` of Éneria (the recette judges; the tests do not).

#### E-23 — what `kanevas-carte-spatiale-edition` builds (text version)

> Mockup: `maquettes/e23-edition.html` (menu « Système », anchoring dialog, « Déplacer » with its refusals, conflict, removal, network error). The sky is that of `e23-carte-systeme.html`; the text prevails.

The GM outside Player mode only (`peutEcrire`); a Player, and the GM in Player mode, read exactly what `-carte` shows: no button, no handle, no menu entry, and the API refuses the writes (`refuse`). Existing components only (`Panneau`, `Bouton`, `Champ`, `Case`, `BoiteDialogue`, `Menu`, `Toast`); the gardien judges any other. Amber, the GM's colour, marks the actions (never the marks « Tiré » / « Défini »).

**Where the gestures sit.** The header menu « Système » (GM): « Ancrer ce système » (hidden once defined), « Ajouter un astre… », « Ajouter une zone… », « Rayon de transition… ». The panel of a body or a zone: « Déplacer », « Modifier… », « Retirer » (« Lier à une fiche… », « Délier » and « Illustrer la fiche » are those of `-liens`, « Réservé au MJ » comes with `-elements`). The star of rank 0 has no « Retirer », so a system is never without a body: the list « Corps » is never empty.

**Anchoring dialog** (`BoiteDialogue`, variant neutral, title « Ancrer ce système ? »): « L'intérieur de ce système sera figé tel que vous le voyez ; les réglages du générateur ne le changeront plus. » A field « Nom du système » (optional, 80 characters; the field's placeholder is « Système (q, r) » and an empty field stores that name, so the header reads « Système (q, r) » once defined where a drawn system without a name read « Système sans nom (q, r) »: two states, two words) and the buttons « Annuler » (focus enters here) and « Ancrer ». It opens by itself before **any** first write on a drawn system — the menu entry, « Déplacer », « Modifier… » saved, « Ajouter… » validated, « Retirer », « Rayon de transition… » — and the gesture is carried out right after « Ancrer », in the same request (one transaction, AD-edition-1); « Annuler » sends nothing and drops the gesture; while « Ancrer » is sent the button reads « Ancrage… » and is disabled, and a failure reads as in the table below inside the dialog. When a gesture needs both dialogs (« Retirer », « Rayon de transition… »), **the anchoring dialog comes first**: the interior is frozen as seen, then the confirmation of « Retirer » is shown from that frozen interior (so « Ses 2 lunes… » is the count that will be removed); « Annuler » in the first drops the gesture; « Annuler » in the confirmation leaves the system anchored (« Défini », toast « Système ancré. » alone) and drops only the removal. « Rayon de transition… » is a form: it opens at once and the anchoring dialog comes at « Enregistrer », the first write. For « Déplacer » by drag the dialog opens at the release, the body returns to its old place under it and goes to the new one after « Ancrer ». On success the mark reads « Défini » and a toast says « Système ancré. » (alone when the menu entry was the gesture).

**Déplacer.** Three ways to the same stored place (orbit, hour). (1) Drag the body on the canvas (touch: press and hold 300 ms, then drag; a plain drag still moves the view); the place follows the pointer, nothing snaps; release saves. (2) The arrow keys on a selected body: 0,25 orbit / 0,25 h per press, Shift ×4; saved after 600 ms without a key. (3) The panel's « Déplacer » opens the form **« Déplacer <nom> »** (`Panneau` replaced by the form, 390 px: the same, below the map): a choice « Repère » with three segments — « Orbite et heure » (default), « Plan », « Hexagone » — and, under it, the fields of the chosen one: « Orbite » and « Heure » (0 to under 12); « X » and « Y » (the plane of the map, orbit units, 12 at the top); « q » and « r » (the galactic grid, decimals allowed; the centre of an adjacent hexagon falls on the transition circle). The three show a read-only line « = Orbite 4 · 7 h » that follows the typing (« = — » while the pair is invalid or empty) (`aria-live` polite; the core converts in the browser, the server converts again and stores orbit and hour only); an unconvertible pair (the centre, an unknown value) reads « Position invalide. » under the field, a non-numeric text « Nombre attendu. ». With the core absent (it did not load) the gesture is not offered on the canvas and the form keeps « Orbite et heure » alone, without the converted line. A moon moves around its planet (« Orbite » and « Heure » only; the other two segments are absent). « Enregistrer » / « Annuler ». Moving a planet moves its moons; the toast says « <nom> déplacé. ».

**Modifier… (body).** Form **« Modifier <nom> »**: « Nom » (80, empty = « Astre sans nom »), « Description » (plain text, 2 000, counter at 1 800), « Type » (the catalogue of the core for the genre; changing it resets « Aspect » to the type's default and says so under the field), « Taille » (greater than 0, at most 100), « Aspect » (a choice among the presets of the type, « Personnalisé » once a value was typed) and « Graine de la surface » (integer, with « Tirer une autre » which draws a new one; the thumbnail redraws live in the form). Orbit and hour are not here (« Déplacer »). A zone: « Nom », « Description », « Forme » (read-only, « Anneau » or « Nuage »), and its parameters: ring « De » / « À » (orbit, « De » below « À », both ≥ 0) and « Arc » (all around, or from/to hours); cloud « Centre » (orbit, hour), « Étendue »; thumbnail as above. An out-of-bound value marks its field with the bound (« Entre 0 et 100. », « De doit être inférieur à À. ») and disables « Enregistrer ». The orbit bound is 0 to 1 000, the hour 0 to under 12: a negative orbit or the hour 12 reads **« Orbite invalide. »** (the code `orbite_invalide` of the server, shown the same if the check slips past the form; it is the message even under the field « Heure »).

**« Ajouter un astre… » / « Ajouter une zone… ».** A dialog-form (`BoiteDialogue` form variant) **« Ajouter un astre »**: « Genre » (« Planète », « Lune », « Comète »; no star, AD-edition-3), « Étoile » (for a planet or a comet when the system has companions, the main star by default), « Planète » (for a moon: the planets of this system; with none, the genre is disabled with « Ajoutez d'abord une planète. »), then the fields of « Modifier » and the place by the three « Repère » (default: orbit one beyond the outermost, hour 0); a moon takes « Orbite » and « Heure » only, around its planet (the two other segments are absent, as in « Déplacer »; default: orbit 1, hour 0). « Ajouter » validates; the new body is selected and its panel opens. **« Ajouter une zone »** the same with « Forme » (« Anneau », « Nuage ») and its parameters, defaults to the free range around the outermost orbit.

**Retirer.** A confirmation (`BoiteDialogue`, danger): « Retirer Vael II ? » followed by the consequence when there is one — « Ses 2 lunes seront retirées. » for a planet (the count is made by the screen from the interior it already holds, at the opening of the dialog; the service returns the number it removed and the two must agree); « Retirer Vael II ? Son élément (1) sera retiré. » is for the `-elements` slice and not drawn here. The action reads « Retirer l'astre » (« Retirer la zone »); the toast says « <nom> retiré. » (« Zone retirée. » for a nameless zone). The star of rank 0 offers none; if forced by the API, `etoile_principale` reads « L'étoile principale ne peut pas être retirée. ».

**Rayon de transition…** Dialog **« Rayon de transition »**: a field « Rayon » (orbit units, 0 to 1 000), the default named (« Par défaut : calculé selon le corps le plus éloigné du système. » — the core computes it, farthest body plus 0.7, so it differs per system) and « Revenir au défaut » (sends null); « Enregistrer » moves the dotted circle and the exits. Out of bounds: « Entre 0 et 1 000. ».

| empty | none: the star of rank 0 cannot be removed, so the list « Corps » is never empty; a system without planet disables « Planète » of the add form with « Ajoutez d'abord une planète. » |
| loading | the anchoring dialog and the forms open at once (they need nothing from the server); the converted line waits for the core and reads « … » until it is there |
| saving | the submit button reads « Enregistrement… » and is disabled; the form stays; a drag shows the body at its new place, dimmed, until the answer |
| saved | the panel shows the new values; toast « Enregistré. » (or the specific one above) |
| refusal of the server | the form stays open, nothing lost, the message under the field (`orbite_invalide`: « Orbite invalide. », `invalide` with `champ`: that field's bound) or, for `refuse` (the role changed, Player mode on), « Vous ne pouvez plus modifier ce système. » and the form closes (what was typed is dropped; the message is a toast); the same refusals read in the dialogs of anchoring, removal and radius inside the dialog, and for the arrow keys as a toast, the body returning to its place |
| unknown body (`astre_inconnu`) | « Cet astre n'existe plus. » + « Recharger » (another GM removed it), in the form or the removal dialog; after a drag or the arrow keys, as a toast with « Recharger » |
| conflict (`a_change`) | « Cet astre a changé depuis que vous l'avez ouvert. » + « Recharger » in the form (the values typed stay visible and « Enregistrer » is disabled until « Recharger »); the same sentence and button when a drawn system's draw moved meanwhile (the seed, a setting): one sentence for the body or the draw, « Recharger » rereads the system; after a drag or the arrow keys the sentence is a toast carrying « Recharger », and the body returns to the place of the reread; in a dialog (anchoring, radius, removal) it sits inside it |
| error (network up, server fails) | « Impossible d'enregistrer. » + « Réessayer » in the form; the drag returns the body to its place |
| offline | « Connexion perdue. » banner as `-carte`; every gesture disabled, forms read-only |
| leaving a dirty form | « Annuler » / Esc with typed values asks nothing (the form is small, nothing is lost that was saved); the body is untouched |
| long content | a 80-character name wraps in the form, truncated with « … » in the panel (whole in `title`); a 2 000-character description scrolls inside the panel; a system with many bodies scrolls the target choices of the add form (no limit of bodies is written here: the service's `carte_pleine` is not part of this slice); a moon whose planet is gone cannot be reached (removing a planet removes its moons); the form scrolls on a phone with its buttons pinned at the bottom |

- Given Antor, GM, on a drawn system, when he drags a planet, the anchoring dialog appears first; after « Ancrer » the mark reads « Défini », the planet is at its new hour after a reload and the neighbouring drawn systems are identical.
- Given « Annuler » in the anchoring dialog, nothing is written and the mark still reads « Tiré ».
- Given the form « Déplacer » with orbit −1, or hour 12, then « Orbite invalide. » and nothing is saved; with the server's `orbite_invalide`, the same message.
- Given the segment « Hexagone » and the centre of an adjacent hexagon, the body lands where « Orbite et heure » puts it for that hexagon's hour on the transition circle.
- Given two GMs on one body, the second save reads « Cet astre a changé depuis que vous l'avez ouvert. » and « Recharger ».
- Given « Retirer » on a planet with 2 moons, the dialog names the 2 moons; the star of rank 0 offers no « Retirer ».
- Given Léa, Player, or Antor in Player mode: no menu « Système », no « Déplacer », no handle, and a direct write answers `refuse`.
- Given a network failure on « Enregistrer », the form reads « Impossible d'enregistrer. » + « Réessayer » with the typed values kept; after a failed drag the body is back at its place; offline, every gesture is disabled and the forms are read-only.
- Given another GM removed the body meanwhile, the save reads « Cet astre n'existe plus. » + « Recharger »; given the role lost during the session, a save reads « Vous ne pouvez plus modifier ce système. » and the form closes.
- Given a 80-character name and a 2 000-character description, the form wraps and scrolls, the panel truncates the name with « … » (whole in `title`).
- Given « Rayon de transition… » with 1 001, the field reads « Entre 0 et 1 000. » and « Enregistrer » is disabled; « Revenir au défaut » sends null and the circle returns to the core's default for the system (not a fixed 12).
- Given « Ajouter un astre… » with the genre « Lune », only « Orbite » and « Heure » are offered, and the validated body is selected with its panel open; given « Ajouter une zone… » the same for a ring or a cloud.
- Given « Modifier… » on a body with a changed « Type », « Aspect » resets to the type's default and says so; saved, the panel shows the new values and the toast « Enregistré. ».
- Given « Retirer l'astre » on a drawn system, the anchoring dialog comes first, then the confirmation; after both, the toast reads « <nom> retiré. ».
- Given the segment « Hexagone » with r = « abc », the field reads « Nombre attendu. », the line reads « = — » and « Enregistrer » is disabled; with the centre, « Position invalide. ».
- Given a selected body, when Antor presses the right arrow then waits 600 ms, the body has moved by 0,25 and the toast reads « <nom> déplacé. »; on a conflict the toast carries « Recharger ».
- Given « Retirer l'astre » on a drawn system, when Antor anchors then cancels the confirmation, the mark reads « Défini », the toast reads « Système ancré. » and the body is still there.
- Given « Rayon de transition… » on a drawn system, the form opens at once and the anchoring dialog comes at « Enregistrer ».
- Given the core not loaded, the form keeps « Orbite et heure » alone and no converted line; while it loads the line reads « … ».
- Given the captures of the forms and dialogs (every theme, 1280 and 390 px, with their error and conflict states), the focus enters on the first field (on « Annuler » for a confirmation) and returns to the opener on close.

### E-24 — Generator settings

**Content**: two tabs. « Générateur »: the seed (the very dialogue of E-21 « Graine… », which stays the one rule and opens from both screens), the version of the generator (read-only; « Passer à la version N… » appears only when a newer one exists, with the count of drawn systems it moves, AD-148), the density by default, frequencies (comet, zone, nebula among zones), ranges of planets, moons, belts and total per star class, with
three **sample systems** redrawn live as values move; « Aspects »: the catalogue of body types (tellurique, gazeuse, glace, rocheux, lave, verrouillée, astéroïdes, comète, nébuleuse, anomalie, étoile) with
the palette and parameters of each, a live thumbnail, « Revenir au défaut » per type. « Appliquer » (tab « Générateur » only) states the consequence: « N systèmes tirés changent d'intérieur. M systèmes définis ne bougent pas. » (counts the GM may read).

| empty | none: the core's defaults always exist (« Valeurs par défaut » is shown on an untouched galaxy) |
| loading | « Chargement des réglages… » ; while applying or saving, the button reads « Application… » / « Enregistrement… », is disabled (no double send) and the form stays shown; samples wait for the core with the `Chargement` of the card |
| error | Loading fails: « Impossible de charger les réglages. » + « Réessayer » (no form). Saving fails (« Appliquer » or a type's « Enregistrer »): « Impossible d'enregistrer les réglages. » + « Réessayer » in the apply bar, or under the type's editor; the draft is kept. The core of the map fails to load: samples and thumbnails fall back to the E-23 text « La carte ne peut pas s'afficher ici. » and the form stays usable. An out-of-range value: the field is marked with the bound, « Appliquer » disabled, the bar says « Corrigez les champs marqués. » |
| offline | « Connexion perdue. » banner, form read-only; the unapplied draft is kept in memory, « Appliquer » comes back on reconnection |
| refusal | Player or no role: « Page introuvable. » ; GM in Player mode: read-only, « Mode joueur actif. » |
| long content | a catalogue of 21 types scrolls, the tab list stays; a long galaxy name or type label is truncated with an ellipsis and its full text in `title`; the bounds (0, 100 %, 250 × 250) are shown as written. There is no search on this screen (a short list of fixed groups), hence no empty-search state |
| conflict | « Ces réglages ont changé depuis que vous les avez ouverts. » + « Recharger » |

- Given Antor, GM, when he raises the comet frequency to 1 and applies, the count of changed drawn systems appears before the confirmation, and every drawn system then shows a comet.
- Given a defined system, when Antor changes any setting of the generator, that system is identical after the change: same rows, same positions, same interior. A change of the aspects catalogue changes the picture of its bodies (AD-reglages-6), never a row.
- Given a value of 2 for a frequency, the field refuses it with « Entre 0 et 1. » and nothing is saved.
- Given Léa, Player, the entry « Réglages du générateur… » does not exist and the address answers « Page introuvable. ».

**Screen details for `kanevas-carte-spatiale-reglages`** (`AD-reglages-1` to `8`; mockup `maquettes/e24-reglages.html`: GM on the « Générateur » tab with a count pending, GM on « Aspects », Player-mode and phone). The address is `/univers/:id/outils/swn/galaxie/:gid/reglages`; the screen is `frontend/src/outils/swn/galaxie/Reglages.tsx`. Header: « ← Galaxie », title « Réglages du générateur », the galaxy's name, the mark « Valeurs par défaut » (`Pastille`) while nothing is overridden. Two tabs (the product's tabs, as E-20's): the tab is in the address query (`?onglet=aspects`) so that a reload keeps it; unsaved changes of one tab survive a switch to the other and a leaving with any unsaved change (either tab) opens a `BoiteDialogue` « Quitter sans appliquer ? » — « Les modifications non enregistrées seront perdues. » — « Quitter » / « Rester ». The header carries `PastilleRole` (« MJ »); the galaxy's name is on the « Générateur » tab only.

*« Générateur » tab.* Left column (a form, one `Panneau` per group), right column (the samples, sticky at desktop, **below the form** at 390 px):
- *Seed and version*: « Graine » shows the seed in read-only text and « Changer la graine… » opens the dialogue of E-21 (the same component and the same confirmation; on success the screen rereads). « Version du générateur : 1 » read-only; « Passer à la version N… » exists only when the core knows a higher version, and it is a field of the draft like any other (its effect is in the count).
- *Density by default*: a field in percent (0–100, « Entre 0 et 100. ») — the same field as E-21's « Densité par défaut », labelled « Densité par défaut (%) » (one rule); a line « Les zones de densité écrasent cette valeur. ».
- *Frequencies*: « Comètes », « Zones (anneaux, nuages) », « Nébuleuses » — each a field (0 to 1, decimal comma, step 0,05) with a slider beside it; « Entre 0 et 1. » under a refused value, the field marked, « Appliquer » disabled.
- *Ranges per star class*: a table, one row per class of the draw, eight of them (« Naine rouge (M) », « Étoile orange (K) », « Étoile jaune (G) », « Étoile jaune-blanc (F) », « Étoile blanche (A) », « Naine blanche (A) », « Géante rouge (M) », « Étoile bleue (B) »; a letter holds two classes the draw treats differently, so there are eight rows, not six), columns « Planètes », « Lunes par planète », « Ceintures », « Total », each a pair « min – max » of integer fields (« Entre 0 et 12. », « Le minimum dépasse le maximum. »). At 390 px each class becomes a block of four lines. A field that differs from the default carries a dot and « Défaut : 2–5 » under it with « Revenir au défaut » (per field); « Tout remettre aux valeurs par défaut » at the foot of the tab resets the draft to the core's defaults, and « Annuler les changements » in the apply bar returns it to the last saved state.
- *Samples*: « Systèmes d'exemple, pas de votre galaxie. » then three cards (a red dwarf, a G star, an A star), each the system's portrait — the picture of its panel on the galaxy (AD-reglages-7, amended by carte-allure) — and one line « 4 planètes · 3 lunes · 1 ceinture · 1 comète » (a ring-shaped zone counts as a belt). They redraw 120 ms after the last change; a refused field keeps the last valid draw and an inline « Valeur refusée : voir le champ. »; the bar then says « Corrigez les champs marqués. ».
- *Apply bar* (sticky at the foot): while the draft equals what is saved: « Appliquer » disabled and « Rien à appliquer. ». Otherwise the count is requested after 400 ms of rest: « Calcul… » then « 214 systèmes tirés changent d'intérieur. 12 systèmes définis ne bougent pas. » (singular « 1 système tiré change d'intérieur. », « Aucun système tiré ne change d'intérieur. », « Aucun système défini. »; « sur 250 × 250 hexagones » follows when the extent is not the default square). « Appliquer » opens a `BoiteDialogue` that repeats the sentence, adds « Les étoiles de la galaxie ne bougent pas. » only while the default density is unchanged (a changed density moves drawn stars, AD-reglages-3, so the sentence is left out) and asks « Appliquer ces réglages ? » (« Appliquer » / « Annuler »); the confirmation is skipped only when the count is 0. A count that fails: « Le décompte n'est pas disponible. » + « Réessayer », « Appliquer » stays disabled.

*« Aspects » tab.* A list of types (the core's, the star classes grouped under « Étoile »), each row a 48 px thumbnail, the label, the mark « Modifié » when overridden. Selecting a row opens its editor (a panel at the right; **below** at 390 px): a large thumbnail (the browser's `dessiner`, from the unsaved draft), the palette (colour fields: swatch + hex text, « Couleur invalide : #rrggbb. »), and the numeric parameters of the type (relief, light, atmosphere, corona…, each a field with a slider and its bound, labelled from the core's default catalogue). « Enregistrer » (per type), « Revenir au défaut » (per type, deletes the override; disabled if none), and the sentence « Les illustrations de tous les astres de ce type changent. Aucun astre ne bouge. ». No count, no confirmation dialogue (nothing moves). A catalogue of 40 types scrolls; the tab list stays. The apply bar belongs to the « Générateur » tab and is absent here. The list groups under « Corps » (the bodies) and « Étoile » (the classes); the numeric parameters are labelled « Couleur claire / sombre », « Relief », « Atmosphère »… as the core's default catalogue names them, and the test reads them from it.

*Roles.* GM outside Player mode: everything. GM in Player mode: the screen is read-only (fields disabled, no apply bar, no « Appliquer »/« Enregistrer »), the banner « Mode joueur actif. ». Player, non-member, unknown galaxy: « Page introuvable. », and the entry « Réglages du générateur… » of E-21 is not rendered. *Focus*: the tab list is one tab stop (arrows move), every field has its label and its error linked by `aria-describedby`, the live counts are in an `aria-live="polite"` region, the dialogue returns focus to « Appliquer ». *Conflict*: « Ces réglages ont changé depuis que vous les avez ouverts. » + « Recharger » (the draft is dropped and the reload shows the saved state; the sentence adds « Vos modifications non appliquées sont perdues. »).

*Components (verdict of the design-system guardian, `kanevas-carte-spatiale-reglages`).* Existing: `Panneau` (groups, the sample cards), `Pastille` (« Valeurs par défaut », « Modifié »), `PastilleRole`, `Bouton` (« Revenir au défaut » per field is a small ghost `Bouton`, not an underlined link), `BoiteDialogue` (the confirmation), `Champ` (every field, its error by `aria-describedby`), `Bandeau` (`perdue`, `joueur`), `Chargement`, `ErreurChargement`, `Alerte`, `PageIntrouvable`; the samples draw with the map component of `-carte` in compact mode (the mockup's gradient balls are not shipped; since carte-allure, its portrait). New, in `frontend/src/ui/` and in the charte's inventory: **Tabs** (`onglets.tsx`, to extract from the three screens that style their own), **Slider** (`curseur.tsx`), **Colour field** (`champ-couleur.tsx`), **Choice list with thumbnails** (`liste-choix.tsx`), **Apply bar** (`barre-application.tsx`). The mockup's local variables map to the semantic tokens of `tokens.css`; no token is created.

#### E-23 — what `kanevas-carte-spatiale-liens` builds (text version)

> Mockup: `maquettes/e23-liens.html` (panel with and without link, dialog « Lier à une fiche », illustrating the sheet, the block on the sheet). The text prevails.

The GM outside Player mode only (`peutEcrire`) for every action; a Player, and the GM in Player mode, read the link and nothing else. Existing components (`Panneau`, `Bouton`, `Champ`, `Fenetre`, `ListeLiens`, `Alerte`, `Toast`) and one variant of `Toast` (an action, the gardien's spec in `docs/charte.md`).

**The link line (everyone).** In the panel of a body or a zone, and on its line of the text list, under the type and the place: « Fiche : <titre> », a link to the sheet (E-2). Only when the sheet is readable by the reader (AD-144, AD-liens-2): for a sheet she cannot read, a Player sees the body exactly as if it were unlinked — no line, no padlock, no « fiche privée ».

**GM actions.** Panel of a body: « Lier à une fiche… » (« Changer la fiche liée… » when linked), « Délier » (when linked), « Illustrer la fiche » (when linked; bodies only). Panel of a zone: the first two. They sit after « Modifier… » and before « Retirer », in the amber action group of `-edition`. « Délier » acts at once (it is undone by linking again): toast « Fiche déliée. ».

**Dialog « Lier <nom> à une fiche »** (`Fenetre`, a neutral dialog whose focus enters on the field — `BoiteDialogue` is the confirmation `alertdialog` and does not fit; title « Lier Vael II à une fiche »; « Astre sans nom » for a nameless body, « Zone sans nom » for a nameless zone): a search field « Rechercher une fiche » over the sheets of the universe (`ListeLiens` with `useRechercheLiens`, the list of « Relier à une fiche »; every sheet, the GM reads them all; the field before « Annuler » in the DOM), the chosen sheet shown under the list as « Fiche choisie : <titre> » (in « Changer la fiche liée… » the dialog opens with the current sheet chosen and the field empty), buttons « Annuler » (focus enters on the field) and « Lier » (disabled until a sheet is chosen). On a drawn system the anchoring dialog opens first, as for every first write. Done: toast « <nom> : fiche liée, <titre>. » (no agreement to carry: « Vael II : fiche liée, Vael II (colonie). »), the panel shows the link line.

| initial | the field is empty and the list shows the first sheets of the universe (the same ordering as « Relier à une fiche »), « Lier » disabled |
| empty | the search finds nothing: « Aucune fiche ne correspond. » ; the universe has no sheet: « Aucune fiche dans cet univers. » (no action beyond « Annuler »: creating a sheet is not this dialog's business) |
| extreme content | a 80-character title and a long body name wrap on two lines inside the dialog, never truncated without a full-text title; hundreds of results scroll inside the list |
| loading | the list reads « Recherche… » ; « Lier » shows « … » and « Illustrer la fiche » reads « Illustration en cours… » while their request runs, both disabled |
| error | the write fails: the dialog stays, « Impossible d'enregistrer. » + « Réessayer » ; « Délier » (no dialog) and a failed « Illustrer la fiche » show the same `Alerte` with action near the button, which stays until « Réessayer » succeeds or the panel closes ; the rendering fails: an `Alerte` with action that stays near the button, « L'illustration n'a pas pu être ajoutée. » + « Réessayer » (a failure is not a toast) — *since `kanevas-fiche-image-astre` « Illustrer la fiche » renders nothing: this `Alerte` answers a failed write only* |
| offline | the banner « Connexion perdue. » of `-carte`; the three actions disabled |
| refusal | a non-GM sees none of the actions; a hidden system « Page introuvable. » (unchanged) |
| conflict | « Cet astre a changé depuis que vous l'avez ouvert. » (« Cette zone a changé… » for a zone) + « Recharger » (the dialog stays, the chosen sheet is kept; « Lier » disabled until « Recharger ») |
| sheet gone | the chosen sheet was deleted meanwhile: « Cette fiche n'existe plus. » under the field, the choice cleared |
| unlinked body | « Illustrer la fiche » is absent (not disabled): nothing to explain; if the body was unlinked or the sheet deleted meanwhile, « Ce corps n'est lié à aucune fiche. » in the `Alerte`, no retry |

**« Illustrer la fiche ».** *(Since `kanevas-fiche-image-astre`.)* Makes the body the linked sheet's **live** illustration: nothing is rendered nor added to the media library; the sheet shows the body as the map draws it at each display. The whole behaviour — button, toast, failure, what the sheet shows to each reader — is in « E-9 and E-23 — the live image of a body » below; the « illustration fermée » state of E-9 never applies to it.

**The sheet, E-9.** The block « Sur la carte spatiale » (below) appears on a sheet the map links to; see « E-9 — what changes ». The deletion of a linked sheet needs no extra word in its confirmation: the map keeps its bodies.

- Given Antor linking Vael II to the sheet « Vael II (colonie) » that Léa reads, Léa's panel shows « Fiche : Vael II (colonie) », she follows it, and the sheet shows « Sur la carte spatiale » with « Vael II — système Vael, orbite 4 · 7 h » and a link to the system.
- Given Antor linking Vael III to a sheet Léa cannot read, her panel and her list show Vael III with no link line, and that sheet shows her nothing.
- Given Antor deleting the sheet linked to Vael II, Vael II stays on the map, with no link line, and no error appears.
- Given Antor, « Illustrer la fiche » on a body linked to a sheet, the sheet gains the body's live image as its illustration (no file added, `kanevas-fiche-image-astre`); the button reads « Illustration en cours… » meanwhile.
- Given an unlinked body, its panel has no « Illustrer la fiche »; given a body unlinked in another tab, the action answers « Ce corps n'est lié à aucune fiche. ».
- Given the write failing (since `kanevas-fiche-image-astre` nothing is rendered: no rendering failure), the `Alerte` « L'illustration n'a pas pu être ajoutée. » with « Réessayer » stays near the button and nothing changes on the sheet.
- Given a search with no match, « Aucune fiche ne correspond. »; given a universe without sheet, « Aucune fiche dans cet univers. ».
- Given the sheet chosen then deleted in another tab, « Lier » answers « Cette fiche n'existe plus. » under the field and the choice is cleared.
- Given the write failing, the dialog stays with « Impossible d'enregistrer. » and « Réessayer »; offline, the three actions are disabled under « Connexion perdue. ».
- Given Antor, « Délier » removes the line at once with the toast « Fiche déliée. »; the sheet then shows no « Sur la carte spatiale » line for that body.
- Given Antor in Player mode before a body linked to a sheet only the GM reads, the panel shows no link line (the same rule as for Léa).
- Given Antor opening « Lier à une fiche… » on a drawn system, the anchoring dialog comes first; cancelled, nothing is sent.
- Given two GM tabs, the second « Lier » answers « Cet astre a changé depuis que vous l'avez ouvert. » and keeps the chosen sheet.
- Given the dialog at 390 px, the search list and the buttons stay reachable without covering the field (the list scrolls inside the dialog).
- Given Léa on the system, no « Lier à une fiche… », « Délier » or « Illustrer la fiche » is rendered, and the API refuses with `refuse`.

### E-9 — what changes

The sheet of a body, a zone or an element linked to the map gains the block « Sur la carte spatiale » (`-liens`: bodies and zones; a nameless zone reads « Zone sans nom »; `-elements` adds the elements). One line per link: « <nom> — système <nom>, orbite 4 · 7 h » (« Astre sans nom » for a body and « Système sans nom (q, r) » for what has no name; a system with a name reads « système Vael », a nameless one « Système sans nom (q, r) » without the word « système » before it; a moon « …, lune de Vael II » ; a ring « …, orbite 2,9 à 3,3 » ; an element placed on a body « …, sur <astre> »), each a link to its system on E-23, only for a system and an element the reader reads (AD-144): no block, no count, no empty heading otherwise; at most 50 lines, the rest not shown and not counted. Its place on the sheet is after « Fiches liées » and « Mentionnée dans »; the region is labelled « Sur la carte spatiale ». It is added through the tool's declaration (AD-liens-3), so it is absent when the tool is disabled or hidden from the reader. It is a different thing from the « Sur la carte » of the illustrated maps (E-11). States: it follows the sheet's own loading and offline states (it rides with the sheet read, so no state of its own: a failed read of the sheet is the sheet's error); it is absent when empty, when the tool is disabled, or when every linked system is hidden from the reader; the GM in Player mode sees what a Player sees. Criteria: given the tool disabled or the only system hidden from Léa, the sheet shows no block; given 60 links, 50 lines and no count. The deletion of the sheet leaves the bodies in place, unlinked.

### E-9 and E-23 — the live image of a body (`kanevas-fiche-image-astre`, AD-image-astre-1 to 4)

Decision of Monsieur (2026-12-17): a sheet linked to a body shows the body's image as the map draws it now; « Illustrer la fiche » no longer copies it into the media library. No new component, no new layout: the header of « E-9 — the illustration in the header » and the panel of E-23 keep their look; only what the frame shows, two sentences and one state change.

**E-23, « Illustrer la fiche » (amends the paragraph above).** Same button, same place, same condition (GM, a linked body). It makes the body the linked sheet's illustration — replacing a previous one, file or body — and renders nothing: the request is a short write. While it runs the button reads « Illustration en cours… » and is disabled. Done: the same toast « Illustration ajoutée à <titre>. » with « Ouvrir la fiche ». Nothing is added to the media library (E-12 counts no new file). The « rendering fails » case of the error row no longer exists: the only failure is the write (network, server), shown by the same `Alerte` « L'illustration n'a pas pu être ajoutée. » + « Réessayer » near the button, which stays until « Réessayer » succeeds or the panel closes (the mockup `e23-liens.html`, unchanged). « Ce corps n'est lié à aucune fiche. » (unlinked meanwhile) is unchanged. Doing it again on the body that already illustrates the sheet changes nothing and shows the same toast. It replaces a file illustration without a confirmation, as the gesture always did; the replaced file stays in the media library (E-12), where the GM finds it. A GM demoted meanwhile: the write is refused and the same `Alerte` shows (the panel loses its GM actions at the next read, as for « Lier »).

**E-9, a sheet illustrated by a body.** The header frame (176 × 220 desktop, 96 × 120 phone, the image cropped as in E-8) shows the body's image as the map draws it: the planet or moon, star or comet as its photograph, another body as its picture on transparency (AD-142). The frame asks the side `coteImage(h)` — twice the displayed height `h`, rounded up to a multiple of 64, between 64 and 2048 (448 desktop, 256 phone); a click opens the whole image (side 2048) in a new tab, as for a file. Alternative text: « Illustration de « Vael II (colonie) » — Vael II, sur la carte spatiale » (the body's name, « Astre sans nom » without one). When the GM changes the body's aspect, type or size in E-23, or the engine changes, the next display of the sheet shows the new image with no other gesture (the route's `ETag`); an unchanged body costs a `304`.

| State | What is shown | Available actions |
|---|---|---|
| loading | the frame in `--squelette` while the image arrives (a first render may take seconds), as for a file | — |
| shown | the live image, as above | GM (GM mode): « Remplacer l'illustration », « Retirer l'illustration » |
| image fails | the render fails (503) or the network: the `--surface-2` frame with `image-off` and « Image indisponible. » (the existing state) | GM keeps « Remplacer » and « Retirer » |
| body gone (GM only) | the body was unlinked, linked to another sheet or removed, or the map tool disabled: the same `--surface-2` frame with `image-off` and « L'astre de cette illustration n'est plus lié à la fiche. » (GM outside Player mode only) | « Remplacer », « Retirer » ; linking the same body again brings the image back |
| offline | the image already shown stays (the browser's copy, which may predate a change of the body: the next display online revalidates it); one not yet loaded is « Image indisponible. » until the connection returns; « Remplacer » and « Retirer » behave as for a file | as for a file |
| hidden (Player, GM in Player mode) | the reader does not read the body's system (hidden system, hidden galaxy), the tool is hidden from her role, or the body is gone: **the header as without an illustration** — no frame, no « Image réservée au MJ. », no padlock | none |

*No empty state of its own*: a sheet with no illustration keeps the header « without an illustration » (and « Ajouter une illustration » for the GM). *Extremes*: a long body name lives only in the alternative text (nothing shown); a 4:3 photograph or a square picture is cropped to the 4:5 frame from its centre, as a file. *No mockup change*: the live image sits in the frame of `e09-fiche.html` like any image, and « body gone » is that mockup's « Image indisponible. » frame with another sentence (verdict of the gardien: `.ko-ill`); `e23-liens.html` stays true (its `Alerte` is now the failed write). *Words*: the new sentences say « astre », as E-23 already does (« Cet astre a changé… », « Astre sans nom »); « Ce corps n'est lié à aucune fiche. » is an existing sentence, unchanged.

*GM actions on a live illustration.* « Remplacer l'illustration » uploads a file exactly as today: the file becomes the illustration and the body's image goes (the body stays linked; « Illustrer la fiche » brings it back). « Retirer l'illustration » asks inline « Retirer l'illustration de « Vael II (colonie) » ? L'astre reste sur la carte. » (instead of « L'image sera perdue. », which stays for a file; in the « body gone » state, where the body may not exist any more, the question alone: « Retirer l'illustration de « Vael II (colonie) » ? ») with « Annuler » and « Retirer l'illustration » (danger); success toast « Illustration de « Vael II (colonie) » retirée » (unchanged). « Ajouter une illustration » (sheet without one) is unchanged: the media library only.

*E-8, search and the linked-sheet lines.* Their thumbnail shows the live image (side `coteImage` of its displayed height: 128 for the 36 and 40 px lines), cropped as a file's; a sheet whose live image the reader cannot see, or whose body is gone, shows the grid's fallback thumbnail, as a sheet without an illustration. Loading and failure are a file thumbnail's: `--squelette` while it arrives, the fallback if it fails.

- Given Antor, « Illustrer la fiche » on Vael II linked to « Vael II (colonie) », then « Ouvrir la fiche »: the header shows Vael II's photograph, and the media library (E-12) has no new file.
- Given Antor then changing Vael II's aspect in E-23 and reopening the sheet, the header shows the new photograph without any gesture on the sheet.
- Given Léa reading « Vael II (colonie) » but not the system of Vael II (hidden), the sheet shows no illustration frame at all, and its grid tile the fallback thumbnail; once the system is shown again, she sees the image.
- Given Antor unlinking Vael II, the sheet shows him « L'astre de cette illustration n'est plus lié à la fiche. » with « Remplacer » and « Retirer », and Léa no frame; linking Vael II again brings the image back.
- Given Antor « Retirer l'illustration » on the live image, the confirmation reads « … ? L'astre reste sur la carte. » and Vael II stays linked on the map.
- Given the write of « Illustrer la fiche » failing, the `Alerte` « L'illustration n'a pas pu être ajoutée. » with « Réessayer » stays near the button and the sheet keeps its previous illustration.

### E-21 — what changes

The stars of undefined hexagons come from the Rust core (B-86); the panel of any star gains « Ouvrir le système », and « Réglages du générateur… » joins the GM actions. The existing switch « Secret (MJ seul) » of a system now also works on a drawn one (it anchors it first, the dialogue says so); for a Player a hidden system is an empty cell and the routes towards it are absent. The drawn-system rules
of E-21 do not change: same visibility, same promotion — « Promouvoir » and « Ancrer ce système » are one act on a drawn system (promotion + frozen interior).

### E-21 — hiding a system (`kanevas-carte-spatiale-masquer`, B-97, P-26)

*Gesture.* The « Secret (MJ seul) » switch of the system panel (GM, outside Player mode; nothing is offered otherwise). On a **defined** system it writes the flag and nothing else. On a **drawn** one it opens the anchoring dialog of `-edition` first (same `BoiteDialogue`, title « Masquer ce système ? », text « Masquer ce système le définit : son intérieur sera figé tel que vous le voyez, les réglages du générateur ne le changeront plus. », buttons « Annuler » / « Masquer ») and, once confirmed, anchors and hides in **one transaction** (the row has `promu` true and `secret` true; the neighbouring drawn systems are unchanged because the draw is the same). Turning the switch off needs no dialog and does not un-anchor.

*What each role reads.*

| Who | Galaxy map (E-21) | System map (E-23) and address | Routes, search, counts |
|---|---|---|---|
| Antor, Mira (GM) | the star with the badge « MJ seul » | readable, header badge « MJ seul » | all routes, the system found by search |
| Léa (Player) | **an empty cell**: no star, no name, no halo, nothing to click, no title for assistive technology | « Page introuvable. » (same page as an unknown address) | the routes towards it absent (a route needs both ends readable), no gap, no count; the system is not found by search; a « Mentionnée dans » or a link never names it |
| Antor in Player mode | what Léa sees | what Léa sees | what Léa sees |

On E-23 of a visible neighbour, the exit towards a hidden system is absent for a Player (and for the GM in Player mode), never greyed. The panel of an empty cell is not opened by a click; a keyboard focus skips it.

*States.* Switch pending: disabled with « Enregistrement… ». Refusal `systeme_inconnu` (deleted meanwhile): « Ce système n'existe plus. », the map reloads. Conflict (`a_change`, another write since the panel opened): « Ce système a changé depuis que vous l'avez ouvert. » with a « Recharger » button (as the conflict row of the E-21 table), the panel reloads on click. Network failure: « Impossible d'enregistrer. Réessayer. », the switch returns to its previous position.

*Dialog states.* « Masquer » pending: both buttons disabled, label « Enregistrement… ». On failure the dialog closes, the switch stays off and the message of the switch above is shown on the panel (`systeme_inconnu`, conflict, network, same texts); a refusal for a lost GM role reads « Action refusée. » (the sentence of the other forms of E-21) and changes nothing; a tool disabled or a galaxy hidden meanwhile is the whole-page row « right removed while the map is open » above (« Page introuvable. »), not a message of the dialog. « Annuler » closes the dialog, nothing is written. Loading and offline are those of the E-21 table above.

*Cells, links and roles.* The empty cell of a hidden system is the empty hexagon of the map, with no mark that tells them apart (a Player cannot know a system is hidden). A galaxy whose systems are all hidden for a Player shows the empty text of E-21 (« Rien à voir sur cette carte pour l'instant. »). A shared `?systeme=<cle>` link to a hidden system answers « Page introuvable. » on the whole page, like any unreadable system link (row « system link, unreadable » above); a panel already open on a system the GM hides is closed at the next reload of the map, with no message (the Player is not told why). Roxane (a Player) reads like Léa; Teo (no role) reads nothing of the universe, as everywhere. No new mockup, chosen: the Player's state is by definition the existing empty hexagon of `e21-carte-galaxie.html`; the dialog is the `BoiteDialogue` of `-edition` with the texts above, specified by text only, and the switch (« Secret (MJ seul) », the `sw2` toggle) follows the panel of `e21-ecriture.html`, and the badge « MJ seul » is the amber `badge mj` of the mockup, placed beside the system's name in the panel header and under the star's name on the map (GM only).

- Given Antor on the drawn system (3, −5), when he turns the switch on, then the dialog « Masquer ce système ? » appears first; after « Masquer » the switch « Secret (MJ seul) » is on, the badge « MJ seul » shows, and the header of that system's E-23 reads « Défini » and « MJ seul », and the six neighbouring drawn systems are identical after a reload.
- Given Léa reloads the galaxy, then (3, −5) is an empty cell, the two routes that led to it are absent, searching its former name finds nothing, and its address reads « Page introuvable. ».
- Given Antor in Player mode, then he reads exactly what Léa reads; leaving the mode gives the system back.
- Given Antor turns the switch off, then Léa reads the system again, with its stored interior.
- Given a Player forcing the write (API), then the answer is a refusal, and the system is unchanged.
- Given Antor in the dialog, when he presses « Annuler », then nothing is written and the switch stays off; when he presses « Masquer », then both buttons are disabled and read « Enregistrement… » until the answer; on a conflict, a deleted system or a network failure, the dialog closes, the switch stays off and the message of « States » shows.
- Given a galaxy whose systems are all hidden for Léa, then she reads « Rien à voir sur cette carte pour l'instant. »; given Léa pasting `?systeme=<hidden key>`, then « Page introuvable. »; given a panel open on a system Antor hides, then the panel is closed after the next reload of the map, with no message.
- Given a hidden system and an ordinary empty hexagon, then Léa's cell has the same rendering, the same absence of click target and the same absence from the keyboard order and the accessibility tree (compared in a test of the rendered map).
- Given a hidden system, then its name, element count and body count appear in no search result, route list, link, « Mentionnée dans » block, illustration address or error message for a Player.

### Closing

| Crossing | Result |
| each need has a screen | B-86 E-21 · B-87 E-23 · B-88 E-23 · B-89 E-23 · B-90 E-24 · B-91 E-23, E-24 · B-92 E-23, E-9 · B-93 E-23 · B-94 catalogue (no screen, chosen) · B-95 import report · B-96 E-23 · B-97 E-21 — **holds** |
| each screen is reached by a journey | E-23 P-22, P-24 · E-24 P-23 · E-21 P-22 · E-9 P-22 — **holds** |
| each role has its column and each screen its row | **holds** (above) |

> Numbering note (catch-up of `main`): the screen numbers E-23 and E-24 and the decisions AD-145 to AD-149 were drawn by two epics, `kanevas-carte-spatiale` (above) and `kanevas-synchro` (below, and in `ARCHITECTURE.md`); the two series coexist, told apart by the slice name beside each number.

## Screens of `kanevas-synchro` (framing, 2026-11-01)

The epic is an API first (B-105 to B-112, read and written by a script, P-22); its human gestures
land on existing screens and on two new ones (E-23, E-24, below), in the product's visual direction
(`docs/charte.md`).
The slices draw them; nothing here invents a component.

### E-11 Carte — text and attached sheet
- Under the header, a line **« Rattachée à <titre> »** (a link to E-9) — GM: « Rattacher à une
  fiche… » (the same search window as « Ajouter une fiche », one choice) and « Détacher »; without an
  attachment the GM sees « Rattacher à une fiche… » alone, a player sees nothing. « Changer de
  fiche… » replaces it in one gesture. An attached sheet the
  reader cannot read is not named (AD-38): the line is absent for him.
- Under the frame, the block **« Texte »**: rendered Markdown with its GM blocks (the shared renderer,
  AD-96); GM: « Modifier » and « Vider » (small neutral buttons with an icon) sit at the right of the block's title; « Modifier » opens the section editor without the `[[` list — preview and GM block
  only (links are not active in a map's text, AD-142) —, 5,000 characters at most (« 5 000 caractères
  au plus. »); « Vider » asks no confirmation and can be undone by « Modifier »; empty: GM « Ajouter
  un texte », player nothing. Two GMs saving the same version: the second sees « Le texte a changé
  depuis votre lecture. » with « Recharger » (409 `carte_modifiee`, AD-142), his draft kept.
- GM, imported map: its origin key under the title, GM-only, as on E-9 (B-50); the mock-up's « · MJ seul »
  suffix, breadcrumb and reduced sidebar are the usual frame of E-11, not new elements.
- A player sees « Rattachée à » only if he reads the sheet; a GM in player mode sees what a player sees
  (no gesture: the buttons « Rattacher à une fiche… », « Changer de fiche… », « Détacher », « Modifier »,
  « Ajouter un texte » and « Vider » are **hidden**, not refused). A GM whose attached sheet was deleted sees
  « Rattacher à une fiche… » alone (the deletion detaches the map, AD-142). A text made only of GM blocks is
  an empty text for a player: no « Texte » block.
- « Vider » empties the text at once: the GM then sees « Ajouter un texte »; the previous text is not
  restored (no history of a map's text, nothing promised).
- States (the shared patterns of this document for the loading and the lost connection):

| Where | State | What is read | Gestures |
| Text | loading | « Chargement… » in the block | — |
| Text | save failed | « Impossible d'enregistrer le texte. », the draft kept | « Réessayer » |
| Text | version changed (409) | « Le texte a changé depuis votre lecture. », the draft kept | « Recharger » |
| Text | connection lost | the banner; « Enregistrer » inactive, the draft kept | — |
| Text | extreme | 5,000 characters: the block scrolls inside the page, no cut | — |
| Sheet line | attach, change or detach failed | « Impossible de rattacher la carte. » under the line, nothing changed | « Réessayer » |
| Choice window | no sheet found | « Aucune fiche trouvée. » | the search field |
| Choice window | list failed | « Impossible de charger les fiches. » | « Réessayer », « Annuler » |
| Sheet line | very long title | wrapped on two lines at most, ellipsis, full title in the link's `title` | — |
| Frame | background over the limit | « Image trop lourde : <N> Mo au plus. » (N the current setting), the background unchanged | choose another image |

### E-9 Fiche — the block « Cartes »
A sheet block (registry AD-124), after « Relations »: the maps attached to the sheet that the reader
may read (GM: all, with « Cachée aux joueurs » — `Pastille` `sens="mj"` with the `lock` icon — on a hidden
one; player: the visible ones; GM in player mode: as a player), each a line « <titre> · <forme> » (the form
in words: « Carte illustrée », « Graphe ») opening E-11. Absent when there is none for this reader; no
count of hidden ones. Loading: the block's own « Chargement… » (the sheet does not wait for it); error:
« Impossible de charger les cartes. » with « Réessayer », the other blocks untouched; many maps: the block lists them all, scrolling inside the page (a sheet carries few maps).

### E-5 Administration — the panel « Limites »
Under « Jeton de l'assistant »: « Taille maximale d'un fichier (Mo) » (`kanevas-sons-bibliotheque`; formerly « d'un fond de carte ») — a number in MB (1 to 500,
75 by default), « Enregistrer »; the note « S'applique aux prochains envois ; les fonds déjà posés
restent. » (`kanevas-sons-bibliotheque`: « S'applique aux prochains envois de sons, de fichiers et de fonds de carte ; les fichiers déjà posés restent. ») Refusal out of range: « Entre 1 et 500 Mo. » Seen by the instance admin only; for anyone
else the panel does not exist (E-5 answers « Page introuvable. »).

| State | What is read | Gestures |
| loading | « Chargement… » in the panel, « Enregistrer » inactive | — |
| read failed | « Impossible de charger les limites. » | « Réessayer » |
| saved | « Limite enregistrée. » beside the button, the field shows the saved value | — |
| save failed | « L'action n'a pas abouti. Réessayez. » under the field, the entry kept | « Enregistrer » |
| connection lost | the banner; « Enregistrer » inactive, the entry kept | — |
| empty / extreme | a field cannot be empty (« Entre 1 et 500 Mo. »); 500 is the largest value | — |

### E-18 Accès par API — the batch report
The counters gain the nature **« cartes »**; a write refused by its fingerprint appears among the
refusals with its key and « modifiée depuis la lecture ». The warnings « modifié dans Kanevas : non
écrasé » disappear with B-48.

### Components of the maps slice (`kanevas-synchro-cartes`, verdict of the design-system keeper)
Nothing new, no token. E-5 « Limites »: `Panneau`, `Champ` (the width goes in `administration.css`,
not inline), `Bouton` primary, the refusal an inline message, after `jeton-assistant.tsx`. E-9 « Cartes »:
`BlocSection` and `LigneRelation` in a variant « target then type, no arrow » (added to its spec; fallback
a plain list of links); « Cachée aux joueurs » is the `Pastille` `sens="mj"` with the `lock` icon. E-11:
`Bouton` small for « Rattacher… / Changer de fiche… / Détacher »; the choice is a `Fenetre` around
`ListeRecherche` (`frontend/src/ecrans/fiche/liste-recherche.tsx`); « Texte » is a `Panneau`, `Markdown`
and `Editeur`, the GM block a `Panneau reserveMj` (not a copied style). E-18: the existing batch counter,
one more nature.

### Cross-check
- Each need has a screen or its script: B-105 to B-112, B-90, B-91 → the import API (E-18 shows the batches);
  B-88 → E-11, E-9; B-89 → E-5, E-11.
- Each journey reaches its screens: P-22 → E-18; P-23 → E-11, E-9, E-5.
- Each role: GM (E-11, E-9, E-18), player (E-9, E-11 reading), admin (E-5).

### E-23 Mes jetons d'API (every account) — `kanevas-synchro`
*Finished mockup*: `docs/maquettes/e23-jetons.html` (states `#etat-creer`, `#etat-liste`, `#etat-jeton-montre`,
`#etat-modifier`, `#etat-revoquer`, `#etat-erreur`, `#etat-vide`, `#etat-perdue`). The entry
« Mes jetons d'API » (`key-round`) is in the account menu, above « Se déconnecter » (`e01-accueil.html` draws it;
the other mockups share the frame); the screen is outside any universe, with the bar of the home
(« Mes univers »), address `/compte/jetons`. One line of introduction: « Un jeton permet à un script ou à un agent
d'agir avec vos droits, par l'API ou par le serveur MCP, dans les univers que vous choisissez. » Then the panel
« Jetons » and « Créer un jeton » (`plus`).
- **A line** (the owner's tokens, active ones first — all of them — then revoked and expired ones up to 20 in
  all, newest first): the name (80 characters, cut with a tooltip), under it the accesses (« **Tous mes univers** —
  lecture + écriture · Les Cendres de Vaëlis : lecture » — the exceptions after the level —, or
  « Lame d'Ébène : lecture · Les Cendres de Vaëlis : — » for a list; a universe the account no longer belongs to
  keeps its entry, followed by « (plus membre) »), then « créé le … », « dernier usage il y a 3 min » or
  « jamais utilisé », « expire le … ». A token the admin changed carries the pill « Modifié par l'admin »
  (accent, until the owner saves the accesses again); one he revoked, the pill « Révoqué par l'admin »; a token
  the owner revoked, « Révoqué »; an expired one, « Expiré ». « Modifier les accès » (`sliders-horizontal`) and
  « Révoquer » (`ban`) appear on hover and focus (always visible by touch) on an active token only.
- **« Créer un jeton »**: a box with « Nom » (1–80; « Erreur : le nom est obligatoire. »), « Durée » (7, **30**,
  90 days, 1 an), then « Univers atteints »: a segmented choice **« Tous mes univers » / « Une liste d'univers »**
  (the note « Tous mes univers » covers the ones joined later).
  *« Tous mes univers »*: a « Niveau » choice (Lecture / **Lecture + écriture**), then « Exceptions »: one line per
  universe of the account (name, role pill MJ or Joueur) with a choice **« Comme le reste » / « — » / « Lecture » /
  « Lecture + écriture »** — only a line moved off « Comme le reste » is an exception, so a universe joined later
  follows the level. *« Une liste »*: the same lines without « Comme le reste », **— by default**; at least one
  universe at a level other than « — » (« Choisissez au moins un univers. » otherwise, the button stays active and
  the message is shown under the list). The note « Un jeton n'a jamais plus de droits que votre compte : là où vous
  êtes joueur, il agit en joueur. » Footer « Annuler » / « Créer le jeton » (« Création… », disabled, while it runs).
  Then the same box shows the token name as a label and the value alone, monospace, with « Il ne sera plus affiché. »,
  « Copier » (toast « Jeton copié. ») and « J'ai copié le jeton »: while the value is shown only that button closes
  the box (neither Esc nor the veil); the line then arrives first in the list.
- **« Modifier les accès »**: the same box titled « Modifier les accès » without name and lifetime, filled with
  the current permissions (« Ce que le jeton peut faire », below) and accesses (the admin's exceptions shown like the owner's), « Enregistrer » (toast « Accès enregistrés. »);
  saving clears « Modifié par l'admin ». Changing the accesses or the permissions does not change the value, the name or the expiry (`kanevas-jeton-permissions`, B-jeton-2, AD-jeton-permissions-1).
- **« Révoquer »**: confirmation « Révoquer « <nom> » ? Le script ou l'agent qui l'utilise ne pourra plus rien lire ni
  écrire. », « Révoquer le jeton » (`--danger`) / « Annuler »; toast « Jeton révoqué. ».
- **« Ce que le jeton peut faire »** (`kanevas-jeton-unique`, B-jeton-1; replaces the « Portée » choice « Contenu / Outils » of `kanevas-outils`): in « Créer un jeton », between « Durée » and « Univers atteints », a group of checkboxes (`Case`, `role="group"`): **« Contenu »** (small text: fiches, sections, relations, fichiers, cartes, export), **checked by default**, then one box per offerable tool, in registry order, labelled « <outil> · <module> » (small text: what it writes), unchecked. The note « Un seul jeton peut tout faire, ou créez-en un par script : les accès ci-dessous valent pour tout ce que vous cochez. » Nothing checked: « Cochez au moins une permission. » under the group, the button stays active, no request. With no offerable tool (an account that is a GM nowhere a tool applies, or a player) the group shows « Contenu » alone, and the line « Aucun outil de vos univers ne reçoit de catalogue par l'API. » in small text. The levels and universes below apply to everything checked; a tool still writes only where the account is a GM at the moment of use (K-6). The group is **also in « Modifier les accès »** (`kanevas-jeton-permissions`), at the same place, **prefilled** with the token's permissions (« Contenu » checked or not, its tools checked); the same rule and message (« Cochez au moins une permission. »); a tool the token carries that is no longer offerable stays in the group, checked, labelled by its key if the registry no longer knows it, and can be unchecked; the note about the value is replaced by « La valeur du jeton ne change pas. » (small text, under the group, in this box only); the note « Les permissions d'un jeton ne changent pas : créez-en un autre. » is **removed**. A permission removed applies from the script's next request (401 `jeton_invalide` where it no longer opens). No warning or confirmation is shown when « Contenu » is unchecked (the box is the choice; the line of the token tells it afterwards). States of the group in this box: nothing checked → « Cochez au moins une permission. » under the group, no request; no offerable tool for the owner → « Contenu » alone and the line « Aucun outil de vos univers ne reçoit de catalogue par l'API. » (a carried tool still shows, checked). On E-5 the same states apply, the tools listed being the owner's. An admin's change of permissions marks the token « Modifié par l'admin » like a change of accesses. The box keeps the title « Modifier les accès » and the toast « Accès enregistrés. » (the word covers the permissions too). Request of the save: `PATCH /api/compte/jetons/:jid` (E-5: `/api/instance/jetons/:jid`) with `acces`, `contenu` and `outils` (the full set). Creation request: `POST /api/compte/jetons` with `contenu` (boolean) and `outils` (keys); `GET` returns `contenu` and `outils` on each token and `outilsOffrables`.
- **The line of a token** says its permissions after its accesses: « · contenu » is shown only with tools (« · contenu + outils : Galaxie, Catalogue d'essai »); a tool-only token « · outils : Galaxie » as before; after a change in « Modifier les accès » the line shows the new permissions at once (the list reloads); a content-only token shows nothing more (as today, the commonest case, nothing to read twice). Same wording on E-5: on E-5 the permissions sit on their own line under the levels (never cut by the three-line clamp of the levels).
- A tool-only token is still refused 401 `jeton_invalide` on `/api/v1` content routes and `/mcp`; a token with `contenu` opens them, and opens the tool routes of the tools it carries.
- The level shown on a line is the one **chosen**, not the effective one: where the account is a player, a
  « lecture + écriture » entry still acts as reading (the note of the form says it; the 403 `lecture_seule` answers a write).
- The mockup `e23-jetons.html` does not draw the pills « Révoqué » and « (plus membre) », the permissions line of a token (« · contenu + outils : Galaxie »), the states of the group when editing (a carried tool that is no longer offered, no offerable tool), the 409, « Les accès ont changé. » and the load
  error: the text prevails.
- Roles: every account sees and manages **its own** tokens, a player as a GM; no account's list shows another's
  (the admin does on E-5).  A GM has no gesture on a token that reaches his universe (B-95).

| State | What is seen | What can be done |
| empty | « Aucun jeton. » (no token at all; with only revoked or expired ones the list shows them, without this text) | « Créer un jeton » |
| loading | skeleton of the panel | — |
| load error | « Impossible de charger vos jetons. » | « Réessayer » |
| save error | creation, change or revocation that fails: « Impossible d'enregistrer. » in the box, the entries kept, nothing created or changed | « Réessayer », « Annuler » |
| changed meanwhile | the admin changed the accesses while the box « Modifier les accès » is open: « Les accès ont changé. » on saving, the box reloads with the new accesses, nothing is overwritten | « Enregistrer » again, « Annuler » |
| connection lost | the banner; « Créer un jeton », « Modifier les accès », « Révoquer » disabled; a shown value stays until « J'ai copié le jeton » | copy |
| permission refused | **without object**: the screen is open to any account with a session; an expired session leads to the sign-in, as every screen | — |
| long content | a 80-character name cut with a tooltip; many exceptions: the box scrolls inside itself; more than 20 inactive tokens: the 20 latest | — |
| revoked meanwhile | « Modifier les accès » or « Révoquer » on a token the admin revoked in the meantime: « Ce jeton est révoqué. » (409), the list reloads | « Fermer » |

*Components (guardian's verdict, `docs/charte.md` « components added »)*: the list line is the new **Ligne de jeton**; the choices of the form are the new
**Choix segmenté** and **Liste d'accès**; the value shown and the base address of E-18 are the new **Valeur copiable**; the pills are `Pastille` (new *sens* `accent`);
the boxes are `Fenêtre` (new *large* and *locked* properties) and `BoiteDialogue`; everything else is existing (`Bouton`, `Champ`, `Menu`, `Toast`, `Bandeau`, `Panneau`, états d'écran).

#### E-23 and E-5 — the level « Administrateur » (`kanevas-jeton-administrateur-main`, AD-jeton-admin-1)

The screen part of the level, as `kanevas-sons-administration` designed and built it on `epic/kanevas-sons` (its E-23 « level » paragraph,
same components: `ChoixSegmente` with a third segment, no new component), with one sentence reworded because `main` has no sound route.
The form's segmented control « Niveau », shown for a « Tous mes univers » token, offers « Lecture » and « Lecture + écriture »; for the
instance admin only (session groups hold `parents`) it offers a third segment « Administrateur », with the note « Écriture sur tout ce
que vous lisez, plus l'administration de l'instance par l'API. N'ouvre aucun univers que vous ne lisez pas. » The segment is not drawn
for any other account, nor for a token tied to chosen universes; a token that already has the level keeps it drawn on its own box. The
list shows the level as « Tous mes univers — Administrateur ». If the account stops being the admin the line reads « Tous mes univers — Administrateur —
inactif (compte non administrateur) » and acts as « Lecture + écriture » (AD-144); the admin's E-5 token table shows the level the same
way (« Tous les univers du compte — Administrateur »). Editing the accesses of an « Administrateur » token to a chosen-universes form drops
the level.

| State (E-23, level) | What is read | Gestures |
|---|---|---|
| « Tous mes univers » unticked after « Administrateur » was chosen | the segment disappears and the level falls back to « Lecture + écriture », with the line « Le niveau Administrateur ne vaut que pour tous les univers. » | tick « Tous mes univers » again: the line goes; on E-23 of the admin the segment comes back, not selected (the level stays « Lecture + écriture » until he picks it); on E-5 it does not come back (the box there never offers the level, it only keeps it) |
| the account stops being admin while the form is open | creation refused (403 `niveau_insuffisant`): « Ce niveau est réservé à l'administrateur. », the segment is removed, the form keeps its other entries | pick another level |
| creation failed | the form's usual « Le jeton n'a pas pu être créé. », the entries kept | repeat |
| 390 px | the three segments hold on one line, no overflow, light and dark | — |

Every other state of E-23 and E-5 (empty list, loading, load error, connection lost — the banner disables the form's gestures, the segment
included —, long names) is that of their own matrices above, unchanged: the level adds only the rows of this table. **« Modifier les
accès »** of an « Administrateur » token (owner on E-23, admin on E-5) draws the third segment, selected, as long as the form stays
« Tous mes univers »; this holds on E-5 too, whoever the owner is — the admin editing the token of a former admin sees the segment drawn and selected; saving it checks no session group (the level stays; if the owner is no longer the admin it already acts as « Lecture +
écriture » and reads « inactif »); switching to chosen universes drops it as above. The mockup `maquettes/e23-jetons.html` does not draw the
third segment, its note nor the « inactif » reading: this text wins.

| Role | E-23 third segment | E-5 level of an admin token |
|---|---|---|
| instance admin (session groups hold `parents`) | offered at creation; drawn, selected, on his own « Administrateur » token | any admin token, his own or a former admin's: « Tous les univers du compte — Administrateur », or « Tous les univers du compte — Administrateur — inactif (compte non administrateur) » when its owner is no longer the admin; « Modifier les accès » (segment drawn, selected) and « Révoquer » as for any token |
| former admin (no longer in `parents`) owning such a token | not offered at creation; drawn, selected, on that token's box; the list reads « Tous mes univers — Administrateur — inactif (compte non administrateur) » | — (E-5 is « Page introuvable. » for him, AD-86) |
| a GM, a system's GM, a player | never drawn (hidden, not disabled) | — (E-5 is « Page introuvable. », AD-86) |

### E-18 Accès par API — batches only (`kanevas-synchro`)
The token list and its creation leave E-18 (to E-23); E-18 keeps the batches of the universe, unchanged. The
introduction becomes « Un script écrit dans cet univers avec vos droits, par l'API d'import. Ses jetons se
gèrent dans « Mes jetons d'API ». » (the last words a link to E-23), the base address to copy becomes
`https://kanevas.berard.me/api/v1/univers/<clé de l'univers>` (the former `/api/import/v1/univers/<id>` still
answers, AD-149), and the panel « Jetons » with its boxes is removed. A lot line keeps the **name** of the token that opened it (a label of the lot, whoever owns the token and
whether or not it is still active; nothing else of a token is shown to a GM, B-95).
*State table of E-18 above*: every row about a token — « Aucun jeton… », « Nouveau jeton », the creation and revocation errors, the disabled « Nouveau jeton » and « Révoquer », the role message — is void; the rows kept are the batches (empty, loading, load error, long content), the banner, and « Page introuvable. » for anyone who is not a GM of the universe.
Empty batches: « Aucun lot d'import pour l'instant. » The mockup `e18-acces-api.html` still draws the removed panel: the text prevails.

### E-5 Administration — the panel « Jetons d'API » (`kanevas-synchro`)
*Mockup*: `docs/maquettes/e05-administration.html` (panels « Jetons d'API », « révoquer », « vide », « erreur »); it does not draw « Expiré », « Révoqué par l'admin », « Aucun jeton pour ce compte. », the permissions line of a token (« · contenu + outils : Galaxie »), the states of the group when editing nor the 409: the text prevails.
Full width, under « Jeton de l'assistant », visible to the instance admin only (« Page introuvable. » for anyone
else, as the screen). A table of every token of the instance: name, owner (account), accesses (as on E-23, universe
names written in full, « Tous les univers du compte » in place of E-23's « Tous mes univers »), expiry, last use; a filter « Propriétaire » (all, or one account); active tokens all listed, then the 20 latest revoked or expired, each with its pill « Révoqué » (the owner's), « Révoqué par l'admin » or « Expiré », and no action. On an
active token: « Modifier les accès » (the E-23 box, exceptions and the « Ce que le jeton peut faire » group included; the choices are the **owner's**
universes and offerable tools) and « Révoquer » (confirmation naming the token and its owner; « Léa verra « Révoqué par l'admin » »). The value of a
token is never shown. The owner's E-23 marks the token « Modifié par l'admin » or « Révoqué par l'admin ».
Under 760 px each token becomes a block (name and owner, accesses, expiry and last use, then the two actions at full width) in place of the table row. States: none → « Aucun jeton sur cette instance. »; load error → « Impossible de charger les jetons. » with
« Réessayer »; save error as E-23.

| State (E-5, jetons) | What is seen | What can be done |
| loading | skeleton of the table | — |
| filter without result | the chosen owner has no token: « Aucun jeton pour ce compte. » (distinct from the empty state), the filter stays | change the filter |
| connection lost | the banner; « Modifier les accès » and « Révoquer » disabled | — |
| long content | a 80-character name or a long list of accesses cut with a tooltip; more than 20 inactive tokens: the 20 latest | — |
| changed meanwhile | the owner changed the accesses before the admin saved: « Les accès ont changé. » in the box, the box reloads with the new accesses, nothing of the admin's entry is applied | « Enregistrer » again, « Annuler » |
| revoked meanwhile | the owner (or another admin) revoked it before the admin acted — on « Modifier les accès » as on « Révoquer »: « Ce jeton est révoqué. » (409) in the box, the list reloads with the pill « Révoqué » | « Fermer » |
| permission refused | not the instance admin: « Page introuvable. » (the panel is absent) | — |

### E-24 Historique de l'univers (GM) — `kanevas-synchro`
Address `/univers/eneria/historique`. Lines from the newest: date, contributor (account, and « via
<jeton> », « assistant » or « import · lot <n> »), the sheet (link; a deleted one in plain text with
« supprimée »), what changed (« Section Histoire réécrite », « Titre changé », « Relation vers
faction:les-veilleurs ajoutée », « Fiche supprimée »). Filters: contributor (an account, or one of its tokens), sheet, action, period;
100 lines at a time, then « Charger la suite ». A line under 30 days opens its detail: the previous value
next to the current one, and « Restaurer cette version » for a section (a deleted one included) or a header field
(confirmation; B-103); for a relation or a line « section créée », the previous value (if any) without the button; for a deleted sheet, its
sections as they were, read-only. Refusals: changed or deleted since the detail opened → « La fiche a changé depuis
l'affichage. » with « Recharger »; a deleted section whose key was taken since → « Une autre section
porte maintenant cette clé. ». Over 30 days, the
line opens a detail with no previous value: « Valeur précédente non conservée (plus de 30 jours). » Lines over 90 days are gone.

*Detail of the slice `kanevas-synchro-historique`* (mock-up `maquettes/e24-historique.html`; components by the design-system keeper):
- **Composition.** The menu line « Historique » (right column, GM only, `menu.ts`); the filters are `Champ` with `liste` (contributor, action, period), the sheet filter is a `ListeLiens` in a `Fenetre` (as E-11's search), with « Toutes les fiches » (small ghost button) when the page is filtered on a sheet; the list is the new `LigneHistorique` (charte); « Charger la suite » is a neutral button; the detail replaces the list on the same address (`?ligne=<id>`, « ← Retour à la liste »): a `Panneau` holding the `Comparaison` (charte) and, under it, « Restaurer cette version » (primary button, `rotate-ccw`), which opens the restoration confirmation (variant of `BoiteDialogue`, focus on « Annuler »); on success a `Toast` « Version restaurée » and the list reloaded with the new line on top.
- **Refusals** are `Alerte` with « Recharger », above the button; the filters stay.
- **States.** Empty « Aucune modification dans cette période. » (`EtatVide`); loading skeletons (`ChargementListe`); error « Impossible de charger l'historique. » with « Réessayer » (`ErreurChargement`).
- **Roles.** GM outside player mode only; a player, or a GM in player mode, has no sidebar item and the address answers « Page introuvable. » (`PageIntrouvable`); the session API answers 404 to a non-member and 403 to a player; no count of lines (a line can reveal a GM block exists).
- **What a line says.** `Section « <titre> » réécrite | créée | supprimée`, `Titre changé`, `Type changé`, `Fiche déplacée`, `Alias ajouté | retiré`, `Étiquette ajoutée | retirée`, `Fichier joint | retiré` (on the section's sheet), `Relation vers <cle> ajoutée | modifiée | retirée`, `Fiche créée | supprimée`; a section's text in the detail is its source Markdown, as the GM sees it, in plain text.
- **Restorable.** A section (rewritten or deleted) and a header field (title, type, sub-type, parent, aliases, labels); shown without button: a relation, « section créée », a deleted sheet, an attached file.
- E-9, GM menu « ⋯ »: entry « Historique » (`Menu`, icon `history`), absent for a player and in player mode; it opens E-24 with `?fiche=<id>`.

### E-9 Fiche — key and history (`kanevas-synchro`)
- Under the title, for the GM: the key `lieu:nyx` with « Copier » and « Modifier la clé… » (a field,
  the warning « Les liens et outils qui citent lieu:nyx ne la retrouveront plus par cette clé ; l'ancienne clé
  continuera de mener ici. »; refused if taken: « Cette clé existe déjà dans l'univers. »; out of form: « Lettres minuscules,
  chiffres, - et _, un « : » au plus, avec au moins une lettre. »).
- GM menu « ⋯ »: « Historique » opens E-24 filtered on the sheet.

### E-14 Paramètres de l'univers — its identifier (`kanevas-synchro`)
The field « Identifiant » (`eneria`: lowercase letters, digits, dashes, 2–40, at least one letter),
with the warning that the former one keeps leading here; refused if taken on the instance (« Cet
identifiant est déjà pris. ») or out of form (« Lettres minuscules, chiffres et tirets, 2 à 40, avec au
moins une lettre. »).

### Cross-check (extension)
- B-92, B-93, B-97, B-98 → the API and the MCP (no screen; E-24 shows what they wrote);
  B-94 → E-23 (its tools too); B-95 → E-5; B-96, B-102, B-103 → E-24, E-9; B-99 → E-9; B-100 → E-14; B-101 → every
  address.
- P-24 → the MCP, E-9 by its address; P-25 → E-23, E-5; P-26 → E-24, E-9.
- Roles: every account on E-23; GM on E-24, E-9 key, E-14; admin on E-5 (tokens); player: E-23 only.


### What `kanevas-synchro-cles` builds (E-9 key, E-14 identifier, addresses)

*Scope*: B-99, B-100, B-101, B-104, AD-146. No new screen, no new component: one field on E-9 and one on E-14, both
built from the existing field and inline-edit patterns of those screens (the gardien's verdict: five elements, all existing — Bouton, Champ,
Bandeau, toast — none new; render `Champ`, whose « Erreur : » prefix is the one the mockups show). The key block of E-9 and the identifier field of E-14 are shown in the mockups `e09-fiche.html` and
`e14-parametres.html` (state « clé »).

**Addresses (B-101).** The router is not edited (AD-16): the sheet screen answers both
`/univers/:id/fiche/:fid` (registered today) and the readable forms. The screen reads `:id` and `:fid` as
*reference* (id or key, never converted by the browser): it asks `GET /api/univers/:ref` and
`GET /api/univers/:ref/fiches/:ref2`, whose answers carry the numeric `id`, the `cle` and the universe `cle`. When the
reference used is numeric (or a former key), the screen replaces the address (`history.replace`, no extra entry) by
`/univers/<u.cle>/<a>/<b>` (key `a:b`, `a` a registered type) or `/univers/<u.cle>/fiche/<key>`; a server-side
request for a numeric address answers 302 to the readable address (the front's `index.html` fallback keeps serving
the app). A numeric address the reader cannot follow (non-member, unreadable sheet, unknown id) answers 404 with the
application, which draws « Page introuvable. » in its frame (P-48). A key whose first part is a type slug is *not* read as a page name: the address list of a universe's pages
(`fiches`, `fiche`, `membres`, `parametres`, `cartes`, `mediatheque`, `recherche`, `comptes-rendus`, `acces-api`, …)
is closed and the type registry is checked against it at startup (a type slug equal to a page name is refused).

**E-9 — the key block** (GM only; a player and the GM in player mode see no block, and the sheet's body carries no `cle`
for them. The key is not a secret, though: it is the readable address, which any reader of the sheet may type, share or
be redirected to — the 302 serves it to a reader of the sheet and answers like a 404 for a sheet they cannot read. The
browser of a player does not rewrite the address it was given. This refines « the origin key is hidden from any role but
the GM » of `kanevas-import` as: not displayed and not in the body). Under the title, `lieu:nyx` in monospace,
« Copier », « Modifier la clé… ». The field opens inline with the warning, « Enregistrer » / « Annuler »; errors under
the field, in the words of E-9 above (`cle_prise` 409 → « Cette clé existe déjà dans l'univers. »; `invalide`,
`champ: cle` → « Lettres minuscules, chiffres, - et _, un « : » au plus, avec au moins une lettre. »). On success the
address is replaced by the new one and « Enregistré. » shows; the former address still opens the sheet.

| State | Behaviour |
| reading | key + two buttons |
| editing | field prefilled with the key, focus, warning visible, « Enregistrer » inactive while unchanged |
| refused | message under the field, the field keeps the typed value and the focus |
| saving | the button inactive, the field read-only |
| connection lost | the bar's banner; the buttons inactive; the typed value kept |
| role lost meanwhile | « Vous ne pouvez plus modifier cette fiche. » (as the other E-9 writes), the block disappears |
| loading | no block until the sheet is loaded (no skeleton) |
| no key | impossible after the migration (`cle` is not null): the block always shows a key |
| long key | up to 200 characters: the key wraps on several lines (`overflow-wrap: anywhere`), the buttons stay under it |
| save failed (server error) | « Impossible d'enregistrer la clé. Réessayez. » under the field, value and focus kept |
| copy | the label « Copier » becomes « Copiée. » for two seconds |
| copy refused (clipboard denied) | the label stays « Copier »; the toast « Impossible de copier. Sélectionnez la clé à la main. » shows; the key text stays selectable |

The warning reads: « Les liens et outils qui citent <ancienne clé> ne la retrouveront plus par cette clé ; l'ancienne
clé continuera de mener ici. » (an import by former key is `kanevas-synchro-ecriture`'s, not promised here). The label of
the field is « Clé de la fiche ». The « Importée · clé … » line of the « ⋯ » menu loses the key, now shown by the block.
A key is typed with the sheet's **type** word: `personnage:maitre-aldric` (mockups use that).

**E-14 — the identifier** (GM). A field « Identifiant » in the first panel, with the same save button as the name.
The states of the mockup are « Identifiant refusé » and « Identifiant mal formé »; the rest is as the key block for editing, refused, saving, connection lost, loading; **not transposed**: no « Copier » and no copy state (the identifier is not a key to paste), no « no key » state (an identifier always exists), no long-key wrapping (40 characters at most, one line); the field is prefilled with the current identifier and « Enregistrer » is inactive while Nom, Identifiant and Description are all unchanged (one button serves the three; an unchanged identifier is not sent). Specifics: one « Enregistrer » for Nom, Description and Identifiant; a form error reads « Lettres minuscules, chiffres et tirets, 2 à 40, avec au moins une lettre. » (mockup: « Identifiant mal formé »); a refused
identifier saves nothing (the Nom too stays unsaved, typed values kept); server error « Impossible d'enregistrer les
paramètres. Réessayez. »; role lost « Vous ne pouvez plus modifier ces paramètres. »; the success toast is
« Enregistré. »; a player gets « Page introuvable. »; the help text under the field reads « Il sert d'adresse :
/univers/<identifiant>. L'ancien identifiant continue de mener à l'univers. ». On success the address of the whole screen is replaced (`/univers/<new>/parametres`) and the former
identifier keeps leading to the universe. A key or identifier that is a former one of **another** target is refused (`cle_prise`, it keeps leading
there); the **owner** may take its own former key back (P-22: `eneria-v2` back to `eneria`): the former row is removed.

**Addresses, states.** An unknown key or identifier, or a sheet the reader cannot read: « Page introuvable. » (the
same for both, no trace of the key). While the reference resolves, the screen shows its loading state at the address as
typed; if the server is unreachable the typed address stays and the bar's banner shows. A former key held now by
another sheet opens that sheet. Léa (player) who opens a shared `/univers/eneria/lieu/nyx` for a sheet she reads sees it;
for a GM-only sheet she gets « Page introuvable. ». At creation (E-2, E-8) nothing announces the key: it appears
on the sheet. A key of digits only that the migration renamed to `cle-<digits>` shows nowhere but in the key block.

**Where the browser gets the identifier.** The sidebar, the universe selector, « Mes univers » and the breadcrumbs
build their links from `cle` when the list answers carry it (`GET /api/univers` returns `cle`); the numeric forms
stay for what is not yet loaded.

Cross-check: B-99 → E-9 block, `PATCH /fiches/:fid {cle}`; B-100 → E-14 field (P-22 return of `eneria-v2`), `PATCH /univers/:id {cle}`; B-101 →
router (above) + 302; admin who is not a GM of the universe: no E-9 block, and E-14 answers « Page introuvable. » (the GM guard, as a player); B-104 → the section key travels in the API (`cle` on a section's view); no screen edits it in
this slice (the import and the MCP address by it).

## Screen details for `kanevas-carte-rendu`

> Scoping proposed on 2026-11-22 (`epic/kanevas-carte-rendu`), from Monsieur's request: the two maps at the level of the reference map, then above it
> (B-113 to B-123, P-27 to P-30). **No new screen**: E-21 (galaxy) and E-23 (system) are amended; E-24 (settings) and E-9 are unchanged. The visual bar is the
> reference map drawn side by side (B-123); the reference captures stay in the private repository, never here (AD-131).

### Information architecture

| Screen | Reached from | What changes |
|---|---|---|
| E-21 Galaxy | the tool, a shared link | whole window; opening view on the known zone; drawn stars by class and size, defined systems by their class, continuous size and free colour (B-117); starfield and tints; modes; zone control; previews; double click opens a system |
| E-23 System | E-21 (panel « Enter the system », double click, a jump point's preview), a shared link, a sheet's block | whole window over a starfield; bodies at the scale of the orbits, each with its own orbit traced, cities and glow on the night side (B-124); a click on a zone opens its panel with its illustration; names, jump points with arrow, distance, route colour; belts, clouds; comets with tail and trajectory; modes; the body and jump-point previews; deep link to a body |

### Modes (B-121)

The controls leave the page header and sit **inside the map**, floating. One mode at a time, shown by a segmented switch at the top left of the map; the list of controls depends on it.

| Mode | Who | Controls |
|---|---|---|
| Consult (« Consulter », default) | everyone who reads the map | search, names, orbits, hours, routes, zones (all / none / default), recentre, « Full screen » / « Leave full screen » |
| Travel (« Voyage ») | everyone | pick a start and an arrival, read the duration by engine (Kanevas's own calculation; the reach of a jump is 5 + 5 × engine; no « factions » mode, `kanevas-factions`) |
| Create / edit (« Créer / modifier ») | GM outside Player mode only (not offered otherwise, not refused) | place a system, draw a route, draw a zone, move a body or an element, anchor, remove; each existing write of E-21 / E-23 keeps its dialogue and its refusals |

Closing the full screen (Escape, the button) returns to the page as it was. The display choices (names, orbits, hours) and the last mode are remembered **by browser** (local storage), never in a datum of the game; the mode is a view state, kept in the address (`?mode=`) so a link opens in the mode it was copied from; a Player opening `?mode=edition` gets the Consult mode.

The zone form (« Nouvelle zone » and its edit) gains one switch, « Affichée à l’ouverture de la carte » (on by default, B-118; `affichage_defaut`, written by the existing galaxy zone routes and the tool import, GM guard unchanged; a Player reads the result as the default of the « Zones » control, never the switch). The `voile` of a system has **no control**: it comes from the atlas import (AD-rendu-2).

The system's existing dialogue gains three fields for a defined system (B-117): star class (the core's list, « Drawn from the key » by default), size (a slider) and a free colour (optional, over the class). The galaxy's panel of a system shows its star as the map draws it.

E-21 « Zones » (B-118): a `Segments` « Par défaut » / « Toutes » / « Aucune » in the galaxy's toolbar for every reader (kept by the browser, not in the address; AD-zonesroutes-2, AD-modes-1); the selected zone and the zone being drawn stay drawn whatever the choice; the zone form's switch, « Affichée à l’ouverture de la carte », is shown to the GM only (a GM in Player mode is a Player). One vocabulary: the choice reads « Par défaut / Toutes / Aucune » and the switch « Affichée à l’ouverture de la carte », nowhere else.

*States of « Zones ».* Empty: a galaxy with no zone shows the control disabled; « Toutes » when no zone is hidden changes nothing (no message); « Aucune » leaves routes and systems in their lists and the search. Loading: the control is disabled and the map draws no zone until the zone blocks have arrived (no flash of every zone then removal). Error: a zone block that does not arrive gives the existing « Impossible de charger une partie de la carte. », the control stays usable on the zones that did arrive; a refused save of the switch (rights, or a stale `version`, conflict) keeps the form open on the existing refusal text and the switch back to its stored value. A remembered value that is not one of the three gives « Par défaut ». Offline: the control keeps working (a view state, nothing sent); the zone form is read-only like every write (« writes disabled »). Extreme content: a zone name of 80 characters, or a zone too small for its name at every zoom, shows no name; the zone is then identified by its outline, and selecting it opens a panel that names it.

*The legend* (removed by the night rendering below; it was at the bottom of the map, for every reader: always visible from 760 px, behind the « Légende » button below it) lists the four route types, written « Route · type public », « Route · type privé », « Route · type pirate », « Route · autre type » (each with its stroke and colour; « Privée » is a free type label), and, **for the GM outside Player mode only**, the mark « MJ seul » (dash-dot, non-public route); a Player's legend has no « MJ seul » line, so it leaks nothing. In create / edit mode, a click in the void of a zone keeps the action of the mode (place a system, draw a zone or a route): the void selects nothing but is not dead. The mock-up `docs/maquettes/e21-carte-galaxie.html` is amended by the slice's dev (task `-ecran`) with the control, the strokes, the legend and the mark, and drops the « Privée » dashed GM route, before the screen test. This amends, for routes, the E-21 base line « private routes (dashed, « Privée ») » (« Screens » E-21 and « The system form »): a route that is not public is marked « MJ seul », never « Privée ».

**E-21 and the system map — night rendering (`carte-allure`).** Both maps take the reference map's look, in both themes: a night ground, boxes `#0c0f1c` over it with buttons `#171c33`, lines `#2a3050`, gold `#e7c35a` for what is chosen (the panel's name, « Entrer dans le système → », a chosen segment).
- *Galaxy.* The sky, the hexagons (the zones shown and the systems, two rings of halo, fading; fixed, no setting), the zones' tints and outlines, the routes and the stars are drawn on a canvas (AD-fond-1, numbers in `docs/donnees.md` « The drawn galaxy »). A defined system is a glow in its star's colours, named right of it; a drawn star is a smaller glow, unnamed. Routes: listed or public gold, private violet dashed, pirate red and thicker, any other grey; when a system is chosen every route stays, those not touching it fade. The chosen system or drawn star is outlined by a white hexagon; the hovered hexagon is lightened. No legend, no type label on a route, no « MJ seul » mark on the map (the panel says what is secret). The opening view fits the zones shown (else the systems) with a margin of 400 world px, at zoom 1,2 at most.
- *Galaxy, third pass (Monsieur, 2026-12-16: « everything from the reference », the bodies' pictures staying the Rust core's).* The galaxy loads while the view moves (a margin of half the view, the hatching only when the connection cannot keep up) and zooms out to the reference's floor; a press on a control (full screen, a toggle) does not stop the opening frame, so full screen frames the known zone again for the window; only the territories (the zones hidden at the opening) carry a name, never the zones shown by default, and no « · Secret »; the grid around the known space is always **two rings** of halo, with no setting in any mode (`kanevas-carte-halo-fixe`, Monsieur 2026-12-17: the former « Halo − n + » of the Consult tools is gone, at 390 px too, and a value a browser kept under `kanevas.carte.halo` is never read); a system whose main star is vanished (`aspect.disparue`) is the reference's ghost — a dead violet glow, a dashed ring, its name in pale violet italics; a system's name is clickable like its star.
- *Fixed halo, acceptance (`kanevas-carte-halo-fixe`, AD-halo-fixe-1).* Only a drawn hexagon (a known one — a hexagon of a zone shown or of a system — or one of the two rings of halo around the known ones) lights up on hover and is read by the status line; any other hexagon lights nothing and leaves the line empty. Given a browser that kept `kanevas.carte.halo` = `20` (or `0`) and a system with no zone over it lying at least 8 hexagons from any other known hexagon, when the GM opens the galaxy at 1440 or at 390 px, then: no mode's tools hold a halo control (no group « Halo de la grille », no button « Halo plus petit » / « Halo plus grand »); the Consult tools open on the search field « Rechercher un système » (the group stood first, before it), which starts the row at the place the group held, with no gap before it, and the toggles follow with their usual gaps (no empty place); the hexagon 2 away from that system lights up on hover and the status line reads « hexagone q, r · vide » (« hexagone q, r · système non défini » where a drawn star sits), with its distance and territories as the Consult row above says when they apply; the hexagon 3 away does not light up and the line stays empty — the same with either kept value, or none.
- *Galaxy, the panel of a system (`carte-allure`, Monsieur 2026-12-16).* In the reference's order: the name in gold (« MJ seul » beside it for a hidden one); the **portrait** as a gold-framed link (radius 10, the picture growing 4 % under the pointer), « Entrer dans le système → » in gold over a dark fade at its foot; a sub line « hexagone q, r · N cases de <référence> · <zones joined by +> »; the GM's note in pale violet italics; « Étoile : classe G — jaune »; « ROUTES (durée Spike 1 · 2 · 3) », a table nearest first — the neighbour's name (selects it) with its route's type in lower case unless public (private violet, pirate red), its distance, then « 4 j · 2,5 j · 2 j » (`cases ÷ moteur + 1`, « × » past `5 + 5 × moteur`), « aucune route connue » without one; « LIEUX NOTABLES », every body and element with a sheet the reader reads, « titre · genre » (« — » without one); then Kanevas's gestures: « Trajet depuis ici », « Trajet vers ici », « Copier le lien », the GM's switch, « Modifier », « Retirer ». A drawn hexagon: « Système non défini », the portrait link, the sub line, « Pas encore défini : son intérieur est tiré par le générateur, le même à chaque visite. », « SYSTÈMES DÉFINIS LES PLUS PROCHES » as a table, then « Promouvoir ce système » and the switch for the GM. The portrait (16:9) is the reference's system picture: the main star's limb at the left, companions below and above it, an orbit arc for each planet and belt, the planets in a row (alternating above and below the line from six on), the belts as arcs of grains, on the reference's sky; no moon, no comet, no count of left-out bodies. The jump point's card shows the same portrait.
- *System, the panel of a body (`carte-allure`).* The name in gold; « Gazeuse · orbite 2,4 · 5,5 h » (« Lune · Rocheux · autour de Varn IV · orbite 1 · 3,2 h », « Étoile naine rouge · au centre du système »); the picture (radius 8, no border) — first a preview drawn at once in the browser, then the server's picture fading in, never the 16-px blur; the sheet's summary, « Lire la fiche », the text; « AUTOUR » (a planet's moons) or « EN ORBITE » (a star's planets and comets), each a link selecting that body; « LIEUX »; then « Voir l'illustration », « Copier l'adresse », the GM's gestures. The dialog opens on the panel's picture while the large one loads. The server renders every body's panel picture when the system opens.
- *System, the 3D view of a planet or a moon (`carte-allure`, Monsieur 17/12: « prévoir un rendu 3D pour voir autour d'elle »).* Beside « Voir l'illustration », a planet or a moon of a planet's kind (not a star, a comet or a formation's kind) offers « Voir en 3D »: the same dialog opens on its 3D view, and « Voir la photo » / « Voir en 3D » switch between the two in it. It starts as its photograph shows it (the same light, the same place, the same size; a ringed body farther), then a drag (one finger, the mouse) turns round it, the wheel or a pinch comes closer or goes back (from 1.35 to 30 radii), the arrows turn and « + » / « − » come closer from the keyboard (the canvas takes the focus), « Recentrer » goes back to the start (its buttons « Approcher (+) », « Reculer (−) », « Recentrer » on one row with « Voir la photo » and « Fermer », as the photo's row); it turns slowly by itself until touched, its clouds drift, nothing moves under reduced motion. The night side shows its lights (cities, glow), the ring its shadow on the body and the body's on it. A planet's moons (the four nearest) turn round it, lit by the same star, each in its phase: going back shows them, coming closer can pass one by. *Loading*: « Préparation de la vue 3D… » (a small set of maps shows within a fraction of a second, the sharp one replaces it; on a large screen, coming closer than 2.2 radii brings a finer set); *failure*: « Vue 3D indisponible. » with « Réessayer »; *a browser without WebGL2*: « Ce navigateur n’affiche pas la vue 3D. ». The canvas is `role="img"`, « Vue 3D de <nom>, <type> », with the line « Glisser pour tourner autour, molette ou pincer pour approcher (au clavier : flèches, + et −). » under it.
- *System, the map (`carte-allure`).* As on the reference map: a moon sits just outside its planet's drawn disc, the next ones a step further, and its orbit shows once zoomed in a little (its name a little further in), small and grey like a comet's and an element's name; a far companion's orbit is dashed, a close one's dotted, the chosen orbit gold; a companion's planets turn round it on a linear scale (a companion's first planet close to it, not 1.5 times further than the main star would put it); a comet's trajectory is a fine dashed line, whole and gold once chosen, and its picture is larger near the star. Every star glows with a halo of its colour, about three times its radius; a station on an orbit shows that orbit, faint and dashed. A station, a ship or a field of asteroids placed on a planet turns round it as its moons do (its rank and bearing round the planet, else the rank after its moons), our station icons kept; a field is a swarm of 30 lit rocks of its materials, gathering as the view zooms out.
- *System, sky and bodies.* The ground is night with a starfield of small pale and larger coloured stars following the pan at 0.15; a star, a planet and a moon take the reference size (they grow with the zoom, slower than it; a moon keeps its ring round its planet); a belt is a fine ring of grains, sometimes two strands, its rocks drawn as lit stones only when zoomed in; a cloud is soft gas, one-pixel dust and rocks; orbits are thin and faint; the chosen body has a gold ring.
- *System.* The transition circle is a thin dashed violet line with a violet glow just outside it, named « zone de transition (sauts) » at the first half hour clear of the jump points, from the bottom round. A jump point is a violet whirl a quarter orbit past the circle on the neighbour's bearing (its button), an arrow in its route's colour (dashed when private) reaching out to the neighbour's name, in bold white, over its distance and, unless public, its route's type, in the route's colour. An hour mark near a jump point is not drawn. The bodies keep their drawing (`-carte-rendu`).
- *System, names, jump points and the line under the pointer (`carte-allure`, second pass).* A star and a planet are always named, whole (under the body when no side is free); a belt carries no name on the map; a cloud's name is centred on the cloud. A jump point sits at the neighbour's exact hour, two close ones never pushed apart; its name is whole; its tip and its name open its card, and under the pointer the name turns gold and underlined. The bottom-left line reads, wherever the pointer is on the sky, « orbite 2,4 · 3 h 15 » then what is under it: « point de saut vers Vael », « Vael : voir le système » on the name, a body, a comet (its tail too), an element, a belt (within 0.08 orbit of its range) or a cloud; it empties when the pointer leaves the sky (this amends the hover of the modes' table, « Orbite n · h h »; touch keeps the selection line).
- *System, belts and clouds (`carte-allure`).* A belt that covers only part of its ring (its hours from … to …) is drawn over those hours only; a belt or a cloud of a companion star turns round that star, at its scale, and is lit by it. A tight pair of stars turns round its common centre of gravity: the main star sits off the centre, both stars on a dotted ring round it, the planets round the centre (round their own star when the companion has planets too). The orbits are drawn over the belts and clouds.
- *Galaxy, the reference's gestures (`carte-allure`, fourth pass).* The zoom goes up to the reference's 3, the wheel at its pace; a search or a link centres at 0.8 at least. The hovered hexagon lights faintly on the sky, a drawn one only; the line at the bottom left reads « hexagone 9, 3 · Redoute · 4 cases depuis Port · Ligue + Marche » (« système non défini », « vide »). A click anywhere in a system's hexagon chooses it; a click in the void closes the panel. Territories are always named, centred, their names growing with the zoom. Consult gains « Grille », « Non définis » and « Vue large » (the default public zones and the territories, with a margin); « Zones ▾ » opens one box per zone with its swatch (« MJ seul » for a zone hidden by default) and « Tout », « Rien », « Par défaut », remembered per galaxy by the browser. On a wide screen the floating panel starts under the toolbar, which keeps the whole width (a menu it opens shows over the panel). The panel's distances count from the system at the hexagon 0, 0 when the reader reads it (« 13 cases de Sol »), as the reference does.
- *Galaxy, the panel of a drawn star.* « Système non défini »; its entry is a glow in the star's colours over the dark button, « Entrer dans le système → » at its foot; the sub line; « Pas encore défini : son intérieur est tiré par le générateur, le même à chaque visite. »; the four nearest defined systems; « Promouvoir ce système » for the GM (where the reference says how to define it in its files).

**E-21 — the star of a system (`kanevas-carte-rendu-galaxie-systemes`).** *Dialogue of a defined system* (GM outside Player mode, the existing « Modifier » and « Placer un système » forms): after the name, a group « Étoile » with three fields — **Classe** (the native select of the charter: « Tirée de la clé » first and selected by default, then the seven classes of the core by label, text only — « M — rouge », « K — orange », « G — jaune », « F — jaune pâle », « A — blanche », « B — bleue », « V — jaune-vert », the labels of `classes_etoile()`; the colour of the chosen class is the dot of the preview; the option reads « Tirée de la clé » alone; the preview shows the class the core draws from the system's key and size), **Taille** (`Curseur` from 0 to 1, `pas` 0.01, its value in `affichage` beside the label; the preview is resized live) and **Couleur** (`ChampCouleur`, optional: an empty value is valid; when set, the preview takes it and it takes precedence over the class on the map; there is no « Effacer » button, the field is emptied by hand; the group needs no loading of its own: « Modifier » opens with the system already read and « Placer un système » has nothing to read). `Segments`, `TAILLES_NOMS` and `SelecteurCouleur` leave this dialogue. The group's preview is `ApercuEtoile` (new, `docs/charte.md`): the star as the map draws it (same `rayonEtoile`, same colour rule), 40 px, `aria-hidden`, redrawn live as the fields change; an invalid value (`couleur` not `#rrggbb`, `taille` outside 0–1, a class the core does not list) shows the refusal's text under its field, with the `champ` of the answer, and nothing is saved: « Couleur invalide : #rrggbb. » under Couleur (the field's own text; the route answers « Couleur inconnue. »), « Taille : un nombre de 0 à 1, ou petite, moyenne ou grande. » under Taille and « Classe inconnue. » under Classe (the route's texts: the controls make the last two unreachable by hand). A network failure at saving shows the dialogue's usual « Impossible d'enregistrer. Réessayer. », keeps the three values typed and closes nothing; offline (« Connexion perdue. ») the group stays readable and its fields are disabled like the dialogue's other fields. *Extreme content* (the form sends at most 0.9999, because the number `1` alone is read as the old size 1 = 0.15, `docs/donnees.md`): size 0 and the top of the slider draw the smallest and the largest `rayonEtoile`, still inside the preview box; a very pale free colour on the light theme stays visible by the outline; a system name of 80 characters wraps over two lines above the 56 px preview. *Panel of a system* (E-21, right panel / under the map at 390 px): the same `ApercuEtoile`, 56 px, `role="img"` labelled « Étoile de classe <label> » (« G — jaune »; the class drawn from the key when none is set), to the left of the name, with the visible line « Classe <label> » under the name (a free colour is not named; the star shows it); it arrives with the panel, the system being read already (while the system loads, the panel's own « Chargement… » stands and no preview shows); for a Player the star of what she reads, never a field. *Map*: a drawn star is a disc of its class colour and its size; a defined system the same by its record; both in the dark and the light theme (the ground follows the theme; the stars keep their colour, with a 1 px outline of `--texte-3` so a pale star stays visible on a light ground). Names: a defined system keeps its name at a zoom where a drawn star (« Étoile 12, -4 ») has lost it. *States*: loading (« Chargement de la carte… », as today), error (« Impossible de charger une partie de la carte. » + « Réessayer », as today), **empty** (no readable system and no drawn star in the blocks read: « Le ciel est vide ici. » in the `Etat` « vide » of `ui/etats.tsx`, centred, no grid; no action for a Player; for the GM outside Player mode the empty state is the one sentence and the map's « Placer un système » control stays in reach, as in any other state, with no second text; a search that finds nothing keeps its own « Aucun résultat. », it is not this state), and the opening view on the whole known zone, centred. This slice delivers the star, the opening view, the names and the grid limited to the known zone; the dust, the veils and the tinted regions of the background are `-galaxie-fond`. *Roles*: the GM outside Player mode sees every field and the preview; a Player and a GM in Player mode see the map, the panel star and the names of the systems they read, **no field at all** (absent, not disabled, never refused: the route answers a refusal only to a write); the star of the panel has no role of its own, it follows the guard of the system; a hidden system is nowhere (no star, no name, no margin). 390 px: the group's three fields stack, the slider takes the width, targets 44 px.

Zone panels (B-118, B-119): on a system map, a click on a ring or a cloud of the system (a **formation**, not a polygonal zone of the galaxy) opens its panel with the **illustration of its family** (belt, nebula, anomaly: from its form and its `parametres`, no route of its own) and its text; on the galaxy, a click in the **void** of a zone selects nothing and opens no form; the labels of the route types keep « Private » and « GM only » apart.

### The modes in detail (`kanevas-carte-rendu-modes`, B-121, P-28, P-30; AD-modes-1 to 4)

The mode switch is a segmented control, top left of the map, rubric « Modes »: « Consulter », « Voyage », « Créer / modifier » (the last one only for a GM outside Player mode). The tools of the active mode sit in a row under it; at 390 px the row wraps and the controls keep 44 px targets. The controls are the ones the page header carried (it keeps its title only). Components (guardian's verdict, 2026-11-23, recorded in `docs/charte.md`): the switch is `Segments` with its floating variant and a per-option `ton: 'mj'` (the « Créer / modifier » segment is absent from the DOM, not disabled, for a Player); toggles are `PuceFiltre`; « Zones » is a `Segments` in its plain form (three values read without opening a menu); search is `ChampSysteme` moved with the controls; the travel bar reuses the « Trajet » block (`champ-liste`, `Bouton`, `Alerte`); write actions are `Bouton variante="mj"`; the new `CommandesCarte` (three `role="toolbar"` groups: « Modes », « Outils de la carte », « Trajet ») and `LigneEtatCarte` (bottom-left `role="status"`; the hover line is another node without `aria-live`) hold them; « Annuler le déplacement » is the `BandeauAnnulable` pattern inside that line, not a toast. The frame is `pointer-events: none`, only its groups take events. The mockup (`docs/maquettes/e23-rendu.html`) gives the direction only: its English labels, its « Zones » menu, the place of its tools (top right) and of its write actions (its toolbar) are superseded by this text, which is the screen's; it has no Create / edit row of E-21 nor travel on E-23 (the text alone). Top right, in every mode: « Plein écran » / « Quitter le plein écran » and the zoom (« + », « − », « Recentrer »).

| Mode | E-21 | E-23 |
|---|---|---|
| Consulter | search of a system (centres on it); toggles « Noms », « Routes »; « Recentrer »; « Zones ▾ » (one box per zone, « Tout », « Rien », « Par défaut »); « Grille », « Non définis », « Vue large » (`carte-allure`); hover lights the hexagon and the bottom-left line reads « hexagone q, r · <nom> · N cases depuis X · <territoires> »; choosing a system draws only its routes | toggles « Noms », « Orbites », « Heures », « Routes »; « Recentrer »; « Galaxie », « Autre système… »; hover: « Orbite n · h h » and the body's name; choosing a body opens its panel (read) |
| Voyage | the travel bar at the bottom: « Départ », « Arrivée » (a click on a system or the search), « Moteur », « Routes » (GM), « Calculer », « Effacer »; the line « Portée d'un saut : n cases »; the path drawn, both ends marked | the same bar and line; « Départ » is this system, « Arrivée » is picked on a jump point's card (see below) |
| Créer / modifier | « Placer un système », « Tracer une route », « Dessiner une zone »; the panel's « Modifier », « Retirer » appear | the panel's « Déplacer », « Modifier… », « Ajouter… », « Ancrer », « Retirer » appear; a body and an element can be dragged; arrow keys move the selected body |

**Travel on E-23.** The calculation is between systems of the galaxy; on a system map the mode offers the same bar, and picking a jump point's card sets the neighbour as « Arrivée » (the system being « Départ »). A jump point of a system the Player may not read does not exist there (as today), so it cannot be picked.

**Create / edit on E-23, the move.** A body is moved by dragging it (a long press on touch) and written when it is released; **Escape during the drag puts the body back and sends nothing**. After a written move the bottom-left line reads « <nom> déplacé. » with the button **« Annuler le déplacement »**: it puts the previous position back through the same write and the same guard, for the last move only, and stays until another move is written, the mode changes or the screen is left. A conflict (the body changed meanwhile) removes the button and shows the existing conflict wording.

**Roles in the modes.** Hidden means absent from the DOM, never disabled, for the Player and the GM in Player mode; shown to the GM outside Player mode only. « Routes » of the travel bar (the GM's routes, as the existing « Trajet » block shows them) and every write action of the panel and « Annuler le déplacement » are **absent from the DOM** for a Player and for a GM in Player mode, not disabled; the server keeps each guard whatever the mode (AD-edition-1). The travel itself (« Calculer ») is open to every reader. A body **or an element** written by a move can be undone.

**Bottom of the map.** From the bottom up: the travel bar (Voyage only), then the status line above it; the body's panel never covers them (it is the column beside the map, or under it at 390 px). « Recentrer » frames every system (E-21) or every body (E-23) as the map did when it opened, and has no state of its own. Back from Player mode to GM, the switch shows « Consulter » (the remembered write mode is not restored by itself).

**The status line, by priority.** One text at a time, the first that applies: « Connexion perdue. », « <nom> déplacé. » (with its button), the selection on touch, the hover; a refusal `Alerte` sits above the line and does not replace it. A drop made offline is not sent: the body returns and the line says « Connexion perdue. ». A GM in Voyage who toggles Player mode stays in « Voyage » (still offered); only « Créer / modifier » falls back. « Routes » is two controls: the toggle of « Consulter » (draws the routes) and the GM's choice of the travel bar (which routes the path may use). « Recentrer » after « Galaxie » frames the galaxy again; on an empty map it does nothing. A search with no result reads « Aucun système ne correspond. »; Voyage on a system with no readable jump point offers no arrival on the map and the bar keeps the search.

**Touch and keyboard.** There is no hover on touch: the bottom line then shows the selection (« q · r · nom » / « Orbite n · h h · nom »); it is empty when nothing is selected. A drag is abandoned by Escape (keyboard) or, on touch, by letting go outside the map; the arrow keys write once per press, and « Annuler le déplacement » undoes the last of them. At 390 px the three groups wrap, the targets keep 44 px, and a long system name is cut on one line (the whole in `title`).

**Remembered, by browser.** The toggles, « Zones » and the last mode come back when the same browser reopens the map (AD-modes-1). A link carries the mode it was copied in (`?mode=voyage`, `?mode=edition`); **the address wins over the browser's memory, which wins over « Consulter »**, and the role comes before all three; a Player's or a Player-mode GM's `?mode=edition` opens « Consulter »; toggling Player mode changes the switch at once, without a reload and without losing the zoom or the place.

| State | What the reader sees |
|---|---|
| storage refused | the choices work for the page and are forgotten at the next load; no message |
| travel: empty | « Départ » and « Arrivée » empty, « Moteur » is 2 (a list from 1 to 6), « Calculer » is disabled with no text until both are set; the line reads « Portée d'un saut : 15 cases » (5 + 5 × moteur; 10 at engine 1) |
| travel: calculating | « Calcul… » on the button, the previous result stays |
| travel: result | the duration by engine as the existing « Trajet » block gives it (the calculation's own words), the path drawn |
| travel: engine | a list from 1 to 6: a lower engine cannot be picked (the route refuses it) and the line « Portée d'un saut » follows the choice |
| travel: server failure | « Le calcul a échoué. » with « Réessayer », the choices kept |
| travel: no path, or a jump beyond the reach | « Aucun trajet avec ce moteur. » (the server's words; the reach is the server's rule, the screen greys nothing out), the path cleared |
| travel: same system | « Choisissez deux systèmes différents. » |
| travel: lost connection | « Calculer » disabled, « Connexion perdue. » at the top of the controls' column |
| edit: write refused | the dialogue's own refusal, or for a drop an `Alerte` over the bottom line carrying the server's refusal wording; the body is back |
| edit: undo offline or failed | the button is `aria-disabled` offline with « Connexion perdue. »; a server failure keeps it and shows an `Alerte` with the server's refusal wording, one more press retries |
| edit: undo conflict | « Annuler le déplacement » gone; the conflict wording of the body |
| mode no longer offered | the switch falls back to « Consulter » (Player mode toggled on) and the address follows |

### What the atlas format adds to the drawing of E-23 (`kanevas-carte-rendu-atlas-format`, B-122, B-115)

No new control. The format's fields (`docs/donnees.md`, « Atlas format ») reach the existing canvas; the only **new texts** are two: the list line « Étoile disparue · <class> » and the section title « Lieux » in a body's dialog (« dialog » is the panel opened by a click on a body; the « Voir l'illustration » dialog is another object and is named so). « Lieux » is the title of this section only: the things listed are the **elements** of the map, and the sidebar entry « Lieux » of the sheets of type Lieu is unrelated. Both are French like every label of E-23; « Lieux » is absent when a body has none (its empty state is no section), and the line has no empty state.

| Case | Drawing (pure functions of `carte-geometrie.ts`, AD-rendu-1; no size depends on the zoom) |
|---|---|
| planets of a companion (`etoile_rang` > 0) | the planet's orbit is traced round **its** star, at the planet's own distance and hour from it, and the planet is drawn there; the orbits of the companion's planets never cross the main star's by construction of the centre; a planet and its moons stay a tight couple (the moons keep their small circle round the planet) |
| a moon, a station or any body round a planet | a **small mark** on a circle round its planet, at the body's `heure` (12 at the top, 3 at the right, as the hours of the map), the circle's radius following the rank around the planet; never a fixed angle; at most the body's own drawn size, never larger than a quarter of its planet's; its label follows the placement pass of AD-carte-4 |
| a star gone (`aspect.disparue`) | a **dim remnant**: the star's disc at a fifth of its usual brightness as the eye reads it (the core multiplies the encoded colour by 0.04), no corona and no light cast on the bodies (the bodies of that star are drawn on the unlit face as with no star), its name kept; the line of the list of bodies (the text alternative of the map, « Corps (n) ») reads « Étoile disparue · <class> » and **replaces** the type text of that line, whatever the star was (« Étoile jaune » or « Compagne · … »: a companion gone loses « Compagne »); in the illustration dialog the picture is the remnant, never the ordinary star |
| a formation's veil / lens | drawn by `-zones-illustrations` from the keys; this tranche only writes and validates them |
| the places of a body (CS-9) | the elements put **on** a body (`sur` = its `cle`) are listed under « Lieux » in the body's dialogue (amended by `carte-allure`: those that orbit it — a station, a ship, a field of asteroids, or one with a rank and a bearing round it — are drawn round it too, the others are not drawn), in the order of their name, each a link to its sheet when the reader reads it; the section is absent when the body has none; a reader sees only the elements she reads (`sqlElementLisible`), never a count of hidden ones |

States and roles are those of E-23 (nothing is written by the screen; the GM in Player mode reads what a Player reads). What the tranche adds:

| Case | Reads |
|---|---|
| « Lieux », while the system loads | the section is not shown: it appears with the dialog's content, read in the same answer as the body (no spinner of its own); an error is the dialog's own |
| « Lieux », many or long | one line per element, in the order of the name, the name truncated at 80 characters as everywhere; the section scrolls with the dialog, no cap and no « n more » |
| « Lieux », an element « Réservé au MJ » | a Player (Léa) never sees the line, and a body whose only elements are reserved shows no section for her; the GM outside Player mode sees the line with the badge « MJ seul » |
| « Étoile disparue · <class> » | no empty state: the line always exists for a star that is gone, and its class is the key's, or the usual « Drawn from the key » |

Criteria by role: given Léa (Player) and a body with one public and one reserved element, her dialog lists the public one only; given Antor (GM), both, the reserved one badged; given Léa, a star gone reads « Étoile disparue · <class> » like for Antor. The criteria hold in both themes and at 390 px (the moons' circle and the dim remnant are the same drawing).

The mock-ups `e23-carte-systeme.html` (a moon at a fixed offset) and `e23-liste-corps.html` (no « Étoile disparue » line) predate this tranche and show neither the hour nor the remnant nor « Lieux »: the text above is what is tested.

Criteria (this tranche):
- Given a fixture system of two stars, the planets of the second turn around it, the orbit traced round it.
- Given a moon with `heure: 3`, it sits at the right of its planet on the small circle; with `heure: 9`, at the left; two moons of ranks 0 and 1 are on two circles.
- Given an `etoiles[]` entry with `etat: "disparue"` (stored as `aspect.disparue`), the star is drawn dim, with no corona, and its list line says so; an ordinary star of the same class is not.
- Given a body with two elements put on it, its dialogue lists them under « Lieux » and the canvas has no mark for them.

### The sky of a system (`kanevas-carte-rendu-habillage-ciel`, B-115, P-27; E-23)

Mockup: `docs/maquettes/e23-ciel.html` (direction only; this text wins). Invented data (AD-131). **No new control, no new screen**: the canvas of E-23 gains what it draws behind and around the bodies; the `heures` checkbox and the `orbites` one keep their place and meaning.

Vocabulary: a **belt** is the drawing of a ring formation (list label « Anneau ») and a **nebula** that of a cloud formation (list label « Nuage »); this section and the older description of E-23 above say the same two things, the lists keep their words.


- *Starfield.* Behind everything, a field of small stars (0,4 to 1,4 px, never a disc that grows with the zoom): the sky **does not scale with the zoom** and follows the pan at a tenth of its speed, so the bodies glide over it (AD-ciel-1). The same system always has the same sky; two systems do not. When the system has a `voile` (a colour the atlas carries), about a third of the stars take it and a faint wash of it lies over the dark sky; with none, the sky is the neutral one. The sky stays dark in both themes (`--ciel`, charte).

- *Belt.* A ring formation is drawn as **thousands of grains of rock** along its band, denser in the middle of it than at its edges, in the colours of its materials (dark rock, rock, metal, ice), never as a few hundred equal dots; zooming does not change a grain's size, only the spacing.
- *Gas cloud.* A cloud formation is drawn as **soft gas of its own colour** (its `brume`; a neutral gas when it has none), without any edge, over which its rocks (as many as its `rochers` says) are drawn as small **irregular asteroids** coloured by material. A cloud is never a stack of concentric discs; a cloud with no `rochers` shows gas only.
- *Hours.* The twelve hours are **marks on the rim of the system** (on the transition circle): a short tick pointing outward and the hour's number, longer ticks at 12, 3, 6 and 9; they no longer cross the orbits and the bodies. A name never lands on an hour mark. The `heures` checkbox shows and hides them (checked by default, as today).
- *States.* No belt and no cloud: the sky and the hours only. A belt whose `rochers` is 0: the minimum of grains (a belt is never empty), an icy or metallic one the colours of its own materials. A cloud with no `brume`: neutral gas. A `voile` that is not a colour: neutral sky. Loading: « Chargement du système… » of E-23, with no sky of its own; the sky appears with the bodies. Offline: « Connexion perdue. » of E-23, the sky stays. Error (the core not loading): the lists replace the canvas and **there is no sky**; no text of its own. Extremes: a belt's grains are capped at `GRAINS_CEINTURE_MAX` (4 000) whatever its `rochers`; several belts and clouds on overlapping orbits are drawn one over the other in the order of the lists, none hides a name; a very light `voile` only lightens the wash by its fixed `OPACITE_VOILE` (the sky stays dark, text keeps its contrast). At the zoom-out the belts and clouds keep their pixel grains, the bodies' picture falls to its floor (B-113). *Reduced motion*: nothing here moves (the parallax follows the user's own pan).
- *Roles.* Everyone who reads the system sees the same sky, the same belts and clouds and the same `voile`; the GM outside Player mode, in addition, writes nothing here (the `voile` has no control: it comes from the atlas, AD-rendu-2). A system the reader does not read: « Page introuvable. », and no tint of it anywhere.
- *Accessibility.* The stars, grains, gas and rocks are decorative (not targets, not in the tab order, no text of their own); the map's text alternative and the lists under the canvas are unchanged.

Criteria (this slice):
- Given a system with a ring and a cloud on a neutral fixture, the ring is drawn as at least 800 grains all between its two radii and the cloud as gas with asteroids (rocks of at least two materials), in both themes, desktop and 390 px; reloading draws the same grains and the same stars (B-115).
- Given a system with a `voile`, the sky is tinted by it and the neutral sky of a system with none is not; for Léa (Player) it is the same as for Antor (GM); given a system Léa may not read, nothing of it answers (the same « Page introuvable. »).
- Given a zoom from 0,5× to 4×, the stars and the grains keep their pixel size (the canvas carries the attributes `data-ceinture-grains`, `data-ceinture-rayon` and `data-etoiles-rayon` — the grain count of the densest belt, the mean grain radius and the mean star radius in pixels, one number each, not shown on screen — read by the test; both radii are equal at every zoom) (the sky does not grow) and the hour marks stay on the rim, never across a body.
- Given a belt with `rochers` 0 and a cloud with none, a belt of the minimum grains and a gas with no rock are drawn, with no error.
- Given the twelve hour marks, no body name overlaps one of them (the labels move off, as for the jump arrows).

### Previews and navigation (B-119)

- E-21: the panel of a system shows its **portrait** (the reference's painted thumbnail: the star's edge on the left, the bodies in a row, composed from the guarded read so a hidden body never shows) and « Enter the system »; a double click on a system does the same.
- E-23: a jump point shows its arrow, the neighbour's name, the distance (« 3 cases ») and the colour of its route; a click opens a card with the neighbour's portrait and « Enter the system ». « Galaxy » returns to the place left; « Another system » opens the search of systems.
- A body: panel with its illustration, its text and « Copier l'adresse »; the address `…/interieur/<q>/<r>/astre/<cle>` (the system's address plus the body's `cle`) opens the system with the body chosen and the panel open (P-29 « Share a place »). A system or a body the reader may not read: « Page introuvable. », byte for byte like an unknown one.

### Illustration of a formation (`kanevas-carte-rendu-zones-illustrations`, B-119, P-27, E-23; AD-zones-illustrations-1)

> Mockup: `maquettes/e23-rendu.html`, section « Click on a formation ». The mockup draws the frame as a bare `svg`; the screen takes the **existing frame** « Body illustration » (`.cs-illustration`: 4/3, border, `role="img"`, label « Illustration de <name>, <type> », the sky colour `--ciel`) and the existing panel of a formation (`PanneauFormation`, which already shows the name, the form, the place, the hexagon and the linked sheet): no new component. The colours of the three drawings are data (the zone's `parametres`), never tokens.

- **Reaching it.** A click (or a tap) on the ring or on the cloud of a formation on the canvas selects it and opens its panel; the row of the « Zones » list does the same (already so). The hit is **geometric** (`formationAuPoint`, pure): a ring answers between its two orbits, 0.08 orbit wider on each side (`carte-allure`, the reference's tolerance; it was `de + 3` world pixels), a cloud within 0.8 of any of its centres' size (it was the size); a body, an element or a jump point is a button drawn over the canvas: a click on it is its own and never reaches the formation behind it; a click in the void (no formation under the pointer) clears the selection, so an open panel closes; the panel closes by the « Fermer » control of the side panel (`PanneauLateral`) or by selecting another object. A formation is reached by keyboard through its row of the « Zones » list (Tab, Enter), which opens the same panel; the canvas itself takes no keyboard focus, as for bodies. On opening, focus stays on the row that opened the panel (the panel is not modal); « Fermer » closes it and focus returns to that row, or to the « Zones » list when the panel was opened from the canvas. A formation selected is drawn with the existing selection ring; a body and a formation are never selected together.
- **The panel** gains, between the title and the facts, the **illustration of its family**, then (unchanged) the facts (name, form, place, hexagon) and the linked sheet. The panel shows no text of the formation. Nothing is added to what a reader may read: the panel is built from the formation of `lireInterieur`, under the guard of the system.
- **Families.** *Belt*: a `anneau`; a fixed number of grains over an arc of a band round a partial star; the drawing does not read the ring's orbits or spacing, nor a cloud's centres. *Nebula*: a `nuage` with no `lentille`; translucent layers over the cloud's centres, tinted by its `voile` (colour, strength; with no `voile`, the neutral haze `#8899aa`, the constant `COULEUR_VOILE_NEUTRE`). *Anomaly*: a `nuage` whose `parametres` carry a `lentille`; a dark centre holding the veil's layers (no halo around it: the stars and the edge stay readable), a ring at the edge whose colour is the lens colour, the stars behind it displaced away from the centre by an amount that grows with the lens strength.
- **Settings read, defaults and bounds are those of `-atlas-format`** (`docs/donnees.md`, « Atlas format »): `voile = {couleur, force}` and `lentille = {force, couleur}`; this slice reads them, never defines or clamps them (the core validated them on write); a key missing or not a finite number/colour is read as that table's default.
- **Click on the illustration**: nothing (the frame is a `role="img"` with no handler, out of the tab order, and opens no window, unlike the body illustration; no enlarged view: the picture is drawn at any size, there is nothing to fetch). No loading, no failure state: the drawing is made by the browser from data already in hand, the same formation gives the same picture (the stream is seeded by `<cle>:illustration`). No animation.
- **Roles.** The same for a Player, a GM and a GM in Player mode (the panel's GM gestures stay in the GM's actions, unchanged). A formation of a system the reader may not read has no panel: the system answers « Page introuvable. » before anything.

| State | What is seen |
|---|---|
| default | the panel with the illustration of the family |
| long name | wraps in the title, as every panel |
| `parametres` with no `voile`, no `lentille` | belt / nebula by its form, the neutral tint |
| a `lentille` on a ring | not a valid format (the core refuses it); read as a belt |
| formation with no text and no linked sheet | the panel shows the illustration and the facts only; no empty block, no placeholder |
| offline | not applicable: the panel is built from data already loaded, the drawing needs nothing from the network |
| very long name (80 characters) | wraps in the title; the frame keeps its 4/3 and the panel scrolls |
| loading, error | not applicable: no fetch for the drawing (see « Click on the illustration »); the panel's own loading is the system's |
| 390 px | the frame takes the panel's width, 4/3; the 44 px targets of the panel unchanged |

Criteria:

- Given the formations of a neutral fixture, a click on its belt opens its panel with a frame labelled « Illustration de <name>, ceinture »; on its cloud, « …, nébuleuse »; on a cloud with a `lentille`, « …, anomalie ».
- Given a nebula, a stronger `voile` tints the haze more, and another colour changes the tint (measured on the drawn values).
- Given an anomaly, a larger lens `force` displaces the background stars further from the centre, and its colour is the colour of the edge (measured on the drawn values).
- Given a system a Player may not read, `lireInterieur` returns nothing of its formations.

*Amended by `carte-allure` (2026-12-17, the photographs of formations; Monsieur: the map at the reference's level):* the frame shows the formation's **photograph**, drawn by the core in the browser as the reference takes it — a belt (and a cloud the atlas says is a field, `photo.genre: "asteroides"`) its stones of its `materiaux` and its dust along a band rising across the picture, a nebula its gas in the middle, an anomaly the same gas bent round a dark centre by a ring of its lens colour (a cloud the atlas says is an anomaly is labelled « anomalie » even without a lens). *Loading*: the frame's ground, then a 256-px preview, then the sharp one in the fade (a fraction of a second; nothing to fetch). *Failure* (the core cannot draw): the former drawing of primitives. The criteria on the drawn values become: a nebula with no colours of its own takes its `brume` (or its `voile`'s) colour, and a stronger `voile` makes its gas brighter; a larger lens `force` makes a wider ring, of the lens colour, round a dark centre (measured on the photograph's pixels, `tests/formation_photo.rs`); the labels are unchanged.

#### What `kanevas-carte-rendu-apercus` builds (B-119; AD-rendu-4, AD-apercus-1)

Mockup: `maquettes/e21-e23-apercus.html` (the document wins). **Portrait**: a 3:2 painted thumbnail, the star's edge at the left, the planets and comets in a row to its right, a moon small at the lower right of its planet; no label, no control, a decorative image (`alt=""`; the counts are in the words beside it). It is drawn from the already-read interior with the core's sprites: no image route, no stored picture.

*E-21, the panel of a system* (floating over the map; below 600 px a sheet from the bottom edge). Top to bottom: **portrait**; name (and « MJ seul » for the GM); « Enter the system » (primary, a link to its map) and, under it, the existing « Trajet depuis ici » / « Trajet vers ici »; rows: **Star** (its class as the map draws it, « Tirée de la clé » for a drawn one), **Hexagon** (`q, r`), **Zone** (the readable zone(s) the hexagon lies in, names; absent when none), **Distance** (« 3 cases depuis Sol »: from the **reference**, which is the system just left through « Galaxy » and otherwise the one the panel already used), **Routes** (one line per route the reader reads: neighbour's name as a link that selects it, type with its colour swatch, « 3 cases · 4 jours » — the duration is the one-leg trip at engine 2, the `Trajet` rule `longueur ÷ moteur + 1`, and « Moteur 2 » said once under the list), **Notable places** (the bodies of the system that carry a sheet the reader reads: sheet title as a link, 5 at most then « + n »; absent for a drawn system and when none). A **drawn star's** panel (no record) keeps « Système non défini » and gains **« Defined systems nearest »**: the 4 nearest defined systems the map has loaded (`carte-allure`: the reference's 4), by distance then name, each « Name · 3 cases » selecting it; « Aucun système défini à proximité. » when none. Double click (mouse) or double tap (two taps within 350 ms and 10 px) on a system **or a drawn star** does what « Enter the system » does; on an empty hexagon, nothing.

*E-23, the jump point.* A click or tap on a jump point's arrow opens a **card** (floating, the same panel as the body's) instead of leaving at once: the neighbour's name, **portrait**, « 3 cases » and its route type with swatch, « Enter the system » (primary) and « Fermer ». Escape and a click elsewhere close it. A neighbour no Player reads has no arrow, hence no card. The bottom bar of the map holds **« Galaxy »** (back to the view left, see AD-apercus-1) and **« Another system… »** (the search of readable systems opens over the map; choosing a result opens its map; Escape closes it).

*E-23, the panel of a body.* Illustration (as today), name, type, place, then **Summary** (the linked sheet's public summary, 280 characters at most, « Lire la fiche » as a link) for everyone who reads the sheet, then the **text** (`description`) for the writing GM only. A player reads the summary of what she reads and nothing of the GM's text; with no readable sheet the panel has neither, and says nothing about it.

| State | Text and behaviour |
|---|---|
| portrait loading | the 3:2 frame on the `--ciel` background (dark in both themes) with the star's edge only, `aria-busy`; no spinner |
| portrait not arriving (404 or network) | the card or panel shows the name and the distance only, no frame, no message of error (E-23 « error ») |
| core not loaded | the frame stays with the star's edge; the rest of the panel is whole |
| a system with no body | the star's edge alone; the card says « Aucun astre. » |
| more than 8 bodies | 8 in the row, « + n astres » under the portrait |
| neighbour not readable | no arrow; the address answers « Page introuvable. » |
| « Galaxy » with no record | the opening view with the system left selected |
| distances with no reference | « Distance » row absent (as today) |
| offline | reads fail as everywhere (« Connexion perdue. »); « Enter the system » stays a link |
| long content | a neighbour's name cut with « … » at one line (tooltip: the full name); 20 routes: the list scrolls inside the panel, the portrait stays |

Targets are 44 px on a phone. The portrait is not focusable; « Enter the system », the route links and the card's buttons are, in reading order, and focus returns to the arrow that opened a card when it closes.

### Roles × screens

| Screen | Player | GM | GM in Player mode | No role |
|---|---|---|---|---|
| E-21 | consult and travel modes; zones control and legend (no « MJ seul » line); never the zone switch; previews of the systems she reads | all modes; zone switch; legend with « MJ seul » | as Player (no switch, no « MJ seul » line) | « Page introuvable. » |
| E-21, group « Étoile » of the system dialogue | — (absent, no field) | all fields | absent, as Player | « Page introuvable. » |
| E-21, star of a system's panel | the star of the systems she reads | the same | as Player | « Page introuvable. » |
| E-23 | consult and travel; preview of readable neighbours only (a secret neighbour draws no jump point, as today); select a formation and read its panel with its illustration; « Copier l'adresse » in the panel of a body | all modes; « Copier l'adresse » | as Player; « Copier l'adresse » without the mode | « Page introuvable. » |

### States (E-21 and E-23)

| State | Text |
|---|---|
| empty | E-21 with no readable system and no drawn star in the blocks read: « Le ciel est vide ici. » (the map centres on the origin; for the GM outside Player mode « Placer un système » stays in reach, no second text); E-23 unchanged |
| loading | « Chargement du système… » as E-23; then the sky and the bodies with their low-resolution illustration are drawn **together** (the sky is never drawn alone, never after) |
| error | the core not loading: the canvas is replaced by « La carte ne peut pas s'afficher ici. » and « Réessayer » (the list of bodies / systems stays under the container in the page, as the text alternative); a portrait not arriving: the card shows the name and the distance only |
| offline | unchanged (« Connexion perdue. », writes disabled) |
| refusal | not readable: « Page introuvable. »; the mode « Create / edit » is simply absent for a non-GM |
| full screen refused | the browser refuses (iPhone): the map takes the whole viewport by layout, same controls |
| long content | a galaxy of hundreds of systems: names collapse at the zoom-out by priority (defined first), clouds aggregate; 12 bodies with 4 moons: no label overlaps a body |

### Criteria

- Given the same system as the reference, the captures of E-23 at the framings of B-123, in light and dark theme, desktop and 390 px, are laid side by side with the reference's and Monsieur judges the allure the same or better.
- Given Clyra, a body is at most about half an orbit wide, a star is far smaller than before, and zooming does not grow a body (B-113).
- Given a planet set with a sea level, clouds, caps and relief, the core receives the converted values of the correspondence table; a setting it cannot render appears in the import report (B-114).
- Given a comet, its tail turns away from the star and is longer near it; choosing it draws its whole trajectory in gold (B-116).
- Given a jump point towards a neighbour 3 hexagons away by a pirate route, the map shows the arrow, « 3 cases » and the pirate colour (B-115).
- Given the galaxy opened, the whole known zone is in view with the names of the defined systems; « Zones » set to « none » hides every tint and keeps the routes in the list (B-117, B-118).
- Given a double click on a system, it opens on its map, and « Galaxy » returns to the same view (B-119).
- Given the galaxy of a neutral fixture opened, a starfield (dust and veils) is drawn under the systems and the routes, the same at every reload; zooming out under 0,4 fades large tinted regions in, and under 0,15 only the veils remain (B-117, AD-fond-1).
- Given a zone the reader cannot read, no veil takes its tint; two readers of the same zones see the same sky (AD-fond-1).
- Given Léa on a phone, the map takes the whole window, the controls float and stay reachable by thumb (44 px targets), no horizontal scroll (B-120).
- Given Léa (Player), the mode switch offers « Consulter » and « Voyage » only, and a link in `?mode=edition` opens « Consulter » (B-121).
- Given a neutral galaxy of two zones, one with `affichage_defaut` false and a pirate zone true, the map opens without the first; « Toutes » shows it, « Aucune » hides both, keeps every route and system in their lists and in the search, and a selected zone stays drawn (B-118, AD-zonesroutes-2).
- Given the pirate zone, it is tinted and outlined red (each of the six colours sets a fill and an outline); a pirate route is dashed long in its own colour, a public one solid, a GM-only route dash-dot and marked « MJ seul », never « Privée »; the legend lists « Route · type public », « Route · type privé », « Route · type pirate », « Route · autre type » and, for the GM, the mark (B-118, AD-zonesroutes-3).
- Given a click in the void of a zone, nothing is selected and no form opens (in create / edit mode the action of the mode still runs); a click on its outline or its name selects it (B-118).
- Given two neighbouring zones, each name is inside its own polygon and meets no other name nor a system's disc; at a zoom where it cannot fit, it disappears rather than leaves (B-118, AD-zonesroutes-4).
- Given the GM in the zone form, « Affichée à l’ouverture de la carte » is on by default and reopening the map applies it; a Player reads the default through « Zones » and never sees the switch nor a « MJ seul » line in the legend (B-118).
- Given a defined system with a class and a free colour, the galaxy draws it as a star of that class tinted by the colour; with no class, two systems of different keys differ (B-117).
- Given a world with cities or glow, the night side shows them and `force_lueur` changes the strength (B-124).
- Given a click on a belt of a system, its panel shows the illustration of its family (B-119).
- Given a secret system, neither its portrait, nor its jump point, nor its name is reachable by a Player through any preview or address.

Cross-check: B-113 to B-116 → E-23; B-117, B-118 → E-21; B-119 → E-21, E-23 and their routes (the portrait is the existing read `lireInterieur` of a readable system only; the distance and colour come from `lireSorties`, which gains two fields); B-120, B-121 → both; B-122 → the import API (no screen, P-30); B-123 → the recette (P-30).

### Full screen and floating controls (`kanevas-carte-rendu-plein-ecran`, B-120, P-27, P-28, P-29 of `kanevas-carte-rendu` — « Read a system as a map », « Cross the galaxy », « Share a place »; the battlemap's parcours reuse those numbers; AD-pleinecran-1, AD-pleinecran-2)

Mockup: `docs/maquettes/e23-rendu.html` (Player, phone, full screen; Consult with floating controls and card). It is in English and draws the tool row and the card only: the zoom column, « Recentrer », the card's close button and the 360 px width are specified here, and **this section prevails** where the two differ: the labels are the French ones below (the mockup's « Full screen » / « Leave full screen » are « Plein écran » / « Quitter le plein écran »), and it shows full screen at 390 px only, the desktop layout being the one described here (the mockup puts « Full screen » in the tool row, this section in the top-right column; it puts « Galaxy » and « Another system » at the bottom left and « Leave full screen » at the left at 390 px, this section the first two under the mode switch at the top left and the third in the top-right column; the English words of the Modes table above name the controls, their labels are the French ones here; its card carries « Copy the address » and « Enter the system », which belong to `kanevas-carte-rendu-liens-profonds` and the previews, not to this slice). The slice adds no screen and no wording beyond what follows. The same controls for everyone who reads the map: « Plein écran », the zoom and the panel are identical for a Player, a GM and a GM in player mode (no right is involved; the content of the panel keeps its own guards, B-97); an account with no role in the universe never reaches the map (« Page introuvable. », unchanged), and the GM's writing controls stay reachable in full screen, their dialogues opening over the map.

**In the page.** The map container of E-21 and E-23 takes the window below the page header: height `hauteurPage`, never under 320 px, the width of the main area, **no horizontal scroll at 1440 and 390 px**. The panel is no longer a column beside or under it: it floats over the map (right, 360 px at most; a bottom sheet at 390 px). The control columns sit in the map's corners through `CommandesCarte`.

**Places.** Top left: the mode switch (rubric « Modes ») and, on E-23, « Galaxy » and « Another system » under it (**not built in this slice**: `-modes` and the later tranches fill `hautGauche`; this slice puts only the « Connexion perdue. » line there); the tools of the Consult mode (search, names, orbits, hours, zones, routes) are `-modes`' content of this corner and sit in a row under them, never in the top-right column, which holds the four controls below and nothing else. At 1440 px the panel floats at the left of that column (8 px from the top, 64 px from the right edge) and does not cover it; at 390 px the sheet takes the bottom. Top right, one column from top to bottom: « + », « − », « Recentrer » (`Crosshair`; disabled while loading or empty), « Plein écran ». The line « Connexion perdue. » (full screen only, when offline) is the one of the top-left corner (`hautGauche`). Bottom left: the legend button (galaxy). At 390 px the same corners are kept, stacked under the safe areas.

**Full screen.** « Plein écran » (`bouton-icone` of `ColonneZoom`, icons `Maximize` / `Minimize`, `aria-pressed`) is the last control of the top right column. Pressed: the map container takes the whole window (the browser's own full screen; on a browser that refuses it, the container takes the window by layout, with safe-area margins); the page header and the sidebar are covered, the controls and the panel stay on the map; the label becomes « Quitter le plein écran » (`Minimize`). Escape (a dialogue open takes it first), the button, the browser's own exit, leaving the screen: the page is as it was, **at the same scroll position**. Never restored on load.

**Zoom.** « + » / « − », the wheel and the pinch go from the fit of the known zone to the detail of a body: on the galaxy, from the fit of the zone as the reader reads it to one hexagon filling the window; on a system, from the fit of the whole system (zoom 1; « Recentrer » returns there) to a body and the gap to its nearest orbit filling the window. A body's drawn size never changes with the zoom (B-113). « + » is disabled at the top of the range, « − » at the bottom.

| State | What the reader sees |
|---|---|
| page | the map under the header, controls and panel floating on it |
| full screen (native) | the container fills the screen; « Quitter le plein écran » |
| full screen (by layout) | same, the container is `position: fixed` over the page, body scroll locked |
| refused and no layout possible | cannot happen: the layout way always works; no error text exists |
| empty (no known system, no body) | the zone fit has nothing to fit: the view is the default one, « + », « − » and « Recentrer » are disabled (`aria-disabled`: the click is ignored, the button stays focusable), and the empty sky is said under the map in the words of the States table above (« Le ciel est vide ici. » / « Ce système est vide. »); « Plein écran » still works |
| loading | the controls are drawn at once, the zoom and « Recentrer » disabled until the map is read; « Plein écran » is available |
| error (the map does not load) | « La carte ne peut pas s'afficher ici. » and « Réessayer » fill the container; in the page « Plein écran » is absent; if the error arrives while the map is already in full screen, the container stays in full screen and the button stays as « Quitter le plein écran », so the reader can leave |
| offline | in the page, the shell's banner alone speaks and the map adds no line; in full screen, the shell's « Connexion perdue » banner is covered with the header: the map shows its own « Connexion perdue. » line at the top left until the connection returns (the writing controls are disabled) |
| refusal | the GM in player mode, in the page or in full screen, has no writing control (absent, not greyed); an account with no role never reaches the map |
| extreme content | a single hexagon or body: the minimum and maximum zoom coincide and both « + » and « − » are disabled; a very long name is cut on one line with its full text in the title, the panel scrolls inside itself (a 2,000-character text at 390 px stays in the 55 % sheet) |
| 390 px | corners stacked under the safe areas, 44 px targets, panel a bottom sheet with a close button |
| `prefers-reduced-motion` | no transition on the panel or the zoom |

Criteria:
- Given a system map, when Léa presses « Plein écran » then Escape, the label goes « Quitter le plein écran » and back, the page is at its earlier scroll and the focus is on « Plein écran » (P-27).
- Given a browser that refuses the full-screen API, when she presses it, the container takes the window by layout and the same exit works.
- Given a body's panel open, when she presses Escape, the panel closes first and the focus returns to the body's control; a second Escape leaves full screen.
- Given the zoom at the top of its range, « + » is disabled; at the fit, « − » is.
- Given a Player, a GM and a GM in player mode on the same map, the three see the same controls (the GM's writing ones apart).

- Given a map with no system or body, « + » and « − » are disabled, the empty-sky text is under the map and « Plein écran » works.
- Given the map still loading, the controls are drawn, « + », « − » and « Recentrer » are disabled and « Plein écran » is enabled.
- Given the read of the map failing in the page, the container shows « La carte ne peut pas s'afficher ici. » and « Réessayer », there is no « Plein écran », and « Réessayer » reads the map again; failing while in full screen, « Quitter le plein écran » is still there and works.
- Given the GM in player mode, no writing control exists in the page nor in full screen.
- Given `prefers-reduced-motion`, opening the panel and zooming have no transition.
- Given a view away from the fit, « Recentrer » returns to it.
- Given the maps at 1440 px, nothing scrolls horizontally and the panel does not cover the top-right column.
- Given the connection lost in the page, only the shell's banner shows.
- Given the connection lost in full screen, « Connexion perdue. » shows at the top left, and the writing controls are disabled.
- Given a body name of 200 characters and a 2,000-character text at 390 px, the name is cut on one line with its full text in the title, the sheet stays at 55 % and scrolls inside itself.
- Given the maps at 390 px, the panel is a bottom sheet with a close button, every target is at least 44 px and nothing scrolls horizontally.

Accessibility: every floating control is a real button with a name; the canvas keeps `role="application"` and its list below as the text alternative (not shown in full screen, still in the DOM); the focus stays on « Plein écran » when it toggles and returns to it after Escape; the panel's close button is the first stop inside it.

## `kanevas-systemes-jeu` — the system's elements as sheets (2026-11-22)

No new layout: the system's page and the sheet screens are reused in a « system space ».

- *(Replaced by « E-15 walked like a universe » below.)* **E-15 Game system (rewritten).** Tabs of E-15 (`Onglets`), each shown only to who may use it: **« Types de fiche »** (the types switch, the default tab, kept by the existing screen tests) and **« Éléments »** (the E-8 list of the system's sheets, grouped by type; for the system's GMs the button « Nouvel élément »), **« MJ du système »** (admin only) and **« Outils »** (E-20, the system's responsible, unchanged). The admin who is not a GM of the system sees the sole « MJ du système » tab, no element. Tabs
  « Règles / Créatures / Objets » of the gabarits are replaced by the types filter of E-8. Readers who are not GMs of the system see
  the list read-only. Element address: `/systemes/:sid/fiches/:fid`.
- **E-9 Sheet, in a system space.** The ordinary sheet (sections, links) for the system's GMs, with the breadcrumb « <système> › <élément> » and, for them, « Supprimer l'élément » in the sheet's menu; read-only for the rest (no editing control at all, the section reserved to the GM of the system is simply absent for a reader: hidden, never disabled).
- *Delivered by `kanevas-systemes-jeu-elements-ecrans`.* E-9 of the space (`frontend/src/ecrans/systeme-fiche.tsx`) is its own screen, not the universe's sheet page: for the GMs of the system « Renommer », « Supprimer l'élément » (confirmation), « Ajouter une section », per section « Modifier » (Markdown editor), « Retirer » and the switch « Lue par les joueurs »; relations, attachments, illustration and tree are not offered in a space. The types switch stays in its own tab « Types de fiche » (the default one); the type words coming with `GET /api/systemes/:sid` (`mots[]`: `singulier`, `pluriel`, `nouveau`, `icone`). The banner of an element opened from a universe is `fiche/bandeau-element.tsx` (`BandeauElement`, slot `actions` for the slice `surcharge`); the universe's sheet page then draws everything as a player would, whatever the role.
- **E-9 Sheet, a system element opened from a universe.** Banner « Élément de <système> — lecture seule » and, for a GM
  outside player mode, the button « Personnaliser pour cet univers » (creates the copy and opens it). On a customisation: mark
  « Personnalisé », link « Voir l'élément du système » and the button « Revenir à l'élément du système » (confirmation: deletes this
  copy only). The view of a sheet carries what these show: `origine` (`systeme`, `univers`, `surcharge`), `systeme: {id, nom}` for an element or a customisation, and `surchargeDe` (the id of the original, only for a copy, read by who reads the system) which the link « Voir l'élément du système » opens (AD-157). The customisation and the return belong to `kanevas-systemes-jeu-surcharge`; this slice (`-elements`) shows the banner only.
- **E-17 Search and E-8 lists.** Pictogram on the system's elements (the component is the design-system guardian's verdict),
  filter « Masquer les éléments du système » beside the type filter, kept in the address (`?sans-systeme=1`). Empty result with the filter on says
  so and offers to turn it off.
- *(Replaced by « E-15 walked like a universe » below.)* **Reaching E-15 as the admin.** « Administration » (E-5) lists the systems beside the universes (`GET /api/instance/systemes`: name, universes, number of GMs); a row opens E-15 on the « MJ du système » tab, even for a system with no GM or no universe. Removing the last GM is allowed (B-114).
- **E-15, « MJ du système » tab.** The admin types the account's identifier in one field and presses « Ajouter » (same gesture as the
  admin's universe members, AD-86); each GM is a row with « Retirer ». A system created by an account gives that account no GM
  row: the admin grants it. Enabling or disabling a type of the system is the GMs' switch only.
- **E-23 My API tokens (block « Systèmes de jeu »; superseded by the section « E-23 — the « Systèmes de jeu » block » below, which is the text to build from; the creation and the change of accesses live on E-23, E-18 keeps the batches only).** *Superseded wording:* « None / Read / Write » is « — / Lecture / Écriture » there.
- **E-14** unchanged (attach/detach); « Create a system » stays.

Matrix: system GM — edits elements, customises in his universes; admin — grants and removes system GMs, does not edit unless granted;
GM of an attached universe — reads, customises in his universe; player — reads player-readable sections.
Mockups: none new; the E-9 banner and the E-17 pictogram are judged on captures by the guardian and the visual review.

## `kanevas-systemes-jeu-recherche` — pictogram and filter of the system's elements (2026-11-22)

Finished mockup: none new — the existing `docs/maquettes/e17-recherche.html` and `e08-liste-fiches.html` are the layout; the pictogram and the filter are judged on captures
by the guardian and the visual review (the epic's decision above). Details of the part « E-17 Search and E-8 lists » of `kanevas-systemes-jeu`:

- **Row.** The row of E-17 and the card of E-8 (grid, list, tree) carry, after the type badge, a `Pastille` (guardian's verdict): icon `Dices` and the **system's name**
  for an element left at the original (`origine: systeme`), truncated with « … » and a tooltip with the full name; the `MarquePersonnalise` (« Personnalisé », `accent`, icon `Layers`) alone for a customisation
  (`surcharge`, the universe's own sheet); nothing for a sheet of the universe. On a phone (390 px) the pastille wraps under the title, as the adventure's status does. Never an icon on the thumbnail (it carries the type's).
- **Filter.** A checkbox « Masquer les éléments du système » (the field of « sous-lieux compris », not a switch: it is a filter, not a saved setting), beside the type filter on
  E-17 and in the filter bar of E-8. It shows **only in a universe with an attached system** (the universe view says so). It sends `origine=univers`, is kept in the address (`?sans-systeme=1`,
  history replacement) and is cleared by « Effacer les filtres » of E-8; on E-8 it counts as a filter (the tree view gives way to the flat list while it is on, as for the others). It is kept
  **per screen**: E-17 and each E-8 list have their own, the address is the only memory (AD-recherche-2).
- **Empty result with the filter on.** When the result is empty and `sans-systeme` is on, the text is « Aucun résultat sans les éléments du système. » (`role="status"`) and under it a ghost
  button with the `eye` icon « Afficher les éléments du système », which removes `sans-systeme` from the address and gives the focus back to the checkbox. With the filter off, the screen's own empty state stays
  (« Aucune fiche ne correspond. »). A label chip or a type chip in place does not change this: it is the filter that is offered off.
- **Words.** One word per object: the **pastille** is what is drawn on a row or a card; « pictogram » in B-117 and P-27 is that pastille (icon `Dices` + system name). A copy
  wears the word « Personnalisé » everywhere (E-9 mark, E-17, E-8); the English words of the E-9 notes above are only a gloss, the screen texts are French (« Élément de <système> — lecture seule », « Personnaliser pour cet univers », « Voir l'élément du système », « Revenir à l'élément du système »).
- **States added to E-17 and E-8.** *filter on, results*: the elements at the original are absent, the copies and the universe's sheets stay; *no system attached*: no checkbox,
  no pastille anywhere; *Player mode* and *player*: same pastille and filter (the system's name is public to the universe's members), the GM-only things stay GM-only.
  - *E-17, box ticked alone* (no word, no other filter): the box **counts as a filter**, so the screen lists the readable sheets of the universe that are not elements left at the
    original (no « Cherchez un nom… » prompt); if there are none, the filtered-empty message. Unticked with nothing else, the initial state stays.
  - *E-17, « Lié à » and the box together*: the most specific text wins, in this order: « Aucune fiche liée à « <nom> » pour ces critères. » (then the button is still
    offered under it), then « Aucun résultat sans les éléments du système. », then « Aucune fiche ne correspond. ».
  - *E-8, list empty*: with the box off, the list's own text (« Aucun personnage pour l'instant. », « Aucune fiche dans cet univers. ») and the GM's « Nouveau … » stay;
    with the box on and the unfiltered list non-empty (only elements of the system there), the filtered-empty message **and** the GM's « Nouveau … » (creating is not
    filtered), plus the button. *with the box on and the universe having no sheet of that object at all*: the same filtered-empty message and button (the box is what is on, and it can be turned off), and the GM's « Nouveau … »; the list's own text shows only with the box off. E-8 « Aventures » is the same list with the same box. In the space of a system (E-15) the lists carry neither box nor pastille.
  - *loading*: toggling the box keeps the previous rows greyed (`aria-busy`, as the other filters of E-8 and E-17) until the new page comes, then replaces them; the box
    stays enabled. *error / offline with the filter on*: the screens' own texts (« Impossible de charger les fiches. », and offline the common banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. »), the box and the address unchanged,
    « Réessayer » replays the same request with `origine=univers`.
  - *extreme content*: a long system name is cut with « … » (tooltip with the whole name) on both screens; at 390 px the box goes on its own line under the type filter
    (E-17) or wraps in the filter bar of E-8 (never a horizontal scroll), 44 px touch height like « sous-lieux compris ».
- **Roles.** Everyone who reads the universe sees the pastille and the filter; the filter changes only what is shown to that reader, never what he may read (AD-63 holds: no counter, no « N hidden »).
- **Criteria (E-17, Léa, universe attached).** Given « Pistolet laser » (element left at the original), « Fusil à pompe » (customised in the universe) and « Le Pistolero » (sheet of the universe): when Léa searches « pisto »,
  three rows, the first with the pastille « Dices · <system> », the second « Personnalisé », the third none; with the box ticked, two rows and `?sans-systeme=1` in the address; with « laser » and the box ticked,
  the message and the button « Afficher les éléments du système », which brings the row back and removes the parameter; reloading the page with the parameter keeps the box ticked.
- **Criteria (other cases).** *No system attached*: the search « pisto » shows no checkbox and no pastille. *Player mode* (Antor GM): the same rows, pastille and box as Léa's.
  *E-8*: on the list of « Objet », the box ticked removes « Pistolet laser », keeps « Fusil à pompe » (« Personnalisé »), « Effacer les filtres » unticks it and clears the parameter,
  and the tree view gives way to the flat list while it is on. *Box ticked in a universe whose only objects are elements*: the message, the button and (GM) « Nouvel objet ».
  *Offline or error with the box ticked*: the screen's own text, the box stays ticked, « Réessayer » replays with the filter. *System name of 60 characters*: cut with « … », tooltip complete.
  *390 px*: the pastille wraps under the title, the box does not overflow.

### E-23 (My API tokens) — the « Systèmes de jeu » block (`kanevas-systemes-jeu-api`, B-118, P-28, AD-155, AD-systemes-api-1 to 4)

*Mockup*: `docs/maquettes/e23-jetons.html`, states `#etat-systemes`, `#etat-sans-systeme`, `#etat-systemes-erreur`, and the second line of the first
token of the list. The block lands in the box « Créer un jeton » and in « Modifier les accès », **after** « Univers atteints » and before the note of the
form; E-5's box « Modifier les accès » carries the same block (the choices are the **owner's**, as for universes). Nothing else of E-23 moves: the
block is added to the form `kanevas-jeton-unique` leaves, it is not a rewrite of it.

- **What it lists.** One line per system the account **reads** (`GET /api/systemes`, AD-155: GM of the system, or member of an attached universe), by name, with a
  role pill on the same pattern as the universes (« MJ du système » `mj`, « Lecteur » `table`) and a choice **« — » / « Lecture » / « Écriture »**,
  **« — » by default**. « Écriture » exists **only** on a line where the account is a GM of the system (`peutEcrire`); elsewhere the line has two choices.
  No « Tous mes systèmes », no « Comme le reste »: a system joined later never gets a level by itself, it is chosen here. A line moved off « — » is
  a row of `jetons_systemes`; saving with every line on « — » writes none, and that is allowed (a token that reads no system).
- **Wording.** Label « Systèmes de jeu ». Small text under the list: « Un système n'est jamais compris dans « Tous mes univers » : choisissez-le ici.
  « Écriture » n'est offerte que là où vous êtes MJ du système. » It does **not** repeat the note about the account's rights (« Un jeton n'a jamais plus de
  droits que votre compte… » already covers it, and the system's lines are no exception).
- **Absent when there is nothing to choose.** An account that reads no system (no attached universe, GM of no system) sees **no block and no label**: the form
  is the one of `kanevas-jeton-unique`, unchanged — except in « Modifier les accès » of a token that still carries a row: the block then shows those rows only (the account may no longer read the systems), each lowerable or settable to « — ». The block is also hidden, with its values kept, while the permission « Contenu » of `kanevas-jeton-unique` is
  unchecked (a tool-only token opens no system route, AD-systemes-api-2); checking « Contenu » again shows it as it was; saving « Modifier les accès » with « Contenu » unchecked sends no `systemes` key, so the rows stay as they were.
- **The line of a token** (second line of its accesses, after the universes): « Systèmes : Stars Without Number : écriture · Chroniques Oubliées Fantasy : lecture »,
  only the lines off « — »; a token with no system row shows nothing more. A system the account no longer reads keeps its entry, followed by
  « (plus lecteur) » (as « (plus membre) » for a universe); a system where the account is no longer a GM and the token says « écriture »
  reads « Stars Without Number : écriture (lecture seule, vous n'êtes plus MJ du système) » — the level shown is the one **chosen**, the effective one is the lesser (as for a player's universe, E-23 above).
- **« Modifier les accès »** opens with the token's current lines (the same entries as above, kept even for a system no longer read: the line is shown and its choice can only be lowered or set to « — », never raised). Saving replaces the rows of the token in
  `jetons_systemes` with the lines off « — »; the token's universes, value, name and expiry do not change. The admin's box on E-5 shows the **owner's** lines.
- **States of the block.** *Loading* (in « Créer un jeton » **and** in « Modifier les accès »): the block's label and a skeleton of two lines while `GET /api/systemes` runs (the rest of the form is usable; the save button of « Modifier les accès » is disabled until the list has answered, since the rows to keep are not known before; « Créer un jeton » is never held, nothing being lost by creating without the block). *Load error*: « Impossible de charger les systèmes. » with « Réessayer » in the block (alert style of the box's save error), the list absent, the rest of the form usable; creating then sends
  no `systemes` (nothing to lose), while « Modifier les accès » keeps the token's existing rows untouched (no `systemes` key is sent). *Save error*: the box's own « Impossible d'enregistrer. ».
  *A refusal* (`ecriture` on a system the account is no longer a GM of by then, 400 `invalide`, `champ: systemes`): « Vous n'êtes plus MJ de ce système. » under the line, the box reloaded with the real choices, nothing created. *Connection lost*: as the rest of the box.
- **Place of the block.** After « Univers atteints » in the creation box, after the list « Accès par univers » in « Modifier les accès », and in the same place in E-5's box. **Vocabulary**: « Systèmes de jeu » is the label, the second line of a token reads « Systèmes : … »; levels are « Lecture » / « Écriture » (a system has no « Lecture + écriture »: its one writable level is the elements').
- **Roles.** Every account that reads a system sees the block; a player of an attached universe reads the system, so he may give a token « Lecture » on it (the
  elements come back at player level, AD-152) — he never gets « Écriture ». The instance admin who is neither GM of a system nor member of an attached universe reads
  none: his block is absent.

| State | What is seen | What can be done |
|---|---|---|
| no system read | no block | — |
| loading | label + two skeleton lines | the rest of the form |
| load error | « Impossible de charger les systèmes. » + « Réessayer » | « Réessayer »; the rest of the form |
| long names | a system name cut at 80 characters with a tooltip, the pill stays visible | — |
| 390 px | the choice of a line wraps under the name, 36 px targets (as the universes' lines) | — |
| refused on save | « Vous n'êtes plus MJ de ce système. » under the line; the box is reloaded with the real choices of the block, **the name, the expiry and every other choice already typed are kept** | change the line, « Enregistrer » |
| level saved but not offered (the account is no longer a GM, or no longer reads the system) | the line is shown with the **chosen** level checked, and « Écriture » disabled (not removed) with the suffix of the line; for a system no longer read, « (plus lecteur) » | lower it or set « — », never raise it |
| save error, offline, connection lost | the box's own states (« Impossible d'enregistrer. », the offline banner): the block's choices are disabled with the rest of the box, nothing is lost | as the box |
| load error on creation | « Impossible de charger les systèmes. » + « Réessayer »; a line under it: « Sans cette liste, le jeton sera créé sans accès à un système. » | « Réessayer », or create anyway |
| many systems | the list scrolls inside the box after eight lines, the label stays | — |

*Components* (verdict of the gardien, `docs/charte.md`): **Liste d'accès** (with five variants written there: its own options per call, the third choice per line, the suffix « (plus lecteur) », the role pill passed by the caller, a refusal under one line), **Choix segmenté** (`petit`, unchanged), `Pastille` (`mj` / `table`), `.squelette`, the box's `.alerte` and **Ligne de jeton** (a second line of accesses); no new component, no new token.

*Acceptance.* (The stub's seed of `kanevas-systemes-jeu-api-ecran` keeps « Les Cendres de Vaëlis » attached to « Chroniques Oubliées Fantasy », where Antor is a Player, and adds the system « Stars Without Number » of which Antor is a GM; no universe is detached or created; Teo belongs to no universe attached to a system.) Given Antor, GM of « Stars Without Number » and reader of « Chroniques Oubliées Fantasy », when he opens « Créer un jeton », then the block lists the two with « — », « Écriture » exists on the first only;
after « Créer le jeton » with « Écriture » on the first, the line of the token reads « Systèmes : Stars Without Number : écriture ». Given a token that says « écriture » on a system whose GM Antor was removed from, when he opens « Modifier les accès », then the line reads « lecture seule, vous n'êtes plus MJ du système » and « Écriture » is disabled. Given the admin on E-5 opening the box of Antor's token, the block lists Antor's systems, not the admin's. Given Teo, who belongs to no universe attached to a system and is a GM of no system, when he opens the box, then the block is
absent; when the admin adds him as a GM of a system and he reloads, then it appears with that system, « Écriture » offered. Given Léa, a player of « Lame d'Ébène » attached to « CoF Mini », the block lists it with « — » and « Lecture » only.

Given the list of systems failing to load, when Antor opens « Créer un jeton » (or « Modifier les accès »), then the block shows « Impossible de charger les systèmes. » and « Réessayer » (and, on creation, « Sans cette liste, le jeton sera créé sans accès à un système. »), the rest of the form works, and « Modifier les accès » stays disabled until the list has answered; when he presses « Réessayer » and it answers, the lines appear. Given the list still loading, then the block shows its label and two skeleton lines and the rest of the form is usable. Given Antor, removed from the GMs of « Stars Without Number » while the box was open, when he saves « Écriture » on it, then « Vous n'êtes plus MJ de ce système. » shows under the line, the box reloads the real choices and the name and expiry he typed are kept. Given « Contenu » unchecked, when he saves, then no system is sent and the token's rows on systems are untouched. Given nine systems read, then the list scrolls inside the box after eight lines and the label stays.

Mockups: `e15-systeme-de-jeu.html` is rewritten for this slice (three tabs by role, elements grouped by type, deletion window, GMs of the system; the states are listed at its head); no other new one: the E-9 banner and the E-17 pictogram are judged on captures by the guardian and the visual review.

Design-system verdicts for `kanevas-systemes-jeu-elements` (guardian, decided under mandate): E-15 tabs → `Onglets` (`ui/onglets.tsx`), replacing the screen's own `role="tablist"` and its `.nb` counters; a tab shows only to who can use it. E-15 list of elements → E-8 list (`LigneFicheLiee`, `VignetteFiche`), replacing the `entree-ligne` rows. « New element » → `Button` primary with `Plus`, GM of the system only. Types switch → `Interrupteur`. « GMs of the system » panel → `ListeMembres` with a variant without role selector or pill (to be listed in the charte inventory). Deleting an element → `Fenetre` (the « Nouvel élément » form is inline, no window), danger button « Supprimer l'élément ». Administration list of systems → the instance `liste-instance` panel. E-16 card → the System card minus the per-type counts. Sections read by players only → `Panneau` (`reserveMj`). The E-9 banner is **new**: `BandeauElement` (`frontend/src/ecrans/fiche/bandeau-element.tsx`), specified in `docs/charte.md` (« System element banner »).

**States and texts of `kanevas-systemes-jeu-elements`** (shared text: that of « Screen details for `kanevas-premiere-fiche` »).

*E-15, tab « Éléments ».*

| State | What is shown | Available actions |
|---|---|---|
| vide | GM of the system: « Ce système n'a encore aucun élément. » and « Nouvel élément »; reader: « Ce système n'a encore aucun élément à voir. » | GM: « Nouvel élément » |
| chargement | no title, « Chargement du système… » | — |
| erreur | « Impossible de charger ce système. »; write failure: « L'action n'a pas abouti. Réessayez. », input kept | « Réessayer » |
| connexion perdue | the banner; « Nouvel élément » and the editors disabled, text in progress kept | read |
| refus | no right to read: « Page introuvable. » with the link « Systèmes de jeu »; GM right removed while open: « Vous ne pouvez plus modifier ce système. » on the next write | « Systèmes de jeu » |
| contenu long | 100 elements per page, then « Charger la suite »; a title is truncated with « … » and a tooltip | same |

*(Replaced by « E-15 walked like a universe » below.)* *E-15, tab « MJ du système » (admin).*

| State | What is shown | Available actions |
|---|---|---|
| vide | « Ce système n'a aucun MJ. Personne ne peut le modifier tant que vous n'en ajoutez pas. » | « Ajouter » |
| chargement | « Chargement… » | — |
| erreur | « Impossible de charger cette page. »; write failure: « L'action n'a pas abouti. Réessayez. » above the list | « Réessayer » |
| connexion perdue | the banner; « Ajouter » and « Retirer » disabled | read |
| refus | unknown identifier: « Aucun compte ne porte cet identifiant. » below the field; account already a GM: « Ce compte est déjà MJ de ce système. »; removal of a GM already removed (another admin, meanwhile): « Ce compte n'est plus MJ de ce système. » as a toast, the list reloads; a non-admin: the tab is absent | correct the field |
| contenu long | 200 GMs: the list scrolls; an identifier truncated with « … » and a tooltip | same |
| suggestion (amended, B-121) | the tab's field is the account field of E-4 and E-5 (`ChampCompte`), calling the admin's route for this system; same panel (listbox « Comptes proposés »), same rows, same keys; the list never offers an account that is already a GM of the system; while an answer is awaited, nothing is shown (no spinner; the previous panel stays until the new answer replaces it, and an answer older than the last keystroke is dropped); more than 8 matches: only the first 8, no count, no scrolling; a long identifier is truncated with « … » and its full text in the option's title; no match, failed call, lost connection or empty field: no panel, no message; picking a suggestion only fills the field, nothing is added until « Ajouter » | ↓ / ↑, Enter, click, Esc; « Ajouter » unchanged |

*Criterion (suggestion).* *(amended, `kanevas-suggestion-comptes`, B-121)* Given Admin, who is not a GM of a system whose only GM is `mira` (the test designates her; the seeded world has no GM of its own), and the stub account `lea` (not a GM of it), when they open the system's « Membres » page (`/systemes/:sid/membres`) and type « le » in « Identifiant du compte », they see `lea` offered, pick it with a click, the field reads `lea` and « Ajouter » makes Léa a GM of the system; typing « mi » offers nothing (`mira` is already a GM); a non-admin (a GM of the system, a member of an attached universe) gets « Page introuvable. » on the « Membres » page and so no field, and calling the admin's route gets « Page introuvable. ». No line is highlighted when the panel opens (the highlighted line takes the raised-surface background of the theme, `--surface-3`, and `aria-selected="true"`); the first ↓ highlights the first line, and Enter with none highlighted sends the typed text.

*E-9 (system space, and element opened from a universe).* States: loading (« Chargement de la fiche… »), error (« Impossible de charger cette fiche. », « Réessayer »), lost connection (banner, editors disabled), unknown or unreadable element (« Page introuvable. »), permission lost while editing (« Vous ne pouvez plus modifier ce système. » on the next write, text kept), long system name in the banner (truncated with « … », tooltip, the banner never wraps over the title). **Deleting an element** (« Supprimer l'élément », a `Fenetre`): « Supprimer « <titre> » ? Cet élément disparaît du système pour tous les univers. » with « Supprimer l'élément » (danger) and « Annuler »; when universes hold a customised copy of it, the window names **the number** of universes concerned, never their names unless the account belongs to them, and says « Leurs copies restent, comme fiches ordinaires. » (B-120; the confirmation naming the account's own universes belongs to slice `surcharge`, which adds the detaching, this slice deleting an element with no copy). Refusal (right lost or element already deleted): « Cet élément n'existe plus. » then back to the list; failure: « L'action n'a pas abouti. Réessayez. ».

*E-15, « Nouvel élément » form (GM of the system).* A form **inline in the « Éléments » tab** (no window: the button « Nouvel élément » is hidden while it is open) with two fields, « Nom » (1 to 80 characters, as a sheet's title; the field stops typing at 80, so a longer name is never sent and no text is written for it) and « Type » (the types of the system, unchanged list), and the buttons « Créer l'élément » (primary) and « Annuler ». While sending, « Créer l'élément » is disabled and the fields keep their text (loading); with the connection lost the banner shows and the form is disabled, its text kept; the form has no « not applicable » state. Refusal: empty name → « Erreur : le nom est obligatoire. » below the field, nothing created; right lost → « Vous ne pouvez plus modifier ce système. »; failure → « L'action n'a pas abouti. Réessayez. », input kept. On success the form closes, the toast « « <nom> » créé » shows and the element appears in the list, grouped under its type; the GM opens it to write its sections (E-9). Two elements may share a name (as sheets of a universe do): no « already taken » refusal. Adding a GM of the system (« MJ du système » tab): an empty field → « Erreur : l'identifiant est obligatoire. » below the field, nothing sent.

*Types switch.* The switch of the GM of the system is labelled « Types du système » (one checkbox per type the system offers); the removal toast of the « MJ du système » tab reads « <identifiant> n'est plus MJ du système. ».

*E-16, system with no universe of the account.* For a GM of the system with none of their universes attached, the card shows the system with the badge « MJ du système » and **no « Dans vos univers » line** (the block is absent, not empty, so no « aucun univers » is written); opening it leads to E-15 as for any card.

*E-5 list of systems (admin).* Empty: « Aucun système dans le catalogue. »; error: « Impossible de charger les systèmes. » with « Réessayer »; 100 systems: the panel scrolls, a name truncated with « … ». A row: name, « N univers », « N MJ »; opens E-15.

*Badge and banner.* The badge « Lecture seule » (page header of E-15 and card of E-16) and the banner « … — lecture seule » (E-9) say the same fact on two different screens, never together.

*Reaching a system without a universe.* A GM of the system reads it from **E-16**, which lists the systems the account reads (`GET /api/systemes`, AD-155) — its universes, if any, shown under « Dans vos univers » — and opens it from there; the admin uses E-5.

*Criteria added by the review.*
- Given Antor, a GM of « Stars Without Number » attached to none of his universes, when he opens « Systèmes de jeu », then he sees « Stars Without Number » with « MJ du système » and opens it.
- *(Replaced by « E-15 walked like a universe » below.)* Given a system with no GM, when the admin opens its « MJ du système » tab, then he reads « Ce système n'a aucun MJ. Personne ne peut le modifier tant que vous n'en ajoutez pas. ».
- Given Mira, GM of a universe attached to the system but not a GM of it, when she opens an element, then she sees the banner and no « Nouvel élément », no « Supprimer l'élément ».

### E-9 — the adventure of a session report (`kanevas-cr-aventure`, B-cr-aventure-1 and 4)

**The « Campagne : <nom> » line of a report** (header of E-9, registry of header lines) gains, **for the GM outside player mode only**, a
button « Changer d'aventure… ». It opens its own dialog « Changer l'aventure de « <titre> » » : a field « Chercher une aventure » (300 ms, 1 to 100 characters, as the « Recherche » view of « Déplacer sous… »), a `radiogroup` « Nouvelle aventure » of the adventures of the universe the GM reads (rows: icon, title, sub-type; read with `GET …/fiches?type=aventure`, `?q=` only once something is typed, 100 then « Charger la suite »; the browser filters nothing), the current one marked « (aventure actuelle) » and not selectable, a summary line « Nouvelle aventure : … », footer « Annuler » / « Changer d'aventure » (inactive until a different row is chosen). No tree view, no « Aucun parent » row (a report always has an adventure); no player, nor GM in player mode, sees the button. On success the line
shows the new adventure in place, without reloading the sheet; the sections, relations and « Mentionnée dans » stay. The line « Aventure
supprimée » (adventure deleted) offers the same button. Failure: « L'action n'a pas abouti. Réessayez. » in the dialog, the line unchanged; offline: button disabled.
No new design-system component or token (verdict of the design-system guardian, `kanevas-cr-aventure-ecran`): `Bouton` for the button, `Fenetre` (large variant, as `deplacer.tsx`) for the frame with the neutral `folder-input` badge, `Champ` for the search, the `.resultat` radio row of `deplacer.tsx`, extracted as is into one shared `LigneChoix` component (same markup and classes; its dot CSS moves from `.deplacer .resultat…` to the component's `.resultat-puce` class) that « Déplacer sous… » and this dialog both import — never copied; `changer-type.tsx` keeps its own row and is untouched; the `.nouveau-parent` summary line announced by a hidden `role="status"`, `Alerte` (danger) for the failure, `.vide-res` for « Aucune aventure ne correspond. », `Pastille` for « Aventure supprimée ». The current adventure's row is disabled by `aria-disabled="true"` styled by a class, never an inline style. Mockup: `docs/maquettes/e09-changer-aventure.html` (line for the GM, for a player, the line « Aventure supprimée », the dialog open, with a choice, empty, failed; the loading, the read errors, the long title and the scenario line of the block are not drawn: the text below is their reference). The line keeps its existing label « Campagne : <nom> » (not renamed: a visible change nobody asked for); the dialog says « aventure » because the target may be a scenario, and its rows show the sub-type (Campagne, Arc, Scénario…).

**States of the dialog** (the words are those of « Déplacer sous… »). Opening: the list loads at once, « Chargement… » (`role="status"`); typing: « Recherche… »; « Charger la suite » reads « Chargement… » while it runs. A read that fails (list, search, next page): « Impossible de charger les aventures. » with « Réessayer », the dialog and the choice kept. Empty: « Aucune aventure ne correspond. » for a search; when the current adventure is the only one of the universe, the list is that one disabled row and the line « Aucune autre aventure dans cet univers. » follows it, the footer button staying inactive (« Annuler » is the way out). Sending: « Changer d'aventure » is busy and inactive, « Annuler » stays; the choice is kept after a failure and the button comes back. A write that fails: « L'action n'a pas abouti. Réessayez. » under the list; if the answer is 403 (GM role lost) the dialog closes and the sheet re-reads as for « Déplacer sous… »; 404 (target or report deleted meanwhile): « Introuvable. » under the list, the list reloaded without the vanished row. Offline when opening: button disabled; connection lost with the dialog open: the bar's banner shows, « Changer d'aventure » is inactive, the list and the choice stay. A long title wraps in the row and in the dialog title, without cutting the radio; on the « Campagne » line it is truncated with the full text in `title`, the button staying visible.

**Roles.** GM outside player mode: line, button and dialog. Player, GM in player mode, and a GM of another universe or an instance admin with no role in this one: no button (the last two get « Page introuvable. » on the sheet itself, E-9 header). The dialog never offers an adventure the GM cannot read.

**Criteria.** Given a GM on a report filed under « La Couronne brisée », when they open « Changer d'aventure… », choose « Acte II » and confirm, then the line reads « Campagne : Acte II » without reloading, and the sections and relations are as before. Given the dialog open, when the GM picks the current row, then nothing is selected and the footer button stays inactive. Given a write that fails, then « L'action n'a pas abouti. Réessayez. » shows, the line is unchanged and the choice is kept. Given a player or a GM in player mode on the same report, then no button shows. Given the dialog opening, then « Chargement… » shows, then the rows; given the list read fails, then « Impossible de charger les aventures. » and « Réessayer » show and the footer button stays inactive. Given the current adventure is the only one, then its disabled row and « Aucune autre aventure dans cet univers. » show. Given a 403 on confirm, then the dialog closes and the sheet re-reads (the GM, now a player, no longer sees the button); given a 404 because the report itself was deleted, then « Introuvable. » shows under the list and « Annuler » closes the dialog onto the sheet's own « Page introuvable. » at the next read. Given the connection is lost with the dialog open, then the banner shows and « Changer d'aventure » is inactive. Given a report whose adventure was deleted, then the line « Aventure supprimée » carries the same button.

The summary line « Nouvelle aventure : … » is absent until a row is chosen. The failure alert sits under the list, above the footer. The search placeholder is « Titre ou alias » (as « Déplacer sous… »). Roles of the widened block: the GM (also in player mode, who then reads as a player) and the players see the same rule — a scenario they do not read contributes nothing. The widened filter changes no row of E-13 or E-3 that is not filtered by adventure: each row already carries its own adventure.

**The block « Comptes-rendus » of an adventure's sheet** also lists the reports of all its descendant scenarios, at any depth. A line of a scenario's report adds
the name of its own scenario (a link to its sheet, the neutral `badge-type` pill under the title beside the author, as in E-13); a line of the adventure's own report stays as it is. One list, newest first,
100 then « Charger la suite »; the loading and the error of the block are those it already has, unchanged. A long scenario name is truncated on the line with the full name in `title`, the date staying visible. On the sheet of a scenario, nothing changes. Given a campaign with a report at each of three levels (Campagne → Arc → Étape), the campaign's block lists the three, the last two with the name of their scenario; a player who does not read the Arc sees the campaign's own line only. A scenario the reader does not read contributes nothing, nor does what is under it (no placeholder, no count).

Cross-check: B-cr-aventure-1 → E-9 line « Campagne », `PATCH /fiches/:fid {campagne}`; B-cr-aventure-4 → E-9 block, `GET /comptes-rendus?campagne=` (same route, wider
filter); B-cr-aventure-2 and 3 have no screen (import and export).

## Screen details for `kanevas-sons` (2026-11-27)

Inventory additions (to merge in the table above at the slices' delivery): **E-31 Sound library**, **E-32 Sound**, **E-33
Global sound library**, **E-34 Player bar**, **E-35 Table**, **E-36 Section sounds**, **E-37 Generic sound tags**, **E-38 Sound
purge**; the system's sidebar (E-15's, `kanevas-espace-systeme`) gains the entry « Sons » (E-31 on the system), E-5 « Limites » gains the one file limit (B-135), E-9 gains
E-36 and the play button of `son:cle:K`. Journeys: P-30 to P-36.

| Screen | Reached from | Purpose |
|---|---|---|
| **E-31 Sound library** `/univers/:id/sons` (and `/systemes/:sid/sons`, entry « Sons » of the system's sidebar) | sidebar « Sons » (GM and players; on a system, its GM only) | list and search the library (own and system's, marked); hear in one click; « Ajouter un son » (GM) |
| **E-32 Sound** `/univers/:id/sons/:cle` | a row of E-31, of E-33, an entry of E-36 | common part (with « Clé » — changed here, the old one keeps resolving — and « Privé »), library part (« Ouvert aux joueurs », own tags, Notes), measures, « Utilisé dans », import / remove; **for a sound of the attached system opened by a GM of the universe only, the library part (« Ouvert aux joueurs », own tags, Notes, import, removal) is shown read-only, with no control, and the common part stays editable** (the API refuses it, `bibliotheque_systeme`); from E-33 it is addressed `/sons/:cle` and shows the **common part, editable** by a GM who sees the sound (rule 2: name, key, type, tags, description, source, « Écouté », « Privé », « Remplacer le fichier »), the library part replaced by « Importer dans… »; « Remplacer le fichier » (common part) keeps the rest and measures again |
| **E-33 Global sound library** `/sons` | « Sonothèque » in the home bar and in the universe/system selector menu (GM only: no entry otherwise, 404 for others) | search with generic tags only, hear, « Importer dans… » |
| **E-34 Player bar** | `Cadre.tsx`, on every page once something plays | what plays, stop each, volumes, « Tout couper » |
| **E-35 Table** `/univers/:id/fiches/:fid/table` | « Table » button of E-9 (GM) | groups of buttons per section, rules of B-137 |
| **E-36 Section sounds** | in E-9, per section, beside attached files | the ordered list of entries, each with its play button (GM and players, same rules as the table); players see the entries they may, never a missing sound; the GM's choice list offers the universe's library, its system's, and the global library (a sound of the global one the universe does not hold is imported on the way, rule 9 of the sounds list in `docs/donnees.md`) |
| **E-37 Generic sound tags** | E-5 « Tags de sons » | categories and values, counts before removal; the token form of E-23 offers the level « Administrateur » to the instance admin alone, and only for an « all universes » token (never for a token tied to chosen universes or a system; the form belongs to `kanevas-jeton-unique`; this feature adds the choice, hidden from any other account); that level is `ecriture` on what the account reads plus the instance routes (tags, purge) — never an access to a universe the account does not read |
| **E-38 Sound purge** | E-5 « Purge des sons » | orphan sounds and unused files (a former file after a replacement), a box each, size, « Effacer les sons cochés » (never « tout ») |

Roles × actions: **player** E-31 (sounds opened to him), E-32 read-only (common part, his library's part where visible;
Notes without their GM blocks), E-34, E-36 read; **GM** all of E-31 to E-36 on the libraries he writes (and the common part of the system's sounds he reads, never their library part) (E-33 as a GM of any
universe or system); **system's GM** E-31/E-32 on the system; **admin** E-37, E-38 (sounds and unused files, a box each), E-5 limit, and E-31/E-32 as a GM where
he is one; a GM of a universe sees, in E-31, the system's « GM only » sounds (marked), a player does not; **player mode** (GM seeing as a player) shows what a player sees and plays.

States of E-31: empty (« Aucun son — Ajouter un son »; players: « Aucun son pour l'instant »); loading; no result with
the filters named and « Effacer les filtres »; a sound **non écouté** carries a mark; a file in measure (« Mesure en
cours ») plays but shows no loudness; error « Fichier trop lourd (limite X Mo) ». E-34: nothing playing = the bar is
hidden; the browser's audio block = « Cliquer pour activer le son ». E-36: a **missing sound** shows its description and
where to find it, with « Placer le son » for a GM; a removed sound shows « Son retiré de la bibliothèque : <nom> ».
E-35: a section with no sound is not a group; a table with no sound says so and links to E-36. E-38: nothing orphan →
« Aucun son à purger » ; a confirmation names the count and the size to be freed.

**Slice `kanevas-sons-mesures`** — **E-32**, « Mesures » block (read-only, after the library part; the same for a GM, a player sees it too): `Format · Durée · Débit · Fréquence · Canaux · Taille` on one line, then `Sonie −23,0 LUFS · Crête −3,0 dBTP · Plage 4,0 LU` and `Gain de lecture +5,0 dB` (muted). States: **measuring** (`mesure_le` empty): « Mesure en cours » in place of the lines, the play button works; **unavailable** (no ffmpeg on the host): « Mesure indisponible sur ce serveur » ; **partial** (probe done, loudness null): the first line only, and « Sonie non mesurée » ; **replaced file**: back to « Mesure en cours » until the new measure. The rows of **E-31** show the duration (`30:00`) or « Mesure en cours » after the name, as in the mockup; **E-31** search gains « Durée » (two fields, minutes, `Min` and `Max`, in the filters row), which feeds `dureeMin` / `dureeMax`. A minimum above the maximum is refused by the API (400 `invalide`, field `dureeMin`). No new component: a `dl` of the sheet's key-value lines, the existing fields, the muted text token. The player applies the gain through its gain node (AD-sons-5); it never shows a volume the user did not set. The same block shows on **E-32 opened from `/sons/:cle`** (the Sonothèque): the view of a global sound carries `duree`, `mesure` and `gain`, computed on the file, with the same readability guards.

**Components** (verdict of the design-system guardian, `kanevas-sons-bibliotheque`; the mockups' violet and glyphs are stand-ins: `--vi` is `--accent`, `--vid` is `--accent-fond`). E-31: « Ajouter un son » `Bouton` primary with `plus`; the deposit `ZoneDepot` and `VoileDepot`; « Chercher un son » `Champ`; the type filter `PuceFiltre` (one chip per type, several at once); the tags filter `Menu` with `groupe` (comes with `-classement`); type `Pastille` neutral; « non écouté » `Pastille` accent with icon and word (`-classement`); « du système » `Pastille` neutral with `library` (`-systeme`); « Fichier trop lourd (limite X Mo) » `Alerte` danger and « Ce fichier existe déjà » `Alerte` avertissement with the action « Importer celui-là » and « Fermer », kept on screen, not a toast; empty, no result, loading: `EtatVide`/`VideIcone` with « Effacer les filtres » ghost, `ChargementListe`; the row's ▶ `BoutonIcone` (`play`/`square`, named « Écouter <nom> »); the row itself is the new **Sound row**; the sidebar entry « Sons » in `items.ts` (`music`), `Barre.tsx` untouched; E-5 « Limites » the existing `Champ` of `fond_carte_max_mo`, now `fichiers_max_mo`. E-32: one `Panneau` per part (read-only values in the same `Panneau` for the system's library part), `Champ` for name, type, description, `Interrupteur` « Ouvert aux joueurs » saved at once with a toast, `Bouton` danger « Retirer de la bibliothèque » with a `Dialog`, `Bouton` neutral « Écouter ». E-34: the new **Player bar** and **bar entry**, an inline `Curseur` variant, « Tout couper » and « Cliquer pour activer le son » small `Bouton`, `BoutonIcone` `square`. Specs in `docs/charte.md`.

**Slice `kanevas-sons-bibliotheque` — precisions (mandate decisions on the UX review).**
*Vocabulary*: the one word is « Retirer de la bibliothèque » (button, dialog, toast); « Importer celui-là » is the one word of the duplicate alert (no « Importer » alone, no « Réutiliser »).
*Deposit (« Ajouter un son »)*: one file or several; each becomes a sound with the name of the file (extension off), type « Musique » by default, « MJ seul » (closed to players) by default, no description; while the file is sent the row shows `Spinner` and « Envoi en cours » (a progress bar, with the percentage, for any file above 5 Mo), then « Mesure en cours » where measures exist; several files: one row each, a failed file gets its own `Alerte` under the list (name of the file + reason, a « Fermer » button that dismisses it) and the others go on; the GM corrects type, name, description and « Ouvert aux joueurs » in E-32 (the row's click). Over the limit: `Alerte` danger « Fichier trop lourd (limite X Mo) »; not audio: `Alerte` danger « Ce fichier n'est pas un son reconnu (mp3, ogg, flac, wav, m4a). »; network cut during the deposit: `Alerte` danger « Envoi interrompu » with « Réessayer » (sends the file again from the start, with the same choices) and « Fermer ». Duplicate visible to the GM: `Alerte` avertissement « Ce fichier existe déjà : <nom> » with « Importer celui-là » (in this slice: puts the existing sound in this universe's library and opens it; no other library is offered, E-33 comes with `-globale`) and « Fermer » (nothing is deposited: a file is stored once, B-123). A duplicate the GM does not see (a private sound of another library) gives no alert: the deposit succeeds as a new sound that shares the stored bytes, and nothing tells of the other.
*E-31 states*: loading = `ChargementListe`, a refresh keeps the previous list; list failure = `Alerte` danger « Impossible de charger les sons » + « Réessayer »; a click on ▶ that fails = toast « Lecture impossible »; offline: a list already shown stays readable with `Alerte` « Connexion perdue — la liste peut être périmée » above it and « Réessayer »; with no list shown, the list-failure alert; extreme content: names and sources are truncated on one line with the full text in the `title`, durations over an hour read « 1 h 12 ».
*E-32 states*: loading = `Spinner` in the two `Panneau` frames; a read that fails (not a missing key) = `Alerte` danger « Impossible de charger ce son » + « Réessayer »; a sound with no description shows the field empty with its placeholder; the saves are at once and a failure keeps the typed text in the field with a toast « Enregistrement impossible » (see « E-32 states added »); an unknown key or a sound removed meanwhile = the page « Son introuvable » with a link back to E-31 (the same page for a player on a « GM only » sound, byte for byte, and for an account with no role in the universe); « Retirer de la bibliothèque » opens a `Dialog` « Retirer <nom> de la bibliothèque de cet univers ? » (the sentence « Le son reste dans la bibliothèque globale. » comes with `-globale`, which delivers that library; the list of sections that carry it comes with `-sections`), confirm « Retirer », failure kept in the dialog; after the removal: back to E-31, toast « Son retiré de la bibliothèque ».
*Roles*: player: E-31 without « Ajouter un son » and without the deposit zone (hidden, not greyed), E-32 with no field, no switch, no « Retirer » (hidden; shown as text: name, type, description; not shown: « Clé », « Privé », « Remplacer le fichier », « Ouvert aux joueurs »; the Notes without their GM blocks come with `-classement`; every missing control is hidden, never refused or greyed), « Écouter » kept; a GM of the universe on a sound of the system: the library part read-only (no control), the common part editable (`-systeme` delivers these sounds); the GM of the system acts on `/systemes/:sid/sons` as a GM of a universe does on his own (`-systeme`); an instance admin with no role in the universe: « Univers introuvable » like any account with no role; GM in player mode: same as a player; a GM of another universe or an account with no role: « Son introuvable » / « Univers introuvable », as for an unknown key.
*E-34*: a file that cannot be read, or a sound that turned « GM only » or was removed while it plays, is dropped from the bar with a toast « <nom> n'est plus disponible »; before the first byte the entry shows `Spinner`; a network cut stops the entry with « Lecture interrompue » and the button « Réessayer »; ten sounds at once scroll inside the bar, names truncated; at 390 px the bar is one line (count and « Tout couper »), the entries open in a panel above it, the volumes stay in « Volumes ». The general and per-type volumes are in the bar (collapsible « Volumes »); E-35's body does not carry them in this slice.
*E-5 « Limites »*: the panel « Limites » written above (« Taille maximale d'un fond de carte », its states, refusals and messages) stays the one text of the screen, with two changes: the label reads « Taille maximale d'un fichier (Mo) » and the note reads « S'applique aux prochains envois de sons, de fichiers et de fonds de carte ; les fichiers déjà posés restent. » (the key is `fichiers_max_mo`; 1 to 500, 75 by default, « Entre 1 et 500 Mo. », a failed save = « L'action n'a pas abouti. Réessayez. » under the field).
*Mockups*: `e31-bibliotheque-sons.html` shows more than the slice delivers (tags, « non écouté », « du système », Notes, « Utilisé dans », « Clé », E-33 frames, the 390 px frame): only what this section names is the slice; the rest is `-classement`, `-systeme`, `-sections`, `-globale`. The « Fichier trop lourd » alert is danger (the mockup's amber is the duplicate's); the mockup's « Type » and « Tags » buttons are the type chips and the tags menu of the text, shows « Fermer » where the first draft had another button; the deposit and its danger alerts have no frame in the mockup, the text above is the reference. The format of the slice is desktop; E-31 and E-34 stay usable at 390 px (players listen from a phone), the deposit is not offered there.

**Slice `kanevas-sons-classement` — details (mandate decisions).**
*E-32, common part* (a `Panneau`, editable by any GM who sees the sound, rule 2; read as text by a player): name, **Clé** (changed here; the old one keeps resolving; a key taken = `Alerte` « Cette clé est déjà prise »), type (`Menu`), **generic tags** (below), description (Markdown, plain `Champ` multiline), source, author, licence, address, origin reference, « Boucle sans coupure » (`Interrupteur`), « Écouté » and « Privé » (`Interrupteur`), « Remplacer le fichier ». Each field saves when it loses focus (switches and the type at once), sending the `version` read; success is silent (the field keeps its value), a failure keeps the typed text with the toast « Enregistrement impossible »; a stale `version` (`son_modifie`) shows an `Alerte` avertissement « Ce son a été modifié ailleurs » with « Recharger » (re-reads the sound; the typed text stays as a draft, see « E-32 states added »), never an overwrite. « Privé » carries the note « Caché aux MJ des bibliothèques qui ne tiennent pas ce son. ».
*Generic tags*: one group per category (`GET /api/sons/tags` order), each value a toggle `PuceFiltre`; several values of one category may be on; a category with no value on shows nothing more. A category the admin removed or renamed shows at the next read (nothing is cached across pages). Players read the values on as `Pastille`s, no toggles.
*E-32, library part* (a `Panneau`, only for the GMs of that library): « Ouvert aux joueurs » (from `-bibliotheque`), **own tags** (free text, `Champ` that adds on Enter or comma, each tag a `Pastille` with a remove cross; 1 to 40 characters, duplicates ignored, a refused tag keeps the field open with « 40 caractères au plus. »), **Notes** (Markdown with `:::mj` blocks; a `Champ` multiline saved on blur, with the rendered text under it by `rendreMarkdown`; 100 000 characters, the section ceiling). The own tags and Notes of a library are read only there (rule of B-122): a sound opened from another library never shows them. For a sound of the attached system opened by a GM of the universe, they are shown read-only (as in `-bibliotheque`).
*Player on E-32*: the common part and the part of the library he reads as text (name, type, tags, description, source, author, licence, address, origin reference, « Boucle sans coupure »), the **Notes without their GM blocks** (`notes_public`, never the source), « Écouter »; not shown: « Clé », « Privé », « Écouté », « Remplacer le fichier » and the GM filters (« Non écouté », the own-tags menu); the own tags of the library he reads are shown as read-only `Pastille`s. Notes made only of GM blocks: the « Notes » zone is absent for him, never an empty one. This replaces the sentence of `-bibliotheque` « not shown: Notes » now that Notes exist.
*« Remplacer le fichier »*: a native file choice; the file goes up with the `version`; on success the sound reads as before with the new file's measures (« Mesure en cours » where they exist), « Écouté » back to off and a toast « Fichier remplacé »; the same bytes give the toast « Même fichier : rien n'a changé »; over the limit, `Alerte` danger « Fichier trop lourd (limite X Mo) »; not audio, `Alerte` danger « Ce fichier n'est pas un son reconnu (mp3, ogg, flac, wav, m4a). »; network cut, `Alerte` danger « Envoi interrompu » with « Réessayer » and « Fermer » (as the deposit). A progress bar with the percentage above 5 Mo, the field disabled meanwhile. The sound keeps playing the former file until the new one is stored.
*E-31, search and filters* (above the list, after « Chercher un son » and the type chips): the **tags** `Menu` with `groupe` (one group per category, a value toggles; a group shows « sans étiquette » as its first item, which keeps the sounds with no value of that category), **own tags** `Menu` (the library's tags, GM only), « Source » (`Champ` text, the whole value, case ignored), « Boucle sans coupure » and « Non écouté » (`PuceFiltre`, GM only for « Non écouté »), « Depuis » (a date `Champ`). Free text searches name, description, Notes and author (a player: Notes without GM blocks only). Values of one category add up (or), categories cumulate (and); the type chips add up (or) among themselves. Active filters are chips above the list with « Effacer les filtres »; they live in the address (`?q=…&type=…&tags=…`) so that a refresh or a copied link keeps them. Every filter narrows the list and the count « N sons » beside the title. The list is always sorted by name (also when text is typed) and shown whole: no relevance order, no pagination.
*E-31, marks*: a sound **non écouté** carries the accent `Pastille` « non écouté » (GM only; a player never sees it); a sound of own tags shows at most three, then « +N ».
*Design-system verdict* (guardian, `kanevas-sons-classement`): 11 elements existing (`Menu` with `groupe`, `PuceFiltre`, `Champ` `type="date"`, `Interrupteur`, `Alerte` with `action`, `Markdown`, `LigneFichier`, Sound row), 1 new: the own-tags field is the **Pill field** (`ui/champ-pastilles.tsx`, spec in `docs/charte.md`), an extraction of the sheet's private `ChampPastilles`, not a second component; no new token. Own tags of a sound have no cap beyond the 40 characters of a tag. Inventory to update with the code: `ui/champ-pastilles.tsx`, `ui/markdown.tsx` and `ui/markdown.css` (under « Section block »). `.sdlc.yaml` has no `design_system` key: noted, not ours.
*Words and corrections (UX review 1).* The user's word is **étiquette** everywhere (menu « Étiquettes », group « Étiquettes génériques », field « Étiquettes de cette bibliothèque » for the own ones, E-5 « Étiquettes de sons »); `tags` stays the route and code word. The mockup's « Tags » labels are stand-ins for these words. The mockup shows « Source · licence » on one line and « Écouté · Privé » as text: the document prevails for the fields (author, address, origin reference, « Boucle sans coupure », Notes rendered, the stale-version alert) and for the filter bars of E-31 (Source, « Depuis », « Boucle sans coupure », « Non écouté », active chips, « Effacer les filtres »), which the mockup does not draw. Saving: « Ouvert aux joueurs » keeps its toast of `-bibliotheque`; the fields below it save on blur and say nothing on success (a switch of the common part saves at once, silently); the two behaviours are told apart by the control (switch of the library part: toast; every other: silent).
*E-32 states added.* The categories read (`GET /api/sons/tags`): loading, the group is a `ChargementListe` line; failure, the page loads without the generic-tags group and shows « Étiquettes indisponibles » with « Réessayer »; zero category, the group and the E-31 menu's category groups are absent (the own-tags group stays). A refused save keeps the typed text in the field (it is not lost) with the toast « Enregistrement impossible »; « Recharger » after `son_modifie` keeps the typed text in the field as a draft shown under the re-read value, to copy or to save again; Notes over 100 000 characters: the field turns invalid with « Notes : 100 000 caractères au plus », nothing is sent. Key empty or malformed (`invalide`): the field turns invalid with « Clé : lettres, chiffres et tirets seulement. » and keeps the old key. « Remplacer le fichier » with a stale `version` shows the same « Ce son a été modifié ailleurs » alert; a sound removed or made « Privé » during the upload ends in « Son introuvable » (the GM's own libraries stay readable). Offline: any save fails like « Enregistrement impossible », the upload like « Envoi interrompu ».
*E-31 states added.* The empty-result line names the active filters in the user's words (« Aucun résultat pour « combat » + type Fond + étiquette Émotion : joyeux + non écouté »). A link carrying a GM-only filter (« Non écouté », own tags) opened by a player: the filter is ignored, the chip is not shown, the list is the player's. A value of a category the admin removed since: the chip shows with the value struck out and « Retirer ce filtre »; it matches nothing. « Depuis » is the date the sound was **deposited** (`sons.depose_le`, the date of the sound, not of its entry in a library); an invalid or future date is refused in the field (« Date invalide »). A row shows at most two generic tags then « +N »; at most eight active chips are shown, then « +N filtres » (the list still obeys them all); a menu of more than 12 values scrolls. A GM in player mode sees what a player sees. A sound seen through a library that is not the one he writes (via `-globale`) shows no own tags, no Notes.
*Mockups*: for the layout of these blocks (not their wording or fields) the mockup `e31-bibliotheque-sons.html` is the reference (common part, library part, « Écouté · Privé », « Fichier … Remplacer le fichier »); the duration and loudness filters are `-mesures`.

**Mockups** (`docs/maquettes/e31-table-lecteur.html`: E-34 + E-35; `e31-bibliotheque-sons.html`: E-31 + E-32) — E-34 + E-35 (the table with the bar, the structuring screen)
and E-31 + E-32. E-36 has its own mockup (`docs/maquettes/e36-sons-de-section.html`); E-37 and E-38 follow the sheet and the administration conventions already in the charter.

### E-31 and E-32 on a system — detail (`kanevas-sons-systeme`, 2026-11-28)

Mockup: `docs/maquettes/e15-sons-du-systeme.html` (dark, light, 390 px). No new screen: E-31 and E-32 are the same components, mounted in two more places.

- **The entry « Sons » of the system's sidebar** (decision of Monsieur, 2026-12-01; `/systemes/:sid/sons`, in the fixed top group of the bar, AD-espace-systeme-4, no tab) is shown to a **GM of the system** only, and to the instance admin who is also one. A reader of an attached universe who is not a GM of the system (a player, or a GM of the universe), and the admin who is not, get no entry: they read the system's sounds in their universe's E-31, never here. `/systemes/:sid/sons`, `/systemes/:sid/sons/:cle` for them are « Page introuvable. » byte for byte like an unknown address. No tab « Sons » ever reaches `main`: this slice is built after the bar of `kanevas-espace-systeme` (feature `kanevas-espace-systeme-barre`) is in `main` and lays the entry directly, so there is no `?onglet=sons` to redirect (it is an unknown parameter of E-15, ignored). The page holds E-31 as it is in a universe (search, the filters of B-127, « Ajouter un son », the play button of each row, the states of E-31) with **no mark « Système »** (everything in it is the system's), under the system's sidebar with « Sons » current. A row opens E-32 at `/systemes/:sid/sons/:cle`, where the library part (« Ouvert aux joueurs », the system's own tags, Notes, « Importer dans… », « Retirer du système ») is the system's and editable by its GM, as the universe's is in a universe.
- **E-31 of a universe** lists its own library and its attached system's, in one list: a row of the system's carries the pill **« Système »** (the earlier mockup's « du système » is superseded) and, for a sound closed to players, **« MJ seul »** beside it, shown to the universe's GM only. A player's list holds the system's sounds opened to the players and no pill « MJ seul »; he never learns that others exist. The filters of B-127 apply to the whole list; no filter by origin is added (out of scope). A universe with no system, or whose system holds no sound, shows its own library only, with no mention of the system.
- **E-32 of a system's sound opened from a universe by its GM**: the common part (name, key, type, tags, description, source and licence, « Écouté », « Privé », « Remplacer le fichier ») is editable as everywhere (rule 2, AD-sons-1's exception); the **library part** — « Ouvert aux joueurs », the system's own tags, Notes, « Importer dans… », « Retirer du système » — is drawn **read-only: values as text, no field, no button, no disabled control**, under the heading « Partie du système », the line « Seuls les MJ du système la modifient. » **before** the values, and « Ouvert aux joueurs » read « Oui » or « Non (MJ seul) » (Notes of a GM block are shown to him, as a GM's). The player's E-32 of the same sound is the usual read-only one, without the Notes of GM blocks. « Utilisé dans » lists the sections the reader reads, of his universe and, for the system's GM, of the system's space.
- **Refusals**: a request of a GM of a universe that carries the library part of such a sound (API, MCP) is refused whole with `bibliotheque_systeme`; the screen never sends it. A GM of the universe who reads the sound while its system's GM has just closed it to players sees the new state at the next load, no live update. A sound removed from the system's library leaves the universe's list at the next load; its entries in the universe's sections become missing sounds under their name for the GM (rule 4), nothing for a player.
- **Section of a system's space (E-36 on an element of the system, `/systemes/:sid/fiches/:fid`)**: the block « Sons » is the one of E-36. Its choice list offers **one group only, the system's library** (no universe, no global group). A global sound is not offered: the GM imports it first into the system's library (E-33 « Importer dans… », the system being a library he writes), then places it. A section of a system's space refuses any other sound with `section_systeme` (`invalide`, `champ: son`); the screen cannot offer one, so the refusal is for a script. A GM of the universe who is not a GM of the system reads the system's elements, and the entries of their sections, read-only: no « Modifier », no « Retirer », no « Ajouter », the play buttons stay.
- **E-33 « Importer dans… »** lists, besides the universes the account writes, **the systems it is a GM of**; choosing one imports into that system's library. A GM of a universe only does not see the system in that list.
- **Roles × actions added by this slice**: system's GM — the sidebar entry « Sons », E-31/E-32 of the system (both parts), E-36 on the system's elements; universe GM — system's sounds in E-31 (all, « MJ seul » ones marked), E-32 with the common part editable and the library part read-only, placing a system's sound in his sections; player — the system's sounds opened to him in E-31, E-32 read-only; admin who is neither — nothing of the system's library outside the universes he belongs to.
- **Roles × screens** (one line per screen; « hidden » = not in the DOM, « text » = values drawn as text): *Sidebar entry « Sons » of a system* — GM of the system: shown (fixed top group); a GM of the system in Player mode of an attached universe: the entry and `/systemes/:sid/sons` stay (Player mode is a state of the universe's pages, AD-sons-9: the system's door decides by role alone); universe GM who is not, member, player, admin who is not a GM: hidden, address « Page introuvable. ». *E-31 of a universe* — GM: system's sounds with « Système » and « MJ seul »; player: only the sounds opened to him, « Système » yes, no « MJ seul »; GM in Player mode: what a player sees (no « MJ seul »); a GM of the system with no role in an attached universe has no E-31 there (nothing to show). *E-32 of a system's sound* — GM of the system: both parts editable; GM of the universe: common part editable, library part as text; GM of the universe in Player mode: the player's read-only E-32, the common part too (what a player sees, no « MJ seul » sound); player: usual read-only E-32; at the direct address `/univers/:id/sons/:cle` a sound closed to players, or removed, answers a player « Page introuvable. » like an unknown key. *E-36 of a system's space* — GM of the system: edits; GM of a universe only: read-only; player or member: the system's elements are not readable to them, so no E-36 (« Page introuvable. »). *E-33 « Importer dans… »* — GM of the system: the system is in the list; GM of a universe only: not in the list; player: no E-33. *Member of an attached universe who is neither GM nor player* (no read of the library of his universe): no E-31, E-32 or E-36 of the system, « Page introuvable. » like an unknown address; the same for the admin who has no role in it.
- **States, completed** — *Loading* (E-31 of a system, E-31 of a universe, E-32): the page's own words, « Chargement… » (`role="status"`) in place of the list, the rows already shown kept on a refresh. *Error*: a list that fails to load (E-31 of a system, E-31 of a universe mixing the system's sounds) shows « Impossible de charger les sons. » with « Réessayer », the rows already shown kept; E-32 that fails to load shows « Impossible de charger le son. » with « Réessayer »; a failed deposit on the system's E-31 shows the E-31 words (« Fichier trop lourd (limite X Mo) », same limit) and keeps the form; a failed save of the common part by a universe's GM keeps what was typed and shows « Enregistrement impossible. » with « Réessayer ». *Offline*: the list stays, the common banner of E-9 shows (« Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. ») and every write control that exists is disabled (« Partie du système » has none to disable; it stays as text). *Extreme content*: a long name or Notes wrap, never truncate the text of « Partie du système »; a system with many sounds pages as E-31 does; at 390 px a row stacks its pills under the name, and the title of E-32 wraps onto several lines (the pills and « Écouter » go under it) instead of being cut with « … ». *The system's GM's own E-32*: the library part is editable under the heading « Partie de la bibliothèque »; « Retirer du système » opens a dialog titled « Retirer ce son du système ? » that lists first the sections of the **system's space** that carry the sound (« Ces sections le perdront : » then one line per section, a link), or, when none does, « Aucune section de l'espace du système ne l'utilise. »; its buttons are « Retirer » and « Annuler ». The number of sections of universes it cannot read is **never** told (their entries turn into missing sounds there, rule 4). A failed removal keeps the dialog open with « L'action n'a pas abouti. Réessayez. » and the sound unchanged; a failed save of the library part keeps what was typed and shows « Enregistrement impossible. » with « Réessayer » (as the common part).
- **Mockup**: `e15-sons-du-systeme.html` illustrates E-31 of a system, E-31 and E-32 of a universe's GM; its first frame draws a **tab row** (« Sons » after the others), **superseded** by the sidebar entry of the decision of 2026-12-01: the page content (title, search, filters, rows, no « Système » pill) stands, the tab row does not. It does not draw E-32 of the system's GM, the read-only E-36, nor « Page introuvable. », which the text above defines. Its « Utilisé dans » inside « Partie du système », its « MJ seul » on a row of the system's page, its labels « Partie commune (modifiable par tout MJ qui voit le son) » and « Tags du système » (the text's words prevail: « Partie du système », « Partie de la bibliothèque », the system's own tags), , the absence of the sidebar and the « Ce son n'est plus disponible. » drawn as a pill (it is an `Alerte`) are not normative (the text prevails: « MJ seul » is a mark of a universe's list only; « Utilisé dans » is a line of its own).
- **E-36 of a system's space — empty choice list**: when the system's library holds no sound, the list says « Aucun son dans la bibliothèque du système. » and the help line stays; the mockup's two headings « Ajouter un son » and « Bibliothèque du système » are not normative (the text prevails: the block is titled « Sons », its one group « Bibliothèque du système »).
- **E-36 texts of a system's space**: loading « Chargement… » in the choice list, a failed load « Impossible de charger les sons. » with « Réessayer »; the help line « Un son de la bibliothèque globale s'importe d'abord dans le système (E-33, « Importer dans… »). », the choice button « Choisir <name> », and the missing-sound link « Retour à la liste ».
- **States** (first cases): the page with no sound « Aucun son dans ce système — Ajouter un son »; loading as above; a sound that left the system's library while an E-32 of it is open answers « Ce son n'est plus disponible. » with a link back to the list; no permission (the GM role of the system removed during the visit) → « Page introuvable. » at the next request.

- **Components (design-system keeper's verdict, `kanevas-sons-systeme`, reduced to 10 elements by the removal of `Onglets` on 2026-12-02, 0 new, no token)**: there is no tab any more (the system's sidebar of `kanevas-espace-systeme` carries « Sons », an entry of `ITEMS_SYSTEME` in `items.ts`, role GM of the system, which that slice's bar already draws), so `Onglets` is no longer used here and this slice does not touch E-15's tablist: the verdict stands for the 10 remaining elements, 0 new, no token. The mark « Système » is a `Pastille` of sense `accent` with icon and word, « MJ seul » a `Pastille` of sense `mj` with the `Lock` icon (the same role as the audience badge), the type a `Pastille` `neutre`; the mockup's outlined pills are not reproduced. « Partie du système » in E-32 is a `Panneau` with label/value rows in text (the player's E-32 rendering, not a second one), never a disabled `Champ` or `Bouton`; the empty page is an `EtatVide`, « Ce son n'est plus disponible. » an `Alerte`, the absent address `PageIntrouvable` (`retour='systemes'`); the play button is a Lucide `BoutonIcone`, not the mockup's glyphs. Colours only through `frontend/src/ui/tokens.css`.


### E-36 Section sounds — detail (`kanevas-sons-sections`, 2026-11-28)

Mockup: `docs/maquettes/e36-sons-de-section.html` (looked at in capture, dark, light, 390 px). The block « Sons » sits in each section of E-9, **after the text and the attached files**; it is the same block in a scenario's scene (a scenario has one section per scene) and in any sheet.

- **An entry** (a row): play button (B-138: its own, outside the table, with the rule of the type or of the entry's mode), the sound's name — or the entry's label when it has one —, a line « mode · boucle · gain · consigne » that shows only what is set, the pill « MJ seul » for a GM when the sound is closed to players. GM only: ↑ ↓ (order), « Modifier », « Retirer ». Order changes and edits are one save of the whole list (`poserSonsDeSection`, no history line): the row is replaced in the list, then the list is sent.
- **« Ajouter un son »** (GM) opens a form in the block: a search field and the choice list in three groups — the universe's library, the system's library (pill « Système », « GM only » sounds shown to the universe's GM and marked), the global library (the line says « sera importé dans l'univers, MJ seul »); every row has its play button and « Choisir ». Under the list: label, mode (« Selon le type du son », fond, musique, bruitage), gain in dB (−24 to +12, 0 by default), loop (« Selon le mode », oui, non), instruction (500 characters). Choosing then « Ajouter » saves the list; a global sound is imported in that same save (rule 9 of the sounds list in `docs/donnees.md`).
- **« Ajouter un son manquant »** (GM): name, description and « où le trouver » (a free line); the entry plays nothing, shows the pill « Son manquant », and carries « Placer le son », which opens the choice list and replaces the entry by the chosen sound, keeping label, mode, gain, loop, instruction and position.
- **A removed or purged sound** shows, to the GM only, « Son retiré de la bibliothèque : <nom> » on a missing entry (the name read at once from the row, kept by the purge); to a player nothing.
- **Player**: only the entries whose section and sound he reads, each with its play button, no control; no entry readable → no block. Player mode (the GM seeing as a player) shows exactly that.
- **Empty list** (GM): « Aucun son sur cette section. » and the two add buttons; the block is not shown to players.
- **The play button of `son:cle:K`** in a text: a button « ▶ <name> » in the line; for a reader who does not read the sound, what a hidden file link shows (AD-100). It plays with the rule of the sound's type.
- **E-32, « Utilisé dans »**: sheet and section title of each section the reader reads, 50 per page and « Voir la suite »; never a count of the others. A GM's removal of a placed sound first shows these sections (E-32 dialog « Retirer … ? ») and warns that they will keep a missing sound; without that sight the API answers `son_utilise`.
- **Section of a system's space** (E-15): the same block, the choice list offering the system's library only; the global library's sounds are imported into the system's library and need a GM of the system (`section_systeme`) — delivered by `kanevas-sons-systeme`.
- **Text of the missing entry** (fixed): pill « Son manquant », then « Description : <text> » and « À trouver : <text> » (each only when filled); « Modifier » is on every entry of the GM, the missing and the removed ones included (name, description, « où le trouver » for a missing entry; the options for a placed one). The removed-sound entry carries the single pill « Son retiré de la bibliothèque : <nom> » in place of « Son manquant ». The title of a scene carries no count of sounds (the « Sons · 3 » pill of the first mockup is removed: a count would tell a player how many entries he does not read).
- **Playing state of an entry**: the button is ▶ (Lucide `play`) and becomes ■ (`square`, `aria-pressed`) while the entry plays, as in the table; a file the browser cannot read leaves the entry silent with « Le son n'est pas lisible. » under the row; a browser audio block shows « Cliquer pour activer le son » as in E-34.
- **Order and bounds**: ↑ is absent on the first entry and ↓ on the last; at most 50 entries per section (error « Cette section a déjà 50 sons. »); a long name or label is cut on one line with the full text in the title attribute, the instruction (500 characters) wraps under the row.
- **Choice list**: while it opens, « Chargement… » under the search field; a group with no row is not shown; no result at all → « Aucun son ne correspond. » with the search kept; an empty universe library and system alone is a normal list of the other groups. The row of a global sound being imported is disabled until the save answers.
- **Offline or server error**: a save that fails (network or server) keeps the form as typed and shows « Impossible d'enregistrer la liste. Réessayez. » next to the buttons, which are disabled while the save runs; the list on screen is the last saved one. An import of a global sound that fails shows « Le son global n'a pas pu être importé. » and saves nothing. Gain outside −24 to +12 or an instruction over 500 characters is refused in the form, under the field, before any save (« Le gain va de −24 à +12 dB. », « 500 caractères au plus. »).
- **The key K to write in the text** is read on the sound's sheet (E-32, « Clé »); E-36 does not copy it (a copy button is out of scope, see the epic's out-of-scope list). A `son:cle:K` the reader does not read, or whose key matches no sound, shows nothing as a button: the text stays as written (the key inside it, as for an unknown link), never an error.
- **E-32, « Utilisé dans » states**: a sound placed nowhere, or only in sections the reader does not read, shows no « Utilisé dans » block (no empty heading, no count); each row is a link to the section (`LigneFicheLiee`); « Voir la suite » shows « Chargement… » then the next rows, or « Impossible de charger la suite. » with a retry.
- **Refusals for the GM**: the choice or « Placer le son » on a global sound whose import is refused shows the refusal's words in the form and changes nothing; a system sound's library part in E-32 is read-only, as said above.
- **Removal from the section** (« Retirer ») is a gesture of the list, not of the library: it asks nothing and saves at once (the sound stays in its library; « Annuler » is the next « Ajouter »). Only the removal of a sound from the library (E-32) asks a confirmation.
- Errors: a list that cannot be saved (« Le son n'est plus disponible. », the choice list reloaded) when a sound left between the choice and the save. A list save carries no section version: the last write wins, and the section's text conflict of E-9 does not apply to it.

**Slice `kanevas-sons-globale` — details (mandate decisions).**
*E-33 Global sound library* `/sons` (one file `frontend/src/ecrans/sons-globale.tsx`; outside any universe, so the sidebar of a universe is not shown, the bar of « Mes univers » is). *Entry* (decision of Monsieur, 2026-12-01: the account menu is not its place): « Sonothèque » is an entry of the home bar (Kanevas, Mes univers, Systèmes de jeu, Sonothèque, Administration) and, inside a universe, of the instance block of the universe menu (E-42, line `sonotheque`); the library of one universe is the « Sons » line of that menu. It is shown only to an account that is a GM of at least one universe or system (`GET /api/moi` carries `mjQuelquePart`, a boolean computed from `membres`); for anyone else the entry is absent and the address answers « Page introuvable. » (the screen is not registered for them, the route answers `callNotFound`). Player mode does not apply to it: the global library is not inside a universe. *Page*: title « Sonothèque », a one-line note « Les sons de tous les univers et systèmes. Un son privé ne se montre qu'aux MJ des bibliothèques qui le tiennent. », « Chercher un son » (`Champ`, name, description, author, reference; **never the Notes**, which are a library's own), type chips (`PuceFiltre`), the generic-tags `Menu` with `groupe` and « sans étiquette » (the same as E-31, **no own-tags menu, no « Non écouté », no « Source », no « Depuis »**: they are not the global library's), active chips, « Effacer les filtres », filters kept in the address. The list is paginated by 50 with « Afficher la suite » (a `Bouton` ghost; the filters keep applying). *A row* (the Sound row of E-31, same component): ▶/■ at once, name, type `Pastille`, at most two generic tags then « +N », « Privé » `Pastille` neutral with an icon when the sound is private, and, for each universe or system the account **writes** that already holds the sound, the `Pastille` « Déjà dans <nom> » (at most two, then « +N »); the libraries the account does not write are never named nor counted. The button « Importer dans… » ends the row. The **name** is the link to E-32 at `/sons/:cle` (the whole row is not clickable, as the row's spec says; Tab reaches ▶/■ first, then the link). The `Pastille`s of a row are the type, then « Privé », « Déjà dans… » and « +N » (neutral tints, never amber); under 760 px the « Déjà dans » ones fold into « +N ».
*« Importer dans… »*: a `Fenetre` « Importer <nom> » with a choice of the libraries the account writes — the universes he is a GM of (system libraries come with `-systeme`), each a `LigneChoix` (radio line; the one of `ecrans/fiche/ligne-choix.tsx`, moved to `ui/` and entered in the charter's inventory because a second screen now imports it); a library that already holds the sound is shown « Déjà dans cette bibliothèque » and disabled; a switch « Ouvert aux joueurs » off by default (« MJ seul », as a deposit); « Importer » (primary) and « Annuler ». Success: the dialog closes, the toast « <nom> importé dans <univers> » carries the action « Ouvrir » (E-32 of the universe), the row's `Pastille` « Déjà dans… » appears; the sound is the same one, no copy, the file is not read again. A GM with no universe to write (a system's GM only): the dialog says « Aucune bibliothèque d'univers où importer. » (the system's library comes with `-systeme`). Failure: `Alerte` danger « Importation impossible » in the dialog, the choice kept, « Réessayer ». A sound that turned private or was removed meanwhile (the answer is the `introuvable` of an unknown key): the dialog shows « Ce son n'est plus disponible. » and closes on « Fermer », the row leaves the list at the next read.
*E-32 from E-33* (`/sons/:cle`; the same component as `/univers/:id/sons/:cle`, told by its address): the common part is editable (name, key, type, generic tags, description, source, author, licence, address, origin reference, « Boucle sans coupure », « Écouté », « Remplacer le fichier »), with the stale-version, key-taken and replacement states of `-classement`; **« Privé » is shown as a switch only to a GM of a library that holds the sound, as text (« Privé » / « Public ») to the others** (B-129); the library part (« Ouvert aux joueurs », own tags, Notes, retirer) is replaced by one `Panneau` « Bibliothèques » with the button « Importer dans… » (the dialog above) and, for each library the account writes that holds the sound, a line « Dans <nom> » linking to that library's E-32. « Utilisé dans » is not shown (a section list is a universe's). The own tags and Notes of any library are never shown here. A sound that is private and not held by the account's libraries, or unknown, or removed from the last library **and** private: « Son introuvable » with a link to E-33, the page being the same, byte for byte, for every one of these cases. A player (an account with no GM role anywhere) at `/sons` or `/sons/:cle`: « Page introuvable. » (the route's 404 of an unregistered path, not « Son introuvable »).
*Hearing before importing*: ▶ plays `GET /api/sons/:cle/fichier` by the bar of E-34, with the same rules as in a library (a fade, one music at a time); a sound that turns private while it plays, or a 404, is dropped from the bar with « <nom> n'est plus disponible » (`-bibliotheque`). The bar's entries carry no library: a sound heard from E-33 is heard as it is, at the gain of its type.
*Sound with no library* (B-131): a public sound held by nobody stays in the list, with no « Déjà dans » mark, and imports as any other; a **private** sound held by nobody is seen by nobody (no GM holds it) until the purge, which is E-38's.
*States of E-33*: loading = `ChargementListe`, a refresh keeps the previous list; failure = `Alerte` danger « Impossible de charger les sons » + « Réessayer »; empty library (no sound anywhere visible) = « Aucun son dans la bibliothèque globale. Les sons y entrent par une bibliothèque d'univers ou de système. » (no deposit here: there is no « Ajouter un son » on this screen, and no drop zone); no result = the line naming the active filters (the wording of E-31) and « Effacer les filtres »; offline with a list already shown: the `Alerte` « Connexion perdue — la liste peut être périmée »; a value of a category the admin removed: the chip struck out and « Retirer ce filtre », as E-31. At 390 px the list is one column, « Importer dans… » stays on each row, the filters fold into one « Filtres » button (as E-31).
*Components* (guardian, `kanevas-sons-globale`: 12 elements, 11 existing, 1 existing with a spec gap fixed above, 0 new, no token): the entry is a link of the same kind as « Mes univers » and « Systèmes de jeu » (fixed in `Barre.tsx` and in the universe selector menu, never in the account `Menu`), shown by `mjQuelquePart`; search `Champ`; chips `PuceFiltre`; tags `Menu` with `groupe`; ghost `Bouton`s; the dialog is a `Fenetre` (not `BoiteDialogue`, which is a destructive confirmation) with `Interrupteur`, `Alerte` danger and `Bouton`s; the success `Toast` with an action; states `ChargementListe`, `Alerte`, `EtatVide`, `PageIntrouvable`; « Bibliothèques » is a `Panneau` with its `Bouton` in `actions` and plain link lines. Not `ListeChoix` (its 48 px thumbnail is mandatory). The sound row and the bar are `-bibliotheque`'s.
*Roles × screens*: 

| Role | E-33 list `/sons` | E-32 `/sons/:cle` | « Importer dans… » dialog |
|---|---|---|---|
| GM who holds the sound | entry, « Déjà dans <nom> » | common part editable, « Privé » switch, « Dans <nom> » lines | universes he is a GM of |
| GM who sees it without holding it | entry, no mark | common part editable, « Privé » as text | the same list as the first row |
| system's GM only | entry | same | « Aucune bibliothèque d'univers où importer. » |
| player, or admin who is a GM nowhere | no entry (hidden: `/sons` answers « Page introuvable. ») | « Page introuvable. » | none |

In words (E-33, `/sons`, `/sons/:cle`, dialog): a GM who holds the sound: list, entry, « Privé » switch, « Dans <nom> » lines, import; a GM who sees the sound without holding it (public, or a universe's GM of a system sound): same screens, « Privé » as text; a system's GM only: same, the dialog says « Aucune bibliothèque d'univers où importer. »; a player (no GM role anywhere) and an administrator who is a GM nowhere: no entry, « Page introuvable. » (hidden, the administrator has no extra right here: his view of private sounds is E-38's). **Player mode** does not apply here: it is a state of the frame of a universe's screens, put back to « MJ » on leaving them, so outside any universe no universe is in player mode; the browser and the routes decide by the role alone, and every universe the account is a GM of is one he writes (« Déjà dans <nom> », « Dans <nom> », the « Privé » switch and the dialog's list follow the role only). Failures read from `-classement` are restated for E-32 here: a stale version = `Alerte` « Ce son a changé depuis votre lecture » with « Recharger » (nothing lost: the fields typed are kept beside it); a key taken = the `Champ` « Cette clé est déjà prise »; a file refused when replacing = `Alerte` danger « Fichier refusé : trop lourd » or « Format non reconnu »; a failed « Privé » switch goes back to its place with an `Alerte` « Changement impossible » (a refused one, `prive_reserve`, says « Réservé aux MJ d'une bibliothèque qui tient ce son »).
*More states*: E-32 from E-33 loading = `ChargementListe`-style skeleton of the panel, read failure = `Alerte` danger « Impossible de charger ce son » + « Réessayer », offline = « Connexion perdue » and the fields read-only. E-33 offline at first load = the failure `Alerte` above (no list to keep). The dialog: its list of universes loading = `ChargementListe`, failing = `Alerte` danger « Impossible de charger vos univers » + « Réessayer », offline = the import button disabled with « Connexion perdue »; a very long universe name is cut with an ellipsis (full name as title), and more than ten universes scroll inside the dialog. Extreme content of a row: the name (the row's link) is cut at one line with an ellipsis and its full text as title; the pastilles wrap onto a second line rather than push « Importer dans… » out; a list of hundreds of sounds is the 50-by-50 pagination.
*Mockups*: `e31-bibliotheque-sons.html` draws E-33 (note, type chips, « Étiquettes » menu, « Privé » and « Déjà dans <nom> » pastilles, ghost « Importer dans… », « Afficher la suite »), the « Importer … » dialog (rows, « Déjà dans cette bibliothèque », switch, failure, success toast), E-32 from E-33 (editable common part, « Bibliothèques » panel with linked lines) and E-33 at 390 px. The word shown is « Étiquettes » everywhere (« tags » is the code's).

## `kanevas-systemes-jeu-surcharge` — customise, go back, and the confirmations of a disappearing original (2026-11-22)

It adds to the screens `-elements` laid out (E-9 of the element opened from a universe, E-9 and E-15 of the system's space, E-14), in components of its own: `MarquePersonnalise`, `BoutonPersonnaliser` and `FenetreRevenir` (`actions-surcharge.tsx`: the button and the return window) and `FenetreCopies` (the count of copies in a confirmation).

**E-9 — an element opened from a universe (GM outside player mode).** Under the read-only reminder « Élément de <système> — lecture seule » (a line of the page in the muted style, **not** a full-width `Bandeau`), the button « Personnaliser pour cet univers » (primary `Bouton`, in the header's action row, beside the link « Voir l'élément du système » that `-elements` already carries). Pressing it: the button is inactive and says « Création… » until the copy exists, then the screen shows **the copy** (same address as the universe's sheets, `/univers/:u/<type>/<cle>`), the reminder line is gone and the toast « Fiche personnalisée pour cet univers » appears. Failure: « L'action n'a pas abouti. Réessayez. » under the button as an inline error (`role="alert"`), nothing created. Element deleted meanwhile: « Cet élément n'existe plus. » then back to the list. A reader who is not a GM of the universe, or a GM in player mode, has **no** button (hidden, never greyed).

**E-9 — a customisation.** The ordinary sheet and its editors, plus: the mark « Personnalisé » next to the title (a `Pastille` of sense `accent` with a 12 px Lucide icon of the system's elements, never the character ◈, so that the colour never carries it alone; its accessible name « Fiche personnalisée à partir de l'élément du système »); the link « Voir l'élément du système » (a link in the title's row, not a button; → `/systemes/:sid/fiches/:fid`, shown only to who reads the system, so for a GM of the universe it opens the original's player sections and a system's GM all of them); and, in the sheet's menu, « Revenir à l'élément du système » (GM outside player mode only). It opens a `BoiteDialogue` danger variant with its 36 px icon pastille, the body scrolling under 760 px: title « Revenir à l'élément du système ? »; the sheet's menu also carries the usual « Renommer » and « Historique »; body « La version de cet univers, « <titre> », sera supprimée. L'élément du système la remplace ; les liens écrits vers cette version ne mèneront plus nulle part. », buttons « Revenir à l'élément » (danger) and « Annuler ». After it: the screen shows the system's element (same read-only view as before the customisation), toast « Retour à l'élément du système ». The copy gone already (another GM): « Cette fiche n'est plus personnalisée. » and the element is shown. A copy whose original is deleted is no longer a customisation: no mark, no link, no button (an ordinary sheet).

**E-8 lists, E-17 search, links.** The customised entry is listed once (B-116), with its own title, **without** the system's pictogram of `-recherche` (a copy counts as the universe's own, B-117) and **with** the mark « Personnalisé » (the same `MarquePersonnalise`, a `Pastille` `accent` with its icon, after the title; the accessible name is the one of E-9). In search results the mark sits on the result row, never replaced by the pictogram. A written link `[[…]]` to the element reads as the copy's title, as an ordinary link, with no mark inside the text; a link to a copy that went back reads as a link to a deleted sheet (AD-surcharge-5): the written title as plain text, no link. Mark and filter do not combine: the filter « Masquer les éléments du système » hides pictogrammed elements only, never a copy.

**E-15 — deleting an element** (the window of `-elements`, completed). When the element has copies, the body adds: « N univers l'ont personnalisé. » and, for each universe the account has a role in, « Votre univers « <nom> » garde sa version, qui devient une fiche ordinaire. » (up to five names, then « … et N autres de vos univers »); title « Supprimer « <titre> » ? », buttons « Supprimer l'élément » (danger) and « Annuler »; on a phone the body shortens to the counts (the sentence about links is left out, also in the return window of E-9) and the buttons stack, « Annuler » last; the other universes are never named. « Leurs copies restent, comme fiches ordinaires. » stays. While the counts load the button « Supprimer l'élément » is inactive; if they fail to load: « Impossible de vérifier les copies. Réessayez. » and the button stays inactive (a deletion is never done blind).

**E-14 — « Système de jeu » panel.** « Rattacher » with « Aucun système » or **another** system, on a universe that holds N ≥ 1 copies, opens a `BoiteDialogue` (danger variant, 36 px icon pastille, body scrolling under 760 px): title « Détacher cet univers de « <système> » ? » (« Changer de système ? » for another system), body « N fiches personnalisées restent dans l'univers, comme fiches ordinaires. Elles ne seront plus liées à l'élément du système. », buttons « Détacher » / « Changer de système » (danger) and « Annuler ». With no copy, or an unattached universe, or the same system chosen again: no window and the gesture of today. « Créer un système » on an attached universe (it attaches to another system) is the same move and asks the same. The count is read with the universe (`systeme.personnalisees`); it is read again when the window opens; if the read fails the alert « Impossible de vérifier les copies. Rien n'a été envoyé. » shows under the field (see States) and nothing is sent.

**States** (E-9 element, E-9 copy, E-15 window, E-14 window; each states what is on screen and what the tester compares).
- *Loading* of the sheet: the sheet's skeleton (`Chargement`), no button and no mark yet. *Failure to read*: `ErreurChargement` « Impossible de charger la fiche. » with « Réessayer »; the page keeps its place. *Offline*: the bar's banner « Connexion perdue. » (already the shell's text) and every button of this slice inactive; reading what is loaded stays possible.
- *Extreme content*: a very long title wraps on several lines, the mark stays on the last line of the title and the buttons keep their own row (never pushed off screen); at 360 px the buttons stack full width.
- *Empty*: none of these surfaces can be empty (a button or a window on an existing sheet); the counts of E-15 and E-14 are the only list, and 0 copies means the window does not open.
- *In progress*: « Personnaliser pour cet univers » says « Création… » (above); « Revenir à l'élément » says « Retour… », « Détacher » / « Changer de système » say « Envoi… », « Supprimer l'élément » says « Suppression… »; the other button of the window and the closing are inactive while it runs.
- *Failure of the send itself* (network, server): the window **stays open**, an inline `role="alert"` above its buttons says « L'action n'a pas abouti. Réessayez. », nothing changed, the buttons are active again.
- *Failure of the check of E-14*: the alert « Impossible de vérifier les copies. Rien n'a été envoyé. » shows under the field of the panel and « Rattacher » stays active for a new try (nothing is sent without the check). E-15 is different, and says so: « Impossible de vérifier les copies. Réessayez. » inside the window, « Supprimer l'élément » inactive (see above).
- *Right lost meanwhile* (the next write answers 403/404): « Vous ne pouvez plus modifier cet univers. » and the window closes.
- *Two GMs*: a GM saves the copy while another goes back to the element: the save answers « Cette fiche n'est plus personnalisée. », the typed text stays in the editor (copyable) and the element is shown beside it; the reverse (the copy was edited when the other goes back) loses the copy as the confirmation said.
- *Words*: counts are pluralised — « 1 univers l'a personnalisé » / « N univers l'ont personnalisé »; « 1 fiche personnalisée reste » / « N fiches personnalisées restent ». The sentence naming the account's universes is left out when the account has no role in any universe holding a copy (only the count shows); no bound on N, the list of names stops at five.

**History line.** The sheet's history (the existing « Historique » of the sheet's menu, reading `historique`) shows, on the detached copy, the line « Devenue fiche ordinaire », dated, authored by the account who deleted or detached (no reason is stored: the line is the same for the three causes); it needs no new screen. It is the only trace of a detachment, written once per copy.

**Roles** (matrix; « — » means the control does not exist, hidden, never greyed):

| Control | GM of the universe | GM in player mode | Player | System GM, no role in the universe (admin or not) | Admin, none of these |
|---|---|---|---|---|---|
| Personnaliser (E-9 element) | yes | — | — | — | — |
| Revenir à l'élément (menu of the copy) | yes | — | — | — | — |
| Mark « Personnalisé » (E-9, lists, search) | yes | yes | yes | — (does not read the universe) | — |
| Link « Voir l'élément du système » on a copy | yes (player sections of the original) | yes, same | yes (a player of an attached universe always reads the system) | — | — |
| E-14 confirmation | yes | — | — | — | — |
| E-15 confirmation | yes if also a GM of the system (the account sees its own universes named, never others), else — | — | — | yes (the account sees the universes it has a role in named, never others) | — (the admin who is not a GM of the system does not delete elements; player mode does not exist on E-15, outside a universe) |

In the system's space (E-9 and E-15 opened from `/systemes/:sid`) there is no « Personnaliser »: customising is a gesture of a universe.

*Delivered by `kanevas-systemes-jeu-surcharge-ecrans`.* The button sits in the title's row of `EnteteFiche` (`actionsElement`); the mark and the link « Voir l'élément du système » are on the line under the title (`ligne-surcharge`), the link going to `/systemes/<id of the universe's system>/fiches/<surchargeDe>`; `BandeauElement` is now the muted line (no fill, no border). « Revenir à l'élément du système » is the danger entry of the sheet's menu. E-14: `verifierCopies` in `parametres.tsx` rereads `systeme.personnalisees` before « Rattacher » (another system or none) and « Créer et rattacher » on an attached universe; E-15: `SuppressionElement` in `systeme-fiche.tsx` reads `…/copies` at each opening.

Mockup: `docs/maquettes/e09-personnalisation.html` (the element with its button, the customisation with its mark and menu, the three windows).

*Components (verdict of the design-system guardian, `kanevas-systemes-jeu-surcharge`).* Existing, eight: `Pastille` (`accent`, Lucide icon 12 px), `Bouton` (primary, danger, ghost), `BoiteDialogue` (danger, 36 px icon pastille, body scrolling under 760 px), `Menu`, `Toast`, `Champ` states, `Chargement`, `ErreurChargement`. New, one, which is only a text-rendering function: the count sentence of `FenetreCopies`; no token is created. `MarquePersonnalise`, `BoutonPersonnaliser`, `FenetreRevenir` and `FenetreCopies` live under `frontend/src/ecrans/fiche/`, not in `ui/`. Errors are inline with `role="alert"`; the read-only reminder is no full-width `Bandeau`. The charte gets one line in § 4.


## Screen details for `kanevas-agentique` (framing, 2026-11-28)

| Screen | Reached from | Serves | Journeys |
|---|---|---|---|
| **E-39 Library of agentic elements** | E-5 Administration (« Bibliothèque agentique »), `/administration/bibliotheque` | read-only list of every element: kind, origin, what it does, where it is active | P-37, P-39 |

**Format.** Web, desktop first, phone readable; the layout of E-5 (admin sidebar « Administration », no universe navigation). Mockup: `docs/maquettes/e39-bibliotheque-agentique.html`.

### E-23 and E-5 — the « Administrateur » token level (`kanevas-sons-administration`, not this epic)
- This epic **adds nothing** to E-23 or E-5's token rows: the level `administrateur`, its choice in the form, its row label and its behaviour are those `kanevas-sons` designs and `kanevas-sons-administration` builds (AD-sons-8, `docs/ecrans.md` of that epic). The library only reads the token's level.
- Criteria (the slice that needs it): given a token of that level created through E-23, when it calls `/api/v1/instance/agentique/elements`, then 200; given an `ecriture` token, then 403 `niveau_insuffisant`; given the administrator who is a **player** in a universe and that token, a universe route of that universe answers at the player's level.

### E-39 Library of agentic elements (administrator)
- **Roles.** Instance administrator: reads. Everyone else (GM, player, a user with no role): « Page introuvable. » — hidden, the address answers like an unregistered path (the guard of `/api/instance`, AD-86). There is **no** button to add, modify, import or withdraw: the page says in a note « L'ajout, la modification et l'import se font par l'API ou le MCP. » (B-144).
- **Content.** Filters « Sorte » (« Toutes sortes », instruction, skill, agent) and « Origine » (« Toute origine », livré, ajouté). No counter line is required (the mockup's « 6 éléments · … » is decoration). A table, one row per element: name, kind, origin badge (« Livré » / « Ajouté »), scope (« Globale » / « Non globale »), and **« Actif dans »**: « Partout »; « Là où l'outil <nom> est activé »; or the chips of its imports (universe names, and system names with « <n> univers »), each chip saying for whom: « pour tous » or « MJ uniquement »; « Nulle part » for an added, non-global, never-imported element. Selecting a row opens a panel beside the table: description, the body rendered (`rendreMarkdown`, nature `texte`), for an agent the tools it may use, the creation and modification dates.
- **States.**

| State | What the administrator sees | Can do |
|---|---|---|
| Loading | « Chargement de la bibliothèque… » in the list area | wait |
| Empty (no added element) | the note « L'ajout, la modification et l'import se font par l'API ou le MCP. » is always shown under the title, empty or not, and is the only « way forward » (no action on the page); the delivered ones are listed anyway; a line « Aucun élément ajouté. » under the filters; with the « Ajouté » filter and no added element, the list area reads « Aucun élément ajouté. » (nothing matches because nothing exists) | read |
| Filter with no match (added elements exist, none matches the filters) | « Aucun élément ne correspond. » | clear filters |
| Panel loading | « Chargement… » in the panel, the row stays selected | wait |
| Panel error (`GET /:id` fails) | « Impossible de charger l'élément. » in the panel, the list stays | « Réessayer », close the panel |
| Delivered element in the panel | creation and modification dates replaced by « Livré avec le produit » | read |
| Error | « Impossible de charger la bibliothèque. » | « Réessayer » |
| Lost connection | the last list stays, banner « Connexion perdue. » | wait |
| Refusal (not the administrator) | « Page introuvable. » (hidden) | « Mes univers » |
| Long content | name truncated with its full text in the panel; body scrolls inside the panel; more than 12 chips fold into « + n autres » | open the panel |
| Target gone | an import whose universe or system was deleted does not exist (B-148): never a stale chip | — |

- **System chip** (`kanevas-agentique-systeme`). An added skill imported into a game system shows, in « Actif dans » (column and panel) before the universe chips, one chip « <nom du système> — <n> univers » with « pour tous » or « MJ uniquement »; `n` counts the universes attached to the system. Same chip component, same folding beyond 12; no button. The chips of a row stay on one line (rows of regular height): a chip too long for the column (or for the narrow panel) is cut with « … » and the full audience list is the tooltip of the chips, so the panel does not always show a chip whole; `actifDans` of the API stays the sentence of the list (« Système d'essai » without the count), the chips come from `importsSysteme`; an element imported only in a deleted system reads « Nulle part » again; above 760 px with the panel open, the table keeps « Nom » and « Actif dans » only (sort, origin and scope are in the panel), so the chips read whole. Given the stub with the `essai` module, then « Rappel du système » reads « Système d'essai — 2 univers » « pour tous »; once the system's row is deleted (no screen or route does it; the universes are detached first, by E-14's « Détacher cet univers », then the row removed in the database, as in the README), the chip is gone and the element stays. The import is written by `PUT/DELETE /api/instance/agentique/elements/:id/imports/systemes/:sid` (no screen).
- **Criteria.** Given Antor (administrator) and a non-global skill imported in two universes, when he opens E-39, then the skill's row reads « Ajouté », « Non globale » and the two universe names under « Actif dans », each with « pour tous » or « MJ uniquement », and no add, edit or import button anywhere on the page. Given Léa, a player, when she types `/administration/bibliotheque`, then she sees « Page introuvable. » and nothing of the library (no count, no name). Given the delivered base instruction, then its row reads « Livré », « Globale », « Partout », and its panel shows its full text and « Livré avec le produit ». Given the delivered skill « Trajet dans la galaxie », then its row reads « Livré », « Non globale », « Là où l'outil Galaxie est activé » and its panel shows its rendered body. Given a slow or failing `GET /api/instance/agentique/elements`, then he sees « Chargement de la bibliothèque… », then « Impossible de charger la bibliothèque. » and « Réessayer »; given the connection lost after a first load, the last list stays with « Connexion perdue. ». Given the filter « Ajouté » while nothing was added, then the list area reads « Aucun élément ajouté. » and the API/MCP note is still shown. Given a row selected and `GET /:id` failing, then the panel reads « Impossible de charger l'élément. » with « Réessayer » and the list stays; while it loads, « Chargement… ». Given a name too long for its cell, then the cell is truncated and the panel shows it whole; given an element imported in more than 12 targets, then 12 chips and « + n autres ». Given the filter « Agent » while no agent exists, then the list area reads « Aucun élément ne correspond. ». Given E-39 open, then its breadcrumb reads « Instance › Administration › Bibliothèque agentique ». Given Mathieu, a GM, when he types the address, then « Page introuvable. » like Léa. Given the mockup, the states it does not draw (loading, panel states, « Connexion perdue. », « + n autres », delivered rows kept in the empty state) are those of this section, and its capitals and own pills are not followed.
- **Components** (verdict of the design-system guardian, slice `kanevas-agentique-livres`): existing — the sidebar item of `items.ts` and the link of E-5's panel list; `ChoixSegmente` for each filter (« Sorte », « Origine », one exclusive choice each, a « Toutes sortes » / « Toute origine » value); `Pastille` for the kind (neutral), the origin (« Livré » `accent`, « Ajouté » neutral) and the audience of an import (`table` « pour tous » with `eye`, `mj` « MJ uniquement » with `lock`, 12 px icon; « Nulle part » is plain `--texte-3` text); `EtatVide`, `Chargement`, `ErreurChargement`, `PageIntrouvable`, `Bandeau` `perdue`. **New, two**: `TableauDonnees` (`ui/tableau-donnees.tsx`: no table component existed; the name of each row is a `<button>` that selects it, sentence-case 12 px headers, rows of 40 px at least, below 760 px each row a block with its header before each cell) and the `enLigne` variant of `PanneauLateral` (the panel in the flow, right column of a 1.7fr / 1fr grid, under the table on a phone; Esc closes and returns the focus to the row). No new token. The mockup draws its own pills and capitals: the code takes the components above and the charte's tokens.
- **Reached by** the sidebar of E-5 and a link in E-5's panel list; also the address bar.

## `kanevas-espace-systeme` — E-15 walked like a universe (2026-11-29, reopened 2026-12-02)

E-15 keeps its number and becomes **a set of addresses behind the system's sidebar**, as a universe is. **This section supersedes every older passage of this file that speaks of E-15 as a page with tabs, of the « MJ du système » or « Outils » tab, of the `?type=` address, of the « Dans vos univers » chips under the system's title or of the skeleton with tabs** (the detail of E-15 further up, the text of E-20, the row of E-5): where they differ, this section wins, and a slice builds none of those tabs nor that header (the chips « Dans vos univers » disappear: what they showed is the page E-41, and the sheet of an element carries no chip). The sidebar on `/systemes/:sid[/…]` (and on `/systemes/:sid/fiches/:fid`, B-150) is the one of `Barre.tsx` with a system branch, top to bottom:

1. the two outside links (« Mes univers », « Systèmes de jeu »), unchanged;
2. the **fixed top group** (like « Médiathèque » of a universe, above its types): **« Vos univers »** (`layout-grid`, for any account with a role in an attached universe), then **« Sons »** (the system's library, for the GM of the system only; `kanevas-sons` fills the entry, this epic fixes its place, AD-espace-systeme-4);
3. the types activated for the system (icon and name of the type, as the Lore), under the group heading « Éléments »;
4. the section **« Système de jeu »**, in the order of a universe's « Univers » section: « Membres », « Paramètres », « Accès par API ». The heading is absent when no entry of the section shows.

| Address | Entry | Content | Who |
|---|---|---|---|
| `/systemes/:sid/univers` | « Vos univers » (E-41) | one card per attached universe in which the account has a role | any account with such a role |
| `/systemes/:sid/types/:type` (the type key, no slug) | the type | the list of the elements of that type (former tab « Éléments »), « Nouvel élément » for the GM of the system | GM of the system: writes; reader: reads |
| `/systemes/:sid/fiches/:fid` | the type of the element, current when that type is activated (when it is not, no entry is current and the bar is otherwise whole) | the sheet of the element (unchanged `systeme-fiche.tsx`; readable as today whatever its type's switch), **no chip of universes** | as today |
| `/systemes/:sid/membres` | « Membres » (`contact-round`) | former tab « MJ du système », unchanged (the add form is the one of `kanevas-suggestion-comptes` when it lands) | instance admin |
| `/systemes/:sid/parametres` | « Paramètres » (`settings-2`) | blocks « Types de fiche » (the switches, former tab) and « Outils » (former tab), and **« Responsable : … » with « Transférer la responsabilité »** (the line and the button of E-20 move here, beside the Outils; their dialog and refusals are E-20's) | GM of the system; GM of an attached universe who is not on `?mode=joueur` |
| `/systemes/:sid/acces-api` | « Accès par API » (`key-round`) | the address `…/api/v1/systemes/<id>` to copy, then « Écritures de scripts » (E-40 below) | GM of the system |

« Paramètres » inside: the type switches are written by the GM of the system and read-only (« Lecture seule ») for a GM of an attached universe who is not the system's; the « Outils » block and « Responsable » show, as E-20 says, to an account that is a GM of an attached universe and not on `?mode=joueur`. **A GM of the system with no role of GM in an attached universe has « Paramètres » with the type switches only**: no « Outils » block, no « Responsable » line, no button (E-20: the system's GMs as such manage neither; the block's text for « no tool » is not shown, the block is absent). **Player mode on a system is a presentation rule of the page, not a right, and it takes away only what comes from a role of GM in an attached universe**: the page and the bar read `mode=joueur` from the address (one value for the whole session, whatever the number of attached universes in which the account is GM) and hide, for such an account, the « Paramètres » entry (a GM of an attached universe who is not the system's has nothing else there) or, for a GM **of the system**, only the « Outils » block and the « Responsable » line (he keeps « Paramètres » with the type switches, « Sons », « Accès par API », « Nouvel élément »: those rights are the system's, not a universe's). The routes read no mode on a system and answer by the account's own right (AD-152, AD-espace-systeme-4), so nothing here is a guard against a request made by hand: the data it returns are the ones the account may read as a GM anyway. The mode is carried by the address only: the bar's entries and the redirections from the old addresses and from `/univers/:id/systeme` carry `?mode=joueur` over unchanged, and the links of a universe's pages to its system (E-3, E-14) add it when the page they sit on is in player mode; « Mes univers » and « Systèmes de jeu » do not (the mode is a universe's). **A player of an attached universe has no « Paramètres »**: no entry, and the address answers « Page introuvable. ».

**Landing** (one rule, used by a bare `/systemes/:sid` and by the old addresses; the redirect keeps `?mode=joueur`): the first activated type of the bar; with none, the first entry the account carries among « Paramètres », « Vos univers », « Membres » (an admin with no role lands on « Membres », a GM of the system on « Paramètres », a player with no type activated on « Vos univers »).
The old `?type=` values: `mj` → `membres` for the admin, « Page introuvable. » for anyone else; `outils` → `parametres` when the account carries it, else the landing rule; no `?type` and `elements` → the landing rule; `/univers/:id/systeme` as today redirects to `/systemes/:sid`. (`?onglet=sons` is for the second epic of `kanevas-sons`, P-40 step 6.)
**What feeds the bar**: the existing `GET /api/systemes/:sid` (`lireSystemeComplet`), which already carries the activated types, `mesUnivers` (the account's roles in the attached universes), `peutEcrire` (GM of the system) and `fiches` only for who reads the elements; the admin flag comes from `/api/moi` as today. The bar adds no route. Entries show by the rule of the menu (`menu.ts`: an entry shows when a registered screen answers its address **and** the role carries it); the system branch has its own item list (`ITEMS_SYSTEME`). The type entries are the activated types, for every account `lectureSysteme` gives a role (GM of the system or reader); an account with none reads « Page introuvable. »; the admin alone, whose read carries no `fiches`, sees « Membres » and no type.

*Finished mockup (kanevas-espace-systeme)*: `docs/maquettes/espace-systeme.html` — the system's bar and the pages it opens (E-41, E-15's types, « Paramètres » and « Membres », E-40), looked at in the light and dark themes at 1280 px and at 390 px (the bar becomes the drawer of « Menu »). Opened by the address: a role (`#etat-mj` default, `mjseul`, `mjuniv`, `mjjoueur`, `mjmodejoueur`, `joueur`, `admin`, `adminmj`) then a page (`univers` default, `type`, `fiche`, `parametres`, `acces`, `membres`, `introuvable`), e.g. `#etat-joueur,type`; also `long` (12 universes, an 80-character name cut at 24 characters), `chargement`, `erreur`, `perdue`. The fixed top group is closed by a hairline, then the heading « Éléments » over the types, then the heading « Système de jeu » over the section; an entry absent for the role leaves no gap and a heading with no entry under it is absent. Existing components only (`Pastille`, `Bouton`, `Alerte`, the sidebar's `item` and `groupe-titre`); the universe card is the one new shape, a bordered row, the compact variant of E-1's universe card (verdict of the guardian in E-41).

### E-41 — « Vos univers » of a system (any account with a role in an attached universe)

Reached by « Vos univers » of the top group. The title « Vos univers », a line « Les univers où vous jouez avec ce système. », then a grid of cards (a compact variant of E-1's universe card, which replaces E-16's chips: the universe's name, the account's role as a badge « MJ » or « Joueur », the whole card a link to `/univers/:id` by the universe's id, not by its readable key: the read of the system carries no key; E-3; not the « Vos univers » menu of the sidebar's universe selector, which lists all the account's universes). A universe in which the account has no role is **never named** (AD-84), and no count of the others is shown. **Components (verdict of the design-system guardian, `kanevas-espace-systeme-univers`)**: the page header of the neighbouring bar pages (the mockup's `.entete-espace` is not code); the grid of E-1's `.carte-dessin` (same minimum column and gap); `Sceau` `taille="moyen"` (40 px, E-1's card) and `PastilleRole` (icon and word); loading `ChargementListe`, error `ErreurChargement`, unknown address `PageIntrouvable retour="systemes"` (`ui/etats.tsx`). The card is a **compact variant of the universe card of E-1** (`CarteUnivers`, today private to `accueil.tsx`): it is extracted to `frontend/src/ui/carte-univers.tsx` with a `compacte` prop (never copied, never rebuilt on `PucesUnivers`) and listed in the charte inventory; the truncation helper `coupe` of `ecrans/systeme/puces.tsx` is shared, not copied. The whole card is one `<Link>` to `/univers/:id` (no nested link), accessible name « <full name> — MJ|Joueur », full name in `title`. Mockup: `docs/maquettes/espace-systeme.html`. States: loading (card skeletons, « Chargement des univers… », `role="status"`), error (« Impossible de charger ce système. » + « Réessayer », the page of the bar), empty — not reachable by the bar (the entry is absent without a role); by the address, « Page introuvable. ». Long content: 12 universes wrap in the grid; an 80-character name truncates at 24 characters with « … » and a tooltip (E-16's rule). 390 px: one column. Connection lost: the page stays, the links lead to E-3. The banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. » (E-0) shows above the grid. Refresh (return to the page): the last cards stay while the read is renewed, no skeleton. A page open whose `mesUnivers` becomes empty after a read: « Page introuvable. ». One universe: one card at the minimum column width, left-aligned. The truncation is the 24-character cut of `coupe` (« … », full name in `title`); `text-overflow` is only the safeguard of a name with no space. **Criteria** — *Given* a player of universe A and GM of universe B, both attached, and universe C attached where he has no role, *when* he opens « Vos univers », *then* he reads two cards « A — Joueur » and « B — MJ », each leading to its universe, and C is named nowhere. *Given* an admin with no other right or a GM of the system with no universe, *when* he opens `/systemes/:sid/univers`, *then* « Page introuvable. » and no entry in the bar. *Given* twelve universes, *then* they wrap in the grid, one column at 390 px. *Given* the read in progress, *then* card skeletons and « Chargement des univers… »; *given* it fails, *then* « Impossible de charger ce système. » and « Réessayer »; *given* the connection lost, *then* the banner and the cards stay; *given* a name of 80 characters, *then* it reads 24 characters, « … », full name in `title`.

### E-40 — « Accès par API » of a system (GM of the system)

Reached by « Système de jeu ▸ Accès par API ». Same layout as E-18 minus the batches: a one-line introduction « Un jeton permet à un script d'écrire dans ce système avec vos droits, par l'API. Les jetons se règlent dans « Mes jetons d'API ». » (link to E-23), the address to copy, then the panel
**« Écritures de scripts »**: the last 50 lines of the last 90 days (the purge of `historique` keeps no more), newest first. A line is **a line of the history of a universe (E-24)**, with the same sentences (`LigneHistorique`): date, **the author** (the account that wrote, named, and « via <nom du jeton> »), the element (`fiche_titre`, a link, plain text if deleted, « supprimée »), what changed (« Section « <titre> » réécrite | créée | supprimée », « Titre changé », « Type changé », « Fiche créée | supprimée », « Alias ajouté | retiré », …). The section title is read from `sections` by `objet_cle` while the section exists, « une section » once it is deleted. No filter, no detail and no restoration (the detail and « Restaurer cette version » of E-24 are not offered: a system's history has no screen of its own). A line of a `detachee` action never shows here (it is written in the universe of the copy, never in the system's hidden space). Lines of `objet = 'relation'` are not shown (a relation is no element of the system). The panel lists the writes of a token, `origine` `import` **and** `mcp` (the MCP door's `systeme_*` tools write with a token too). States: loading, empty (« Aucune écriture de script ces 90 derniers jours. »), error (`ErreurChargement`). A revoked token keeps its name in the line (its row in `jetons_api` is kept; a line of no token shows no « via »). The mockup reuses the E-18 panel rows (finished mockup `e18-acces-api.html`) and the bar of `espace-systeme.html`. Decided (AD-espace-systeme-3): the panel reads the history, it opens no batch.

*Mockup caveat*: the mockup of E-40 is the `acces` page of `espace-systeme.html` (states `#etat-mj,acces`, with `chargement` or `erreur`: the address stays, only the panel changes; the empty and copy-failed states are written here, not drawn; the « Copier » button reads « Copier »). `e18-acces-api.html` still draws the removed « Jetons » panel and the expandable batches: ignore them, only its layout, address block and panel frame serve. The address is built from the **id** of the system (`…/api/v1/systemes/<id>`, the id the route takes), not a key. The date, the author and the sentence read as in E-24 (« 12 nov. 2026, 14:03 »); the origin Pastille reads « import » or « mcp ». The mockup draws its sidebar icons from its own sprite (`contact-round`, `settings-2`); the product keeps `users` and `settings` of the sidebar's items, and the mockup draws the footer under four lines only to show it (the product shows it at exactly 50). A line of no known token has no « via » (as in E-24); a revoked token keeps its name after « via », followed by « (révoqué) » (the route says so: `jeton.revoque`). A deleted element is plain text followed by the Pastille « supprimée », as in E-24 (one form, everywhere). Long token names and titles are truncated with an ellipsis, the full text in `title`. At 760 px and under each line becomes a block (date and origin, then author via token, then element and change).

| State (E-40) | What is seen | What can be done |
|---|---|---|
| loading | the address block at once, the panel shows `ChargementListe` skeletons. If the connection drops during this first load, the skeletons give way to the offline first-load state below (error text under the banner), never stay on screen | wait |
| empty | « Aucune écriture de script ces 90 derniers jours. » (`EtatVide`) under the panel title; the address stays | copy the address |
| error | « Impossible de charger les écritures de scripts. » with « Réessayer » (`ErreurChargement`); the address stays | retry |
| offline | the common banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. » (E-18); the lines already read stay, « Réessayer » of an error is disabled. At the first load, with no line read yet, the panel shows « Impossible de charger les écritures de scripts. » under the banner, « Réessayer » disabled until the connection is back, and the address stays | wait |
| copy failed | the address is selected and « Copie impossible. Sélectionnez l’adresse. » is shown (as `ValeurCopiable` elsewhere) | copy by hand |
| permission refused | an account that is not GM of the system gets no entry, and the address answers « Page introuvable. » (the route answers `introuvable`, the same for a reader, a foreign account, the admin with no role and an unknown system) | none |
| extreme content | exactly 50 lines: a footer line « Les 50 écritures les plus récentes sur 90 jours. » says the list is cut; no « Charger la suite » (the panel is a glance, the full trace stays in the history of the sheets). Fewer than 50 lines: no footer, the list is whole. A token name or a title longer than the line: an ellipsis, the full text in `title`; at 760 px and under each line is a block (date and origin, then author via token, then element and change) | none |
| right lost meanwhile | the next read (« Réessayer », reopening) answers `introuvable`: the page is replaced in place by « Page introuvable. »; nothing is polled | none |

GM of the system in `?mode=joueur`: a system has no player mode of its own, so the entry and the panel stay as for any GM of the system, and the mode is only carried in the links. Matrix (cells: entry shown / address): GM of the system — shown / the page; reader, including a player member of an attached universe — hidden / « Page introuvable. »; foreign account with no role in the system — hidden / « Page introuvable. »; admin with no role on the system — hidden / « Page introuvable. »; admin who is also GM — shown / the page. Criteria: *Given* a GM of the system and a token that wrote one element, *when* he opens « Accès par API », *then* the line shows the token, the element and « Section « <titre> » réécrite »; *given* a system with no script write, *then* the empty text and the address; *given* a reader opening the address, *then* « Page introuvable. »; *given* the first load, *then* skeletons and the address already shown; *given* a failing read, *then* the error text, « Réessayer », and the address; *given* a connection lost, *then* the banner and the lines already read; *given* a failed copy, *then* « Copie impossible. Sélectionnez l'adresse. »; *given* exactly 50 lines, *then* the footer, and with fewer none; *given* a revoked token, a line of no known token and a deleted element, *then* « <nom> (révoqué) », a line with no « via » and « <titre> » followed by the Pastille « supprimée »; *given* the connection lost at the first load (with or without skeletons already shown), *then* the banner, « Impossible de charger les écritures de scripts. » and « Réessayer » disabled; *given* a GM who lost the role and reads again, *then* « Page introuvable. » replaces the page in place; *given* a token name or a title longer than the line, *then* an ellipsis and the full text in `title`, and at 760 px each line is a block (date and origin, then author via token, then element and change); *given* a GM of the system on `?mode=joueur`, *then* the entry and the panel are the same.

### Matrix (role × entry) of a system

In this matrix « no » means the entry is hidden and its address answers « Page introuvable. » (never a refusal message).

| Role | Vos univers | Sons | Types | Membres | Paramètres | Accès par API |
|---|---|---|---|---|---|---|
| Player of an attached universe (not GM of it, not GM of the system) | yes | no | read | no | **no** | no |
| GM of an attached universe, outside player mode, not GM of the system | yes | no | read | no | yes: types read-only; « Outils » and « Responsable » as E-20 (the responsible transfers, any GM when none) | no |
| GM of an attached universe on `?mode=joueur`, not GM of the system | yes | no | read | no | **no** (as a player) | no |
| **GM of the system** (any role in a universe, or none; on `?mode=joueur` « Outils » and « Responsable » go, the rest stays) | only with a role in an attached universe | yes | read, « Nouvel élément », edit, delete | no | yes: types written; « Outils » and « Responsable » **only if also GM of an attached universe, outside `?mode=joueur`**, as E-20 (the GM of the system is not the responsible by that alone, E-20); with no such role, the types only | yes |
| **GM of the system** on `?mode=joueur` | as the GM, minus « Outils » and « Responsable » of « Paramètres » | yes | read, « Nouvel élément », edit, delete | no | yes: types written | yes |
| **Instance admin** with a role in an attached universe, not GM of the system | as the player or the GM of that universe, plus « Membres » | no | read | yes | as that role | no |
| **Instance admin**, no other right | no | no | no | yes (« Ajouter », « Retirer ») | no | no |
| Admin who is also GM of the system | as the GM | yes | as the GM | yes | yes | yes |
| Admin who is also a player or a GM of an attached universe, not GM of the system | yes | no | read | yes | as that role (none for a player; types read-only, « Outils », « Responsable » for a GM outside `?mode=joueur`) | no |
| Account with no role on the system | « Page introuvable. » on every address | | | | | |

In the « no » cells of the « Vos univers » column the entry is **absent** from the bar (never greyed) and the address answers « Page introuvable. ».

In « Accès par API », the only action is to copy the address (every role that sees the entry has it); the lines are read-only. A system has no player mode of its own: a GM of an attached universe who is not a GM of the system is a reader of it, and only `?mode=joueur` of the universe takes the « Outils » block and « Paramètres » from him.

### `kanevas-espace-systeme-barre` — detail of the slice (E-15 walked like a universe)

Mockup: the finished `docs/maquettes/espace-systeme.html` of the epic (one role, then one page, opened by the address) prevails; `docs/maquettes/e15-espace-systeme.html` (three bars side by side) is the slice's first drawing and is superseded by it wherever they differ (it draws a reader with « Paramètres »). **Gap noted:** in the loading and error states the mockup still draws the « Système de jeu » section; the table below prevails (no section before the role is known, none on error). No new component: the entries are the `.item` / `.groupe` / `.groupe-titre` of `Barre.tsx`, the loading skeleton and the « Aucun type de fiche activé. » / « Impossible de charger les types. » + « Réessayer » states are those of the universe's « Lore » group (the system's own heading is « Éléments »). « Membres » takes the icon `contact-round` (the one of the universe's « Membres »), « Paramètres » `settings-2`, a type its own icon (`iconeDeNom`). « Vos univers » (E-41) and « Accès par API » (E-40) were not built by this slice: its bar had neither. Since `kanevas-espace-systeme-univers`, « Vos univers » opens the fixed top group (`ITEMS_SYSTEME_FIXES`, shown when its screen is registered and `mesUnivers` is not empty), and the group, closed by a hairline (`.groupe-fixe`), is drawn only when it has an entry (no hairline and no gap otherwise); « Accès par API » is not built yet.

- **One read feeds bar and screens.** A provider `systeme-contexte.tsx` (mounted in `App.tsx`, inside `FournisseurTypes`) reads `GET /api/systemes/:sid` once for the `:sid` of the address, and gives `{ etat, systeme, recharger }` to the bar and to the screens; the screens no longer fetch it themselves. A switch of a type (Paramètres) or a lost right calls `recharger`, so the bar follows. Leaving `/systemes/:sid…` empties it; another `:sid` never shows the previous one.
- **Type address: the type key.** `/systemes/:sid/types/:type`, where `:type` is the `type` of the system's `types` / `mots` (« creature », « objet »…): the server sends no slug for a system and none is added. An unknown or deactivated `:type`, for the list: « Page introuvable. » (the sheet of an element of a deactivated type stays readable, B-150).
- **Files** (AD-espace-systeme-2). `systeme.tsx` exports two `Ecran`: `/systemes/:sid` (the landing rule: a `<Navigate replace>` that keeps the query, loading text « Chargement du système… », error « Impossible de charger ce système. » + « Réessayer », refusal « Page introuvable. ») and `/systemes/:sid/types/:type` (title = the type's plural, then the former `OngletElements` restricted to that type; its type selector disappears, « Nouvel élément » creates an element of that type). `systeme-parametres.tsx` (blocks `OngletTypesSysteme` and `PanneauOutils`, moved), `systeme-membres.tsx` (`OngletMJSysteme`, moved; « Page introuvable. » for a non-admin). `systeme-ancien.tsx` redirects `/univers/:id/systeme` to `/systemes/:sid` and keeps `?mode=joueur`; `systeme-fiche.tsx` is unchanged except that it reads the shared system.
- **Header.** Each system page, the list of a type included, keeps the title block of today (name, « Référentiel commun · utilisé par N univers », « Lecture seule » pill for a reader) above its content; the list of a type adds the type's plural as the heading of the list, under the block; the « Dans vos univers » pucks go (B-150, E-41 carries what they showed). The header of E-41 itself reads « Référentiel commun » without « utilisé par N univers » (no total, AD-84). « Paramètres » carries the « Outils » block and the « Responsable » line with « Transférer la responsabilité » (E-20, moved with the block, not rewritten).
- **Bar entries** are `ITEMS_SYSTEME` in `menu.ts` (`role`: `'mj-systeme'`, `'mj-univers'` for a GM of an attached universe, `'membre'` for any other account that reads the system, `'admin'`; the roles in attached universes come from `mesUnivers`, and `?mode=joueur` turns a `'mj-univers'` into a `'membre'`), filtered by the registered screens as the universe's, « Paramètres » showing to the GM of the system and to a `'mj-univers'`, never to a `'membre'`; the type entries come from the shared system's `types` (activated only), shown when `fiches` is present; the admin flag is `GROUPE_ADMIN`. `?mode=joueur` is carried by every entry of the system bar and by the redirections.
- **Current entry**: a type on its list address and on the sheet of an element of that type; « Paramètres » and « Membres » on theirs; the breadcrumb of `Cadre.tsx` follows (system name linking to the landing, then the page).

| Role × state | Bar | Page |
|---|---|---|
| loading | outside links, the group title and skeleton of the types; the section « Système de jeu » is not drawn until the role is known | « Chargement du système… » |
| error | outside links, « Impossible de charger les types. » + « Réessayer »; no « Système de jeu » section | « Impossible de charger ce système. » + « Réessayer » |
| no activated type | for the GM of the system and the reader: « Aucun type de fiche activé. » (no extra link, « Paramètres » is below when the role carries it) | landing = « Paramètres » for who has it; for a player of an attached universe, no entry at all in this slice: « Page introuvable. » until `kanevas-espace-systeme-univers` adds « Vos univers » (the landing rule already knows it) |
| refused (no role, unknown system) | outside links only | « Page introuvable. » |
| connection lost | as loaded (the bar and the page keep what was read; nothing marks it stale) | « Nouvel élément », the type switches, « Ajouter », « Retirer » and « Transférer la responsabilité » take the app's common disabled state (greyed, not clickable; no tooltip, no text added of their own) |
| no element of the type | unchanged | list of a type: « Aucun élément de ce type. » (today's text), for the reader and the GM alike; « Nouvel élément » only for the GM of the system |
| admin with no role on the system | « Membres » only, no types group at all (neither the skeleton once loaded nor « Aucun type de fiche activé. ») | `/types/:type` and `/parametres`: « Page introuvable. » |
| a player of an attached universe (or a GM of one on `?mode=joueur`, not the system's) on `/parametres` | no « Paramètres » entry | « Page introuvable. » (the screen refuses, AD-espace-systeme-4; the route is unchanged) |
| a reader on `/membres`, anyone on `/acces-api` without being its GM, an account with no role | the entry is absent | « Page introuvable. » |
| « Membres » page (the former tab, unchanged) | — | loading « Chargement des MJ… »; error « Impossible de charger les MJ du système. » + « Réessayer »; a failed add or remove: « L’action n’a pas abouti. Réessayez. » (a refused identifier shows the server's message), on the page; no GM yet: « Ce système n'a aucun MJ. Personne ne peut le modifier tant que vous n'en ajoutez pas. »; a GM added or removed: the toast « « <identifiant> » ajouté » / « « <identifiant> » retiré » |
| « Paramètres » page | — | loading « Chargement du système… », error « Impossible de charger ce système. » + « Réessayer » (the page's own, the bar stays); a type switch that fails: « L’action n’a pas abouti. Réessayez. » (« Vous ne pouvez plus modifier ce système. » if the right was lost), the switch returns to its state; a GM of an attached universe with no tool applicable: the « Outils » block says « Aucun outil ne s'applique à ce système de jeu. » (E-20) and the types stay |
| `/systemes/:sid/fiches/:fid`, admin with no role on the system | « Membres » only | « Page introuvable. »: the sheet's read refuses an account that cannot read the system (404), as today |
| `/univers/:id/systeme` of a universe with no system attached, an unknown id | outside links only | « Page introuvable. » |

Criteria: see the slice's exit; screen tests prove only what the user sees (the bar per role, the landing, the redirections); the rejections of `?type=` and of an address the role does not carry are the screen's (AD-espace-systeme-4), proved by its screen test; the rights of the routes are those of `routes/systemes.ts`, unchanged and proved by its existing tests; the landing rule is proved by a pure function test.

**Complements of the first review** (decided with the slice):

- **Matrix**: the matrix of the section above (role × entry) is the one of this slice, minus its « Vos univers », « Sons » and « Accès par API » columns, which later slices build. « Outils » and « Responsable » follow the account's roles in the attached universes (`mesUnivers`), outside `?mode=joueur`.

- **Wording**: the bar says « Membres » (the icon and word of the universe's bar); the page it opens keeps the title « MJ du système » of today's tab (B-152: unchanged). The group of the types is titled « Éléments » on a system (E-15 of the epic), where a universe's says « Lore »: same group component, another heading; the first build of the bar wrote « Lore » and is corrected by the roles task.
- **Mockup** (reference for the bars only): it draws « Accès par API » on the GM's bar, an entry that belongs to `kanevas-espace-systeme-acces-api` (built there: E-40); in `#etat-type` the current entry is the type, not « Paramètres » (the mockup's `aria-current` there is a known drawing slip, and its header there still reads « CoF Mini »: a drawing slip too; this document prevails); the page states (loading, error, none) are the table above; the pages of the admin's « Membres » and the sheet of an element are today's pages under the bar. Further drawing slips, the document prevailing: the pages `type` and `parametres` lack the title block (name, « Référentiel commun · utilisé par N univers », pill) which each page carries, and show « 3 éléments », « Ce que le système propose à ses univers. » and « Identifiant du compte » that this document does not have (the list heading is the type's plural; the « Membres » page keeps « MJ du système » and its own line); its loading and error states read « Chargement des univers… » (that is E-41's; the slice's are « Chargement du système… » and « Impossible de charger ce système. »); `e15-espace-systeme.html` titles the group « Lore » (this slice's is « Éléments »). The mockup's roles `mjseul` (a GM of the system with no universe role: types only) and `mjmodejoueur` (a GM of the system on `?mode=joueur`: no « Outils », no « Responsable ») are the two roles of this slice besides the ones the « Finished mockup » paragraph lists.
- **Contents at their extreme**: many activated types: the sidebar scrolls as the universe's; a long type or system name wraps in the bar and truncates with an ellipsis in the breadcrumb; a system attached to no universe: « utilisé par 0 univers »; the list of a type paginates as the former tab did.
- **B-149 in this slice** is fully rendered: the bar of the first slice had neither « Accès par API » (B-154, built by `kanevas-espace-systeme-acces-api`) nor « Vos univers » (B-151, built by `kanevas-espace-systeme-univers`); both are built now.
- **Old addresses** (B-155): `?type=elements` → the landing rule; `?type=outils` → « Paramètres » when the account carries it (the admin without a role, a player: the landing rule); `?type=mj` → « Membres » for the admin, « Page introuvable. » for anyone else; no `?type` and `/univers/:id/systeme` → the landing rule.

## Framing of `kanevas-navigation-univers` (2026-12-10)

Needs B-157…B-174, journeys P-43…P-49. Direction: `docs/charte.md` (existing tokens, dark and light; the tokens and components that are new are judged by the design-system guardian when each slice is designed, « Components » below).
**Accepted by Monsieur on 2026-12-11** (branch at `398f4f31`); his nine decisions are carried by `docs/parcours.md` (« Framing of `kanevas-navigation-univers` », first paragraph) and by this section.
**Exploration**: the structure (universe menu, four natures, two floors) is decided by Monsieur's session (mandate letter), so no alternative approaches are explored here; the rail of four domains of the abandoned `epic/kanevas-navigation` is the one alternative rejected (ARCHITECTURE, AD-navigation-univers-1).
The mockups `docs/maquettes/nav-*.html` are painted in the current charter (its tokens, Fraunces, Inter and Newsreader, Lucide icons copied from the existing mockups) and their **look was judged and accepted** by Monsieur (2026-12-11) **as the look of the navigation's concepts** — the frames, the universe menu, the pill, the commands, the shared gestures —, **not as a detailed vision of each screen**: a slice draws its screens in the charter without taking up the mockups' detail, and the mockups are not retouched. Where they differ from this text (the tree shows sheets under their type; the galaxy's panel carries the sheet; the 1100 px threshold), **this text wins**. They share `nav-commun.css` (tokens and the frame's pieces) and `nav-icones.js` (the icon sprite), and every frame answers its own width (container queries on the charter's 760 and 480 px breakpoints, plus 1100 px for the iPad's 44 px targets — a threshold the build does **not** take up: 44 px targets follow `pointer: coarse`, AD-navigation-univers-7), so a window of 1280, 834 or 390 px shows the desktop, iPad or phone form. Captures in `docs/maquettes/captures-nav/`: each mockup in a real window of 1280, 834 and 390 px, dark and light (`nav-<name>-<width>-<theme>.png`); the phone-only states of `nav-telephone.html` count at 390 px. On the galaxy the map stays night-coloured in both themes; the pill, the commands and the panels follow the theme.

> **Decided by Monsieur (2026-12-11), the two choices with `kanevas-carte-rendu`** (`kanevas-carte-rendu-modes`, in build). (1) *Modes of the galaxy*: two modes, « Explorer » (its Consulter) | « Éditer » (its Créer-modifier), and « Voyage » a button among Explorer's commands, all at the top right with the commands; the pill keeps the top left; `?mode=` keeps `consulter`, `voyage`, `edition`. (2) *Click on a system*: carte-rendu's panel stays as it builds it (portrait, « Entrer dans le système »; the double click enters the system), **without the sheet**: the annex consultation does not apply to the galaxy (nor the system map, whose panels are carte-rendu's too) for now; a sheet is consulted beside there through the quick opening only.

### The frames

| Nature | Frame | Used by |
|---|---|---|
| **documents** | top bar (universe ▾ · tool · breadcrumb · search · [Mode MJ/Joueur] · assistant) over the screen; **the knowledge base's tree on the left** for the knowledge base only; the reading column (`main`, 1000 px as today) | the knowledge base and every list or settings screen of the other tools |
| **surface** | the whole viewport; **pill** top left (universe ▾ · tool · search); **commands** top right (Mode toggle, the tool's controls, assistant); the tool's panels float over | the maps and the ship designer |
| **object** | the documents' top bar, no tree, one thing and its actions — **described, not built in this epic** (B-164) | none; built with its first screen |
| **broadcast** | nothing | E-30 |

**« Retour à … »** (B-168) is the top bar's control after « Ouvrir la fiche » (before the search); it exists on the documents frame only, never on a surface. The player bar of `kanevas-sons` (E-33) stays at the foot of every frame but broadcast (on a surface **temporarily**, Monsieur 2026-12-11: reworked later, outside this epic); the banners (lost connection, Player mode) stay under the top bar, and over a surface they sit under the pill.

### Every current screen: its nature and the menu line that leads to it

(`main` already gives two screens the same number: **E-23** is both the system map and « My API tokens », **E-24** both the generator settings and the History; the table names them by title.)

| Screen | Nature | Reached by (menu line, then…) |
|---|---|---|
| E-1 Home, E-2 Create a universe, E-16 Game systems, E-15/E-40/E-41 system spaces, E-5 Administration, E-23 My API tokens (`/compte/jetons`) | **outside a universe**: unchanged frame, the account at the top right | « Mes univers », « Systèmes de jeu » (universe menu, universe block: « Changer d'univers »; instance block), the account block |
| E-3 Overview, E-8 Sheet list, E-9 Sheet, E-13 Session reports, E-17 Search | documents **with the tree** | tool « Base de connaissance »; the tree; the quick opening; the search of the bar |
| E-10 Maps (gallery) | documents, no tree | tool « Cartes » |
| E-11 Map (illustrated, graph), E-21 Galaxy map, E-23 System map, E-28 Map editor, E-29 Play | **surface** | « Cartes » → the gallery → the map (the gallery lists tool maps and battle maps as today) |
| E-22 Ship designer | **surface** | tool « Concepteur de vaisseaux » |
| E-24 Generator settings (`…/reglages`) | documents, no tree | the galaxy's commands, as today |
| E-19 Media library | documents, no tree | right: « Médiathèque » |
| E-25, E-26, E-27 Asset library, art direction, generation | documents, no tree | right: « Bibliothèque d'images » |
| E-4 Members, E-14 Settings (with « Outils », E-20), E-18 API access, E-24 History | documents, no tree | right: « Membres », « Paramètres », « Accès par API », « Historique » (GM) |
| E-12 Assistant | panel, any frame | the button (B-171) |
| E-30 Table display | broadcast | E-29 « Écran joueurs » as today |
| `kanevas-sons`: E-31 Sounds (universe), the sonothèque (instance), E-33 bar | documents, no tree; the bar is global | left: « Sons »; right, instance block: « Banque de sons » |

Old sidebar entries: « Rechercher » → the bar's search, `/` and E-17 (« Chercher … dans tout l'univers ») · « Vue d'ensemble », « Comptes-rendus », « Lore » types → the knowledge base's tree · « Cartes » → left tool ·
« Médiathèque » → right · « Outils » section → the left tools (a tool the server lists with `horsBarre` stays out, as today, and is reached from « Cartes ») · « Univers » section → right · « Administration » → right,
instance block · the account → right, account block · the selector → « Changer d'univers » · « Mes univers » and « Systèmes de jeu » → right.

### New screens

| Screen | Reached from | Purpose | Journeys |
|---|---|---|---|
| **E-42 Universe menu** | the universe's name, on every screen of a universe (bar or pill) | the tools (left), the rare functions and the account (right); closes on Escape, on a click outside, on a choice | P-43, P-47, P-48 |
| **E-43 Annex panel** | the « Fiche » button of a selected element of a surface that has a readable sheet (a battle map's token or element, a pin or a graph node of a map of E-11), in every mode — a click only selects (B-167); a sheet chosen in E-44 on a surface (the galaxy and the system map included) | the sheet in read form (E-9's, same guards, GM blocks only for the GM), links navigating inside, a back arrow, « Ouvrir la fiche », close | P-44 |
| **E-44 Quick opening** | `/` outside a field; the bar's or pill's search button (the bar's search field is that button) | one field; tools by name, the functions of the menu's right column the account reaches (B-166), sheets by title / alias / section; keyboard (arrows, Enter, Escape) and touch; a last line to E-17 | P-45 |

The frames themselves are not screens (no address, no state of their own): they are drawn once (`nav-*.html`), and each existing screen keeps its own states.

### States

**E-42** — *empty*: never (the knowledge base is always there); a block with no line is absent. *loading*: the fixed lines at once, the tool entries when the server answers (corrected for slice 1: « Screen details for `kanevas-navigation-univers-menu` »), the list of universes « … » · *error*: « Impossible de charger vos univers. » + « Réessayer », the rest works ·
*lost connection*: the banner, the menu works from what is loaded · *denied*: on « Page introuvable. » (no universe, no role) there is no universe name, hence no menu: the outside frame · *long content*: an 80-character name is
truncated with « … » and a tooltip, 100 universes scroll in their own list.
**E-43** — *empty*: n/a (opens on a sheet) · *loading*: skeleton of the title · *error*: « Impossible de charger la fiche. » + « Réessayer » · *lost connection*: the sheet already shown stays, the banner · *denied / unknown*: « Introuvable. » ·
*long content*: scrolls in the panel.
**E-44** — *empty*: the tools and functions only · *loading*: tools and functions instantly, a thin indicator for sheets · *no result*: « Aucun résultat. » + the full-search line · *error*: the tools and functions still listed, « La recherche a échoué. » · *denied*: a sheet the reader cannot read is never listed ·
*long content*: titles truncated with « … ».

### Matrix

| Role | E-42 | E-43 | E-44 | Pill / bar |
|---|---|---|---|---|
| GM | tools and functions of its role | sheet with its GM blocks (outside Player mode) | tools, functions of its role and sheets | Mode toggle shown |
| GM in Player mode | exactly a player's (corrected for slice 1: « Screen details for `kanevas-navigation-univers-menu` ») | as a player | the menu lines (E-42: « Membres », « Paramètres », « Accès par API » kept, no « Historique ») and a player sheets | toggle shown |
| Player | the tools she may use; « Changer d'univers », account | readable sheets, no GM block | her tools, her functions, readable sheets | no toggle |
| Instance admin with no role in the universe | the **outside** frame, as today, on every universe address (the old `?type=mj` / `?type=outils` ones included): the universe's own screens (tools, « Paramètres », « Membres ») answer « Page introuvable. » to it, as today; the admin manages members from E-5, never through a universe address | — | — | — |
| Instance admin and member | the instance block in addition | as its role | as its role | as its role |
| Account with no role, not an admin | as the instance admin with no role (outside frame, « Page introuvable. »; slice 1: « Screen details for `kanevas-navigation-univers-menu` ») | — | — | — |
| Table account (E-29 / E-30) | a player (an ordinary member; same reference) | as a player | as a player | as a player; E-30 has no frame |

### Phone and tablet

Below 760 px: the bar is the seal, the tool's name and the search button; E-42 over the whole screen in one column (tools, then functions, then the account), 44 px lines; the tree is a drawer from a button of the bar; a surface's
pill is the seal and the tool's name, its commands one « Commandes » menu, its panels and E-43 **bottom sheets**; E-44 full width at the top. From 760 px (iPad): the desktop frame, with 44 px targets under `pointer: coarse` (no width threshold, AD-navigation-univers-7); E-42 on two columns; the tree
keeps its column (it is a drawer only below 760 px: no new breakpoint); safe areas (`env(safe-area-inset-*)`) apply to the pill, the commands and the floating panels because `kanevas-ios` draws the page edge to edge, with no swipe-back gesture and no assumed keyboard: « Retour à … » and the search button are
buttons. Browser full screen is unavailable in that web view: `kanevas-carte-rendu`'s « Plein écran » already falls back to the container taking the window.

### The assistant

Its button leaves the floating bottom-right corner (B-171). On documents it is the **last control of the top bar** (and on the object frame when it is built); on a surface the **last of the commands**; on a phone it is in the bar / the commands menu. Its panel
(380 px, full screen below 760 px, `docs/charte.md`) is unchanged and opens over the right edge of any frame, above a surface's panels. Broadcast has none.

### Neighbouring epics

`kanevas-sons`: « Sons » (left, GM), « Banque de sons » (right, instance block) and the bar E-33 are lines and a global element by registration; `kanevas-agentique`: the agentic library is a line of the instance block, its assistant tools are
unaffected; `kanevas-carte-rendu`: the galaxy's commands column keeps « Plein écran » last-but-assistant; the epic's own screens register their nature. `kanevas-ios` pins the web version (`KANEVAS_WEB_VERSION`) and adds no
chrome: the frame is the web's only; nothing in it needs the app to change, only the page to honour safe areas. Branches carry colliding identifiers (E-41, B-156, P-42 on `main`): the epic's branch catches up with `main` as they enter.

### Components

New or amended, **to be judged by the design-system guardian before construction** (delegated: the guardian's verdict is reported in each slice's design, not decided here): the universe button (seal, name, arrow), the menu (two columns, blocks, line with its sentence), the top bar variant with search button, the
pill, the tool-commands cluster, the floating panel (annex, tool panels) and the bottom sheet, the quick-opening list, the tree of the knowledge base (the existing sidebar items reused: types only), the mode control (« Préparer | Jouer »),
the « Retour à … » control. Reused as they are: the account menu's items, the theme toggle, the cards, the banners, the assistant panel.

### Mockups

`docs/maquettes/nav-menu.html` (the universe menu, GM and player; one column over the whole screen at 390 px), `nav-documents.html` (the documents frame with the tree — drawn with sheets under their type, which the build does not do: types only —, a tool's documents without the tree — the « Cartes » gallery —, and the object frame, not built), `nav-surface.html` (the galaxy with its pill, commands and legend; the annex panel — drawn inside carte-rendu's system panel, which the build does not do: E-43 opens from a « Fiche » button on the battle map and the maps of E-11 —; the battle map in « Préparer » with the « Fiche » button of the selection; the return; the quick opening over a surface; panels as bottom sheets at 390 px), `nav-telephone.html` (phone-only states: the tree as a drawer, a surface's commands folded into one menu). The iPad form is every mockup at 834 px.

## Screen details for `kanevas-navigation-univers-ouverture-rapide`

Slice 2 of `kanevas-navigation-univers` (2026-12-11): the quick opening **E-44**, opened by `/` outside a field and by the search button of the top bar, on every screen of a universe. Needs B-160, B-166 (documents: the choice navigates), journey P-45; architecture AD-navigation-univers-3 and AD-ouverture-1…6 (`ARCHITECTURE.md`, « Design of `kanevas-navigation-univers-ouverture-rapide` »). It builds on slice 1 (`-menu`): the pure function `lignesMenu` and the line `recherche` of `menu.ts` (AD-menu-3, AD-menu-4), the documents top bar and its search button. **Out of this slice**: opening a sheet **beside** on a surface (slice 4, `-annexe`, with E-43; slice 5 for the galaxy and the system map) and the pill's button (slice 3, `-surfaces`); until then every screen of a universe is in the documents frame and every choice navigates. No action in the list (create a sheet…): out of scope.

**Format**: web, desktop and phone (and the iPad's web view, `kanevas-ios`: no keyboard assumed, the button is the way in); keyboard, mouse and touch.

### Information architecture

| Object (the user's word) | What it is in E-44 |
|---|---|
| **Outil** (tool) | a line of the menu's left column (« Outils de l'univers », « Autres outils du système ») the account reaches: name, its one-line sentence, its icon |
| **Fonction** (function) | a line of the menu's right column the account reaches, **that leads to a page**: the universe block (« Médiathèque », « Bibliothèque d'images », « Sons », « Membres », « Paramètres », « Accès par API », « Historique ») and « Mes univers », the instance block (« Systèmes de jeu », « Sonothèque », « Administration », and what later epics register there), the account's « Mes jetons d'API ». Not listed: the theme and « Se déconnecter » (gestures, not places: an action in the list is out of scope), « Changer d'univers » (a disclosure; « Mes univers » stands for it) |
| **Fiche** (sheet) | a sheet of the universe the account reads, as the full search E-17 finds it (title, alias, readable section; AD-63) |
| **« Chercher « … » dans tout l'univers »** | the last line once something is typed: E-17 with the same words |

Vocabulary: « Outils », « Fonctions », « Fiches » are the group titles; the dialog is « Ouvrir… » (its accessible name), the bar's button stays « Rechercher » (slice 1).

### Opening and closing

- **`/`** outside a field, an editor or an open dialog, with no modifier (`saisieEnCours`, unchanged), on any screen of a universe that has the frame (not E-30, `diffuser`): E-44 opens **empty**, the field focused. `/` no longer navigates to E-17 (it did until this slice); E-17 keeps its address and is reached by the last line of E-44 and by its links.
- **The search button** of the top bar (« Rechercher », `Search`, hint `/`; slice 1) opens the same E-44 by click or tap; it no longer navigates to E-17.
- **Closing**: Escape, a click or tap on the veil, the « Fermer » button (phone), or a choice. Focus returns to the element that had it before (the button, or the page). Closing keeps nothing: E-44 reopens empty (no recent list, no remembered words, B-160).
- E-44 is **modal** (`role="dialog"`, `aria-modal="true"`, `aria-label="Ouvrir…"`): focus stays inside; the page behind does not scroll. While it is open, `/` types a slash in the field.

### Layout (from 760 px)

A floating panel centred at the top (84 px from the top, width `min(600px, 100% - 24px)`), over a veil (`--voile`), `--surface`, `--ombre-flottant`, `--rayon-panneau`:

1. **The field** (52 px): `Search` icon, the input (placeholder « Outil, fonction ou fiche… », `maxlength` 100 — the route's ceiling, B-11), the `Échap` hint on the right.
2. **The list**, scrolling on its own (`max-height: min(480px, 100dvh - 200px)`), in groups with their titles, in this order: **Outils**, **Fonctions**, **Fiches**, then the full-search line (no title). A group with no line is absent with its title.
3. **The foot** (from 760 px, fine pointer only): « ↑↓ choisir · ↵ ouvrir · Échap fermer ».

**Lines** (40 px min, 44 px under `pointer: coarse` and below 760 px):
- a **tool**: its 16 px icon, its name (`--texte`, weight 500), its sentence (`--texte-2`, 13 px, one line then « … »);
- a **function**: its icon and its name;
- a **sheet**: its type's icon, its title, then in `--texte-2` the type's singular label (« Personnage », « Lieu »…) and, when only an alias answered (`aliasTrouve`), « alias : <alias> »; a sheet the GM alone reads carries nothing more (no badge: E-44 is a way in, E-17 keeps the details);
- **the full-search line**: `Search` icon, the text `Chercher « <words> » dans tout l’univers` (French quotation marks with their spaces and the typographic apostrophe, as every quoted word of the product's texts; words cut at 40 characters with « … »).

The typed words are marked (`<mark>`, `--accent-texte`, no background) in tool and function names; a sheet's title is marked where a word of the title starts with a typed word. Long names and titles are cut with « … » and carry their whole text as a tooltip (`title`).

**The active line** (`--accent-fond`, `--accent-texte` on its name) is the one Enter opens: the first line of the list after each keystroke; arrows move it.

### What is listed

- **Empty field**: Outils, then Fonctions — every line the account reaches, as the menu shows them (`lignesMenu`, same role, same mode, same tool entries) — and **nothing else**: no sheet, no recent list, no full-search line (B-160).
- **Typed words**: tools and functions whose **name** contains the typed text, case and accents ignored (« para » finds « Paramètres »; « ARTES » finds « Cartes »); sheets from the existing route (`GET /api/univers/:id/fiches?q=<words>`, with `&mode=joueur` for a GM in Player mode), its first **8** in its order; then the full-search line, **always** (it is how one sees more than 8, or the details). No count, of found or hidden sheets.
- The sheets are asked **150 ms after the last keystroke**; an answer that arrives after newer words is dropped. Tools and functions are filtered at once, with no request.

### Keyboard and touch

The field is a `combobox` (`aria-expanded="true"`, `aria-controls` the listbox, `aria-activedescendant` the active line); the list is a `listbox`, each group a `group` named by its title, each line an `option`.

| Key | Effect |
|---|---|
| ↓ / ↑ | next / previous line, across groups, wrapping from last to first and back; the list scrolls to keep it seen |
| Enter | opens the active line (nothing when the list is empty) |
| Escape | closes (the field is never just cleared) |
| Tab / Shift+Tab | stay in the dialog: the field and, on the phone, « Fermer » |
| Home / End, ← / → | move in the field, as in any text field |

A click or a tap on a line opens it; hovering only highlights (nothing needs a hover). **Opening**: a tool or a function **navigates** to its address (the menu's link, `?mode=joueur` kept for every line of the universe tools block while the GM is in Player mode, Cartes and Base included, which the menu opens without it); a sheet **navigates** to its page E-9 (`/univers/<u>/fiche/<id>`, `?mode=joueur` kept); the full-search line to E-17 (`/univers/<u>/recherche?q=<words>`, `mode=joueur` kept). In every case E-44 closes first. (Slice 4 makes a sheet open beside on a surface: the frame decides, AD-navigation-univers-3.)

### States

| State | What the account sees | What it can do |
|---|---|---|
| *empty* (just opened) | the field, Outils and Fonctions | type, choose a line, close |
| *loading* (sheets asked, no answer yet) | the tools and functions matching at once; under them the « Fiches » title with a thin indeterminate bar (`role="progressbar"`, `aria-label="Recherche des fiches"`) in place of its lines; the full-search line. When no tool and no function match, the same without their groups: the « Fiches » title and its bar, then the full-search line, active; « Aucun résultat. » shows only once the answer is in and empty | choose any line already there (Enter on the active line works) |
| *no result* (no tool, no function, no sheet) | « Aucun résultat. » (`--texte-2`, in the list, `role="status"`), then the full-search line, active | Enter leads to E-17 |
| *error* (the route failed, or the connection is lost) | the matching tools and functions still listed; under the « Fiches » title « La recherche a échoué. » (`--danger`, `role="status"`); the full-search line | choose a tool, a function or E-17; typing asks again. No « Réessayer » button: the full-search line is the retry with the same words (E-17 asks the same route and shows its own error), and one more keystroke asks again |
| *denied* | a sheet the account cannot read is never listed nor counted (the route's guards, AD-63); a tool hidden from the role, a disabled tool, a function out of the role (« Membres » for a player, « Historique » in Player mode only, « Administration » for a non-administrator) are absent, as in the menu. No universe, no role: there is no frame of a universe, hence no E-44 (`/` and the outside frame do nothing, as today outside a universe) | — |
| *long content* | an 80-character title or name cut with « … » and its tooltip; 8 sheets at most; a long list (an administrator's functions, many tools) scrolls inside the panel; 100 characters typed at most (`maxlength`) | scroll, or the full-search line |

### Roles

| Role | Outils | Fonctions | Fiches |
|---|---|---|---|
| GM | its tools | the universe block whole, its instance block, « Mes univers », « Mes jetons d'API » | the sheets it reads, GM-only ones included |
| GM in Player mode | a player's (the menu's lines in Player mode) | a player's, as the menu shows them in Player mode: « Médiathèque », « Bibliothèque d'images » under the player's rule (next line), « Mes univers », « Systèmes de jeu », « Mes jetons d'API », plus the instance block if he administers the instance; no « Historique »; « Membres », « Paramètres », « Accès par API » stay, as in the menu (E-42) | as a player (`mode=joueur`) |
| Player (Léa) | the tools her role may use (not a tool hidden from players) | « Médiathèque », « Bibliothèque d'images » when the asset library's tool (`battlemap/assets`, E-25, which a player reads) is enabled in the universe and not hidden from players — the menu's rule (the server lists it, `groupe: 'fonction'`), absent otherwise, « Mes univers », « Systèmes de jeu » (the menu shows it to everyone), « Mes jetons d'API »; **no « Membres »**, « Paramètres », « Accès par API », « Historique » | the sheets she reads only |
| Instance administrator and member | as its role | its role's, plus the instance block | as its role |
| No role in the universe (administrator or not) | no E-44: the outside frame | — | — |

Every refusal is **hidden** (absent), never shown and refused: as the menu (B-158) and the route (AD-63).

### Phone (below 760 px)

E-44 is **full width at the top**: `position: fixed; top: 0; inset-inline: 0`, with `env(safe-area-inset-top)`; no veil margin. The field row holds the `Search` icon, the input (16 px text, so iOS does not zoom) and a 44 px `BoutonIcone` « Fermer » (`X`) instead of the `Échap` hint; no foot. The list's height is the **visible viewport** below the field (`window.visualViewport.height`, followed on `resize`), so the phone's keyboard covers the end of the list, which scrolls, and **never the field**, which sits at the top. Lines are 44 px. The same on the iPad's web view from 760 px: the desktop panel at the top, which the keyboard never reaches.

### Criteria (Given / When / Then)

1. *empty* — Given Antor, GM of « Essai Kanka » in the stub, on a sheet, when he presses `/`, then E-44 opens with the field focused, the groups « Outils » (« Base de connaissance », « Cartes »…) and « Fonctions » (« Médiathèque », « Membres », « Paramètres »…), and no sheet and no full-search line.
2. *typed* — Given E-44 open, when Antor types « a », then « Base de connaissance » and « Cartes » among the Outils, « Médiathèque », « Paramètres » and « Accès par API » among the Fonctions (every tool and function whose name holds an « a », none other) and « Anse-aux-Sels » among the Fiches are listed, then `Chercher « a » dans tout l’univers`.
3. *keyboard* — Given that list, when he presses ↓ until « Anse-aux-Sels » is active and Enter, then E-44 closes and the sheet's page opens; Escape on an open E-44 closes it and gives the focus back.
4. *full search* — Given « a » typed, when he chooses the last line, then E-17 opens with « a » in its field.
5. *no result* — Given E-44 open, when he types « zzqx », then « Aucun résultat. » and the full-search line are shown.
6. *loading* — Given the sheets' answer delayed, when he types « a », then « Cartes » and « Paramètres » show at once and the « Fiches » group shows its bar.
7. *error* — Given the sheets' route failing, when he types « a », then « Cartes » and « Paramètres » are still listed and « La recherche a échoué. » is shown.
8. *player* — Given Léa, player, with a tool hidden from players, when she opens E-44, then neither that tool nor « Membres » is listed, which Antor's E-44 lists; typing a word of a GM-only sheet lists no line for it.
9. *touch, phone* — Given Léa on a 390 px screen, when she taps the bar's search button, then E-44 opens full width at the top with « Fermer », and a tap on a line opens it; with E-44 open and the visible viewport reduced to 390 × 420 (the keyboard, simulated by the viewport's height), the field stays wholly in view at the top and the list ends inside the visible viewport, scrolling.
10. *long* — Given a sheet titled with 80 characters, when it is listed, then its title is cut with « … » and its tooltip holds it whole.
11. *GM in Player mode* — Given Antor on a sheet with `?mode=joueur`, when he presses `/`, then « Membres », « Paramètres » and « Accès par API » are listed as in the menu, « Historique » is not, and typing a word of a GM-only sheet lists no line for it.
12. *no universe* — Given an account on « Mes univers » (outside any universe), when it presses `/`, then no E-44 opens (no `dialog` named « Ouvrir… »); and given an instance administrator with no role in « Essai Kanka », at the universe's address (which answers as an unknown universe), when he presses `/`, then no E-44 opens either.
13. *loading, nothing matching at once* — Given the sheets' answer delayed, when Antor types « sel », then neither « Outils » nor « Fonctions » is shown, the « Fiches » title shows its bar (`role="progressbar"`), the full-search line is active, and « Aucun résultat. » is not shown until the answer is in.

### Components (verdict of the design-system guardian)

Eleven elements judged (2026-12-11): six existing, three new, two folded into the new palette's spec; no token added. The specs are in `docs/charte.md`, « Components of `kanevas-navigation-univers-ouverture-rapide` ».
- **New — Quick opening** (`frontend/src/ui/ouverture-rapide.tsx` and its CSS): the modal frame (veil, floating panel, `dialog`), the field, the list and its lines. Neither `BoiteDialogue` (an `alertdialog` confirmation) nor `Menu` (`role="menu"`, no field): it takes `BoiteDialogue`'s frame tokens and focus trap (`FOCALISABLES`), `ChampCompte`'s combobox contract and `Menu`'s lines.
- **Existing, adapted — the field**: the combobox pattern of `ChampCompte` (`ui/champ-compte.tsx`: `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `autocomplete="off"`, a late answer dropped), borderless, 52 px; its 150 ms delay differs from `ChampCompte`'s 200 ms, so the « last request wins » contract is copied or extracted into a shared hook, not `ChampCompte` reused as is.
- **Existing — tool and function lines**: the `Menu` entry and the *Navigation item* (icon `--texte-3`, hover `--surface-2`, active `--accent-fond` with the name in `--accent-texte`), 40 px (44 px under `pointer: coarse` and below 760 px), the tool's sentence `--texte-2` 13 px on one line; part of the palette's spec. The full-search line is the same line with `Search` and no group title.
- **Existing — sheet lines**: the type icons and their mapping of `LigneFicheLiee` (`ui/ligne-fiche-liee.tsx`), not its layout.
- **Existing — group titles**: the `Menu`'s group title (12 px, `--texte-3`), `role="group"` with an accessible name.
- **Folded into the palette — the match mark**: a `mark` rule scoped to the palette's CSS (`--accent-texte`, no background); never a global `mark` style.
- **New — Waiting band** (`frontend/src/ui/bande-attente.tsx`, or inside the palette's file while it has no other use): the indeterminate bar of *loading*.
- **Existing by tokens — « Aucun résultat. » and « La recherche a échoué. »**: a `<p role="status">` in the list, `--texte-2`, or `--danger` for the failure, the text doubling the colour (WCAG 1.4.1); not `EtatVide`, `ErreurChargement` nor `Alerte`.
- **New — Key** (`<kbd>`): the `Échap` hint and the foot; the `/` of the bar's « Rechercher » button takes the same style; the three local `kbd` styles (`accueil.css`, the battle map editor's, `creer-univers.tsx`) reduce to it later, not migrated by this slice.
- **Existing — « Fermer » on the phone**: `BoutonIcone` with `X`, at 44 px below 760 px and under `pointer: coarse` (a size added to the button's spec, charter § 5).

### Mockup

`docs/maquettes/ouverture-rapide.html`: E-44 over a sheet (documents frame), empty and typed, its loading, no-result and error states, GM and player, at 1280 and 390 px, dark and light (`?theme=clair`).

### Completion of `kanevas-navigation-univers-ouverture-rapide`

- B-166 (documents) → E-44, P-45 steps 1 to 3; B-160 → E-44 *empty*; P-45 failure paths → *no result*, *loading*, *error*, *denied*. Holds.
- E-44 is reached by P-45. Holds.
- Every role has its column (Roles above), E-44 its line in the epic's matrix. Holds.

## Screen details for `kanevas-navigation-univers-menu`

Slice 1 of `kanevas-navigation-univers` (2026-12-11): the universe menu E-42, the **documents** frame (top bar, tree, reading column) and the **broadcast** nature; the sidebar leaves the universe. Needs B-157…B-162, B-165, B-170, B-171 (documents), B-172 (documents and E-42), B-174 (by registration); journeys P-43 (steps 1, 2 up to the gallery, 2 bis on the gallery, 3), P-48, P-49 steps 1-2; architecture AD-navigation-univers-1, 2, 8, 9, 10 and AD-menu-1…7 (`ARCHITECTURE.md`, « Design of `kanevas-navigation-univers-menu` »). The framing above stays the reference; this section fixes what it left to the slice. **Until slice 3** (`-surfaces`), the screens the table « Every current screen » calls surfaces (E-11, E-21, E-23, E-28, E-29, E-22) are drawn in the documents frame **without the tree**; they keep their own content and controls (the assistant's button included: in the bar). **Until slice 2** (`-ouverture-rapide`), the bar's search button and `/` lead to E-17 as `/` does today.

*Correction of the framing's matrix* (mandatary, 2026-12-11): « GM in Player mode — E-42: exactly a player's » is read with B-159 and AD-navigation-univers-2, which keep today's conditions: in Player mode the GM's **tools** are a player's (the entries asked with `?mode=joueur`, as today), « Historique » is absent (`horsModeJoueur`), and « Membres », « Paramètres », « Accès par API » stay, as they do in today's sidebar.

*Roles the framing's matrix leaves out* (mandatary, 2026-12-11, after the UX review): an **account with no role in the universe and not an administrator** gets exactly what the instance admin with no role gets — the outside frame, « Page introuvable. » on every universe address, no menu, no tree; a **table account** (E-29 / E-30) is an ordinary member, a player in this matrix: the player's menu and tree, and E-30 has no frame for anyone. **The tree** shows the same lines to every role (the enabled types, « Vue d'ensemble », « Comptes-rendus »); only « Régler les types » under « Aucun type de fiche activé. » is the GM's, **absent** (not greyed) for a player and for the GM in Player mode, as today. **The outside frame** is the same for every account. **Hidden or denied**: a line a role lacks is absent, never greyed; its address opened directly (a link, a bookmark) answers « Page introuvable. » **inside the documents frame without the tree** for an account with a role (the bar with the universe button and the menu, no tool name, no current line), in the outside frame for an account without one. The « Mode » toggle is absent for a player.

*Journeys of this slice*: P-43 (steps 1, 2 up to the gallery, 2 bis on the gallery, 3), P-48 (with its failure paths and the administrator without a role), P-49 steps 1-2, and P-47 step 3 for the tree's drawer (the drawer is this slice's). E-30's journey is P-46 step 3: its display does not change, only its declaration (`nature: 'diffuser'`), proven by the registry test.

### E-42 Universe menu — lines

The menu is computed by one pure function, `lignesMenu` (AD-menu-3), from the universe read, the account (`/api/moi`), the mode, the tool entries of the server and the registry. **A line shows only when a registered screen answers its address** (`ecranEnregistre`), never greyed; a block with no line is absent with its title. Order is fixed as below; the tools of the server keep the server's order inside their group. The menu holds **nothing but these lines**: no list of recent sheets, nor any sheet (B-160).

**Left column**

| Block title | Line | Sentence (`phrase`) | Address | Shown to |
|---|---|---|---|---|
| « Outils de l'univers » | « Base de connaissance » (icon `BookOpen`) | « Vue d'ensemble, fiches par type, aventures, comptes-rendus » | `/univers/:ref` | everyone with a role |
| | « Cartes » (`Map`) | « Les cartes de l'univers : galaxie, battle maps, cartes illustrées » | `/univers/:ref/cartes` | everyone with a role |
| | each tool entry of `groupe: 'univers'` (today « Concepteur de vaisseaux », `Rocket`, « Dessiner un vaisseau et chiffrer son coût ») | the module's `phrase` | `/univers/:ref/outils/<module>/<outil>` | as the server lists it (enabled, visible to the role; a GM in Player mode asks with `?mode=joueur`) |
| « Autres outils du système » | each tool entry of `groupe: 'systeme'` (none outside the trial module) | the module's `phrase` | idem | idem |

A server entry whose client declares `ligne` (AD-menu-2: « Galaxie », the battle map's « Cartes ») is **not** a line: it belongs to the line it names (« Cartes ») and is reached from the gallery, as today with `horsBarre`. An entry the client does not know is absent (today's rule).

**Right column**

| Block title | Line (icon) | Address | Shown to (today's condition) |
|---|---|---|---|
| « Pour l'univers » | « Médiathèque » (`Images`) | `/univers/:ref/mediatheque` | everyone with a role |
| | each tool entry of `groupe: 'fonction'` (today « Bibliothèque d'images », `Images`: the battle map's asset library, E-25…E-27) | `/univers/:ref/outils/<module>/<outil>` | as the server lists it |
| | « Sons » (`Music`, line `sons`; the library of the universe, E-31) | `/univers/:ref/sons` | everyone with a role (the link keeps the Player mode) |
| | « Membres » (`ContactRound`) | `/univers/:ref/membres` | role `mj` (Player mode included, as today) |
| | « Paramètres » (`Settings2`) | `/univers/:ref/parametres` | role `mj` (idem) |
| | « Accès par API » (`KeyRound`) | `/univers/:ref/acces-api` | role `mj` (idem) |
| | « Historique » (`History`) | `/univers/:ref/historique` | role `mj`, outside Player mode |
| | « Changer d'univers » (`ChevronsUpDown`) | — (opens the list below) | everyone |
| « Pour l'instance », or « Systèmes » when it holds « Systèmes de jeu » alone | « Systèmes de jeu » (`Dices`) | `/systemes` | everyone (today: the selector's link) |
| | « Sonothèque » (`Music`, line `sonotheque`; the global library, E-33) | `/sons` | accounts that are a GM somewhere (`/api/moi` `mjQuelquePart`) |
| | « Administration » (`ShieldCheck`) | `/administration` | accounts of the group `parents` (B-6) |
| « Compte » | the account's head: initial, name, login, « · administrateur » for the group `parents` (today's account menu) | — | everyone |
| | « Thème » with « Clair », « Sombre », « Système » (today's choice, the current one marked) | — | everyone |
| | « Mes jetons d'API » (`KeyRound`) | `/compte/jetons` | everyone |
| | « Se déconnecter » (`LogOut`) | today's sign-out | everyone |

Right-column lines have **no sentence** (rare functions: a name is enough). The links of the tool lines keep `?mode=joueur` while the GM is in Player mode (today's `garderMode`); the other lines do not (as today). Lines of later epics (« Sons », « Banque de sons », the agentic library) enter by registration — a tool entry with its `groupe`, or a line of `menu.ts` with its condition (AD-navigation-univers-2) — and none is built here.

**« Changer d'univers »** is a disclosure (`aria-expanded`): opened, it lists under itself the account's universes as today's selector did (seal, name truncated with « … » and its tooltip, role pill, a check on the current one; the list scrolls inside its own box past 8 lines, so 100 universes never push the account block away), then « Mes univers » (`Library`, `/`). Loading: one line « … »; error: « Impossible de charger vos univers. » and « Réessayer » (`Bouton petit`), the rest of the menu works.

**The current line** carries `aria-current="page"`: the line the screen declares as its tool (`outil`, AD-menu-1), e.g. « Base de connaissance » on a sheet, « Cartes » on a map or the galaxy, « Membres » on E-4.

### E-42 — behaviour

- **Opening**: the universe button of the top bar (seal, universe name truncated, role pill as today, `ChevronDown`), `aria-haspopup="dialog"`, `aria-expanded`. The menu is a non-modal dialog (`role="dialog"`, `aria-label="Menu de l'univers"`), so `/` does nothing while it is open (`saisieEnCours`).
- **From 760 px**: a panel hung under the button, two columns (left 320 px, right 280 px, gap `--e-6`), `max-height: calc(100dvh - 72px)`, each column scrolling on its own; `--ombre-flottant`, `--rayon-panneau`, background `--surface`. Focus goes to the current line (else the first); Tab walks left column then right; **Escape**, a click outside, or choosing a line close it and give the focus back to the button.
- **Below 760 px**: over the whole screen (`position: fixed; inset: 0`, safe areas), one column — the left blocks, then the universe and instance blocks, then the account —, a head with the universe's seal and name and a close button « Fermer » (`X`, 44 px); every line 44 px high; the page under does not scroll.
- **Lines**: icon 16 px, name (`--texte`, weight 500) and, for the left column, the sentence under it (`--texte-2`, `--t-13`, on two lines at most, then « … »); 40 px high from 760 px with a fine pointer, **44 px under `pointer: coarse`** (AD-navigation-univers-7) and below 760 px. Long names truncate with « … » and a tooltip.
- **Roles**: GM — every line of its role; player — no « Membres », « Paramètres », « Accès par API », « Historique »; GM in Player mode — see the correction above; instance admin and member — the instance block's « Administration » in addition; instance admin with no role — no menu (outside frame, « Page introuvable. » on the universe's screens, as today).
- **States**: *empty* never (« Base de connaissance » is always there) · *loading* the fixed lines at once, the tool entries when they come (no placeholder: a group appears whole) — this replaces the framing's « tools of the registry at once »: the tools are listed by the server (AD-navigation-univers-2), so they cannot be there before its answer · *error* of the tool entries: the fixed lines only, no message — deliberate, as today's sidebar, which shows no tool section on the same failure (principle: what the product does already); the filtering of the entries is proven by the route's tests, not on the screen · *error* of the universes: inside « Changer d'univers » as above · *lost connection*: the banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. » under the bar (the common banner); the menu stays open and works from what is loaded, its links navigate (the screen they open shows its own lost-connection state) · *denied*: no menu (outside frame) · *long content*: truncation and own scroll as above.

### The documents frame (top bar, tree, reading column)

**Top bar** (`header.haute`, 56 px, `--surface`, bottom rule `--bord`), left to right:
1. the **tree button** (`PanelLeft`, icon only — no visible label, the mockup's « Arbre » is superseded —, `aria-label` « Arbre de la base de connaissance », `aria-expanded`), **below 760 px and on screens with the tree only** (from 760 px the tree is a column);
2. the **universe button** (opens E-42); below 1100 px without its role pill, below 480 px the seal and the chevron only (the name heads the full-screen menu), so the tool name keeps its room;
3. the **tool name**: the libellé of the line the screen declares (`outil`), a link to that line's address (« Base de connaissance » → the overview); absent if the screen declares none;
4. the **breadcrumb**: today's crumbs **minus the universe's** (the universe is the button), same folding rules; from 760 px on the bar, **below 760 px on a second row under the bar** (today's phone folding kept: nothing of the breadcrumb is lost, B-170);
5. space;
6. the **search button**: « Rechercher » with the hint `/` (`Search`; below 1100 px the icon only, 44 px, `aria-label="Rechercher"`); until slice 2 it opens E-17 (keeping `?mode=joueur`), and `/` does the same as today;
7. the **Mode MJ / Mode Joueur** toggle (GM only, unchanged: `BasculeMode`);
8. the **assistant slot** `#assistant-bouton` (AD-navigation-univers-8): E-12's button, a 36 px icon button (44 px under `pointer: coarse`), **last** of the bar. The floating bottom-right button is gone.

**States of the bar**: *universe loading* (before `GET /api/univers/:ref` answers): the universe button shows a skeleton seal and « … », disabled; the tool name and the search are there at once · *universe error* (the account's universes, `GET /api/univers`, failed): the screen keeps its own content or error, as today; the universe button shows « … » and **stays usable**: it opens E-42 with « Changer d'univers » unfolded on « Impossible de charger vos univers. » + « Réessayer », then « Mes univers »; the rest of the menu works as usual (its tool and role-dependent lines come from the current universe and the tool entries, not from the failed list), so there is always a way out (« Mes univers », « Se déconnecter ») · *long content*: the universe name truncates with « … » and a tooltip (max 240 px from 760 px), the tool name likewise (max 200 px from 760 px; below 760 px see the phone), the breadcrumb folds as today (middle crumbs into « … », the last kept) · *lost connection*: the bar does not change, every control stays usable; the banner says it · *no tool* (« Page introuvable. », the assistant screen): no tool name, the rest as usual.
**Phone (below 760 px)**: the bar holds, left to right, the tree button (tree screens), the universe button (seal and chevron below 480 px), the tool name, then the search button, the **Mode** toggle as a 44 px icon button (`Crown` / `User`, `aria-label` « Mode MJ » / « Mode Joueur », `aria-pressed`; GM only) and the assistant's button, all 44 px; the breadcrumb on its second row. **What shrinks first**: every control keeps its 44 px; the tool name alone takes the remaining width (`flex: 1 1 auto; min-width: 0`), truncated with « … » and its tooltip — at 390 px the GM on a sheet (four controls of 44 px — tree, search, Mode, assistant — plus the 60 px universe button, five gaps of `--e-1`, padding `--e-3` on each side: 390 − 176 − 60 − 20 − 24) leaves it about 110 px; under 48 px of room it is hidden (the current line of E-42 still names the tool). Nothing wraps, nothing overflows. Nothing is folded into a menu on documents (the « Commandes » menu is the surface's, slice 3).

Under the bar: the **banners** (lost connection, Player mode), unchanged; the stub banner stays above everything. At the foot of the frame: the **foot slot** `#pied-cadre` (the sounds' player bar `BarreLecteur` of `kanevas-sons` is mounted at the foot of the frame, B-174; the slot stays empty when nothing plays).

**The tree** (screens declaring `arbre: true`: E-3 overview, E-8 sheet list, E-9 sheet (both its addresses), E-13 reports, E-17 search): a column of 240 px on the left of the reading column from 760 px (`--fond-lateral`, today's sidebar background, right rule `--bord`, own scroll), holding, as today's sidebar did: « Vue d'ensemble » (`LayoutGrid`), « Comptes-rendus » (`NotebookPen`), then the group « Lore » with the enabled types in the server's order (« Aventures » among them, each with its icon); the open sheet lights its type, the open list its type (today's `itemCourant`). Its states are today's: loading three skeleton lines « Chargement des types », error « Impossible de charger les types. » + « Réessayer », none « Aucun type de fiche activé. » (+ « Régler les types » for the GM; a player and the GM in Player mode get the sentence alone); *lost connection*: the tree already loaded stays and works (its links navigate), the banner says it; *long content*: a type's name truncates with « … » and a tooltip, many types scroll in the column (or the drawer). « Aventures » is a sheet type (`aventure`, AD-127), so B-162's « the adventures » are that type's line, lit on an adventure. **Below 760 px** it is a drawer from the left (85 % of the width, max 320 px) with a veil, opened by the tree button, closed by Escape, the veil, or a choice (focus in, then back to the button), lines 44 px. No sheet is listed under its type (B-162).

**The reading column** is today's `main.principal` (1000 px). Screens without the tree centre it in the width the tree would have taken.

### Outside a universe (AD-navigation-univers-9)

The home, « Systèmes de jeu », the system spaces, administration and « Mes jetons d'API » keep **today's sidebar and top bar**, with one change: the **account** leaves the sidebar's foot for the **top right of the top bar** — a button (initial and name; the initial only below 760 px) opening today's account menu (theme, « Mes jetons d'API », « Se déconnecter »). The system spaces keep their own groups (AD-espace-systeme-1). An address of a universe the account has no role in (admin included) gets this frame, as today. States of the account button: *account loading* (`/api/moi` pending): a skeleton circle, disabled · *error*: the screen's own error, as today (without an account there is no page); the button shows a neutral `User` icon, disabled · *long name*: truncated with « … » and a tooltip (max 200 px) · *lost connection*: unchanged, its menu works (« Se déconnecter » shows the common error if the call fails).

### Broadcast (B-165)

E-30 (`…/battlemap/cartes/:cid/affichage`) declares `nature: 'diffuser'`: mounted outside every frame — no bar, no menu, no tree, no assistant slot, no banner — exactly as `sansCadre` did. Its states are those of « E-30 — Table display » (« En attente du MJ », « Reconnexion… » on a lost connection — it has no banner —, « Page introuvable. » on a hidden map), unchanged.

### Every registered screen: its declaration in this slice

| Screen file | `nature` | `arbre` | `outil` (current line) |
|---|---|---|---|
| `vue-ensemble`, `fiches`, `fiche` (both), `comptes-rendus`, `recherche` | documents | yes | `base` |
| `cartes`, `carte`, `battlemap-jeu` | documents | no | `cartes` |
| `outil`, `outil-cible`, `outil-interieur`, `outil-reglages` | documents (from the tool's client, AD-menu-1) | no | the tool's line, or the line its client names (`swn/galaxie`, `battlemap/cartes` → `cartes`) |
| `battlemap-assets` | documents | no | `battlemap/assets` |
| `mediatheque`, `membres`, `parametres`, `acces-api`, `historique` | documents | no | the line of the same name |
| `battlemap-affichage` | **diffuser** | — | — |
| `assistant`, `systeme-ancien`, and the screens outside a universe | documents | no | none |

### Mockup of the slice

`docs/maquettes/menu-univers.html` (self-contained; dark by default, light with `?theme=clair`; look at it at 1280, 834 and 390 px): E-42 opened by the GM on a sheet, by Léa (player) with « Changer d'univers » unfolded, by the GM in Player mode; « Cartes » chosen (the gallery without the tree); the states (universes loading and in error, tree loading, in error and with no type, lost connection); the phone (the menu over the whole screen, the tree drawer, the breadcrumb on its second row); the outside frame with the account top right; E-30 with no frame. It supersedes, for this slice, `nav-menu.html`, `nav-documents.html` and `nav-telephone.html`; where it and this text differ, the text wins.

### Components (verdict of the design-system guardian, 2026-12-11)

Eleven elements judged, six existing and five new; no token added. The specs are in `docs/charte.md`, « Components of `kanevas-navigation-univers-menu` ». **Existing**: the universe button (`Sceau`, `PastilleRole`, `ChevronDown`), the menu line (the charter's *Navigation item*, variant « phrase »), the block title (the *Navigation item* group title), the account block (`Avatar`, the `Menu` entries, the theme choice of today), the tree column and its drawer (*Navigation item*, `BoutonIcone` `PanelLeft`, the states of `ui/etats.tsx`), the account button of the outside frame (*Avatar* button, variant « initial only » below 760 px), E-30 without frame, the banners (`Bandeau`) and the `#pied-cadre` slot. **New**: the menu panel (not `Menu`: a non-modal `role="dialog"` of links), the « Changer d'univers » disclosure, the documents top bar (its pieces `BasculeMjJoueur`, `BoutonIcone`, `Bouton` reused as they are). Two corrections of this text, from the verdict: the lines of the **right** column carry no sentence, and every line, right or left, shows the current one with `--accent-fond` / `--accent-texte` and `aria-current`; the disclosure's icon is `ChevronsUpDown` (the mockup's `ChevronDown` is superseded). The mockup keeps its own variables; the code uses only the tokens of `frontend/src/ui/tokens.css`.


### E-5 Administration — the panels « Tags de sons » (E-37) and « Purge des sons » (E-38) (`kanevas-sons-administration`)

*Mockup*: `docs/maquettes/e37-administration-sons.html` (E-37 with a removal dialog, E-38 with its confirmation, E-23's level choice); the text prevails.
Both panels sit in E-5 under « Limites », full width, seen by the instance admin only (« Page introuvable. » for anyone else, as the
screen; the instance routes answer 404 to a session that is not the admin's, AD-86). Both read the same service as the API (AD-sons-6).

**E-37 Tags de sons.** Intro line: « Les tags génériques des sons : ceux des filtres de la bibliothèque et de la bibliothèque globale. » (the word is « tag »
here, as in the panel's name: « étiquettes » stays the sheets' labels, AD-118). One block per category, in its order: its name, the number of values (« 3 valeurs », « 1 valeur », « 0 valeur »), « Renommer », « Retirer »; under it the
values as rows (name, « N sons », « Renommer », « Retirer »). « Ajouter une valeur » at the foot of a category (a field labelled « Nouvelle valeur » and « Ajouter »),
a field « Nouvelle catégorie » and « Ajouter une catégorie » under the last block. **« Renommer »** swaps the name for a field in place, focused,
holding the current name: Enter saves, Escape or « Annuler » puts the name back; « name taken » and « empty or over 40 » read under that field, the
entry kept. The same two messages read under the add fields. A count reads « 0 son », « 1 son », « N sons ». Names are 1 to 40 characters, unique in their scope (two values of one category, two
categories), compared without case. A rename shows the new name at once in every filter of E-31 and E-33 (nothing is stored on a sound
but the value's id). **Order**: values and categories keep the order they were added; the screen does not reorder them (outside the slice).
**Removing** a value or a category opens a dialog (`Fenetre`, danger) that first reads `GET …/compte`: « Retirer la valeur « Épique »
de la catégorie « Genre » ? 14 sons la portent ; ils la perdent, rien d'autre ne change. » (a category: « …la catégorie « Genre » et ses
6 valeurs ? 31 sons portent au moins une de ses valeurs… »; zero: « Aucun son ne la porte. »). The count is read when the dialog opens,
and again when « Retirer » is pressed: if it moved, the dialog shows the new count and asks again (« Le compte a changé : 15 sons. »)
instead of removing. While the dialog reads the count it shows « Comptage… » with « Retirer » inactive. Dialog buttons: « Annuler » (focused) and « Retirer ».
After an add, a rename or a removal the list reloads with the previous rows kept readable and their buttons inactive. Removing a value deletes its `sons_tags` rows and nothing else; a sound keeps its name, file, type, own tags and Notes.

| State (E-37) | What is read | Gestures |
|---|---|---|
| loading | skeleton of two blocks | — |
| read failed | « Impossible de charger les tags. » | « Réessayer » |
| permission refused | not a screen state: the panel is absent from E-5 for anyone but the admin and the address answers « Page introuvable. » (a session that lost the admin right meanwhile reads « Page introuvable. » at its next read) | — |
| empty (every category removed) | « Aucune catégorie. Les sons n'ont pas de tags génériques. » | « Ajouter une catégorie » |
| counting (dialog) | « Comptage… », « Retirer » inactive | « Annuler » |
| a category with no value | « Aucune valeur. » in its block, under the header | « Ajouter une valeur » |
| name taken | « Ce nom existe déjà. » under the field, the entry kept | change it |
| name empty or over 40 | « Entre 1 et 40 caractères. » | — |
| count unreadable | in the dialog « Impossible de compter les sons touchés. » and « Retirer » inactive | « Réessayer », « Annuler » |
| save failed | « L'action n'a pas abouti. Réessayez. » under the row, the entry kept | repeat |
| removed meanwhile | the value was removed by another session: « Cette valeur n'existe plus. » (404), the list reloads | « Fermer » |
| connection lost | the banner; every button inactive, entries kept | — |
| filter empty | not applicable: the panel has no filter nor search, so nothing can be filtered to nothing | — |
| long content | a 40-character name is cut with a tooltip; a category with more than 30 values keeps its rows scrolling in the block (max-height) | — |

Under 760 px the row of a value stacks: name and count, then the two buttons at full width.

**E-38 « Purge des sons ».** Intro line: « Ce qui n'est plus dans aucune bibliothèque. Chaque case part décochée : cochez ce que vous effacez. » A table in two groups and a box per line (no « Tout cocher »: the owner decides sound by sound, AD-sons-6).
Column headings: « Sons sans bibliothèque » (the group's name, over the box column's neighbour), « Type », « Libère », « Sections »; the second group has « Fichiers inutilisés » and « Libère ». *Sons sans bibliothèque*: name, type, « Privé » pill when it is, the size its bytes would free, e.g. « 4,2 Mo », or « 0 Mo — fichier
partagé avec un son conservé » when another sound that stays uses the same bytes (the line is still listed, it frees nothing and says so),
and, when sections carry it, « Portée par 3 sections » (« Portée par 1 section » for one; « — » when no section carries it) (a number, the admin sees all; the sections are not named). *Fichiers inutilisés*: the
size, labelled « Fichier inutilisé » (a former file after a replacement, or what a purge of the sound alone left); no name.
Every box starts **unticked** (the admin ticks what he erases; the request names exactly the ids ticked).
Under the table the summary « 2 sons et 1 fichier cochés — 9,8 Mo libérés » and « Effacer les sons cochés » (danger, inactive while nothing
is ticked). The confirmation names what leaves: « Effacer 2 sons et 1 fichier, 9,8 Mo ? Les sons restent sous leur nom comme « son
manquant » dans les 3 sections qui les portent. Un fichier effacé ne se rattrape pas. » with « Annuler » focused and « Effacer » (danger) beside it. After success: the list reloads,
« 2 sons et 1 fichier effacés. » in a status line; a line that is no longer an orphan by then (erased by another session, or taken back into a library) is not an error (« 1 déjà effacé », in the same status line); an identifier that never named a sound or a file is `invalide` and nothing is erased; the failure texts of the table below (« partial failure », « total failure ») read in that line too.
The list shows no description nor Notes of a sound (rule 8 of `docs/donnees.md`).

| State (E-38) | What is read | Gestures |
|---|---|---|
| loading | skeleton of the table | — |
| permission refused | as E-37: the panel is absent from E-5 for anyone but the admin, the address answers « Page introuvable. » | — |
| nothing orphan | « Aucun son à purger » | — |
| read failed | « Impossible de charger la purge. » | « Réessayer » |
| nothing ticked | the summary reads « Rien de coché », the button inactive | tick |
| erasing | the button « Effacement… » inactive, boxes locked | — |
| one group empty | a group with no line keeps its heading and reads « Aucun son sans bibliothèque. » or « Aucun fichier inutilisé. » under it; the summary and the button count the other group only | — |
| total failure | « L'effacement n'a pas abouti. Réessayez. » in the status line; nothing is erased as far as the screen knows, the boxes unlocked and the ticks kept | « Effacer les sons cochés » again |
| filter empty | not applicable: the panel has no filter nor search | — |
| partial failure | « 2 effacés, 1 n'a pas pu l'être. » with the lines that stay ticked | « Effacer les sons cochés » again |
| shared bytes | the line says « fichier partagé avec un son conservé », 0 Mo; erasing it removes the sound and keeps the file | — |
| connection lost | the banner; the button inactive, the ticks kept | — |
| long content | a long name is cut with a tooltip; more than 100 lines: the first 100 and « Charger la suite » (the list is read by pages, never a count of the rest) | — |

Under 760 px each line of both groups becomes a block (box and name, then type, size, sections), the mockup included; the group headings stay.

**E-23, the level « Administrateur »** (B-140). The form's segmented control « Niveau », shown for a « Tous mes univers » token, offers
« Lecture » and « Écriture »; for the instance admin only it offers a third segment « Administrateur », with the note « Écriture sur tout ce
que vous lisez, plus les tags et la purge des sons. N'ouvre aucun univers que vous ne lisez pas. » The segment is not drawn for any other
account, nor for a token tied to chosen universes or to a system. The list shows the level as « Tous les univers — Administrateur ». If the
account stops being the admin the token reads « Administrateur — inactif (compte non administrateur) » and acts as « Écriture » (AD-144); the
admin's E-5 token table shows the level the same way. Editing the accesses of an « Administrateur » token to a chosen-universes form
drops the level (the control is not offered).

| State (E-23, level) | What is read | Gestures |
|---|---|---|
| « Tous mes univers » unticked after « Administrateur » was chosen | the segment disappears and the level falls back to « Écriture », with the line « Le niveau Administrateur ne vaut que pour tous les univers. » | choose again |
| the account stops being admin while the form is open | creation refused: « Ce niveau est réservé à l'administrateur. », the segment is removed, the form keeps its other entries | pick another level |
| creation failed | the form's usual « Le jeton n'a pas pu être créé. », the entries kept | repeat |

Roles (the admin has no admin right on E-33 to E-36: there he is the GM or the player he is in each universe, nothing more):

| Role | E-37, E-38 | E-23 third level | E-5 entries « Tags de sons » / « Purge des sons » |
|---|---|---|---|
| instance admin | yes | offered | shown |
| a GM, a system's GM, a player | « Page introuvable. » | never drawn | not drawn |

In the admin's E-5 token table an inactive « Administrateur » token reads « Administrateur — inactif (compte non administrateur) » like E-23.
Player mode does not exist for these panels (the admin's own state, not the GM's).

*Components* (verdict of the design-system keeper, `docs/charte.md` « Sound administration »): `Panneau`, `Bouton`, `Champ`, `Fenetre` danger, `Case`, `Pastille`, `ChoixSegmente` (third segment), states of `ui/etats.tsx`; two new ones, the category block and the tick list.

E-35 by role: the GM outside player mode plays; a player, the GM in player mode, the instance admin who is not a GM of the universe and a GM of a system alone (no GM role in the universe): no button, 404 address.

**Mockups** (`docs/maquettes/e31-table-lecteur.html`: E-34 + E-35; `e31-bibliotheque-sons.html`: E-31 + E-32) — E-34 + E-35 (the table with the bar, the structuring screen)
and E-31 + E-32. E-36, E-37 and E-38 follow the sheet and the administration conventions already in the charter.

### What `kanevas-sons-table` builds of E-35 (and the table half of E-34)

**Who and where.** `/univers/:id/fiches/:fid/table`, reached by the « Table » button of E-9 (header actions, after the existing
ones), for a **GM outside player mode** only: the button is absent for a player and in player mode, and the address answers the
page « Page introuvable. » to them, like any unknown address (the read it makes answers `introuvable`, AD-table-1). The button is
shown on every sheet, with or without sounds: an empty table says so (below). Page title: the sheet's title and a pill « Table »;
a link « Retour à la fiche » to E-9 sits above the groups.

**Groups.** One group per section **that carries at least one entry**, in the order of the sections (the GM reads all of them); the
group's heading is the section's title. In a scenario each scene is a section, so one group per scene. A section with no sound is not
a group, and nothing counts the sections left out. Inside a group, the entries in their order, one toggle button each:
« ▶ <libellé, else the sound's name> » at rest, « ■ » on while it plays (`aria-pressed`), then, inside the button after the label, in small text the **playing mode** (fond,
musique, bruitage — the entry's `lecture` when it has one, else the sound's type) and « boucle » when it loops; the entry's
`consigne` (a GM note) is shown under the button, as text. The same sound in two entries is one sound: it plays once, and the click on
either button stops it (AD-table-2).

**Volumes.** A block « Volumes » under the groups: general, fonds, musiques, bruitages (four sliders, labelled, 0–100 %, 100 % at
opening). A volume per sound lives in the list of what plays (E-34): each playing sound has its own slider, the `Curseur` *compact* variant in its pill; `kanevas-sons-table-regles` added it to the bar built by `-bibliotheque` (which had the general and per-type volumes only). All of them are memory
only (reset at reload, AD-sons-5), and the same controls as the bar's: the table shows the block, the bar the list.

**Playing** follows B-137 (rules in AD-table-2): a click starts the sound with a 1.5 s fade-in; a second click stops it with a 1.5 s
fade-out (the button is « on » until the fade ends); a music replaces the playing music in a crossfade of 1.5 s; a background
loops and can join other backgrounds; an effect plays once, over the rest; a sound that ends by itself leaves the list. « Tout
couper » (the bar's) fades every sound out at once.

**Preload.** On opening, the table fetches and decodes the sounds of its entries whose file is at most 8 MB, four at a time, so the
click starts at once; a bigger file is not fetched: its click opens it as a streamed media element read by ranges (AD-sons-4), which
starts before the whole file is there. A preload that fails marks nothing: the click tries again. Leaving the table releases what
was decoded and does not play; what plays keeps playing (AD-sons-5).

**States.** *Loading* « Chargement de la table… » (the groups and the volumes absent). *Error* of the read: the E-9 error alert
« Impossible de charger la table. » with « Réessayer ». *No sound at all*: « Aucun son sur cette fiche. » and the link « Ajouter des sons
à une section » to E-9 (E-36). *Missing sound* (a GM's entry whose sound was removed, or never placed): a disabled button « Son
manquant : <nom> » with the description and where to find it in small text, playing nothing, and « Placer le son » that leads to the section
on E-9 (E-36). *File not found at the click* (the sound exists but its file does not answer): the button keeps « ▶ », says « Fichier
introuvable » beside it (the one text, also in « Components ») and plays nothing; the next click tries the file again, and the text leaves at the next click (« Démarrage… » then shows) and does not come back unless the file fails again, so a brief network cut does not kill the button until reload. *The browser blocks sound*: the first click starts the audio
context itself; if the browser still blocks, the bar shows « Cliquer pour activer le son » (E-34). *Starting a big file* (read by ranges) and *preload in progress*: a click on an entry whose sound is not yet playing sets the button `aria-busy` and shows « Démarrage… » beside it until the sound is heard, a second click meanwhile being ignored; after 10 s without sound, or if the ranged stream fails, or if the browser still blocks the audio (the bar's « Cliquer pour activer le son » then shows), « Démarrage… » gives way to « Fichier introuvable » and the button is usable again (a decoded sound starts at once and shows nothing); the preload itself shows nothing, the click never waits for it. *Offline* (the read, or a file, fails because the server does not answer): the table already shown stays, what plays keeps playing, a click on a sound not yet loaded shows « Fichier introuvable » like above, and a failed read shows the error alert with « Réessayer », and « Réessayer » shows « Chargement de la table… » again; a stream that breaks while it plays makes the sound leave the list like one that ends. The table shown carries no offline mark of its own: the one signal is the text at the click, and the sounds listed are the ones the GM placed, so a stale table misleads nothing. *Refused* (a player, the GM in player mode, a sheet of another universe): no state of the screen, the address answers « Page introuvable. » and the button is absent (AD-table-1). *Extreme content*: a long label wraps in its button (never cut, never wider than the screen), a scenario of 30 scenes or 100 buttons scrolls as one column of groups, and the volumes and the bar stay reachable. *Another table or sheet opened*: the
sounds keep playing, the buttons of the new table show « on » for the ones that play (identity is the sound).

**Layout.** The mockup `e31-table-lecteur.html` (frames table, table with no sound, bar blocked, light, 390 px) is the reference for the layout only; where it differs from the text above (the group title's « — fond, musique », the mode inside the button's label, the glyphs ▶ ■ ♪, a frame « rien ne joue » that belongs to E-34, the link « Retour à la fiche » absent from the frames, the « (E-36) » label that is not a text of the screen, no GM note, no missing sound), the text wins;
buttons wrap, the bar goes to the next line on a phone, targets are at least 34 px high, every control has a text label, the order of the
tab key is the groups' then the volumes' then the bar's. Colours only through the tokens.

**Components** *(verdict of the design-system guardian, `kanevas-sons-table`; the specs of the new ones are in `docs/charte.md`, « Components of `kanevas-sons-table` »)*.
- Existing, taken as they are: the « Retour à la fiche » link of the sheet screens; `Pastille` neutral for « Table » in the title (the mockup's serif `.pill` is not shipped); the group title (13 px `--texte-2`); the mode and « boucle » as 12 px text inside the button after its label (the button's accessible name stays the label), the GM's note as 12 px text (`--texte-3`) under it; `Curseur` for the four volumes (`min` 0, `max` 1, `pas` 0.05, value in percent; the mockup's bare track is ignored, no `Panneau` frame); a missing sound is a disabled neutral `Bouton` (`aria-disabled`) with its description and a small `Bouton` « Placer le son »; « Fichier introuvable » in `--danger` 12 px beside the button, the button keeping its « ▶ »; `Chargement`, `ErreurChargement` (« Réessayer ») and `EtatVide` (link « Ajouter des sons à une section ») for the states; `Bouton` neutral « Tout couper »; `Pastille` sense `mj` with the `volume-x` icon for « Cliquer pour activer le son ».
- New: **Entrée de son** (`frontend/src/ui/entree-son.tsx`, built by `kanevas-sons-table`) and **Barre du lecteur** (`frontend/src/ui/barre-lecteur.tsx`, built by `kanevas-sons-bibliotheque`, E-34, which this tranche only reuses and extends with the per-sound volume).
- Variants to register: `Curseur` *compact* (70 px, label visually hidden but read); `Pastille` sense `mj` as a button *without* chevron nor `aria-haspopup` (today any `onClick` adds both).
- The mockup's `--vis` and `--vi` are not tokens: the code takes `--accent` and `--accent-texte`; icons are Lucide (`play`, `square`, `music`), never the glyphs ▶ ■ ♪. No token is added.
