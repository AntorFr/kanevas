# The doors of a system: API, tokens, MCP and assistant

A system is read and written by a script with a token, by an agent through the MCP door and by the internal assistant, within the account's right on the system (B-118). This page holds the journey P-28, the token door `/api/v1/systemes/<id>`, the « Systèmes de jeu » block of E-23 and E-5, and the ten agent tools.

## P-28 — A key reads and writes a system (Monsieur, with his agent)

1. In « Mes jetons d'API » (E-23) Antor presses « Créer un jeton », names it, keeps « Tous mes univers » and, in the block « Systèmes de jeu », sets a system where the admin made him a GM to « Écriture »; the value is shown once.
2. The agent calls `GET /api/v1/systemes/<id>/fiches` (all sections, since the account is a GM of the system), `POST …/fiches` (« Pistolet laser », type `objet`) and `PUT …/fiches/<fid>/sections/<clé>`; each answer carries the fingerprint of the next write (AD-140).
3. The same token reads, in universe 1, `GET /api/v1/univers/<clé>/fiches/id/<fid>` of that element: the player-readable sections only, with `origine` and the system (the universe's door, whatever the token's rows on systems).
4. Antor lowers the system to « Lecture » in « Modifier les accès »: the agent's next write answers 403 `lecture_seule`, its reads work. If the admin removes Antor from the GMs of the system, the token keeps « Écriture » on the list but a write answers 403 (the account's right wins, AD-144); the reads stay while he belongs to an attached universe, or owns a system no universe is attached to (AD-sans-systeme-3), else the whole address answers 404.
5. A script whose token has no row on the system gets 404 on `/api/v1/systemes/<id>/…`, like an unknown system, and still reads the element from the universe's door at player level.

*Where the screen fails*: the admin, in E-5, opens Antor's token and sees Antor's systems, not his own; a list that does not load says « Impossible de charger les systèmes. » with « Réessayer », the form stays usable and « Modifier les accès » touches no row; Antor removed from the GMs between opening and saving is refused with « Vous n'êtes plus MJ de ce système. ».

His agent, connected to the MCP door of one of his universes with that token, lists and edits the same elements with the `systeme_*` tools; the assistant of the universe does the same for a GM of the system. A mere GM of the universe reads the system's elements and customises them for his universe with `personnaliser_fiche` and `revenir_au_systeme`.

## The token door

Routes live under `/api/v1/systemes/:sid` **only** (the `/api/import/v1` alias gets nothing new), in `routes/import-systemes.ts`, registered in the scope of `routes/import.ts`. `:sid` is digits only (anything else is the 404 of an unknown system; a system has no key), every route has `config.portee: 'contenu'` (a tool-only token gets the 401 `jeton_invalide` of every content route). Set: `GET /api/v1/systemes/:sid` (`{id, nom, niveau}`, the effective level), `GET …/fiches` (as the universe's, `depuis`, `apres`), `GET …/fiches/:fid`, `POST …/fiches` (a key is drawn), `PATCH …/fiches/:fid` (header, with the fingerprint), `DELETE …/fiches/:fid` (204), `PUT|DELETE …/fiches/:fid/sections/:scle`. **Not registered** (a 404 like any unregistered path): relations, files, maps, export, history, tools, batches; `?lot=` on a system route is a 400 `invalide`, `champ: lot`. Each handler calls the same service as the session route, with `{compteId}` as the actor and the history origin `import`: no copy of a rule, no SQL in a route. The hook of `routes/import.ts` has a second branch: a request carrying `:sid` reads the system, computes the access and sets `request.jeton = {…jeton, systemeId, niveau}` with **no** `universId`; a handler of the universe's scope never runs there (AD-systemes-api-1).

### The access of a key on a system

`niveauSysteme(db, jeton, systemeId)` (`services/jetons.ts`) returns `{niveau: 'lecture'|'ecriture'|'aucun', droit: 'mj'|'lecteur'|null}`: the token's row (`aucun` with none, **no « tous » for a system**) and the account's right **now** (`mj` = a `membres` row of the space; `lecteur` = `lectureSysteme` answers). `aucun` or `droit === null` is the 404 (the same silence, AD-22). With the row and the right, a `GET` goes through; a write by a `lecture` token is 403 `lecture_seule`; a write by an `ecriture` token whose account is only a `lecteur` reaches the service, which answers 403 `refuse`. The level is never cached beyond the hook.

The universe's door is **unchanged and separate**: `GET /api/v1/univers/:id/fiches` and `…/fiches/id/:fid` return the system's elements at player level under the universe's access (a token reaching the universe reaches them, whatever its rows on systems); `…/export` and `…/historique` never carry an element. An element is read there by **id only** (its key is the space's, which a universe address does not resolve, AD-146), with the `origine` the resolution computes. `personnaliser` reads the original that way, with the universe's write level (AD-155, AD-systemes-api-2).

