# Fiches — Search

`listerFiches` is the one search of the sheets: the list of a type, the all-types search of E-17, the field of « Déplacer sous… », the `[[` list and the assistant's `chercher` all call it. This page also holds the aliases and labels of a sheet (`services/etiquettes.ts`). The advanced search by links (`lie`, `nature`, `descendants`, `etat`) is in [relations.md](relations.md).

## Needs

- **B-11** — When an account searches the list of a type (E-8), Kanevas returns only the sheets it may read, titles included. *(P-6)*
- **B-37** — Search (E-17) covers every type at once, in titles, **aliases**, sub-types and readable sections; it filters by type and **label**, and returns only the sheets the account may read (B-11, B-34). *(P-12)*
- **B-38** — A GM gives a sheet **aliases** (other names) and **labels** (E-9). Anyone who sees the sheet sees them, like its title; tapping a label opens E-17 filtered by it. An alias or a label is never secret. *(P-12, P-14)*

## Journeys

The search is a step of P-12 (read the imported collection): Léa types « sous-main », a word found only in a GM block, and gets nothing; she types « guilde » and finds « Port-Sel » (the link text is in « Histoire », which she reads) but never the sheet « La Guilde des Brumes »; she finds « Port-Sel » by its alias « Salport »; she taps the label « Côte des Brumes » and sees the sheets she reads. The journey is in [fiche.md](fiche.md).

## Screens

### E-8 — search within a type

Above a type's list: a field « Chercher dans les personnages » (« …dans les lieux », « …dans les factions »…), a button « Chercher » and, while a search is active, « Effacer la recherche ». The search starts on « Chercher » or Enter, never while typing, and is kept in the address (`…/personnages?q=Aldric`): returning from a sheet restores the results.

*What it finds.* The words are matched by word prefix, ignoring case and accents (« verite » finds « Vérité »), and **all** must occur in the sheet's title, or **all** in **one** section the account reads (title or content). Results keep the list's alphabetical order, 100 at a time with « Charger la suite », as a list row (title, badge): no snippet, counter or ranking. The text of a section the account cannot read finds nothing.

*Input.* 1 to 100 characters; blank input equals « Effacer la recherche ». Beyond 100: « Erreur : 100 caractères au plus. » below the field and nothing is sent. Symbols without a letter or digit (`-`, `"`, `*`) are not words; input made only of them behaves like a search with no result.

*Roles.* A GM searches all the sheets of the universe, a sheet with no section included; a player searches the readable sheets. « Nouveau personnage » stays visible to the GM during a search.

| State | What is shown | Actions |
|---|---|---|
| empty | « Aucun résultat pour « Vérité » dans les personnages. » — the same text whether or not the sheet exists or is readable | « Effacer la recherche » |
| loading | « Recherche… » (`role="status"`); the old list is not shown | — |
| error | « Impossible de lancer la recherche. »; the field keeps its input | « Réessayer » |
| connection lost | the banner; « Chercher » disabled; displayed results stay | open a result |
| long content | more than 100 results: « Charger la suite »; a long title is truncated with « … » and a tooltip | same |

*Criteria.*
- Given « Maître Aldric », whose section « Vérité — MJ seul » is closed to players, Léa's search « Vérité » among characters gives « Aucun résultat pour « Vérité » dans les personnages. »; Antor's gives « Maître Aldric ». Léa finds him by « aldric » (the title) and by « apparence » (a readable section).
- A word that exists nowhere shows the same text as « Vérité » for Léa: nothing reveals the hidden sheet.
- Léa opens a result then returns: the same search and results are back.

### E-17 — search

Mockup: `e17-recherche` (GM, Player, Player mode, label, lore, states). This page takes precedence over the mockup.

Address `/univers/:id/recherche?q=…&type=…&etiquette=…&mode=…` (the advanced panel and its `lie`, `nature`, `descendants` parameters are in [relations.md](relations.md)). Source: `frontend/src/ecrans/recherche.tsx`; the « Rechercher » (`search`) line is in the bar block of `menu.ts` (`LIGNES_UNIVERS`), before the tools of the universe, and the `/` shortcut (outside a field, an open dialog or an editor; installed once by the shell, `useRaccourciRecherche`) opens the quick opening E-44 (AD-ouverture-4), whose « full search » line leads here; outside a universe it does nothing.

A field at the top (focused on opening, 1 to 100 characters, no button), then two filter rows: the **types** (icon chips, « Tous » by default; only the **enabled** types have a chip, though a sheet of a disabled type is still a result under « Tous ») and the **labels** (chips from `GET /api/univers/:id/etiquettes`, alphabetical, one at a time; pressing the active chip removes it). Searching starts 300 ms after the last keystroke, on Enter and at every chip change; input with no meaningful character is not sent; only the latest request counts; the address follows the state with history replacement. An address naming an unknown type or label ignores it.

