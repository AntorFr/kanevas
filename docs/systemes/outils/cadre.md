# Tools framework

The module declaration (`src/outils/declaration.ts`), the registry (`src/outils/registre.ts`), the resolution of a tool's activation, visibility and settings (`services/outils.ts`), the common routes (`routes/outils.ts`), the sidebar section « Outils », the tool screen shell and the tools screen E-20. Catalogues, managed sections and data deletion have their own pages: [catalogue.md](catalogue.md), [sections-gerees.md](sections-gerees.md), [retrait.md](retrait.md).

## What a tool is

A **tool** is code, rules, data and an interface entry point, specific to named game systems, usable under any game system, or valid for every universe (`portee`, below; AD-121 (module declaration)). A **module** groups one or more tools: the `swn` module carries `galaxie` and `vaisseaux`, which share the module's common settings. The core knows no module by name; it reads `modulesActifs()`.

A tool is identified by `module/outil` (`cle`). Three types, each a TypeScript contract the declaration's `type` selects (AD-122 (tool contracts)):

| Type | Entry point | Changed setting |
|---|---|---|
| `carte` (dynamic map) | lives in the « Cartes » section (E-10), which adds the module's maps (`cartes(db, acteur, universId)`: id, title, visibility) to the illustrated maps; may declare `creation` (how E-10 creates, shows and deletes a map without naming the module) and managed `sections` | recomputed on read |
| `generateur` (generator) | its own screen; writes **managed sections** on sheets (`sections`) | the result is marked stale, never rewritten (AD-128 (stale result)) |
| `aide` (game aid) | its own sidebar entry | read live |

A type is added when a second need resembles the first.

## The declaration

```
DeclarationModule { nom, libelle, reserveBouchon?, reglagesCommuns: Reglages, outils: DeclarationOutil[],
                    elementsAgentiques?(), routes?(app, garde) }
DeclarationOutil  { cle: 'module/outil', libelle, description, type,
                    portee: 'tous' | 'avec-systeme' | { noms: string[] },  // the universes it applies to
                    dependances: string[],                      // keys of other tools of the same module
                    visibiliteParDefaut: { mj, joueur },
                    usages: { nom, mjSeul }[],
                    reglages: Reglages,
                    ecran: { libelle, icone },                  // sidebar entry
                    // optional
                    catalogue?, donnees?, importation?, parJeton?, disponible?(), outilsAssistant?(ctx), blocsFiche?(…) }
Reglage           { libelle, aide?, niveau: 'systeme+univers' | 'univers',
                    forme: booleen | nombre{min,max,entier?} | texte{max} | choix{valeurs}, defaut, protege? }
```

- `portee` says where a tool applies (AD-sans-systeme-1); a tool that does not apply to a universe is `introuvable` there.
  - `'tous'`: valid for every game, hence in every universe, with or without a game system (`battlemap/*`, `table/seance`, `essai/*`).
  - `'avec-systeme'`: needs a universe attached to a game system, whichever it is; never in a universe without one (every tool of the module `swn`).
  - `{ noms }`: needs a system of one of these names, compared after trimming and case-folding.

  `applicable(outil, nomSysteme: string | null)` alone decides from `portee` whether a tool applies; `null` is a universe without a game system. `outilsOffrables` (`services/jetons.ts`) also reads `portee`, only to give the token box the reason it shows (`demande`).
- `catalogue` (natures and their storage), `donnees` (what the tool keeps besides sheets and catalogue) and `importation` (natures a token pushes besides catalogues) are described in [catalogue.md](catalogue.md) and [retrait.md](retrait.md). `parJeton` marks a tool carried by a token with neither catalogue nor importation. `disponible()` returning `false` removes the tool from the registry at each read, never stored (the image generation without an engine). `blocsFiche` adds a read-only block to a sheet under the reader's guards.
- `verifierDeclaration` runs at startup and in unit tests: unique keys, dependencies that exist in the module and form no cycle, a default inside its own shape, unique nature names, no nature named `catalogue` or `version`, `sections` only on a generator or a map with unique `type`. A malformed declaration stops the server: it is a developer's error.
- **Registry.** `src/outils/modules.ts` holds **one** list of every module of `src/outils/` (`essai`, `swn`, `battlemap`), which `buildApp` poses in `src/outils/registre.ts` at startup; the registry imports no module (AD-sous-systeme-2). `reserveBouchon: true`, set only by the trial module `essai`, keeps a module out of a real deployment: `modulesActifs()` returns every posed module under `KANEVAS_STUB=1` or `NODE_ENV=test`, otherwise the modules without the flag. Adding a module to the list registers it everywhere the application or the stub runs (AD-modules-production-1), its tools staying disabled until a universe or a system enables them; a server test sees the modules posed in its process, by itself, its seeds or its helpers.