## Tokens: creation, change, list

- `jetons_systemes (jeton_id, systeme_id, niveau)`: `jeton_id` → `jetons_api(id)` and `systeme_id` → `systemes_jeu(id)`, both `ON DELETE CASCADE`; `niveau` `CHECK (niveau IN ('lecture', 'ecriture'))`, **no `aucun` row**; primary key `(jeton_id, systeme_id)`, index on `systeme_id`. Written and read only in `services/jetons.ts` (`systemesDe` private, `niveauSysteme` exported); a source-scan test fails on any other file naming it. A revoked or expired token keeps its rows. Never stored: the account's right, read from `membres` at each use — removing a GM or an account from a universe changes no row (AD-144, AD-152). The migration creates the table and moves no data: after it every token reads nothing on `/api/v1/systemes/…` and its universe door is unchanged; a rise test plays it on a base holding a content token, a tool token and a revoked one (AD-systemes-api-4).
- `systemes: [{id, niveau}]` (`lecture` or `ecriture`; absent = none) is accepted by `POST /api/compte/jetons`, `PATCH /api/compte/jetons/:jid` and the admin's `PATCH /api/instance/jetons/:jid` (the choices are the **owner's**). It is validated **before** any write, one `invalide` with `champ: 'systemes'`: an id that is not an integer or appears twice, another level, a system the owner does not read (unless already carried and not raised), `ecriture` on a system the owner is not a GM of, a non-empty list on a token with no `contenu` permission. On `PATCH` **a missing `systemes` key leaves the rows untouched**, `systemes: []` removes them all; the rows are replaced in the transaction that replaces the universes'. A row for a system the owner does not read any more stays until the owner saves (lowered or removed, never raised).
- `GET /api/compte/jetons` and `GET /api/instance/jetons` carry `systemes: [{id, nom, niveau, plusLecteur}]`; the form's choices come from `GET /api/systemes` (`peutEcrire`), the admin's box from `systemesChoisissables` by owner (`{id, nom, peutEcrire, droit: 'mj'|'lecteur'}`). Revoking a token or an account leaving a system changes no row (AD-systemes-api-3, AD-155).

## E-23 and E-5 — the « Systèmes de jeu » block

Mockup `docs/maquettes/e23-jetons.html` (states `#etat-systemes`, `#etat-sans-systeme`, `#etat-systemes-erreur`). The block sits in « Créer un jeton » and « Modifier les accès », after « Univers atteints » and before the form's note; E-5's « Modifier les accès » box carries the same block, with the **owner's** choices.

- **Lines**: one per system the account reads (`GET /api/systemes`), by name, with a role pill (« MJ du système » `mj`, « Lecteur » `table`) and the choice « — » / « Lecture » / « Écriture », « — » by default; « Écriture » exists **only** where the account is a GM of the system. No « Tous mes systèmes »: a system joined later gets a level only by a choice here. Saving with every line on « — » writes no row, and is allowed.
- **Wording**: label « Systèmes de jeu »; under the list « Un système n'est jamais compris dans « Tous mes univers » : choisissez-le ici. « Écriture » n'est offerte que là où vous êtes MJ du système. ».
- **Absent when there is nothing to choose**: an account that reads no system sees no block; in « Modifier les accès » of a token still carrying a row, only those rows show. The block is hidden, its values kept, while the « Contenu » permission is unchecked; saving then sends no `systemes` key.
- **The line of a token**: « Systèmes : Stars Without Number : écriture · Chroniques Oubliées Fantasy : lecture », the lines off « — » only. A system the owner does not read any more keeps its entry followed by « (plus lecteur) »; a system where the account is not a GM any more and the token says « écriture » reads « … : écriture (lecture seule, vous n'êtes plus MJ du système) » — the level shown is the one chosen, the effective one is the lesser.
- **Roles**: every account that reads a system sees the block; a player of an attached universe, and the owner of a system no universe is attached to (AD-sans-systeme-3), may give « Lecture » (the elements come back at player level), never « Écriture »; an admin who is neither GM nor member reads none and sees no block.

| State | What is seen | What can be done |
|---|---|---|
| no system read | no block | — |
| loading | the label and two skeleton lines; the save of « Modifier les accès » is disabled until the list answers, « Créer un jeton » is never held | the rest of the form |
| load error | « Impossible de charger les systèmes. » and « Réessayer »; creating sends no `systemes`, « Modifier les accès » sends no key; on creation, « Sans cette liste, le jeton sera créé sans accès à un système. » | « Réessayer », or create anyway |
| refused on save | « Vous n'êtes plus MJ de ce système. » under the line (400 `invalide`, `champ: systemes`); the box reloads the real choices and keeps the name, expiry and every other choice | change the line, « Enregistrer » |
| level saved but not offered | the line shows the chosen level checked, « Écriture » disabled with the suffix | lower it or set « — », never raise it |
| save error, offline | the box's own states (« Impossible d'enregistrer. », the banner); the choices are disabled | as the box |
| long names, many systems | a name cut at 80 characters with a tooltip, the pill stays; the list scrolls after eight lines | — |
| 390 px | the choice wraps under the name, 36 px targets | — |