Results: the row of E-8 (thumbnail, type icon, title, badge, sub-type) plus, when the sheet was found through an alias and its title does not match, « alias : Salport » (the first alphabetical alias that matches), and its labels, each a link that applies the filter. The field searches titles, aliases, sub-types and readable sections. **Order**: title, case-insensitive alphabetical; no relevance, no snippet (a snippet is content to filter, a ranking betrays hidden content). 100 then « Charger la suite ». A label alone, with no word, lists the sheets that carry it.

**Player mode.** The shell's toggle (« Mode MJ » / « Mode Joueur ») stays in the top bar; in Player mode the search answers like for a player who authors no section. The mode travels as `?mode=joueur` on every request of the screen (list, offered labels, label writes), and follows a GM who arrives from a sheet open in Player mode (« Rechercher », a label). A non-GM has no toggle and the parameter changes nothing for them.

| State | What is seen | Actions |
|---|---|---|
| empty | spaces-only input is not sent; no input and no filter: « Cherchez un nom, un alias ou un mot. »; no result: « Aucune fiche ne correspond. » | change the input, remove a filter |
| loading | « Recherche… » below the field, the previous results dimmed; on opening the label row waits for its call; « Charger la suite » reads « Chargement… » | — |
| error | « La recherche n'a pas abouti. Réessayez. » (field and filters kept); « Impossible de charger la suite. », results stay; a failed label row is absent, with no message; input over 100 characters: « Erreur : 100 caractères au plus. » | « Réessayer » (first case only) |
| connection lost | the banner; the field stays, the search is not sent; results stay readable; « Charger la suite » disabled | — |
| refusal | an account without a role: « Page introuvable. »; an unreadable sheet is never a result, a label carried only by unreadable sheets is not offered | — |
| long content | 501 results: 100 then more; a long title, a 120-character alias and a 40-character label are truncated with « … » and a tooltip; more than 4 labels on a row: « +N »; on a phone (390 px) the type row scrolls inside itself | same |

*Criteria.*
- Given « sous-main » present only in the GM block of « Port-Sel », Léa does not find « Port-Sel »; Antor does; Antor in Player mode does not.
- Given « Savoir » disabled and « Chronique de l'Âge d'Ombre » (readable by Léa), Léa's search « chronique » finds it under « Tous » and no « Savoirs » chip is offered.
- Given « Le Pendu Joyeux » with the sub-type « Taverne », « taverne » finds it; under the « Lieux » chip only places are results.
- Given the link text « La Guilde des Brumes » in « Histoire » (read by Léa) targeting a sheet she cannot read, « guilde » returns « Port-Sel » and not « La Guilde des Brumes ».
- Given the alias « Salport » on « Port-Sel », « salport » returns it with « alias : Salport ».
- Given the label « Côte des Brumes » on « Port-Sel » and « Cercle des Cendres » (unreadable by Léa), filtering by it returns only « Port-Sel ».

### E-9 — aliases and labels