## Resolution (AD-125 (resolution system → universe))

`resoudreOutil(db, universId, cle)` is the one function resolving a tool for a universe. It returns `{ active, visibilite: { mj, joueur }, reglages: { [nom]: { valeur, origine: 'defaut' | 'systeme' | 'univers' } }, versionReglages: { systeme, univers } }`. For each field the universe row wins when it is non-null, else the system row, else the declared default; a tool is disabled by default. A setting of `niveau: 'univers'` ignores the system row. The module's common settings (row `outil = '<module>'`) resolve the same way and are returned apart under `communs`.

**A universe without a game system** (B-sans-systeme-1) resolves with one level less: the universe row, else the declared default; `versionReglages.systeme` is 0 and no origin is `systeme`. An activation `null` therefore reads « Désactivé ». Attaching a system afterwards keeps every choice of the universe and lets the fields left `null` follow the system; detaching keeps the universe's rows, so what only the system enabled is disabled again, and no data is erased. Detaching reopens nothing the system had closed: for each tool valid without a system that the universe row enables, available at that moment or not, a visibility (GM, players) the universe leaves empty and the system sets apart from the declared default is copied into the universe row, in the same transaction (`services/outils-detachement.ts`). The copy stays a choice of the universe when a system is attached again. Changing from one system to another copies nothing. Only rows the universe enables are copied: a tool that the system alone enabled gets no copy, so a GM who later enables it in the universe starts from the declared visibility, unless the universe row sets one. Dependencies (below) are checked when an activation is written, not at detachment: a tool the universe enables stays enabled even when its dependency was enabled by the system alone. The **space of a system** (`espace_systeme_id`) is not a universe without a system: it is never a target of a tool, a catalogue or a token's tool (`introuvable`).

`accessible(db, acteur, universId, cle)` says whether a tool is **enabled and visible to the actor**: the role is read from `membres` at each call; `visibilite.mj` applies to a GM outside Player mode, `visibilite.joueur` to a player and to a GM in Player mode; no role, no access. A tool the actor cannot use is `introuvable`, with the response of an unknown address. `peutUsage` / `exigerUsage` then apply the tool's declared `usages` (an `mjSeul` usage is `refuse` to a player). `exigerOutil` and `listerCartesOutil` compose these checks for module callers.

Disabling hides the entry point, the addresses, the data and the view of system data for the universe; a universe that forced the tool on keeps access, including to system data.

## Who writes where (B-57)

A game system has at most one **responsible** account (`systemes_jeu.responsable_id`, `ON DELETE SET NULL`). `responsableEffectif` computes it without writing: the stored account counts while it is a GM of an attached universe, or while no universe is attached; otherwise any GM of an attached universe acts as responsible. `creerSysteme` and `creerEtRattacherSysteme` store the creator.

| Caller | System level | Universe level |
|---|---|---|
| the responsible (or any GM when there is none) | reads and writes (`exigerResponsable`) | as GM |
| GM of an attached universe, not the responsible | reads; a write is `refuse` | reads and writes (`exigerMJ`) |
| player, foreigner, instance administrator as such | `introuvable` | `introuvable` |

While **no** universe is attached, the responsible's writes at system level are accepted by the routes, but E-20 cannot show them: `GET /api/systemes/:id/outils`, `…/responsable` and `…/catalogue` need a GM of an attached universe (`introuvable` for the responsible too); only the preview of a data deletion answers the responsible ([retrait.md](retrait.md)).

A GM in Player mode has no write, like every service. `transfererResponsabilite(db, compteId, systemeId, versCompteId)` is called by the responsible (or any GM when none); the target must be a GM of an attached universe (`invalide`, `champ: 'compte'`); the former responsible keeps their GM role and loses the system level. The instance administrator has no content access and is never the responsible.

## Writes

