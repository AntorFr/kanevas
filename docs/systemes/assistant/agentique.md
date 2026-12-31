# Assistant — the agentic library

One library holds the instructions, skills and agents of the assistant. The instance administrator curates it through the API or the MCP; the assistant of every member uses what is active in the universe it serves. Parent page: [assistant](../assistant.md).

**Vocabulary.** An *element* is of one of three kinds: **instruction** (a text added to the assistant's system prompt), **skill** (a named procedure the assistant reads when a request matches its description), **agent** (a named specialist the assistant hands a request to, with a list of tools it may use). *Global* = active everywhere. *Imported* = active only where the administrator imported it: a universe, or a game system (then in every universe attached to it). *Delivered* = shipped with the product, never editable; *added* = put in the library by the administrator.

## Needs

- **B-141** — One library holds every agentic element of the assistant, of three kinds: instruction, skill, agent. Each has a name (unique per kind, case-insensitive), a one-sentence description (optional for an instruction), a Markdown body, and for an agent the list of tools it may use. (P-37, P-38, P-39)
- **B-142** — An element is active in a universe when it is global, or provided by a tool activated in that universe, or imported in that universe, or imported in the game system the universe is attached to. An import is made « pour tous » or « MJ uniquement » (into a system: for every universe attached to it): a global element and one a tool brings are for everyone; an element imported « MJ uniquement » is active for the GMs of the universe only; an element reached both ways takes the wider audience. An added element that is not global and has no import is active nowhere. A global element cannot be imported; to keep an element from the players it is imported « MJ uniquement », not made global. (P-37, P-38)
- **B-143** — An element has an origin: delivered (the product ships it: the global instructions and the elements a tool brings, active wherever that tool is activated, with no separate import) or added. A delivered element is never modified, imported, withdrawn or made non-global: every attempt is refused. (P-39)
- **B-144** — Adding, modifying, importing into a universe or a game system, withdrawing an import and withdrawing an element are done by the API or the MCP only, and only by the instance administrator; nobody else, a GM included, can do any of them, and there is no editing from a screen. Reading the library is the administrator's too. (P-37, P-39)
- **B-145** — The assistant of a member uses the elements active in the universe it serves for him (an element « MJ uniquement » is never listed, readable or callable by a player's assistant, as if it did not exist): instructions shape its answers; it reads a skill when the request matches the skill's description; it hands a request to an agent when it fits. A skill or an agent never widens the rights of the member: the tools and the rights of the member's own assistant bound them. (P-38)
- **B-146** — A library screen (E-39), for the administrator, lists every element with its kind, its origin, what it does (description and body) and where it is active (everywhere, with which tool, or the universes and game systems it is imported in). (P-37, P-39)
- **B-147** — The administrator's access is the one access of the instance level: the administrator's session, or an API token of level `administrateur` (in a universe the right is the lesser of the token and the account's role, so an administrator who is a player stays a player and a token gives no GM access). (P-37)
- **B-148** — Withdrawing an added element removes its imports with it; deleting a universe or a game system removes the imports that target it. Neither touches any sheet, section or other element. (P-37)

## Journeys

### P-37 — Add a skill from eneria and open it to two universes (administrator, on a laptop, with Claude Code and the MCP door)

1. Antor, instance administrator, has created in the token form (E-23) a token of level `administrateur` and plugged it into his Claude Code, on the MCP door. He asks it to add eneria's « Préparation de séance » skill (`SKILL.md`) to the library, not global, by `ajouter_element_agentique`.
2. He opens the library (E-39): the skill is listed, kind « Skill », origin « Ajouté », « Nulle part ».
3. A GM of « Lame d'Ébène » asks her assistant to prepare Saturday: nothing changes, the skill is inactive.
4. Antor imports the skill into « Lame d'Ébène » and « Les Landes grises » (`importer_element`, once per target, « pour tous » or « MJ uniquement »; here « pour tous »). E-39 lists the two universes under « Actif dans ».
5. The GM of « Lame d'Ébène » asks again: her assistant reads the skill and follows its procedure; so does the GM of « Les Landes grises »; the GM of a third universe never sees it listed.
6. He imports the skill into a game system (« Stars Without Number »): every universe attached to it gets the skill.
7. He re-imports it into « Les Landes grises » « MJ uniquement » (the same call changes the audience): her players' assistants stop listing it, her GM's still does. If the universe is attached to a system holding a « pour tous » import, the wider import wins and the players still see it (B-142).
8. He has the skill corrected (`modifier_element_agentique`, with the version he read): the next request uses the new body. He withdraws the import of « Les Landes grises » (`retirer_import_element`) and then the element (`retirer_element_agentique`): E-39 stops listing it, its imports went with it (B-148), no sheet or section changed. Deleting a game system that held an import removes the import; E-39 shows no stale chip.

*Failure paths.* A token of another level on `/api/v1/instance/agentique/…`: 403 `niveau_insuffisant`; on the MCP door the same token has no library tool, like an unregistered one. An import with no audience or any other than `tous` / `mj`: `invalide`. A GM calling the route: « Page introuvable. ». A name taken in the kind: `nom_pris`. A `SKILL.md` with no name or description: `contenu_invalide`. An unknown universe: `introuvable`. Importing a global element: `element_global`; making global an element that has imports: `imports_existants`; an outdated version: `element_modifie`.

### P-38 — The assistant uses what is active (GM, Friday evening, at a desk)

1. Mira, GM of « Lame d'Ébène », opens the assistant (E-12) and writes « prépare la séance de samedi ».
2. The server builds the prompt from the elements active in her universe (B-142): the global instructions, the instructions imported there, then one line (name and description) per active skill and agent.
3. The assistant calls `lire_skill` on « Préparation de séance », then works as it says, with the tools Mira's own assistant has.
4. For the faction round it calls `demander_a_agent` on « Chef de faction » and shows its answer; the agent used only tools Mira can use.
5. A player of the same universe asks the same: he sees the skills and agents imported « pour tous » and the global ones, never one imported « MJ uniquement » — not in the list, and `lire_skill` or `demander_a_agent` on its name answer « Introuvable. ». An agent he may use has its tools narrowed to the player's catalogue, so a GM-only tool is absent.

*Failure paths.* A skill withdrawn between the list and the read: « Introuvable. » and the assistant says so. An agent that fails or times out: « L'agent n'a pas répondu. », no cause shown and no event; what it had already written stays. No element active: the assistant behaves with its delivered base instruction only.

### P-39 — Read the library and meet a delivered element (administrator)

1. Antor opens « Administration » (E-5), then « Bibliothèque agentique » (E-39).
2. He sees « Instruction de base » (delivered, global: « Partout ») and the skill « Trajet dans la galaxie » (delivered by the tool « Galaxie », `swn/galaxie`: « Là où l'outil Galaxie est activé »), with their text: the rows with « Livré », the base's full text in the panel with « Livré avec le produit », and the skill's body rendered as Markdown.
3. He asks Claude Code to modify the base instruction: refused `element_livre`; the library is unchanged.
4. He filters on « Ajouté » and opens an element to see where it is active, and for whom.

*Failure paths.* Library unreadable: « Impossible de charger la bibliothèque. » with « Réessayer ». A GM or a player typing the address: « Page introuvable. ».

### Out of scope

Editing, adding, importing or withdrawing from a screen; any writer other than the instance administrator; seeing the library from a universe's settings; the files a skill depends on (scripts, auxiliary files of a skill directory are not imported); offering skills and agents through the MCP door (an outside client has its own); any audience other than « pour tous » and « MJ uniquement »; history, versions or export of an element.

## Screen E-39 — Library of agentic elements (administrator)

Reached from E-5 (« Bibliothèque agentique », `/administration/bibliotheque`), from the sidebar outside a universe (under « Administration »), and from the instance block of the universe menu (E-42). Web, desktop first, phone readable, the layout of E-5. Mockup: `docs/maquettes/e39-bibliotheque-agentique.html`.

**Roles.** The instance administrator reads. Everyone else (GM, player, no role): « Page introuvable. », the address answering like an unregistered path (the guard of `/api/instance`, AD-86). No button adds, modifies, imports or withdraws: a note says « L'ajout, la modification et l'import se font par l'API ou le MCP. » (B-144).

**Content.** Filters « Sorte » (« Toutes sortes », instruction, skill, agent) and « Origine » (« Toute origine », livré, ajouté). A table, one row per element: name, kind, origin badge (« Livré » / « Ajouté »), scope (« Globale » / « Non globale »), and « Actif dans »: « Partout »; « Là où l'outil <nom> est activé »; or the chips of its imports (universe names, and system names with « <n> univers »), each saying for whom, « pour tous » or « MJ uniquement »; « Nulle part » for an added, non-global, never-imported element. Selecting a row opens a panel beside the table: description, the body rendered (`rendreMarkdown`, nature `texte`), for an agent the tools it may use, the creation and modification dates (« Livré avec le produit » for a delivered element). More than 12 chips fold into « + n autres ». The system chip reads « <nom du système> — <n> univers », `n` counting the universes attached to the system; an element imported only in a deleted system reads « Nulle part » again. The breadcrumb reads « Instance › Administration › Bibliothèque agentique ».

| State | What the administrator sees | Can do |
|---|---|---|
| Loading | « Chargement de la bibliothèque… » | wait |
| Empty (no added element) | the API/MCP note, the delivered elements, a line « Aucun élément ajouté. »; with the « Ajouté » filter the list area reads « Aucun élément ajouté. » | read |
| Filter with no match | « Aucun élément ne correspond. » | clear filters |
| Panel loading | « Chargement… », the row stays selected | wait |
| Panel error | « Impossible de charger l'élément. » with « Réessayer » | retry; close |
| Error | « Impossible de charger la bibliothèque. » with « Réessayer » | retry |
| Connection lost | the last list stays, banner « Connexion perdue. » | wait |
| Refusal (not the administrator) | « Page introuvable. » | « Mes univers » |
| Long content | a name truncated with its full text in the panel; the body scrolls inside the panel | open the panel |

Components: `ChoixSegmente` for each filter, `Pastille` for the kind, the origin (« Livré » `accent`) and the audience (`table` « pour tous » with `eye`, `mj` « MJ uniquement » with `lock`), `EtatVide`, `Chargement`, `ErreurChargement`, `PageIntrouvable`, `Bandeau` `perdue`, the `TableauDonnees` table and the `enLigne` variant of `PanneauLateral` (a right column of a 1.7fr / 1fr grid, under the table on a phone; Escape closes it and returns focus to the row). Above 760 px with the panel open, the table keeps « Nom » and « Actif dans ».

*Criteria.* Antor and a non-global skill imported in two universes: the row reads « Ajouté », « Non globale » and the two universe names under « Actif dans » with their audience, and no add, edit or import button anywhere. Léa, a player, typing `/administration/bibliotheque`, sees « Page introuvable. » and nothing of the library. The base instruction reads « Livré », « Globale », « Partout » and its panel shows its full text; the skill « Trajet dans la galaxie » reads « Livré », « Non globale », « Là où l'outil Galaxie est activé ».

## Data

Delivered elements are code, not data (AD-agentique-2): `elements-livres/` has no row and no `version`. Two tables hold the added ones.

- `elements_agentiques(id, sorte, nom, description, contenu, outils, global, version, cree_le, modifie_le, modifie_par)`: `sorte` is `instruction`, `skill` or `agent` (CHECK); `nom` is unique per `sorte`, case-insensitive (`COLLATE NOCASE`), 1 to 80 characters; `description` is 1 to 500 characters, mandatory for a skill and an agent; `contenu` is Markdown, 1 to 100,000 characters for a skill and an agent and 1 to 10,000 for an instruction (to bound the system prompt); `outils` is a JSON array of tool names, agent only (NULL otherwise, CHECK), at most 60 names of 1 to 80 characters of `[a-z0-9_]`, a name that is no tool of the caller's catalogue being inert, not an error; `global` is 0 or 1; `version` starts at 1 and moves at each modification (`element_modifie`).
- `elements_agentiques_imports(id, element_id, univers_id, systeme_id, visibilite, importe_le, importe_par)`: `visibilite` is `tous` or `mj` (CHECK, non-null); `element_id`, `univers_id` and `systeme_id` are foreign keys `ON DELETE CASCADE`; a CHECK requires exactly one of `univers_id` / `systeme_id`; unique partial indexes on `(element_id, univers_id)` and `(element_id, systeme_id)`.

Rules: (1) a global element is for everyone and has no import: importing it is `element_global`, making global an element that has imports is `imports_existants`; (2) an element's identity in the API is its row id as a string, a delivered one is `livre:<cle>`; (3) a name equal to a delivered one of the same kind is `nom_pris`; (4) nothing here is a sheet: no history line, no section, no search index; (5) an import's universe name and a system's name with its count of attached universes are read under the administrator's instance right (E-5) and nothing else of a universe. Only `services/assistant/elements.ts` reads or writes `elements_agentiques*` (a source-scan test). The migration creates only these two tables, their indexes and checks; the library starts empty.

## Behaviour

- **Active set.** `elementsActifs(db, universId, audience)` is the one decision, from four sources re-read at each call and never stored (AD-agentique-1, AD-sourcesys-1). The audience is `{mj}`, read by the caller from `membres`. `ouEstActif` is its inverse, for « Actif dans ».
- **Prompt.** `compositionAssistant(db, universId, audience)` gives the system text once per request: the base instruction first, then the instructions, then « Skills disponibles » and « Agents disponibles », one line `nom — description` each, ordered by `nom` (AD-agentique-3, AD-agents-1). Bodies are read on demand.
- **Tools.** `lire_skill {nom}` and `demander_a_agent {nom, demande}`, on the assistant door only, offered when the caller's audience sees a skill (resp. an agent) (AD-agentique-4, AD-agents-2).
- **Nested turn.** An agent runs one nested turn with the base instruction and its body, an empty history, and the caller's own catalogue narrowed to the agent's `outils`, without `lire_skill` or `demander_a_agent`; 120 seconds; a failure answers « L'agent n'a pas répondu. » (AD-agentique-5, AD-agents-3, AD-agents-4).
- **Front matter.** A skill whose body opens with `---` takes `name` and `description` from it unless the request gives them; the block is dropped from the stored text; the body is displayed through `rendreMarkdown` with `nature: 'texte'` (AD-agentique-8, AD-ajout-2).
- **Writes.** `POST`, `PATCH` (mandatory `version`), `DELETE`, and the import `PUT` / `DELETE` per universe or system, with codes `element_livre` (403), `nom_pris`, `imports_existants`, `element_modifie`, `element_global` (409), `contenu_invalide`, `visibilite_invalide` (400), `introuvable` (404) (AD-ajout-3, AD-ajout-4, AD-sourcesys-2).

## Routes and tools

Two mounts of one set of handlers (AD-portes-2): `/api/instance/agentique/…` (the administrator's session, `parents` group) and `/api/v1/instance/agentique/…` (a token of level `administrateur`; 403 `niveau_insuffisant` for another level). Routes under each: `GET /elements` (with `actifDans`, and per universe import `{univers: {id, nom}, visibilite}`, and the system chip `{systeme: {id, nom, nbUnivers}, visibilite}`), `GET /elements/:id`, `POST /elements`, `PATCH /elements/:id`, `DELETE /elements/:id`, `PUT` and `DELETE /elements/:id/imports/univers/:uid`, `PUT` and `DELETE /elements/:id/imports/systemes/:sid`.

The seven MCP tools mirror them one for one on bare `/mcp` (AD-portes-1, AD-portes-4):

| Tool | Parameters |
|---|---|
| `lister_elements_agentiques` | `sorte?` (`instruction`, `skill`, `agent`), `curseur?` |
| `lire_element_agentique` | `id` |
| `ajouter_element_agentique` | `sorte`, `nom?`, `description?`, `contenu`, `outils?` (agent only), `global?` |
| `modifier_element_agentique` | `id`, `version`, any of `nom`, `description`, `contenu`, `outils`, `global` |
| `retirer_element_agentique` | `id` |
| `importer_element` | `id`, `cible` (`{univers}` or `{systeme}`), `visibilite` (`tous` or `mj`) |
| `retirer_import_element` | `id`, `cible` |

`nom` is required for an instruction or an agent; a skill whose `contenu` starts with a `SKILL.md` front matter takes its name and description from it. A refusal returns `{ok:false, erreur, code}`; a success returns the element as `GET /elements/:id` does. No tool lists a token, a secret or a file path of the host.

## Invariants

- One function decides what is active (`elementsActifs`); the system source is read, never copied, and attaching or detaching a universe's system changes the next call with no write (AD-agentique-1, AD-sourcesys-1).
- An import `mj` never reaches a player's assistant: not the prompt list, not `lire_skill`, not `demander_a_agent` (each answers « Introuvable. »). The library is not a secret from the audience it is active for, so nothing an element active for everyone holds may be one (AD-agentique-9).
- An agent holds at most its caller's catalogue, at depth one (AD-agentique-5).
- The administrator is one access, read on the token at each request; a token whose account stopped being an administrator falls back to `ecriture` and lists none of the seven tools (AD-agentique-6, AD-portes-1).
- The seven tools and the routes are the one exception to « universe closed over », and never reach the assistant (AD-27, AD-agentique-7).
- Errors of the nested agent are fixed messages, never the cause; the token, the pasted code and the oauth file never enter an element or a log.

## Stub data

In « Essai Kanka », through the library services and never a raw `INSERT`: the skills « Préparer une séance » (imported `tous`), « Notes du MJ » (imported `mj`) and « Brouillon » (never imported), the agents « Chef de faction » (`mj`) and « Veilleur » (`tous`); in the block of the `essai` module, the skill « Rappel du système » imported « pour tous » in « Système d'essai » (AD-ajout-6, AD-agents-5, AD-sourcesys-4). `JETON_BOUCHON_ADMIN` (`bouchon/depart.ts`), held by the stub account `admin`, opens `/api/v1/instance/agentique/elements` and the seven tools (AD-portes-3):

```bash
curl -H "Authorization: Bearer kvs_bouchon_admin_Tn5Wq8RcZ2mLx7Vb4HsJd9KpYf3Ga6Ue" http://localhost:3055/api/v1/instance/agentique/elements
```

Its account's administrator stamp ages out like a session; on a stub left running for long, sign in as `admin` at `/connexion-bouchon` or the token lists no tool. The stub transport scripts `lire_skill` and « demande à l'agent « N » : M ».
