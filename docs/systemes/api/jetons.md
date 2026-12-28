# API tokens

Part of [API](../api.md). The token an account creates for a script or an agent, what it reaches, what it may do, who manages it, and the three screens that show it: E-23 « Mes jetons d'API » (every account), the panel « Jetons d'API » of E-5 (instance admin), and the batches of E-18 (see [import](import.md)).

## Model

A token belongs to an **account** (any member, GM or player). Tables (`services/jetons.ts` is the only writer):

| Table | Holds |
|---|---|
| `jetons_api` | `id`, `compte_id` (owner), `nom` (1–80), `empreinte` (SHA-256 of the value, unique), `cree_le`, `expire_le` (`> cree_le`, one year at most), `revoque_le`, `revoque_par` (the owner, or an admin: « Révoqué par l'admin »), `dernier_usage_le`, `tous` (boolean), `niveau_tous` (`lecture` \| `ecriture` \| `administrateur`, when `tous`), `contenu` (boolean, the content permission), `modifie_par_admin` (account, date; cleared when the owner saves the accesses) |
| `jetons_univers` | `jeton_id`, `univers_id`, `niveau` (`lecture` \| `ecriture` \| `aucun`): the list when the token is not `tous`; with `tous`, the **exceptions** (another level, or `aucun` to leave a universe out) |
| `jetons_outils` | `jeton_id`, `outil`: the tools whose data the token may write (the catalogue and galaxy routes of the tools, see the tools subsystem) |

A token has no universe of its own and no role of its own: its rights are computed at each request.

## Accesses and rights

- **Accesses**: « Tous mes univers » at one level (`lecture` or `ecriture`), covering every universe the account joins later, with optional exceptions; or « Une liste d'univers », each at `lecture` or `ecriture`, none by default and at least one other than « — ».
- **Effective right**: the lesser of the token's level for that universe and the account's **current role** there (AD-144). A player's token at « lecture + écriture » writes only what a player writes; a GM who loses the role sees his token fall to what he may; an account with no role left gets the 404 of an unknown universe.
- `lecture` refuses every write with 403 `lecture_seule`, before any service runs.
- Everything a token writes is attributed to its account and names the token (history origin `import` or `mcp`, with the token's id and the batch).

## The guard

One `onRequest` hook (AD-jetons-1) guards `/api/v1/univers/:id` and its alias `/api/import/v1/univers/:id`; the routes are registered once under both prefixes. Steps, each ending the request:

1. a `Bearer kvs_…` whose fingerprint is known, not revoked, not expired, else the single 401 `{message: "Jeton invalide.", code: "jeton_invalide"}` (no reason, and no batch opens);
2. the universe, by key or id, else 404;
3. the token's access to it, else the same 404;
4. the account's current role, else the same 404;
5. a write with a `lecture` level: 403 `lecture_seule`.

`request.jeton` is `{id, nom, compteId, universId, niveau}` for the universe of the request. The cookie is ignored there, and no other route reads `Authorization`. `dernier_usage_le` moves at most once a minute. A token is `kvs_` + 32 random bytes in base64url, shown once; the database keeps only its SHA-256 (AD-103).

## Permissions

A token's **permissions** add up (AD-jeton-unique-1): `contenu` (sheets, sections, relations, files, maps, export, history, `/mcp`) and any number of **tools** (those that are available, below); at least one. One key can import a galaxy and write sheets, or several keys split the work; the accesses are shared by all its permissions.

| Route family (`config.portee`) | Opens when the token… |
|---|---|
| `contenu` | has `contenu` |
| `ouverture` (`POST /lots`) | has `contenu` without `?outil=`; carries the tool with `?outil=<module>/<outil>` |
| `outil` | carries the tool |
| `lot` (read, close a batch) | is any token (the batch itself is checked) |
| `instance` | is `tous` at level `administrateur` and its account is still the admin |
| `/mcp` | has `contenu` |

A missing permission is the same 401 `jeton_invalide`; nothing is said about why. A tool is **available** to a token when it applies (`portee`, [../outils/cadre.md](../outils/cadre.md)) to a universe the token reaches and of which the owner is a GM, enabled there or not; a tool write still needs the GM role at the moment of use.

**Changing permissions** (AD-jeton-permissions-1, B-jeton-2): the owner, or the instance admin, edits them after creation with the accesses; the value, name and expiry never change. `PATCH` takes the full set wanted (`contenu` and `outils` together); the rule is the creation's (one function); a tool the token already carries stays even when it is not available any more and can be unchecked. A change applies from the next request: a removed `contenu` gives 401 `jeton_invalide` on the content routes and `/mcp`; a batch already open keeps working until it closes.

## The « Administrateur » level

The instance admin may create a « Tous mes univers » token of level **Administrateur** (AD-jeton-admin-1, B-jeton-admin-1): it writes as « Lecture + écriture » wherever the account reads, and it alone opens `/api/v1/instance/…`.

- Created only by a session whose groups contain `parents` (403 `niveau_insuffisant` otherwise), only « tous », never with a chosen-universes list; changing its accesses to a list drops the level.
- The stored fact is `comptes.admin_vu_le`, written at every sign-in and read only by `estAdministrateurJeton`: the token acts as admin while the stamp is younger than a session's life. Once the account stops being the admin, the token reads « Administrateur — inactif (compte non administrateur) », falls back to « Lecture + écriture » on the universe routes, and gets 403 `niveau_insuffisant` on the instance routes.
- A route of the instance is registered through `app.routesInstance` with `config: { portee: 'instance' }`; the hook is its only guard, never a second guard in a route or a tool. The MCP door reads the level on `jeton.niveauTous` with `estAdministrateurJeton`.

## Needs

- **B-45** — Any member creates API tokens (a name, a lifetime of 7, 30, 90 or 365 days, the universes it reaches); the value is shown once; the token acts with the account's rights in those universes only, on the token API only.
- **B-46** — A token is seen and revoked by its owner on E-23 and by the instance admin on E-5; a GM has no gesture on the tokens that reach his universe. A revoked or expired token is a 401 and nothing is written; a lost role lowers the token to the account's rights there.
- **B-94** — Every member manages **their own tokens** on E-23: name, lifetime (7, 30, 90, 365 days), the universes (a list, each at `lecture` or `lecture + écriture`, or « tous mes univers » at one level, which covers the universes joined later); the value is shown once; accesses can be changed afterwards; the token can be revoked. A token never exceeds its account's rights.
- **B-95** — The instance admin sees every token of the instance on E-5 (name, owner, accesses, last use), revokes any and changes its accesses; the owner reads « Modifié par l'admin » or « Révoqué par l'admin » on E-23. « Tous mes univers » takes exceptions, so the admin cuts one universe without cutting the others or the ones to come; the owner may change the accesses again.
- **B-96** — Everything a token writes is attributed to its account, naming the token.
- **B-jeton-1** — A token's permissions add up: « Contenu » and any available tools, at least one; one key can do everything, or several split the work; the accesses are shared.
- **B-jeton-2** — The owner (or the admin) changes the permissions of an active token after creation, with the creation's rule; the value never changes.
- **B-sans-systeme-2** — The token box lets the owner check only the tools **available in the universes chosen**, greys the others with the reason, follows the universes as they are chosen, and shows the server's reason when a save is refused. *(P-sans-systeme-1)*
- **B-jeton-admin-1** — The instance admin creates, on E-23, a « Tous mes univers » token of level Administrateur; it alone opens the instance routes of the API so that a script or an agent administers the instance without a browser; no other account is offered the level.

## Journeys

**P-11 — Create and revoke an API token.** On E-23 (« Mes jetons d'API », account menu), Antor chooses « Créer un jeton », names it « Script Kanka — Mac », picks 30 days, « Une liste d'univers » with his universe at « Lecture + écriture », leaves « Contenu » checked and creates it. The box shows the value once, with « Il ne sera plus affiché. »; he copies it and « J'ai copié le jeton ». Later he revokes it on the line (« Révoquer », confirmation, toast « Jeton révoqué. »). *Failure paths*: a role removed by another GM — the token falls to the account's rights (404 where none), and the owner's line reads « (plus membre) » for a universe the account left; the token has expired — the line says « Expiré », the script gets 401; he loses the value before copying — it cannot be read again, he revokes the token and creates another.

**P-jeton-unique-1 — One key for the galaxy and the sheets.** Monsieur creates « Import Éneria » on E-23, leaves « Contenu » checked and checks « Galaxie », picks « Une liste d'univers » (Éneria, lecture + écriture). His script imports the galaxy (`PUT …/outils/swn/galaxie/…`, batch opened with `?outil=swn/galaxie`) and writes sheets (`PUT …/fiches/<cle>`, batch without `?outil=`) with that one key. Alternatively one key per script: the same form, one box each. Nothing checked: « Cochez au moins une permission. » and nothing is created; a key without « Galaxie » on the galaxy route gets 401 `jeton_invalide`.

**Change, share and cut a token.**
1. Léa, a player, creates « Agent de Léa », « Tous mes univers », « Lecture »; she copies the value shown once. A save the server refuses says why, one that does not arrive says « Impossible d'enregistrer. », and both keep her entries; a change on a token revoked meanwhile says « Ce jeton est révoqué. ».
2. A token misbehaves in Éneria: Antor asks the admin, who on E-5 adds the exception « Éneria : — » to the token's « Tous les univers du compte ». Léa's line reads « Modifié par l'admin »; her other universes are unchanged, and so are the ones she joins later.
3. Léa adds the Galaxie tool to a token that had « Contenu » alone, with « Modifier les accès »: the value is unchanged and her script keeps working. Later she unchecks « Contenu »: the script gets 401 `jeton_invalide` on the content routes from its next request. The admin can do the same on E-5.
4. A token forgotten by its owner still works: the admin revokes it on E-5 (confirmation naming the token and its owner); the owner reads « Révoqué par l'admin » and the script gets 401. A GM sees none of these tokens.
5. Monsieur, the instance admin, creates « Agent d'instance », « Tous mes univers », level « Administrateur » (the note says what it opens). His script reaches `/api/v1/instance/…`; a « Lecture + écriture » token gets 403 `niveau_insuffisant` there. Léa never sees the segment.

## Screens

### E-23 — Mes jetons d'API (every account)

Mockup: `docs/maquettes/e23-jetons.html` (states `#etat-creer`, `#etat-liste`, `#etat-jeton-montre`, `#etat-modifier`, `#etat-revoquer`, `#etat-erreur`, `#etat-vide`, `#etat-perdue`, `#etat-outil-grise`, `#etat-aucun-univers`, `#etat-porte`, `#etat-refus`); the text below prevails where the mockup does not draw a state. The entry « Mes jetons d'API » (`key-round`) is in the account menu above « Se déconnecter »; the screen is outside any universe, with the bar of the home (« Mes univers »), at `/compte/jetons`. Introduction: « Un jeton permet à un script ou à un agent d'agir avec vos droits, par l'API ou par le serveur MCP, dans les univers que vous choisissez. », then the panel « Jetons » and « Créer un jeton » (`plus`).

- **A line**: the name (80 characters, cut with a tooltip); under it the accesses (« **Tous mes univers** — lecture + écriture · Les Cendres de Vaëlis : lecture », exceptions after the level, or « Lame d'Ébène : lecture · Les Cendres de Vaëlis : — » for a list; a universe the account left keeps its entry followed by « (plus membre) »); then « créé le … », « dernier usage il y a 3 min » or « jamais utilisé », « expire le … ». Active tokens come first, all of them, then revoked and expired ones up to 20 in all, newest first. Pills (`Pastille`): « Modifié par l'admin » (accent, until the owner saves the accesses), « Révoqué par l'admin », « Révoqué », « Expiré ». « Modifier les accès » (`sliders-horizontal`) and « Révoquer » (`ban`) show on hover and focus (always visible by touch), on an active token only. The level shown is the one **chosen**, not the effective one.
- **The permissions of a line** come after its accesses: « · contenu + outils : Galaxie, Catalogue d'essai » with tools, « · outils : Galaxie » for a tool-only token; a content-only token shows nothing more. An inactive token's line names its tools the same way; a tool the server no longer knows is named by its key.
- **« Créer un jeton »**: « Nom » (1–80; « Erreur : le nom est obligatoire. »), « Durée » (7, **30**, 90 days, 1 an), « Ce que le jeton peut faire », then « Univers atteints ». Footer « Annuler » / « Créer le jeton » (« Création… », disabled while it runs). The same box then shows the token name as a label and the value alone, monospace, with « Il ne sera plus affiché. », « Copier » (toast « Jeton copié. ») and « J'ai copié le jeton »: while the value is shown only that button closes the box (neither Escape nor the veil); the line then arrives first in the list.
- **« Ce que le jeton peut faire »** (`Case` group, `role="group"`): « Contenu » (small text: fiches, sections, relations, fichiers, cartes, export), checked by default; then one box per tool a token may carry, in registry order, the tool's name with its module as `detail`, unchecked, available or greyed (below). The note « Un seul jeton peut tout faire, ou créez-en un par script : les accès ci-dessous valent pour tout ce que vous cochez. » Nothing checked: « Cochez au moins une permission. » under the group, no request, the button stays active. An account that is GM of no universe: « Contenu », then only the tools the token being changed already carries, and « Aucun outil de vos univers ne reçoit de catalogue par l'API. » (E-5: « Aucun outil des univers de ce compte ne reçoit de catalogue par l'API. »).
- **An unavailable tool** (AD-sans-systeme-2; `Case` *indisponible*): unchecked, greyed, `aria-disabled`, still reached by Tab so that its reason is read; its `detail` is « <module> · <raison> ». The boxes follow the universes and levels below at each change, without a request. The first reason that holds:
  1. no universe reached (a list at « — » everywhere, or « Tous mes univers » with every universe excepted): « Choisissez d'abord un univers. »;
  2. the account is GM of none of the universes reached: « Vous n'êtes MJ d'aucun des univers choisis. » (E-5: « Ce compte n'est MJ d'aucun des univers choisis. »);
  3. the tool needs a game system that none of them has: « Demande un univers qui a un système de jeu. », or for a tool that names its systems « Demande un univers dont le système de jeu est <A> ou <B>. ».

  A tool available in **one** of the universes reached is available. A box that was checked and becomes unavailable shows unchecked, is not sent, and is checked again if a universe brings it back while the box stays open. « Cochez au moins une permission. » counts what would be sent. In « Modifier les accès », a tool the token **already carries** stays checked with the reason beside it and can be unchecked; once unchecked it is an unavailable tool like another.
- **« Univers atteints »**: a segmented choice « Tous mes univers » / « Une liste d'univers ». *Tous*: « Niveau » (Lecture / **Lecture + écriture**, and « Administrateur » for the admin, below), then « Exceptions », one line per universe of the account (name, role pill MJ or Joueur) with « Comme le reste » / « — » / « Lecture » / « Lecture + écriture »; only a line moved off « Comme le reste » is an exception. *List*: the same lines without « Comme le reste », « — » by default; at least one universe at a level other than « — » (« Choisissez au moins un univers. » under the list). Note: « Un jeton n'a jamais plus de droits que votre compte : là où vous êtes joueur, il agit en joueur. »
- **« Modifier les accès »**: the same box titled « Modifier les accès », without name and lifetime, prefilled with the current accesses and permissions (a carried tool that is not available any more stays, checked, with its reason, and can be unchecked; one the server no longer knows is labelled by its key); « Enregistrer » (toast « Accès enregistrés. ») clears « Modifié par l'admin ». Under the group: « La valeur du jeton ne change pas. » No confirmation when « Contenu » is unchecked: the line tells it afterwards.
- **« Révoquer »**: « Révoquer « <nom> » ? Le script ou l'agent qui l'utilise ne pourra plus rien lire ni écrire. », « Révoquer le jeton » (`--danger`) / « Annuler »; toast « Jeton révoqué. ».
- **Level « Administrateur »**: for the instance admin only (session groups hold `parents`), the « Niveau » control has a third segment « Administrateur » with the note « Écriture sur tout ce que vous lisez, plus l'administration de l'instance par l'API. N'ouvre aucun univers que vous ne lisez pas. » It is never drawn for another account (hidden, not disabled) nor for a token tied to chosen universes; a token that has the level keeps it drawn on its own box. The line reads « Tous mes univers — Administrateur », and « … — Administrateur — inactif (compte non administrateur) » when the account is not admin any more. Unticking « Tous mes univers » after choosing it drops the segment and falls back to « Lecture + écriture » with « Le niveau Administrateur ne vaut que pour tous les univers. »; ticking it again brings the segment back unselected. A creation refused by a session that lost the group: « Ce niveau est réservé à l'administrateur. » (403 `niveau_insuffisant`), the segment removed, the other entries kept. At 390 px the three segments hold on one line.

Components: **Ligne de jeton**, **Choix segmenté**, **Liste d'accès**, **Valeur copiable**, `Pastille` (sens `accent`), `Fenêtre` (`large`, `locked`), `BoiteDialogue`, `Bouton`, `Champ`, `Menu`, `Toast`, `Bandeau`, `Panneau`.

| State | What is seen | What can be done |
|---|---|---|
| empty | « Aucun jeton. » (no token at all; with only revoked or expired ones the list shows them without this text) | « Créer un jeton » |
| loading | skeleton of the panel | — |
| load error | « Impossible de charger vos jetons. » | « Réessayer » |
| refused by the server | creation or change answered 4xx: the server's own sentence in the box's alert (« Indisponible dans les univers choisis : Génération, Cartes. »), without « Réessayer »; entries kept, nothing created or changed. A refusal on the tools reloads the tools and the account's universes with their roles, so that the boxes grey with their reason (the usual cause: a role of GM lost while the box was open), or give way to « Aucun outil… » when the account is GM of no universe any more; the sentence stays until the next change. A refusal that has its own place keeps it (the name under its field, the rows below) | correct and save, « Annuler » |
| save error | creation, change or revocation that does not arrive, or a 5xx: « Impossible d'enregistrer. » in the box, entries kept, nothing created or changed | « Réessayer », « Annuler » |
| changed meanwhile | the admin changed the accesses while the box is open: « Les accès ont changé. » on saving, the box reloads with the new accesses | « Enregistrer » again, « Annuler » |
| revoked meanwhile | « Modifier les accès » or « Révoquer » on a token the admin revoked: « Ce jeton est révoqué. » (409), the list reloads | « Fermer » |
| connection lost | the banner; « Créer un jeton », « Modifier les accès », « Révoquer » disabled; a shown value stays until « J'ai copié le jeton » | copy |
| permission refused | none: the screen is open to any account with a session; an expired session leads to the sign-in | — |
| long content | a long name cut with a tooltip; many exceptions: the box scrolls inside itself; more than 20 inactive tokens: the 20 latest | — |

Roles: every account sees and manages its own tokens, a player as a GM; no list shows another account's tokens (the admin's does, on E-5). The E-23 block « Systèmes de jeu » belongs to the game systems subsystem.

### E-5 — the panel « Jetons d'API » (instance admin)

Mockup: `docs/maquettes/e05-administration.html` (panels « Jetons d'API », « révoquer », « vide », « erreur »); the text prevails where it does not draw a state. Full width, under « Jeton de l'assistant », visible to the instance admin only (« Page introuvable. » for anyone else, as the screen). A table of every token of the instance: name, owner, accesses (as on E-23, universe names in full, « Tous les univers du compte » in place of « Tous mes univers »), expiry, last use; a filter « Propriétaire » (all, or one account). Active tokens are all listed, then the 20 latest revoked or expired, each with its pill (« Révoqué », « Révoqué par l'admin » or « Expiré ») and no action. On an active token: « Modifier les accès » (the E-23 box, exceptions and the permissions group included; the choices are the **owner's** universes and tools, greyed by the owner's roles) and « Révoquer » (confirmation naming the token and its owner: « Léa verra « Révoqué par l'admin » »). The value of a token is never shown. The permissions sit on their own line under the levels. The level reads « Tous les univers du compte — Administrateur », with « — inactif (compte non administrateur) » when its owner is not the admin any more; « Modifier les accès » of such a token draws the segment, selected, whoever the owner is, and the box there never offers the level, it only keeps it. Under 760 px each token becomes a block (name and owner, accesses, expiry and last use, then the two actions at full width).

| State | What is seen | What can be done |
|---|---|---|
| none | « Aucun jeton sur cette instance. » | — |
| loading | skeleton of the table | — |
| load error | « Impossible de charger les jetons. » | « Réessayer » |
| filter without result | « Aucun jeton pour ce compte. », the filter stays | change the filter |
| refused by the server, save error | as E-23 | as E-23 |
| connection lost | the banner; « Modifier les accès » and « Révoquer » disabled | — |
| changed meanwhile | the owner changed the accesses first: « Les accès ont changé. », the box reloads, nothing of the admin's entry is applied | « Enregistrer » again, « Annuler » |
| revoked meanwhile | « Ce jeton est révoqué. » (409), the list reloads with the pill « Révoqué » | « Fermer » |
| permission refused | not the instance admin: « Page introuvable. » | — |

| Role | E-23 third segment | E-5 level of an admin token |
|---|---|---|
| instance admin | offered at creation; drawn, selected, on his own Administrateur token | any admin token, his own or a former admin's, with « — inactif » when its owner is not the admin any more; « Modifier les accès » and « Révoquer » as for any token |
| former admin owning such a token | not offered at creation; drawn, selected, on that token's box; the line reads « inactif » | E-5 is « Page introuvable. » for him |
| a GM, a system's GM, a player | never drawn | E-5 is « Page introuvable. » |

## Routes

Session routes (`routes/jetons.ts`, AD-149): `GET`, `POST /api/compte/jetons`; `PATCH`, `DELETE /api/compte/jetons/:jid` (owner only); `GET /api/instance/jetons`; `PATCH`, `DELETE /api/instance/jetons/:jid` (instance admin, 404 otherwise). A foreign token or a non-admin is 404; a change on a revoked token is 409 `jeton_revoque`; creation takes `nom`, a lifetime, the accesses, `contenu?` and `outils?`; a creation with neither permission is `invalide`, `champ: permissions`; a tool not available, `invalide`, `champ: outils`, naming the tools (AD-sans-systeme-2). The token routes are listed in [the API page](../api.md).

## Rules

1. A token value is shown once; only its SHA-256 is stored, and neither the value nor the hash leaves the service.
2. A token never exceeds its account's rights, and the account's role is read at each request.
3. Only the owner and the instance admin manage a token; a GM has no gesture on a token that reaches his universe.
4. Permissions are checked at each request; nothing is cached on the token.
5. The level Administrateur is held by `admin_vu_le` and `estAdministrateurJeton` only; a session never reads the stamp.