`services/outils.ts` is the reader and writer of `outils_systeme` and `outils_univers` (and writes `systemes_jeu.responsable_id` for the transfer); beside it, only `services/outils-detachement.ts` (the copy at detachment, above) and `services/outils-donnees.ts` (deletion of a tool's data) touch the two tables. Three separate functions, each taking the level as `cible`, so that none rewrites the others (`poserVersionCatalogue`, used by catalogue imports, is the only other write of a row by `services/outils.ts`):

- `poserActivation(db, compte, cible, cle, active)`: system `true` / `false`; universe `true` / `false` / `null` (follow the system).
- `poserVisibilite(…, { mj?, joueur? })`: booleans; at universe level `null` follows.
- `poserReglages(…, { version, valeurs, confirme? })`: a value `null` removes the universe override; a system value is never null.

`cible` is `{ niveau: 'systeme' | 'univers', id }`. Only a settings write bumps `version_reglages` of its row; an activation never makes a result stale. A stale `version` is `conflit` (`detail: 'version'`); a value outside its shape is `invalide` with `champ` = the setting's name; an unknown setting, or one of another level, is `invalide`. A **protected** setting needs `confirme: true` in the route body, else `invalide` with `code: 'confirmation_requise'`; the tool's own screen says what the change moves. Activation and visibility are last-write-wins; only settings conflict.

**Dependencies (AD-137).** Activating a tool at a level requires every dependency effectively active at that level after the write, else `conflit` with `detail: 'dependance'` and « <Outil> demande <autre outil> : activez-le d'abord. ». Turning a tool off while a dependent is active at that level is refused with « <Autre outil> demande <Outil> : désactivez-le d'abord. » (`detail: 'dependant'`). A dependency never reads another module's tables.

## Common routes (C-5)

All routes are in the guarded session scope (`registerSessionRoutes`, AD-15) and never in the import scope; errors carry `code` and `champ`. Bodies of the three writes answer 204.

| Route | Who | Gives |
|---|---|---|
| `GET /api/univers/:id/outils/entrees` | any member | the universe menu's tool lines `[{ cle, libelle, icone, chemin, phrase, groupe }]` (`phrase` and `groupe` declared by the module, AD-menu-2), only for tools enabled and visible to the actor; never a count of hidden ones |
| `GET /api/univers/:id/outils/:module/:outil/description` | an actor who can use the tool | label, type, description, settings and their shape, dependencies, usages, effective values; `introuvable` otherwise |
| `GET /api/univers/:id/outils` | GM | E-20, universe tab: every applicable tool, even disabled, system and universe level side by side (`systeme: null` on each tool, on the common settings and in each catalogue summary when the universe has no game system), common settings, dependencies, `version_reglages`; `introuvable` for others |
| `GET /api/systemes/:id/outils` | GM of an attached universe | E-20, system tab, with `responsable` (`{ id, nom, vousEtes }`); a non-responsible GM gets `ecriture: false` |
| `PUT …/:module/:outil/activation` · `/visibilite` · `/reglages` under `/api/univers/:id/outils` and `/api/systemes/:id/outils` | GM · the responsible | the writes above: `{ active }`, `{ mj?, joueur? }`, `{ version, valeurs, confirme? }` |
| `PUT /api/univers/:id/outils/:module/reglages` · `PUT /api/systemes/:id/outils/:module/reglages` | GM · the responsible | the module's common settings, the module key standing where `module/outil` would |
| `GET /api/systemes/:id/responsable` · `…/responsable/candidats` · `POST /api/systemes/:id/responsable` | GM of an attached universe · the responsible | the line `{ id, nom, vousEtes }` · the GMs the responsibility can go to · the transfer `{ compteId }` |
| `POST/PATCH/DELETE /api/univers/:id/outils/:module/:outil/cartes[/:cid]` | per tool | create, show or hide, delete a map of a `carte` tool through its `creation` |
| `…/catalogue…`, `…/suppression` | see the other pages | |
| `/api/univers/:id/outils/:module/…`, `/api/systemes/:id/outils/:module/…` | per tool | module routes, registered by `DeclarationModule.routes(app, garde)` |

`garde('module/outil')` is a pre-handler that runs `accessible` and puts `{ acteur, role, modeJoueur, resolution }` on the request, or answers `reply.callNotFound()` — byte for byte the answer of an unregistered path, never a service `introuvable` JSON. The `mode=joueur` query of a GM is read by the common pre-handler as everywhere else. A tool token (`kvs_…`) opens none of these routes; its door is the import scope (see [catalogue.md](catalogue.md)).

## Assistant (AD-136 (assistant capabilities))

A tool declares `outilsAssistant(ctx)` in the shape of the assistant catalogue (`{nom, description, schema, executer}`), composing only module functions (AD-27); names are prefixed by the module (`essai_…`). `catalogueDe` appends, for each tool of `modulesActifs()` with `accessible` true for the role it reads, the tools of `outilsAssistant`; account, universe and role are closed over, never a parameter; a refusal returns `{ok:false}` with no event. The catalogue is built at each request, so disabling or hiding takes effect on the next message. The registry's other contribution to the assistant is `elementsAgentiques()`.

## Interface (AD-133 (code loads when used), B-70)

- **Sidebar.** The bar asks `…/outils/entrees` when a universe opens and again after any E-20 write of the session, and builds an « Outils » section (heading, one item per entry, icon from `ecran.icone`) between « Cartes » and « Lore »; it is absent when there is no entry, while the entries load and on a load error. An entry whose `module/outil` is absent from `frontend/src/outils/registre.ts` is not shown. The refresh is one browser event: after each successful write of `PanneauOutils` (activation, visibility, settings, transfer, deletion) it dispatches `window.dispatchEvent(new Event('kanevas:outils-modifies'))`, which the bar listens to.
- **Tool screen.** Its address is `/univers/:id/outils/:module/:outil`. The generic screen `OutilEcran` first calls the `description` route (404: « Page introuvable. », and no code of the tool is requested), then `import()`s the tool's component, showing « Chargement de l'outil… »; a network error reads « Impossible de charger l'outil. » + « Réessayer ». `frontend/src/outils/registre.ts` maps `module/outil` to that lazy import and `module/outil/type` to a section's display component. The router and the sidebar code are never edited for a tool.
- **Format.** Every tool works on phones and tablets from its first version: below 760 px a screen is one column, panels go below the map, hover gestures become taps; 360 px is the checked width for components and 390 px for tool screens. A tool's code never loads for an account without access.
- **Links (AD-134 (shareable link)).** The address of a map system or a ship sheet is a stored identifier read under the opener's permissions (unreadable: not found); no content is encoded in an address (B-68).

## The trial module `essai`

`src/outils/essai/` proves the contracts without SWN code and is offered only under the stub or in test. Tools: `essai/a` « Essai A » (`carte`, `portee: 'tous'`, setting « Pas de charges de carburant », boolean, `systeme+univers`, default `false`, one assistant tool `essai_a_decrire`), `essai/b` « Essai B » (`aide`, depends on `essai/a`), `essai/g` « Essai G » (`generateur`, usage « concevoir » `mjSeul`, setting « Marge d'essai », number 0–100, `niveau: 'univers'`, default 10, a catalogue and two managed sections). The module declares one common setting « Portée d'essai » (number 1–6, `systeme+univers`, default 1). Default visibility of the three: GM and players. The stub seed (`bouchon/semis/essai.ts`) creates « Système d'essai » (created by Antor, hence responsible) attached to « Éneria d'essai » and « Univers voisin », and « Système ancien » with no responsible attached to « Univers ancien »; none of the three trial tools is enabled at seed.

## E-20 — Tools

The tools screen is one component, `PanneauOutils` (`frontend/src/ecrans/outils/`), mounted as the « Outils » tab of E-14 (universe settings, `niveau: 'univers'`, GM only) and as the « Outils » block of « Paramètres » of E-15 (`/systemes/:sid/parametres`, `niveau: 'systeme'`). It loads when the tab or block opens (`GET …/outils`).

**Content.** At the top of the system level: « Responsable : <nom> » (« vous » for the viewer; « Aucun responsable : tout MJ d'un univers rattaché agit » when none) and, for the responsible or any GM when none, the button « Transférer la responsabilité ». Then one card per applicable tool, preceded by a « Réglages communs · <Module> » card when the module has common settings.

A **card** shows:
- the title, « <Type> · <Module> » (« Carte dynamique », « Générateur », « Aide de jeu ») and the description;
- the activation row: on the system level « Activé » / « Désactivé » (« Système · activé »); on the universe level a three-way choice « Suit le système (Activé) », « Activé », « Désactivé »;
- two checkboxes « MJ » and « Joueurs » (on the universe level each with « Suit le système » as a third state, the inherited value in grey);
- the dependencies, « Demande : Essai A » with the dependency's current state;
- each setting: its label, effective value and origin (« Système · Oui », « Univers · Non », « Par défaut »); on the universe level « Remplacer pour l'univers » opens the field with « Enregistrer » / « Annuler », and an overridden setting has « Revenir à la valeur du système »; a setting reserved to the universe has no system row on the system level;
- when the tool declares a catalogue, the catalogue block ([catalogue.md](catalogue.md)); when it has something to erase, « Supprimer les données de l'outil… » at the foot ([retrait.md](retrait.md)).

**Universe without a game system** (B-sans-systeme-1). Under the tab's title, the note « Cet univers n'a pas de système de jeu : seuls les outils valables pour tous les jeux sont proposés. », then the cards of the tools that apply. Nothing speaks of a system: the activation is a two-way choice « Activé » / « Désactivé » (« Désactivé » as long as nothing was chosen); « MJ » and « Joueurs » have two states, with the origin « Par défaut » or « Univers »; an overridden setting has « Revenir à la valeur par défaut »; the catalogue block has the universe's line alone. A tool that needs a system is absent. Once a system is attached (same screen, « Système de jeu » panel) the tab reloads in its ordinary form.

A block that a tool lacks (no catalogue, no settings) is not drawn. Values of the ship designer's settings follow the same form (see the vaisseaux page).

**Roles.**

| Role | System level | Universe level |
|---|---|---|
| responsible (or any GM when none) | writes | as any GM |
| GM of an attached universe, not the responsible | reads every value; no switch, checkbox, « Remplacer » or « Transférer » (hidden, not disabled); the line « Seul le responsable du système règle ces valeurs. » | writes |
| GM in Player mode | block absent, as for a player | tab absent |
| player; instance administrator who is not a GM of an attached universe; account with no role | block absent; the address reads « Page introuvable. » | tab absent; « Page introuvable. » |

A GM of the system with no GM role in an attached universe has « Paramètres » with the type switches only, no « Outils » block and no « Responsable » line. An administrator who is a GM of an attached universe follows the GM rows.

**Transfer dialog.** A list of the GMs of the attached universes (names only; the viewer is never listed; up to 8, then it scrolls), « Transférer » / « Annuler », and the sentence « <Nom> pourra activer les outils et régler le système ; vous gardez vos droits de MJ. ». Loading « Chargement… »; empty « Aucun autre MJ d'un univers de ce système. » with « Annuler » only; error « Impossible de charger les MJ. » + « Réessayer »; offline « Connexion perdue. » with « Transférer » disabled; the target having stopped being a GM: « Ce compte n'est plus MJ d'un univers de ce système. ».

| State | What the user sees | Text |
|---|---|---|
| empty | the system has no applicable tool | « Aucun outil ne s'applique à ce système de jeu. »; in a universe without a game system where no tool is valid for every game: « Cet univers n'a pas de système de jeu. » |
| loading | card skeletons | « Chargement des outils… » |
| error | the list does not arrive | « Impossible de charger les outils. » + « Réessayer » |
| offline | banner; every writing control disabled | « Connexion perdue. » |
| waiting | the control shows its new value at once and is disabled until the answer; on a failure it returns to the previous value | « Enregistrement impossible. » + « Réessayer » |
| dependency refusal | under the switch, which stays where it was | « <Outil> demande <autre outil> : activez-le d'abord. » or « <Autre outil> demande <Outil> : désactivez-le d'abord. » |
| stale setting | the value changed meanwhile | « Ce réglage a changé depuis que vous l'avez ouvert. » + « Recharger »; a value out of its shape shows the field's own message |
| long content | a tool name or setting value of 80+ characters wraps inside the card (no horizontal scroll, the switch stays visible) | |

On a phone a card is one column, switches and checkboxes are 44 px targets and the origin text wraps under the value.

**Visibility of a tool.** A tool that is disabled or hidden from the role is absent from the bar, from its address and from the assistant's catalogue; search indexes no tool content of its own. Given « Essai A » enabled for GMs only, a player's bar shows no « Outils » section; when the GM ticks « Joueurs » on the system level, the player's bar shows « Essai A » at the next load. Given the universe level choosing « Désactivé » while the system enables the tool, the origin text says « Univers · désactivé » and the player loses the entry.

**Trying a universe without a game system** (P-sans-systeme-1; stub mode, fresh seeded database: `npm ci && npm run build:wasm && npm run build && rm -f /tmp/k.db* && PORT=3055 DB_PATH=/tmp/k.db KANEVAS_STUB=1 node dist/server.js` (`build:wasm` needs Rust, `docs/systemes/socle/rust.md`), then choose `antor` on the stub sign-in page; for the API calls below, `curl -c /tmp/j -d compte=antor http://localhost:3055/connexion-bouchon`, then `curl -b /tmp/j -X PUT -H 'content-type: application/json'`): « Essai Kanka » (universe 4) has no game system and `antor` is its GM. As `antor`, in its « Paramètres » › « Outils », enable « Bibliothèque », then « Génération » and « Cartes » (by API: `PUT /api/univers/4/outils/battlemap/assets/activation`, likewise `generation` and `cartes`, body `{"active":true}`). In E-23, a token for the list « Essai Kanka » can check « Génération » and « Cartes », while « Galaxie » is greyed. On « Systèmes de jeu » (E-16), « Créer un système » adds one attached to no universe. The seed already holds such a system, « Stars Without Number », of which the seed makes `antor` a GM (« Créer un système » only makes its creator the responsible); it only shares its name with the tools: the `swn` tools of the recipes (`docs/systemes/carte-spatiale/recipes.md`, `docs/systemes/vaisseaux/recipes.md`) are set on « Système d'essai ».

## P-17 — Enable and configure a system's tools

*Antor, GM owning the « Stars Without Number révisé » system, wants the map and the designer for « Éneria » with his house rules.*

1. System page (E-15), « Paramètres », block « Outils » (E-20): the tools are listed « Désactivé ». He enables both and sets visibility « MJ » and « Joueurs ».
2. He sets the system's base settings (jump range: 1 hex), then imports a catalogue ([catalogue.md](catalogue.md)): the preview says « 11 ajoutés, 0 modifié, 1 refusé : arme « laser-lourd », champ `masse` : nombre attendu »; he confirms.
3. In « Éneria » (E-14), « Outils » tab: both tools follow the system; he overrides the designer to « Activé », sets « Charges de carburant » to « Non » (house rule) and imports a universe catalogue (« dont N remplacent un élément du système »). « Voir les éléments » lets him hide a weapon from the players until the session, withdraw a system hull the campaign does not use, and bring it back. For his script he creates a token carrying the designer's permission (E-23, [catalogue.md](catalogue.md)).
4. On the galaxy (E-21) he changes the seed; the confirmation says « Tous les systèmes non définis changent de place ; les systèmes définis et promus ne bougent pas. ».

*Highlight*: the tab shows « Système · 1 » then « Univers · 2 » for each setting: the origin of the value is readable.
*Failure*: enabling a tool that depends on a disabled one; Mira, GM of another universe using the system, sees tools and values and neither « Activer » nor « Importer » at system level; an unreadable catalogue file; a refused token (401 `jeton_invalide`, no batch opened); a refused element counted « 1 refusé » in its batch; a connection lost during application, nothing partially applied.

## Decisions of the framework

Each is stated by the rule it binds; rejected options follow.

**AD-121 (module declaration) — A module registers through a single declaration.** Binds: every module. Prevents a module hooking into the router, sidebar, assistant and settings screen in its own way. A module declares in one place its name, common settings (stored under the module's name alone), the tools it provides (type, scope, dependencies, default visibility, uses), their settings and shape, the shape of its catalogues, routes, assistant tools and interface entry point. Activation and visibility are configured per tool. *Rejected*: a configuration file per tool (sheet types have none, and the declaration must be testable); hot loading of third-party code.

**AD-122 (tool contracts) — One interface contract per tool type.** Binds: B-59, B-66. Prevents a generator keeping its data apart, a map writing into sections. The three contracts are the types above, each tested by the trial module and each stating how a changed setting is handled. *Rejected*: a single generic engine, which would carry SWN's abstractions.

**AD-123 (tool data in the database) — Tool data lives in the database, in its module's tables, at two levels.** Binds: every module. Prevents a file or a generic JSON table losing links and queries, and access from outside the module. Prefixed tables created by the module's migrations, a row attached to a universe (or to a system for its catalogue), sheet references by identifier, no SQL outside the module's functions. The system level (the game) and the universe level (the campaign): a universe sees both, a universe element with the same key replaces the system's, a universe withdrawal erases a system element from its view without touching the system. A system catalogue has no hidden element; a universe element carries `masque`. Resolution is by key, once. *Rejected*: hiding a system element (to make it absent from a campaign, remove it); files on the volume; a generic JSON table.

**AD-124 (common API) — A common API framework, routes specific to each module.** Binds: B-58, B-65, B-61. Prevents different error and activation conventions per module. Module routes live under `/api/univers/:id/outils/<module>/…` and `/api/systemes/:id/outils/<module>/…`; activation is checked on entry (a disabled or invisible tool is an unknown address); same identities (session for the screen, tool-scoped token for scripts), same conventions (error `code` and field, pagination, version, update by key). Two routes are common: the description and the catalogue import. Screen, API and assistant go through the same functions of the module (AD-2).

**AD-125 (resolution system → universe) — Activation, visibility and settings resolve system → universe.** Binds: B-57 to B-60. Prevents three places deciding who sees a tool. The system's responsible alone writes at system level; any GM writes at their universe's level; the instance administrator has no access. *Rejected*: « any GM of an attached universe configures the system » (the action affects every universe); the administrator as responsible (no content access, AD-9). A universe without a game system has no system level (AD-sans-systeme-1).

**AD-126 (two permission levels) — Tool permissions have two levels, enforced in services.** Binds: B-59. Prevents a tool leaking a secret in player view. (1) The core decides whether the tool is visible; otherwise it is not found. (2) The tool declares its uses and enforces its internal permissions down to the row, with Kanevas's permission functions. What the account cannot read does not exist for it: map, search, journeys, block generation, assistant and links. The actor never has more permissions than the account; a GM's Player mode reduces them to a player's.

**AD-127 (managed section) — A section « managed by a tool » is a content lock, separate from the author.** Detailed in [sections-gerees.md](sections-gerees.md).

**AD-128 (stale result) — A source change rewrites nothing silently.** Detailed in [sections-gerees.md](sections-gerees.md).

**AD-129 (protected edits) — Editable tool data is protected like a section.** Binds: B-64. All editable tool data carries `version`; a write supplies the version it read; a stale one is `conflit` with `code: 'donnee_modifiee'`, and the screen explains and offers to reload. No lock, no live editing.

**AD-130 (catalogue transport) — A catalogue is a transport JSON file; the database stores it.** Detailed in [catalogue.md](catalogue.md).

**AD-131 (nothing from Éneria in the public repository) — Nothing from Éneria enters the public repository, including tests.** Binds: B-78, B-79. The public repository contains the format, the code reading it and a small invented trial catalogue with its own expected values; the attested suite runs on that synthetic data alone. Tests on real data, their frozen reference values and the conversion script live in `AntorFr/eneria` (`_outils/kanevas/`) and run in pods, outside the attested suite. *Rejected*: a workflow with a private-repository secret (CI and its logs are public); anonymised real data (the test's value lies in the exact data).

**AD-132 (map blocks) — The map is infinite: anonymous systems are computed server-side, in blocks.** Detailed in the carte-spatiale page.

**AD-133 (code loads when used) — Tool code loads when used.** Binds: B-70. A module's entry point and a section's component are loaded through a dynamic import, on opening the screen or when a sheet contains the section; an account without access never loads it; data follows the view. Components respect `frontend/src/ui/tokens.css` and are exercised at 360 px.

**AD-134 (shareable link) — A shareable link leads to a stored resource.** Binds: B-68; see the interface section above.

**AD-135 (disable, then delete) — Disabling hides; deleting is a separate action.** Detailed in [retrait.md](retrait.md).

**AD-136 (assistant capabilities) — A tool's capabilities for the assistant are neutral module tools.** Binds: B-69; see the assistant section above. Prevents an assistant more permissive than the screen.

**AD-137 — Two modules talk through their functions, on a declared dependency.** A dependency is declared in the declaration, the activation screen enforces it, and the call goes through the other module's exported function under the same permissions. No two shipped tools depend on each other (`vaisseaux` reads the jump range configured at module level, not the map); the trial module proves the mechanism. ADR: [ad-137](../../adr/ad-137-two-modules-talk-through-their-functions-on.md).
