# The system space: sidebar, « Vos univers », « Accès par API »

E-15 is a set of addresses behind the system's own sidebar, as a universe is. This page holds the bar, the addresses and the landing rule, E-41 (« Vos univers »), E-40 (« Accès par API »), the matrix role × entry and the journeys P-40 and P-41. Mockup: `docs/maquettes/espace-systeme.html` (a role, then a page, opened by the address: roles `#etat-mj` default, `mjseul`, `mjuniv`, `mjjoueur`, `mjmodejoueur`, `joueur`, `admin`, `adminmj`; pages `univers`, `type`, `fiche`, `parametres`, `acces`, `membres`, `introuvable`; states `long`, `chargement`, `erreur`, `perdue`). Where the mockup and this page differ, this page prevails.

## The bar

The sidebar on `/systemes/:sid[/…]` and on `/systemes/:sid/fiches/:fid` is the one of `Barre.tsx` with a **system branch** (AD-espace-systeme-1), top to bottom:

1. the two outside links (« Mes univers », « Systèmes de jeu »);
2. the **fixed top group**, closed by a hairline and drawn only when it holds an entry: **« Vos univers »** (`layout-grid`, any account with a role in an attached universe), then **« Sons »** (the system's library, shown to the GM of the system only; it is an entry, not a tab);
3. the types activated for the system, under the heading « Éléments » (a universe's says « Lore »), one entry per type with its icon;
4. the section **« Système de jeu »**: « Membres » (`contact-round`), « Paramètres » (`settings-2`), « Accès par API » (`key-round`), absent as a heading when none of its entries shows.

An entry the role does not carry is **absent**, never greyed, and its address answers « Page introuvable. »; a hidden thing is never counted (AD-espace-systeme-4). Entries are `ITEMS_SYSTEME` and `ITEMS_SYSTEME_FIXES` in `menu.ts` (`role`: `'mj-systeme'`, `'mj-univers'` for a GM of an attached universe, `'membre'` for any other account that reads the system, `'admin'`), filtered by the registered screens like the universe's; the roles in attached universes come from `mesUnivers`. Many types: the bar scrolls as a universe's; a long name wraps in the bar and is cut with an ellipsis in the breadcrumb.

| Address | Entry | Content | Who |
|---|---|---|---|
| `/systemes/:sid/univers` | « Vos univers » (E-41) | one card per attached universe in which the account has a role | any account with such a role |
| `/systemes/:sid/types/:type` (the type key, no slug) | the type | the list of elements of that type, « Nouvel élément » for the GM of the system | GM of the system writes; a reader reads |
| `/systemes/:sid/fiches/:fid` | the type of the element, current when that type is activated (else none is current) | the sheet of the element, **no chip of universes**, readable whatever its type's switch | as for the elements |
| `/systemes/:sid/membres` | « Membres » | « MJ du système »: add or remove a GM by login, mail or displayed name (with the account suggestions of B-156), the page keeps its title | instance admin |
| `/systemes/:sid/parametres` | « Paramètres » | the type switches (« Types de fiche »), the « Outils » block, and « Responsable : … » with « Transférer la responsabilité » | GM of the system; GM of an attached universe not on `?mode=joueur` |
| `/systemes/:sid/acces-api` | « Accès par API » | the address to copy and « Écritures de scripts » (E-40) | GM of the system |

**« Paramètres » inside.** The type switches are written by the GM of the system and read-only (« Lecture seule ») for a GM of an attached universe who is not the system's. The « Outils » block and « Responsable » show, as E-20 says, to a GM of an attached universe not on `?mode=joueur`. **A GM of the system with no GM role in an attached universe has « Paramètres » with the type switches only**: no « Outils » block, no « Responsable » line, no button. A player has no « Paramètres »: no entry, and the address answers « Page introuvable. ».

**Player mode** (`?mode=joueur`) is a presentation rule of the page and the bar, not a right: it takes away only what comes from a role of GM in an attached universe. The page and the bar read it from the address and hide, for such an account, the « Paramètres » entry (a GM of an attached universe who is not the system's has nothing else there) or, for a GM **of the system**, only the « Outils » block and the « Responsable » line (he keeps the type switches, « Sons », « Accès par API », « Nouvel élément »). No system route reads the mode; each answers by the account's own right (AD-152), so nothing here guards a request made by hand. The mode travels in the address: the bar's entries and the redirections carry `?mode=joueur` unchanged, and the links of a universe's pages to its system (E-3, E-14) add it when the page is in player mode; « Mes univers » and « Systèmes de jeu » do not.

## One read, a landing rule, old addresses

`systeme-contexte.tsx` (mounted in `App.tsx`, inside `FournisseurTypes`) reads `GET /api/systemes/:sid` once per `:sid` and gives `{etat, systeme, recharger}` to the bar and the screens (AD-espace-systeme-5). A switch of a type or a lost right calls `recharger`, so the bar follows; leaving `/systemes/:sid…` empties it and another `:sid` never shows the previous one. The read carries the activated types, `mesUnivers`, `peutEcrire` and `fiches` only for who reads the elements; the admin flag comes from `/api/moi`. The bar adds no route (a source-scan test: no system route is added outside `routes/systemes.ts`).

**Landing** (a pure function of that read, the admin flag and `?mode=joueur`, shared by the bare address, the old `?type=` and `systeme-ancien.tsx`; the redirect keeps `?mode=joueur`): the first activated type of the bar; with none, the first entry the account carries among « Paramètres », « Vos univers », « Membres » (an admin with no role lands on « Membres », a GM of the system on « Paramètres », a player with no type on « Vos univers »).

**Old addresses** (B-155): no `?type` and `?type=elements` follow the landing rule; `?type=outils` goes to « Paramètres » when the account carries it, else the landing rule; `?type=mj` goes to « Membres » for the admin and is « Page introuvable. » for anyone else; `/univers/:id/systeme` redirects to `/systemes/:sid` (« Page introuvable. » for a universe with no system or an unknown id). An unknown or deactivated `:type` is « Page introuvable. » for the list; the sheet of an element of a deactivated type stays readable.

**Files** (AD-espace-systeme-2): one screen file per address in `frontend/src/ecrans/` (first level only): `systeme.tsx` (two `Ecran`: the landing at `/systemes/:sid`, with « Chargement du système… », « Impossible de charger ce système. » and « Réessayer », and the list of a type), `systeme-parametres.tsx`, `systeme-membres.tsx`, `systeme-acces-api.tsx`, `systeme-univers.tsx`, `systeme-ancien.tsx`, `systeme-fiche.tsx`; the card `ui/carte-univers.tsx` is shared with the home. The breadcrumb of `Cadre.tsx` follows the current entry.

## E-41 — « Vos univers »

Title « Vos univers », a line « Les univers où vous jouez avec ce système. », then a grid of cards: the compact variant of E-1's universe card (`CarteUnivers` extracted to `ui/carte-univers.tsx` with a `compacte` prop, never copied, listed in the charte inventory), with `Sceau` `taille="moyen"` (40 px) and `PastilleRole` (« MJ » or « Joueur »). The whole card is one `<Link>` to `/univers/:id` (by id: the read carries no key), accessible name « <full name> — MJ|Joueur », full name in `title`. A universe in which the account has no role is **never named** and no count of the others is shown (AD-84). The header reads « Référentiel commun » without « utilisé par N univers ».

| State | What is shown |
|---|---|
| loading | card skeletons (`ChargementListe`), « Chargement des univers… » (`role="status"`) |
| error | « Impossible de charger ce système. » and « Réessayer » |
| empty | not reachable by the bar (the entry is absent without a role); by the address « Page introuvable. » (`PageIntrouvable retour="systemes"`) |
| long content | twelve universes wrap in the grid; an 80-character name is cut at 24 characters with « … » and a tooltip; 390 px one column |
| connection lost | the page stays, the links lead to E-3, the banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. » above the grid |
| refresh | the last cards stay while the read is renewed; a page whose `mesUnivers` becomes empty says « Page introuvable. » |

## E-40 — « Accès par API » (P-41)

A one-line introduction « Un jeton permet à un script d'écrire dans ce système avec vos droits, par l'API. Les jetons se règlent dans « Mes jetons d'API ». » (link to E-23), the address to copy (`…/api/v1/systemes/<id>`, built from the id), then the panel **« Écritures de scripts »**: the last 50 lines of the last 90 days, newest first. A line is a line of a universe's history (E-24) with the same sentences (`LigneHistorique`): date, the **author** named and « via <nom du jeton> », the element (`fiche_titre`, a link, plain text followed by the Pastille « supprimée » once deleted), what changed (« Section « <titre> » réécrite | créée | supprimée », « Titre changé », « Type changé », « Fiche créée | supprimée », « Alias ajouté | retiré »…); the origin Pastille reads « import » or « mcp ». A section's title is read from `sections` by `objet_cle` while it exists, « une section » once it is deleted. No filter, no detail, no restoration. A line `detachee` never shows (it is written in the universe of the copy) and no `relation` line shows. A revoked token keeps its name followed by « (révoqué) »; a line of no known token has no « via ». It only reads: no token is set here and no batch is opened.

The panel reads `historique` (origins `import` **and** `mcp`; the MCP door's `systeme_*` tools write with a token too), through `activiteApiSysteme` in `services/historique.ts` (the sole reader of `historique`), by `GET /api/systemes/:sid/activite-api` (GM of the system, `introuvable` for anyone else, 50 lines, no migration). It joins the token's name by `historique.jeton_id` and the account by `historique.compte_id`; `jetons_systemes` is not read. Scripts leave **no batch** on a system (`lotId = null`, `routes/import-systemes.ts`): `lots_import` belongs to a universe (AD-espace-systeme-3).

| State | What is seen | What can be done |
|---|---|---|
| loading | the address at once; the panel shows `ChargementListe` skeletons | wait |
| empty | « Aucune écriture de script ces 90 derniers jours. » (`EtatVide`); the address stays | copy the address |
| error | « Impossible de charger les écritures de scripts. » and « Réessayer »; the address stays | retry |
| offline | the banner; lines already read stay, « Réessayer » disabled; at a first load with no line, the error text under the banner | wait |
| copy failed | the address is selected and « Copie impossible. Sélectionnez l'adresse. » | copy by hand |
| permission refused | no entry; the address answers « Page introuvable. » (a reader, a foreign account, the admin with no role and an unknown system alike) | — |
| exactly 50 lines | the footer « Les 50 écritures les plus récentes sur 90 jours. », no « Charger la suite »; fewer lines: no footer | — |
| right lost meanwhile | the next read says « Page introuvable. » in place of the page; nothing is polled | — |
| long content | a name or a title cut with an ellipsis and its full text in `title`; at 760 px and under each line is a block (date and origin, author via token, element and change) | — |

A GM of the system on `?mode=joueur` sees the same entry and panel: a system has no player mode of its own.

## Matrix (role × entry)

« no » means the entry is hidden and its address answers « Page introuvable. ».

| Role | Vos univers | Sons | Types | Membres | Paramètres | Accès par API |
|---|---|---|---|---|---|---|
| Player of an attached universe | yes | no | read | no | **no** | no |
| GM of an attached universe, outside player mode, not GM of the system | yes | no | read | no | yes: types read-only; « Outils » and « Responsable » as E-20 | no |
| GM of an attached universe on `?mode=joueur`, not GM of the system | yes | no | read | no | **no** | no |
| **GM of the system** | only with a role in an attached universe | yes | read, « Nouvel élément », edit, delete | no | yes: types written; « Outils » and « Responsable » only if also GM of an attached universe outside `?mode=joueur` | yes |
| GM of the system on `?mode=joueur` | as the GM | yes | as the GM | no | yes: types written, minus « Outils » and « Responsable » | yes |
| **Instance admin** with a role in an attached universe, not GM of the system | as that role | no | read | yes | as that role | no |
| Instance admin, no other right | no | no | no | yes | no | no |
| Owner (« Responsable ») of a system attached to no universe, not its GM (AD-sans-systeme-3) | no | no | read | no | no | no |
| Admin who is also GM of the system | as the GM | yes | as the GM | yes | yes | yes |
| Account with no role on the system | « Page introuvable. » on every address | | | | | |

The admin with no role sees « Membres » alone and no types group at all (neither the skeleton once loaded nor « Aucun type de fiche activé. »).

## States of the bar and the pages

| State | Bar | Page |
|---|---|---|
| loading | the outside links, the group title and the skeleton of the types; no « Système de jeu » section until the role is known | « Chargement du système… » |
| error | the outside links, « Impossible de charger les types. » and « Réessayer »; no section | « Impossible de charger ce système. » and « Réessayer » |
| no activated type | « Aucun type de fiche activé. » for the GM and the reader | the landing is « Paramètres » for who has it, « Vos univers » for a player |
| refused (no role, unknown system) | the outside links only | « Page introuvable. » |
| connection lost | as loaded | « Nouvel élément », the type switches, « Ajouter », « Retirer », « Transférer la responsabilité » take the app's common disabled state |
| no element of the type | unchanged | « Aucun élément de ce type. » for the reader and the GM; « Nouvel élément » only for the GM |
| « Membres » page | — | loading « Chargement des MJ… »; error « Impossible de charger les MJ du système. » and « Réessayer »; a failed add or remove « L'action n'a pas abouti. Réessayez. » (a refused identifier shows the server's message); no GM « Ce système n'a aucun MJ. Personne ne peut le modifier tant que vous n'en ajoutez pas. »; toasts « « <text of the field> » ajouté » / « « <displayed name> » retiré » |
| « Paramètres » page | — | a failed switch « L'action n'a pas abouti. Réessayez. » (« Vous ne pouvez plus modifier ce système. » if the right was lost), the switch returns; with no tool applicable the « Outils » block says « Aucun outil ne s'applique à ce système de jeu. » |

## P-40 — Walk a game system (GM of the system, reader, admin)

Mira is GM of the system « CoF Mini » and of the universe « Éneria » that uses it; Léa is a player of « Éneria »; Antor is instance admin with no role on the system.

1. From « Systèmes de jeu » the account opens a system and lands by the landing rule; the old addresses land by the same rule.
2. The GM of the system goes from a type to another, to « Paramètres », to « Accès par API », by the sidebar with no tab; the list of a type is the E-8 list restricted to that type with « Nouvel élément »; the sheet of an element opens with the bar kept and no chip.
3. A reader walks the types read-only. A player has no « Paramètres »; a GM of an attached universe (not the system's) sees « Paramètres » with the types read-only and « Outils »; neither has « Accès par API » or « Membres ».
4. « Vos univers »: any account with a role in an attached universe opens the page and takes a card to the universe.
5. The admin sees « Membres » and adds or removes GMs; an admin with no other right sees that entry alone and lands on it. Mira activates a type in « Paramètres »: the bar gains its entry without a reload; on `?mode=joueur` she loses « Outils » and « Responsable » and keeps the switches; Léa reads « Page introuvable. » at that address.
6. « Sons » is an entry of the fixed top group, for the GM of the system only (`/systemes/:sid/sons`); no `?onglet=sons` address exists. The global library is « Sonothèque »; a universe's own keeps « Sons ».

*Failure paths*: the sheet of an element whose type was deactivated stays readable (no current type in the bar); a deactivated or unknown type, an unreadable system, an entry the role does not carry: « Page introuvable. »; a right lost while on the page: « Vous ne pouvez plus modifier ce système. » at the next write.

## P-41 — Follow what scripts wrote on a system (GM of the system)

Claire opens « Système de jeu ▸ Accès par API ». The address shows at once, ready to copy. Under « Écritures de scripts » she reads, newest first, the writes scripts made on the system's elements (date, account, « via » the token, element, what changed) and finds the lines of her script. A system with no script write says « Aucune écriture de script ces 90 derniers jours. » and still shows the address. *Failure paths*: a load error says « Impossible de charger les écritures de scripts. » with « Réessayer », the address staying copyable; offline, the banner (with no line read, the error text); a GM who lost the role gets « Page introuvable. » in place of the page at the next read; a reader, a foreign account or the admin with no role gets no entry and « Page introuvable. ».

## Rules

1. The sidebar knows two spaces; no second sidebar component (AD-espace-systeme-1).
2. One screen file per address (AD-espace-systeme-2).
3. The script activity is a read of `historique`, not a batch (AD-espace-systeme-3).
4. What a role does not carry is absent, never disabled (AD-espace-systeme-4).
5. One read of the system feeds the bar and the screens (AD-espace-systeme-5).
