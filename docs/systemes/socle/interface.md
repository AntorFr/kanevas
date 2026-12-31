# Interface: shell, navigation, roles, states

The frame every screen shares: the format, the sidebar and the top bar, the navigation outside and inside a universe, the matrix of roles × screens × actions for the screens of the socle and the rules the other matrices follow, the shared states and texts, the shell components of the visual identity, and the mockups. Screen contents are in the page of their subsystem; accounts and administration are in [acces.md](acces.md).

## Needs

- **B-12** — A GM switches their reading to Player mode on a sheet, a map or a search to see what a player at their table who authors no section would see. *(P-3, in `../fiches.md`)*
- **B-28** — Every page requires sign-in; no content is served without an account, and `/healthz` states only the name and the version. *(P-1)*
- **B-29** — Each screen has its states: empty, loading, error, lost connection, refusal (hidden or explained), long content. *(all journeys)*

E-0 names no screen: the reference « (E-0) » found in an earlier text of the screen document is a typing slip, and nothing here carries that identifier.

## Format

Web. Desktop first for writing (mouse, keyboard, dragging tokens); phone for reading (touch, one column). Dark and light themes. The visual direction, tokens and components are in `docs/charte.md`; colours come only from `frontend/src/ui/tokens.css`.

## Navigation

> **Being replaced** (`kanevas-navigation-univers`, [navigation.md](navigation.md)): the universe menu and the frames by nature of screen replace this sidebar inside a universe. This section describes what is built until the epic's slices land; outside a universe, `Barre.tsx` stays.

**Within a universe**, one sidebar on every screen:

- at the top, the **universe selector** (the account's universes with its role as a badge), then « Mes univers » and « Systèmes de jeu » at the bottom of its list;
- below it « Rechercher » (E-17, shortcut `/` outside a field);
- « Vue d'ensemble » (E-3), « Comptes-rendus » (E-13), « Cartes » (E-10), « Médiathèque » (E-19);
- an « Outils » section, after « Cartes » and before « Lore », listing the entry points of tools enabled and visible to the role (`../outils.md`);
- « Lore »: the types enabled for the universe, in the order of the product's list (« Personnages », « Lieux », « Factions », « Objets », « Événements », « Quêtes », « Créatures », « Races », « Vaisseaux », « Savoirs », « Récits », « Règles », « Notes ») (`../fiches.md`);
- for a GM, « Univers » ▸ « Membres », « Paramètres », « Accès par API » (E-18) and « Historique » (E-24); for every account, in the account menu, « Mon compte » (E-connexion-2) and « Mes jetons d'API » (E-23);
- for an instance admin, an « Instance » section holding « Administration »;
- at the top right of the top bar (inside a universe, in the « Compte » block of the universe menu E-42 instead), the **account**: the avatar and displayed name opening a menu with « Votre nom affiché », the theme (a three-icon toggle: « Clair », « Sombre », « Système »), « Mon compte », « Mes jetons d'API » and « Se déconnecter ». Theme and sign-out are nowhere else.

Each item has its icon (`docs/charte.md`) and the current item is marked. On phones (below 760 px) the sidebar is a drawer under a « Menu » button at the start of the top bar; Escape, the backdrop or an entry closes it.

**Outside a universe** (E-1, E-2, E-5, E-15, E-16), a reduced sidebar: the brand at the top (the 30 px Marge icon, then « Kanevas », a link to « Mes univers »), « Mes univers », « Systèmes de jeu », « Administration » for an instance admin (with the sub-item « Bibliothèque agentique » of `../assistant.md`); the account is at the top right, in the top bar. From a universe, the selector menu leads to « Mes univers » and « Systèmes de jeu »; the system link on E-3 and E-14 leads to the system's page (E-15), outside the universe.

**An item whose screen is not registered is not displayed.** Lines live in `frontend/src/menu.ts` and appear only when a registered screen (`frontend/src/registre.ts`) answers their address; the two outside-universe links are fixed in `Barre.tsx` and the selector menu, and the shell is `Cadre.tsx` with `Barre.tsx`. A slice adds screens without editing the router or the sidebar.

**Top bar.** Above each screen within a universe: the breadcrumb (universe › type › readable ancestors › sheet; on phones the universe seal and type label disappear, and from 480 px down the ancestors collapse into a « … » menu from two ancestors) and, on screens that have it (sheet, map, search), the **« Mode MJ » / « Mode Joueur »** toggle (« MJ » and « Joueur » on phones). In player mode a banner under the bar reads « Mode Joueur : vous voyez ce que voit un joueur. ». Player mode reads as a player who authored no section: it can only restrict (AD-39).

**The assistant** is a floating « Demander à Kanevas » button on every screen within a universe, outside the sidebar; outside a universe it does not exist (`../assistant.md`).

## Sidebar states

| State | What is shown |
|---|---|
| empty | the selector always has the current universe; the « Lore » section can be empty when every type is disabled; outside a universe « Mes univers » and « Systèmes de jeu » |
| loading | the selector shows « … »; the fixed items are already present |
| error | the selector shows « Univers » without a list; « Impossible de charger vos univers. » in the expanded list, with « Réessayer » |
| connection lost | the banner; navigation unchanged |
| refusal | on « Page introuvable. » the sidebar is the one outside a universe: no selector, no universe name, only « Mes univers », « Systèmes de jeu » and the account |
| long content | 100 universes scroll in the selector; an 80-character name truncates with « … » and a tooltip |

## Shared texts and states

Each structural screen has the six states of B-29; they are described with the screen. Two apply everywhere: the **empty** state of a new account says what to do (give the identifier, login else mail, to the GM; create a universe, for who may), and a **refusal** for an unreadable resource is always the answer to an unknown resource.

- **Loading**: « Chargement… » (`role="status"`).
- **Loading error**: « Impossible de charger cette page. » with a « Réessayer » button.
- **Connection lost**: a banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. » below the top bar on every screen (above the player-mode banner); write buttons are disabled; it disappears when the connection returns.
- **Write in progress** (any submission): the triggering button shows « … » and is disabled until the response (a double click sends once); the rest stays readable.
- **Write failure**: « L'action n'a pas abouti. Réessayez. » above the affected list or panel; the displayed value reverts (audience, role, order) and the input in progress is kept. A failed « Charger la suite » shows « Impossible de charger la suite. » and the button stays.
- **Empty or overlong title**: « Erreur : le titre est obligatoire. » or « Erreur : 120 caractères au plus. » (80 for a section) below the field.
- **Refusal**: always « Page introuvable. » with a « Mes univers » link, for an unknown universe, a universe without a role, an unreadable sheet or an unknown address. Never « accès refusé ». A refusal never reveals that something exists: an unreadable sheet, section or map is absent and its address answers like an unknown address.
- **Expired or missing session**: the page is not shown; the person is taken to sign-in (Authelia, `/connexion` with two providers, or the account selection in stub mode).
- **Stub banner** (only with `KANEVAS_STUB=1`, every page, never dismissed): « Mode bouchon — les comptes sont fictifs. Ne jamais l'ouvrir en production. »
- **Success** is a toast that disappears after 4 s or on « Fermer » and never takes focus; toasts stack, newest at the bottom, three at most. The text follows « « <objet> » <participe> » (« Enregistré. » on E-14). A failure stays as an inline message.

## Roles × screens × actions

« — »: the screen is not offered (absent from navigation; forcing the address shows « Page introuvable. » and the API answers 404). Each subsystem's page carries the rows of its screens; this table carries those of the socle and the rules the others follow.

| Screen | GM | Player | Instance admin (no role in the universe) |
|---|---|---|---|
| E-connexion-1 | public, before sign-in | public, before sign-in | public, before sign-in |
| E-connexion-2 | own account | own account | own account |
| E-1 | own universes | own universes | own universes, create |
| E-2 | refused (« Seul l’administrateur peut créer un univers. ») | refused (same) | create |
| E-4 | everything | — | — (through E-5) |
| E-5 | — | — | list universes and their members; add, change a role, remove; suggest accounts in the selected universe's field; set the file size limit; see and manage the instance's panels (assistant token, engine, API tokens); see the former logins and mails still reserved, release one |
| E-14 | everything, « Supprimer l'univers » | — (« Page introuvable. ») | « Page introuvable. » |

Rules the matrices of every subsystem follow:

- Creating a universe is the instance admin's, whatever their role elsewhere (AD-connexion-6; every account in stub mode).

- A role applies **per universe**: the same account can be GM in one universe and Player in another. Without a membership row an account sees nothing of the universe, not even its existence.
- An account **without a role** in the universe that is not an instance admin has, within that universe, the « Admin » column: « — », and « Page introuvable. » if the address is forced. Outside universes it keeps E-1, E-2 (its refusal: only the instance admin creates a universe, AD-connexion-6) and E-16 (empty if it belongs to no attached universe) and E-15 for its own universes' systems.
- An instance admin who is also a universe member has that role's column within the universe and keeps E-5 through the « Instance » section; E-5 does not depend on the selected universe. Outside that universe, the admin column.
- An action a role lacks is **absent**, never greyed out, except offline.
- A GM in player mode has the player's column, except that the toggle and the player-mode banner stay.

Shell rows, by role:

| Component | GM | Player | GM in player mode |
|---|---|---|---|
| account menu (theme, sign out) | yes | yes | yes |
| « Mode MJ » / « Mode Joueur » toggle and banner | yes | hidden | yes |
| « Demander à Kanevas » button | yes | yes | yes |
| audience badge and settings of a section | read, configure | hidden | hidden |
| margin rule and hatching of a section | see | hidden | hidden |
| « ⋯ » menu of a section (order, removal) | yes | hidden | hidden |
| drawer on phones | yes | yes | yes |

## Shell components

| Component | What can happen | What is shown |
|---|---|---|
| account menu | connection lost | it opens; the theme changes (it is local); « Se déconnecter » stays active |
| account menu | `/api/moi` fails | the displayed name is missing; the theme and « Se déconnecter » remain |
| displayed name, author name, breadcrumb | too long | truncated with « … » and a tooltip; in the breadcrumb the current sheet's title gives way last |
| audience settings | a change fails | the switch returns to its value, « L'action n'a pas abouti. Réessayez. » below the setting; no toast |
| audience settings | connection lost | switches and list disabled, readable |
| drawer | open on a phone | the sidebar over the page, a backdrop behind |
| toast | several actions | they stack, three at most |
| connection banner | the connection drops | below the top bar on every screen; disappears on return |

*Criteria.* On any universe screen, opening the avatar menu shows the theme (« Clair », « Sombre », « Système », as icons) and « Se déconnecter », and the sidebar carries neither. A GM who switches to player mode sees the banner and no badge, rule or « ⋯ » menu.

## Visual identity

Direction, tokens, components and icons are in `docs/charte.md`. The application bundles its fonts (Fraunces, Newsreader, Inter, from `@fontsource`) and icons (`lucide-react`) at pinned versions and requests nothing from a third-party host (AD-92); a missing font falls back to its system stack. A page `/demo-composants` shows the components in stub mode only (404 otherwise). The brand files are public static files (AD-135, see `exploitation.md`). A new component first looks for an existing one in `frontend/src/ui/`; the design system's keeper rules on the look of a new one.

## Mockups

`docs/maquettes/<screen>.html`, one per structural screen. They illustrate; the page of the screen decides, and when the two diverge the mockup is wrong. The finished mockups of the socle are `e01-accueil.html`, `e02-creer-univers.html`, `e04-membres.html`, `e05-administration.html` (content and vocabulary only) and `e14-parametres.html`. `e09-fiche.html` is the reference for the shell of every universe screen (sidebar, universe selector, account menu, top bar, mode toggle, « Demander à Kanevas » button, drawer on phones) and the shared components; its states open through the address (`#etat-joueur`, `#etat-menu`, `#etat-perdue`, and the others listed at the top of its styles).