Below the title: « Aussi appelée Salport, Port-aux-Sels » (aliases, `--texte-2`) and the labels as neutral chips (`tag`), each a link to E-17 `?etiquette=`. The dialog « Alias et étiquettes… » (« ⋯ » menu, GM outside Player mode only; absent for a player and in Player mode) holds two chip fields (Enter adds, × removes; a label completes from the universe's labels; case-insensitive duplicates are ignored while typing). « Enregistrer » saves both lists at once and reads « Enregistrement… » until the response; toast « Alias et étiquettes enregistrés. ». Refusals: « Erreur : 20 alias au plus. », « Erreur : 20 étiquettes au plus. », « Erreur : 120 caractères au plus. », « Erreur : 40 caractères au plus. ». A sheet with neither opens two empty fields, « Enregistrer » active (nothing to write: no call). Server refusal: « L'action n'a pas abouti. Réessayez. », input kept. Connection lost: the banner, « Enregistrer » disabled, input kept. « Annuler » or Escape discards without asking. Twenty aliases and twenty labels wrap and the dialog scrolls vertically.

## Data

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `fiche_alias` | `fiche_id`, `alias` | → `fiches` ON DELETE CASCADE; `alias` 1 to 120 characters; `UNIQUE (fiche_id, alias COLLATE NOCASE)`; at most 20 per sheet (service) |
| `etiquettes` | `id`, `univers_id`, `nom`, `cree_le` | → `univers`; `nom` 1 to 40; `UNIQUE (univers_id, nom COLLATE NOCASE)` |
| `fiche_etiquettes` | `fiche_id`, `etiquette_id` | primary key on both; both foreign keys ON DELETE CASCADE; same universe (service); at most 20 per sheet (service) |
| `recherche_fiches` (FTS5) | `titre`, `alias`, `sous_type`; `rowid` = `fiches.id` | tokenizer `unicode61 remove_diacritics 2`; kept by triggers on `fiches` (title, sub-type) and `fiche_alias` (aliases concatenated by an ordered `group_concat`); the migration fills it from the existing rows |
| `recherche_sections` (FTS5) | `titre`, `contenu_public`, `contenu`; `rowid` = `sections.id` | same tokenizer; kept by triggers, including deletions caused by a cascade |

Routes (`/api/univers/:id/…`, guarded scope):

| Route | Role |
|---|---|
| `GET /fiches` (`?type`, `?q`, `?etiquette`, `?sousType`, `?visibilite`, `?curseur`, `?mode=joueur`) | `listerFiches`: the readable sheets, by title, 100 per page; `q` without `type` searches every type; the `Fiche` returned carries `alias`, `etiquettes` and, when `q` is given, `aliasTrouve`; `visibilite` is for a GM outside Player mode (400 otherwise) |
| `GET /etiquettes` (`?mode=joueur`) | `[{nom}]` for the labels carried by at least one sheet the actor reads; 404 « Introuvable. » without a role |
| `PUT /fiches/:fid/etiquetage` | `{alias: string[], etiquettes: string[]}` replaces both sets at once (GM outside Player mode; `introuvable` if the sheet is unreadable, else `refuse`) |
| `PUT /fiches/:cle` (import scope) | accepts `alias` and `etiquettes` through the same service function |

Limits of the replacement: trimming, empty values dropped, case-insensitive duplicates merged; aliases 1 to 120 characters and at most 20, labels 1 to 40 and at most 20, else `invalide` with `detail` `alias_trop_nombreux`, `etiquettes_trop_nombreuses`, `alias_trop_long` or `etiquette_trop_longue`. An unknown label is created in the universe and a label left with no sheet is deleted in the same transaction. The `GET` of a sheet returns `alias` and `etiquettes` to whoever reads it. In the import, an out-of-bound field is left alone and the batch warns; the comparison of a replay is by set, ignoring case and order, and « inchangée » is answered for the same values.

## Invariants

- **One search function.** `listerFiches(db, acteur, universId, {type?, etiquette?, recherche?, curseur?, limite?, …})`; `type`, `etiquette` and the conditions of the links are added to the read filter and never replace it (AD-63, AD-101, AD-118). No second function: the assistant's `chercher` calls it, with or without a type, and has no label parameter.
- **The index delivers candidates only.** FTS5 (`recherche_fiches`, `recherche_sections`) yields candidate ids; the permission filter decides. The indexes are written by triggers only, never from code (AD-21).
- **A match.** A sheet matches when all the words are in its title or aliases or sub-type, or all in the same readable section; prefix matching, insensitive to case and accents; the input is neutralised (each word quoted, quotes doubled, symbols without letters or digits dropped, `motsRecherche`). A non-GM, or a GM in Player mode, queries `{titre contenu_public}`, a GM `{titre contenu}`. `recherche_fiches` is queried with no column filter (title, aliases and sub-type are never secret).
- **Labels are compared, not searched.** A label filter is `EXISTS (… fiche_etiquettes … nom = ? COLLATE NOCASE)`, never FTS.
- **Hidden things are never counted.** A label with no readable sheet is neither suggested nor counted; no snippet, rank or total.
- **Writers.** `services/etiquettes.ts` is the only reader and writer of `fiche_alias`, `etiquettes` and `fiche_etiquettes`; `recherche_fiches.alias` is kept by triggers, never written by hand.

## Decisions

- **AD-8 — Full-text search (FTS5) on titles and sections, maintained by the database (AD-21); no result without the permission filter.**
- **AD-21 — The search index is maintained by SQLite triggers, never by code.** A write that bypasses a service still keeps the index right, and the cascade deletions reach it.
- **AD-63 — Search is the list, plus a condition.** Searching within a type means listing that type with the same function, permission filter, order and pagination, plus a condition on the FTS5 indexes; the index delivers candidates only. Rejected: relevance ranking and snippets (a snippet is content to filter, a ranking betrays what is hidden); the rejection of an all-types search is lifted by AD-101, and the one on excerpts is lifted for the assistant's `chercher` and `chercher_texte` (the excerpt is cut from a text the account already reads).
- **AD-101 — Search across all types, aliases and labels.** AD-63 stands; the type becomes an optional filter and the label a second filter; a sheet matches when all the words are in its title or aliases, or in the same readable section; the column choice depends on the reader as above. The assistant's `chercher` calls this function instead of looping over the types.
- **AD-118 — The contract for all-types search, aliases and labels.** One function; a matched alias is computed in TypeScript on the aliases of the already-read sheet, never through a second index; suggested labels are those of readable sheets; both sets are replaced together; the import goes through the same function and compares by set; the `recherche_fiches` migration rebuilds the index with `alias`. Rejected: an alias as the secondary title of a second sheet row (two rows to deduplicate); searching the label in the FTS index (a label is compared exactly); a per-sheet free label table (no list to suggest); a label badge counting sheets (a count computed without the filter reveals hidden data).