## Agent tools: MCP and assistant

`catalogueDe(db, compteId, universId, {porte, niveau, images, systeme})` stays the only door. For a universe with an attached system it adds ten tools, no new screen, no migration, no new service; they live in `src/services/assistant/outils-systeme.ts`, which imports no `better-sqlite3`.

- Readers: `systeme_chercher {mots, type?, curseur?}`, `systeme_lire_fiche {fiche}`, `systeme_lire_section {fiche, sectionId}`.
- Writers (GM of the system): `systeme_creer_fiche {type, titre, sousType?}`, `systeme_modifier_entete {fiche, empreinte, …}`, `systeme_ecrire_section {fiche, sectionId, contenu, empreinte}`, `systeme_supprimer_section {fiche, sectionId, empreinte}`, `systeme_supprimer_fiche {fiche, empreinte}`.
- Customising (GM of the universe): `personnaliser_fiche {fiche}` (the element or its copy; answers the copy's key and fingerprints, 200 or 201 alike) and `revenir_au_systeme {fiche}` (answers the original's key).

The system is **closed over like the universe**, never a parameter: the one attached to the universe of the door (`/mcp/:univers`, the assistant's universe). No tool takes a system id, so a token cannot reach another system through a universe's door; the API door is for that. A `fiche` is the element's id or readable key **within the system**; an id of another space is the same `introuvable`. `systeme_creer_fiche` answers only types the system enables. Descriptions say « élément du système » and name the system by its name, fixed text read once per request.

**The catalogue decides** (AD-mcp-sj-1): `OptionsCatalogue` gains `systeme?: {niveau: 'lecture' | 'ecriture'} | null`. The assistant door passes nothing (the account alone decides); the MCP door passes the token's level on the universe's attached system, read by `niveauSysteme`, mapping `aucun` to `null` (no `systeme_*` tool). Three facts are re-read at each request: the universe has an attached system; the account's right on the space (`lectureSysteme` for reads, GM of the space for writes); for the MCP door, the token's level. Writes need **both** GM of the space **and** (`ecriture` token **or** assistant door). `personnaliser_fiche` and `revenir_au_systeme` need the account GM of the universe and the door's ordinary level, and no right on the system nor `jetons_systemes` row (they read the original at player level through the universe). A player's catalogue holds the three readers; a non-GM of the system holds them whatever his role in the universe.

**Refusals and events** (AD-mcp-sj-2, AD-mcp-sj-3): `introuvable` (no right, unknown, other space: one silence), `section_modifiee`, `lecture_seule` (a write called by name with a `lecture` token or a player; a token **without** a row gets `introuvable`, so an absent tool and an unlisted one stay indistinguishable). Writes run under the door's origin (`mcp` with the token, `assistant`), set around the call (AD-147), and return the `evenement` of their sheet counterpart (`fiche_creee`, `fiche_modifiee`, `section_ecrite`, `section_retiree`, `fiche_supprimee`; `fiche_modifiee` naming the copy for the two customising tools); a refusal returns none (AD-76). `OUTILS_ECRITURE_MCP` lists the five writers and the two customising tools, so the door's `lecture_seule` branch is the one place that knows « a write by name ». The assistant's `instruction.ts` says in one sentence that the elements are readable by the agent and that a write is for a GM of the system. The existing `lire_fiche` and `chercher` return elements through `lectureSysteme` with their `origine`.

**Proof** (AD-mcp-sj-4): a source-scan test fails on SQL, on `jetons_systemes` and on a `systemeId` parameter in any `schema` of the file; tests of the catalogue per (door, role in the universe, role in the system, token level, row or none), of a level lowered between two requests, of a call by name of a hidden tool, and of `personnaliser_fiche` against the routes' copy.

## Rules

1. The system door is `/api/v1/systemes/:sid` under one hook, no second token guard (AD-systemes-api-1).
2. The access of a key is the lesser of its row and the account's right now (AD-systemes-api-2, AD-155).
3. A token's `systemes` choices are validated before any write and a missing key keeps the rows (AD-systemes-api-3).
4. One option, `systeme`, and the catalogue decides; ten tools, their words; origins and events from the sheet tools (AD-mcp-sj-1 to 4, AD-159).
