# Kanevas — data

> Product documentation (see `docs/parcours.md`, `docs/ecrans.md`). All product entities,
> their relationships and who reads or writes what. **A slice adds attributes; an extra
> entity is a scoping decision**, made before the slice (this is how maps, proposals and
> attachments came about), never along the way.

A single SQLite file on the volume (`/data/kanevas.db`, AD-5); foreign keys enabled, WAL,
a single write connection. Attachment bytes live on disk on the same volume
(`/data/attachments/`), never in the database (AD-7). Every read and write goes through the
backend service functions, called in the same way by routes and agent tools
(AD-2).

## Entities

| Entity | Holds | Relationships | Who reads | Who writes |
|---|---|---|---|---|
| **account** | Authelia identifier (`username`, unique), creation date; no role | — | the account itself; members of a shared universe (its identifier); a GM entering an exact identifier to add it learns only whether it exists; the instance admin | created at first sign-in (B-1) |
| **universe** | name, description, creation date | → game system (optional) | its members; its name: the instance admin | creation: any account (B-2); update: GM |
| **member** | (universe, account, GM \| Player role) | universe, account | universe members; the instance admin | universe GM; instance admin (this table only, AD-9); at least one GM per universe (B-5) |
| **game system** | name; hidden **space** carrying its elements (AD-151) | ← universes | any universe GM (name only); content: members of an attached universe | creation: any GM; elements: GMs of the system, granted by the admin (AD-152) |
| **system element** | a sheet of the system's space (type rule, creature or object) | game system | members of an attached universe (player-readable sections); GMs of the system | GMs of the system |
| **sheet** | type (the product list, AD-102: character, location, faction, item, event, quest, session report, and since `kanevas-import` creature, race, ship, lore, story, rule, note; *(kanevas-fiches-liees)* family; `disparu` payload of a character, creature, faction, family, place, item or ship — dead, destroyed or extinct depending on the type), free-form **subtype** (B-52), title, creation date (original date if provided by the import, B-50), update date, payload versioned by type (AD-6) — character: PC \| NPC; session report: its campaign; optional **illustration** (at most one image, AD-93); *(kanevas-import)* optional **parent** (a sheet in the same universe, AD-99), **aliases**, **labels**, optional **origin key** | universe; → sections; → parent; ← children | anyone who reads at least one of its sections; otherwise it does not exist (B-9); its illustration, aliases, labels: anyone who sees the sheet; its origin key: the GM; *(kanevas-fiches-liees)* its « disparu » mark: anyone who sees the sheet | creation: GM; a session report: any member (B-19); illustration, title, type, subtype, parent, aliases, labels, deletion: GM (B-38 to B-40, B-52); *(kanevas-fiches-liees)* the « disparu » mark: GM (B-67) |
| **section** | title, order, content (Markdown since `kanevas-import`, AD-95, with its **GM blocks**, AD-98), update date; player read and write permissions; author (an account) with their read and write permissions; *(kanevas-import)* origin key, last import version | sheet; → relations, attachments, links | the GM; a player according to the toggles (AD-19), **without its GM blocks** | content: anyone with write permission, **a GM only if it contains a GM block**; structure and audience: GM |
| **relation** | *(kanevas-fiches-liees)* **nature** (a key of the product's list, or none: free), **qualifier** (free text, optional with a nature, required without — the former « type »), directed | carrying section → target sheet; the nature is allowed for the pair (source type → target type) | anyone who reads the section **and** the target sheet (otherwise the target is not named); read backwards from the target under the same two guards | GM |
| **file** *(kanevas-import, media library, AD-111)* | name, type (detected by signature; image if PNG, JPEG, GIF, WebP, document otherwise), size, disk filename (UUID), fingerprint, **visibility** (`joueurs` by default \| `mj`), added by, added on, origin key | universe; ← references (sections, illustrations) | the GM: all; a player: those marked `joueurs`, **and those they added** (third read rule, not a level: `ajoute_par`); **in a sheet**: if the container **and** the file are readable (double guard) | GM: everything; anyone who writes a section: add one from the sheet, together with its reference in one action (visibility based on where it is added, AD-111); the import |
| **file reference** *(kanevas-import)* | a file attached to a section, or cited in its text (and then either in a GM block or outside it); the illustration is a reference carried by the sheet | section → file; sheet → file (illustration) | same as the file, under the double guard | derived from the text at each write; attached or removed by anyone who writes the section; illustration: GM |
| **attachment** | *since `kanevas-import` (AD-111): a file reference attached to a section; « secrète » is the file visibility; below, the previous model, carried over by the migration* — original name, MIME type, size, disk filename (UUID), secret | section | anyone who reads the section, and the GM only if secret | anyone who writes the section; « secrète »: GM |
| **adventure** *(kanevas-scenarios; replaces campaign and scenario)* | a **sheet** of type `aventure`: title, subtype (« Campagne », « Scénario », free), payload `{v:1, statut}` — `en_preparation` \| `prete` \| `en_cours` \| `terminee` —, sections, parent (a scenario under its campaign) | universe; → children (tree), tasks, reports | the sheets' rule: who reads one of its sections; the status with the sheet | GM (status included) |
| **preparation task** | category (monsters, NPCs, maps, sequences, other), label, done | adventure (sheet) *(kanevas-scenarios)* | GM | GM |
| **map** | title, form (illustrated \| graph, fixed at creation), visible to players, background: an image uploaded to the map itself, stored on disk like an attachment (AD-40) | universe; → elements | GM; players if visible | GM |
| **map element** | position in % (illustrated map) or none (graph) | map, sheet | same as the element's sheet | GM |
| **link** *(kanevas-import)* | display text, target (a sheet, or a pending origin key, or none: broken), inside a GM block or outside it | carrying section → target sheet | same as a relation (AD-64): the section, outside GM blocks for a non-GM, **and** the target; otherwise text only | derived from the content at each section write (AD-97); nobody writes it separately |
| **alias** *(kanevas-import)* | another name for the sheet | sheet | anyone who sees the sheet | GM; the import |
| **label** *(kanevas-import)* | name, unique in the universe | universe; ↔ sheets | its sheets that an account sees; a label with no visible sheet does not exist for that account | GM; the import (created on first use) |
| **type setting** *(kanevas-import)* | a type, enabled or disabled — at system level; forced enabled or disabled — at universe level; absence means « suit » (inherit, AD-102) | game system or universe | members of an attached universe (system); universe members (universe) | GM of an attached universe (system, B-42); universe GM (universe) |
| **API token** *(kanevas-import)* | name, fingerprint (never the value), creation date, expiry date, revocation date, last use | universe, account of the GM who created it (the actor) | universe GMs (without the value) | creation: GM; revocation: any universe GM (B-45, B-46) — *`kanevas-synchro`: the token belongs to an account, seen, created and revoked by its owner, seen, modified and revoked by the instance admin; no longer by GMs (B-94, B-95)* |
| **import batch** *(kanevas-import)* | opening date, closing date, state, counters (created, updated, unchanged, refused, warnings), report of refusals and warnings | universe, token | universe GMs | the server, for a script presenting a token (B-49) |
| **proposal** | proposed content, original content fingerprint (the section's `version`, AD-59), creation date, application date | universe, requesting account, section, source report | its requester only | created by the GM's agent; applied once by its requester, if the section has not changed (B-21) |
| **asset** *(kanevas-battlemap)* | name, category, footprint in cells, top-down, tags, state (valid \| draft) | universe, file | the universe's members (a GM-only file: the GM) | GM; the generation |
| **art direction** *(kanevas-battlemap)* | style text (+ previous text), reference images | universe, files | GM | GM; the assistant on the GM's request |
| **asset batch** *(kanevas-battlemap)* | lines (name, category, footprint, hint, state, draft) | universe, assets | GM | GM; the engine run |
| **composed map** *(kanevas-battlemap)* | title, size in cells, visible, document (layers, floors, walls, elements) | universe, assets, sheets | members, filtered by the core (AD-156) | GM |
| **table state** *(kanevas-battlemap)* | tokens, fog, shared view, token owners | composed map, accounts | members, filtered by the core | GM; a player for her own tokens |

**Search indexes**: two full-text indexes (FTS5), one on sheet titles, the other on section titles and content, kept
up to date by the database (triggers); no answer comes out without going through the
permissions filter again (AD-8, AD-21).

**No table** for: sessions (signed cookie), assistant conversations (the thread
lives in the browser, AD-28), graph layout (computed in the browser, AD-42),
its links (derived from relations, AD-41).

## Assistant (`kanevas-assistant-membre`)

No migration, no table, no attribute: the assistant reads and writes through existing service
functions (AD-2, AD-74), and the conversation thread is not stored anywhere (AD-28,
AD-75). The scoped `propositions` table is introduced by `kanevas-monde` (below).

## Update proposals (`kanevas-monde`)

One table, `propositions` (migration `0008-propositions.sql`, AD-51):

| Column | Type | Constraint |
|---|---|---|
| `id` | integer | key |
| `univers_id` | → `univers` | non-null; used to refuse a proposal read under another universe |
| `demandeur_id` | → `comptes` | non-null; the only account that reads, applies or abandons it (AD-79) |
| `section_id` | → `sections` | non-null; cascade deletion with the section |
| `cr_id` | → `fiches` | non-null; the `compte_rendu` sheet from which the proposal starts; cascade as a precaution (a report is deleted as a sheet, AD-119; the proposal then goes with it) |
| `contenu_propose` | text | non-null, non-empty, at most 100,000 characters (the section limit, AD-106; migration 0009) |
| `version_origine` | integer | non-null; the `version` the section had when the assistant read it (AD-59, AD-80) |
| `creee_le` | date | non-null |
| `appliquee_le` | date | null while pending |

Invariants enforced by the database or service function: **only one pending proposal per
(requester, section)** (partial unique index on `appliquee_le IS NULL`; the new one replaces
the old one in the same transaction); an applied proposal cannot be applied again or
abandoned; abandoning deletes the row; it is read only by its requester, still a GM of
the universe. No additional attribute on `sections`: AD-59's `version` suffices. On read: « périmée » (stale)
is not stored; it means current `version` ≠ `version_origine` **while the proposal has not been applied**, computed on each read; an applied proposal is always « appliquée » (applied; applying increases `version`).

## Migration 0001 (`kanevas-premiere-fiche`)

Five tables: `comptes`, `univers`, `membres`, `fiches`, `sections`. No search (FTS5 comes
with `kanevas-relier-chercher`, which takes the next number, AD-51).

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `comptes` | `id`, `username` (Authelia identifier, `preferred_username`), `cree_le` | unique `username`; never a role or group (groups live in the session) |
| `univers` | `id`, `nom`, `description`, `cree_le` | non-empty `nom`, 1 to 80 characters |
| `membres` | `univers_id`, `compte_id`, `role` (`mj` \| `joueur`) | primary key (`univers_id`, `compte_id`); foreign keys; at least one `mj` per universe enforced by the service (B-5), not the database |
| `fiches` | `id`, `univers_id`, `type` (the seven: `personnage`, `lieu`, `faction`, `objet`, `evenement`, `quete`, `compte_rendu`, plus `aventure` since `kanevas-scenarios`; *since `kanevas-import`, the product list, without a `CHECK`: AD-102 and “`kanevas-import` scope” below*), `titre`, `charge` (versioned JSON, AD-6 and AD-17: `{"v":1}`; character `{"v":1,"pj":true\|false}`; session report `{"v":1,"campagne_id":…}`; adventure `{"v":1,"statut":"en_preparation"\|"prete"\|"en_cours"\|"terminee"}`), `cree_le`, `modifie_le` | `type` constrained to these seven values (*constraint removed by the `kanevas-import` rebuild, AD-102*); non-empty `titre`, 1 to 120 characters; **no map deletion** (except with the universe; a deleted sheet's placements are removed, AD-119) (*deletion by the GM since `kanevas-import`, AD-105*) |
| `sections` | `id`, `fiche_id`, `titre`, `ordre`, `contenu` (Markdown source, AD-95, read as is for former plain text; at most 100,000 characters, AD-106, the same constant for all Markdown text), `version` (integer, AD-59, 1 at creation), `modifie_le`, `joueurs_lisent`, `joueurs_ecrivent`, `auteur_id` (account, optional), `auteur_lit`, `auteur_ecrit` | four boolean toggles, **all false at creation** (a section starts closed to players); integer `ordre` unique per sheet; non-empty `titre`, 1 to 80 characters; `contenu` bounded by the service alone (`MAX_CONTENU_SECTION`), not by a `CHECK`; `auteur_id` must be a Player member of the sheet's universe, checked by the service; removing a member clears their `auteur_id` |

The sheet's `modifie_le` follows the latest write to one of its sections. `ordre` is renumbered
from 1 to n on each reorder or removal. Player mode is computed by the service, never
by the client: it reads as a Player **who is not the author of any section** (AD-39).

## `kanevas-recours-admin`: no migration

No table, no column: the instance admin is not data (AD-9). Their only read outside
the universes they belong to: each universe's name and member count, then the list
of a universe's members (identifier, role); their only action: add, change the role of, remove a
member (B-6). They never read or change the description, sheets or anything else.
## Migration `kanevas-systemes`

> File: `src/db/migrations/0002-systemes.sql` — **final** number (0002).
>
> A number is assigned when its slice merges (AD-51) and never changes. Two tables, one column: no entity beyond the scope.

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `systemes_jeu` | `id`, `nom`, `cree_le` | `nom` 1 to 80 characters after trimming; **case-insensitively unique** (`COLLATE NOCASE`) |
| `gabarits` *(dropped by `kanevas-systemes-jeu`, below)* | `id`, `systeme_id`, `type` (`regle` \| `creature` \| `objet`), `nom`, `contenu` (Markdown source, AD-95; at most 100,000 characters, AD-106), `version` (integer, 1 at creation, AD-85), `cree_le`, `modifie_le` | `type` constrained to these three values, fixed at creation; `nom` 1 to 120 characters; `contenu` at most 20,000 *(100,000 since `kanevas-import`, AD-106: the same constant for all Markdown text)*; `nom` case-insensitively unique per (system, type); **no deletion** |
| `univers` (addition) | `systeme_id`, optional, → `systemes_jeu` | `NULL` by default (no existing universe is attached) |

A universe has **at most one** system; a system can serve several universes. Detaching resets
`systeme_id` to `NULL` without touching any template. Nothing is seeded outside stub mode: the catalogue starts empty,
systems are created by GMs. In stub mode only, the demo seed creates « CoF Mini » and
« Chroniques Oubliées Fantasy » (`src/bouchon/depart.ts`).

**Permissions** (AD-25): the catalogue (`id`, `nom`) can be read by any account that is a GM of at least one universe;
a system, its templates and the number of universes using it can be read by members of an
attached universe; templates can be written by its GMs. **The number N is the only information about
other universes**: neither their names nor their members (rule 3). Creating a system: any universe GM,
from the catalogue, with or without attaching it in the same action. Changing a universe's name and description:
GM. Since `kanevas-illustrations` (AD-94), a system is read at its own address, under the same
guard (attached to a universe the account belongs to; writing: GM of one of those universes): no
additional column or table.

## Migration `kanevas-suivi` (number assigned at merge, AD-51: the next after 0002)

> File: `src/db/migrations/0003-suivi.sql` — **final** number (0003).

One table (`taches_preparation`); campaigns and scenarios are sheets of type `aventure` (migration 0017, « `kanevas-scenarios` scope » below: the `campagnes` and `scenarios` tables no longer exist). Session reports have no table: a session report is a sheet of type
`compte_rendu` (payload `{"v":1,"campagne_id":…}`, already introduced by 0001, AD-52).

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `taches_preparation` | `id`, `fiche_id` (the adventure sheet; deleted with it), `categorie` (`monstres` \| `pnj` \| `cartes` \| `deroulements` \| `autre`), `libelle`, `faite`, `faite_le` (date of the last check, empty if unchecked), `cree_le` | non-empty `libelle`, 1 to 200 characters; category constrained to these five values (AD-46); **no deletion** |

A session report is created in a single transaction: the sheet (type `compte_rendu`, `campagne_id` of
the adventure sheet) and **one** « Compte-rendu » section carrying the text, readable by
players, not writable by them; if the creator is a Player, they are its author, who reads and
writes it; if a GM, the section has no author (AD-61). The target adventure must be an adventure sheet of
the creator's universe that they read, otherwise creation fails as for an unknown adventure. Nothing is written
if either write fails. Session reports are ordered by descending `cree_le`, then descending `id`
on a tie. The adventure title and a report's author are read
through the sheet's permissions: the author is shown only if the section is readable by the account.

Permissions (in addition to those of 0001): `taches_preparation` — GM of **the adventure's universe** only (AD-47),
evaluated on the sheet's universe, never on an identifier provided by the caller: a GM of
another universe cannot reach any task, neither can a Player (same response as for an
unknown identifier, AD-22), and neither their number nor their existence ever appears in an answer to
a Player. An adventure's status is a payload of the sheet, readable by whoever reads it, written by the GM.

## `kanevas-images`: no migration

No table, no column: a generated image is an ordinary **media library file** (`fichiers`,
attached to the section through `fichiers_sections`, migration 0015), created by the single add function
`ajouterFichier` (AD-117 §6), its visibility derived from the section. The requested description is
not stored anywhere (AD-28); only the file is. Image engine credentials live in
`CODEX_HOME` on the volume, outside the database (AD-50).

## Permission rules, one sentence each

1. Content permissions come from **membership**, never from Authelia (AD-9). Authelia
   provides only one thing: the instance admin role (`parents` group), which reads universe
   names and members, and writes only the members table.
2. The **GM** reads and writes everything in their universe (AD-18); a **player** follows each
   section's toggles (AD-19).
3. What an account cannot read **does not exist** for it: absent from lists,
   searches, maps, links; its address returns 404 (AD-22).
4. An **attachment** is served only by the route that rechecks these permissions (AD-7, AD-36). *Since `kanevas-import`, see rule 10: every file is served by the files route, under its visibility, and shown in a sheet under the double guard.*
5. The **agent** has exactly the permissions of the person speaking to it (AD-2, AD-26).
6. A sheet's **illustration** is seen by anyone who sees the sheet and is set by the GM only; it
   is never secret (AD-93). *Since `kanevas-import`: the illustration is a media library
   image; it is seen if the sheet **and** the image are readable (AD-111, decision by Monsieur on 2026-10-11).*
10. *(kanevas-import)* A **media library file** (image or document) carries its own permissions;
   in a sheet, it is shown only if its container **and** the file itself are readable; otherwise, in a
   readable container, « Image réservée au MJ. » or « Fichier réservé au MJ. » (AD-111).
13. *(kanevas-fiches-liees)* A **nature** gives a relation a meaning in both directions, nothing
   else : the audience stays the section's, the two guards of AD-64 apply to « Fiches liées », to
   the counts and to the search (a relation the reader cannot read does not count) ; the « gone »
   mark (`disparu`) is read by whoever reads the sheet (like PJ/PNJ), written by the GM alone.
12. *(kanevas-scenarios)* An **adventure** is a sheet: rules 2, 3, 6, 7 and 10 apply to it
   without exception. Its **status** lives in `fiches.charge` (`{v:1, statut}`) and is read by
   whoever reads the sheet (a player sees « En cours »), written by the GM alone. The
   **preparation tasks** hang on the adventure (`taches_preparation.fiche_id`), GM of the
   adventure's universe alone, evaluated on that universe (AD-47 kept); a **compte-rendu** names
   an adventure in its charge (`campagne_id`, the key is kept, it references a sheet of type
   `aventure`); a CR whose adventure was deleted keeps its charge and reads « Aventure
   supprimée ». No other row knows campaigns or scenarios.
7. *(kanevas-import)* A **GM block** exists only for a GM outside Player mode: neither on the sheet, nor in
   the index queried by a non-GM, nor in an incoming link, nor in an image (AD-98); a file
   added from a GM block starts as « Réservé au MJ » (AD-111, decision by Monsieur on 2026-10-11).
11. *(kanevas-fiche-mj-seul)* A sheet has **no visibility of its own**: « visible des joueurs » is
   derived, at each reading, from its sections — true when at least one section is readable by the
   players (the `joueurs_lisent` setting, AD-19), whatever a player author reads of his own; false
   for a sheet without section. The GM alone receives this derived state (`visibleJoueurs` in the
   list, the tree and the sheet, absent in player mode and for a player, rule 3) and filters the
   list by it (`visibilite=joueurs|mj`). Never stored, never settable: the sections stay the one
   place where an audience is decided (B-57, decision of Monsieur, 2026-10-25).
8. *(kanevas-import)* A **link** or an **incoming link** is read under both guards of a relation:
   the section carrying it, the sheet it targets; otherwise only the author's text remains (AD-97, AD-100).
9. *(kanevas-import)* An **API token** acts with the permissions of the GM who created it, in their sole
   universe, on the import API alone; losing the role means losing the token (AD-103).

## Migration `kanevas-relier-chercher` (`0005-relier-chercher.sql`, reassigned at merge after 0004, AD-51)

One table and two search indexes; no new entity (the relation is the one in the scope).

| Object | Columns (excluding keys) | Constraints |
|---|---|---|
| `relations` | `id`, `section_id` (the carrying section), `cible_fiche_id`, `nature` (key of `services/natures.ts`, `''` = free), `qualificatif`, `cree_le` | `section_id` → `sections` **ON DELETE CASCADE** (removing a section removes its relations); `cible_fiche_id` → `fiches` **ON DELETE RESTRICT** (safety net: `supprimerFiche` first removes the sheet's placements, AD-119); `qualificatif` 0 to 80 characters after trimming (the service requires it non-empty without a nature); `UNIQUE (section_id, cible_fiche_id, nature, qualificatif)`; index `relations_par_cible_nature` (migration 0018) |
| `recherche_fiches` (FTS5) | `titre`; `rowid` = `fiches.id` | tokenizer `unicode61 remove_diacritics 2` |
| `recherche_sections` (FTS5) | `titre`, `contenu`; `rowid` = `sections.id` | same |

Indexes are maintained by **triggers** (AD-21): on insertion, on changes to the title
(sheet) or title and content (section), on deletion, including deletions caused by a
cascade. The migration **fills** the indexes from existing rows (a first-sheet database
keeps its sheets searchable). SQL index: `relations (section_id)` serves reading
a section's relations; originally no index on `cible_fiche_id` (no query
needs it; the map graph will add its own if its query requires it). Since `kanevas-fiches-liees`: `relations_par_cible` and `relations_par_cible_nature` (migration 0018).

> **Since `kanevas-import-mediatheque` this describes the history, not the rules in force:** the table above is emptied and unread; `fichiers.visibilite` and `fichierLisible` (`src/services/fichiers.ts`) govern who reads a file, and the limit is 100 joined files per section. `pieces_jointes.secrete` and the 50-piece ceiling below no longer apply.

What the database does not express, and the service enforces, with the reason (the rule spans several
tables): the target sheet is **in the same universe** as the section's sheet; it is **not**
that sheet itself; a section carries **at most 100 relations**; only a GM creates or removes them.

Reading, evaluated for **the caller's account and mode**: a relation is returned if the carrying
section is readable **and** the target sheet is too (at least one readable section; the GM, outside
Player mode, reads every sheet in their universe). Otherwise it is absent from the response, with no count.
Search: the list for a type with one additional condition (AD-63), input of 1 to 100 characters (the service refuses more); the API accepts `q` without `type` (all readable sheets), and E-17 uses it (search across all types); the index delivers only
candidate identifiers, never a result.

## Evolution

Numbered SQL migrations, applied at startup, without an ORM (AD-14). *Superseded by `kanevas-import`
(AD-102):* ~~**The sheets table knows its seven types from creation**: no slice
rebuilds it.~~ The sheets table is **rebuilt once**, by `kanevas-import`, to remove the constraint
on the type; afterwards a type is added in code alone (see below). Migration order
follows slice merge order, and each slice takes the next number when it
merges, not beforehand (AD-51).

## Migration `kanevas-fichiers` (number assigned at merge, AD-51: the next after 0003)

> Provisional, like the systems migration above. File: `src/db/migrations/0004-pieces-jointes.sql` —
> **provisional number** (0004), adjusted at merge if another slice arrives first (AD-51). Code:
> `src/services/stockage.ts` (bytes, with no section concept) and, since `kanevas-import-mediatheque`,
> `src/services/fichiers.ts` (`pieces_jointes` is emptied by migration 0015 and is no longer read).
> Directory configured through `ATTACHMENTS_DIR` (default: `attachments/` beside the database).

One table; no new entity (the attachment is the one in the scope). Bytes are not
in the database (AD-7): they live under `/data/attachments/`.

| Object | Columns (excluding keys) | Constraints |
|---|---|---|
| `pieces_jointes` | `id`, `section_id`, `nom` (original name), `type` (MIME type **detected by the server**, AD-66), `taille` (bytes), `fichier` (disk filename, UUID, AD-35), `secrete` (boolean), `cree_le` | `section_id` → `sections` **ON DELETE CASCADE** (removing a section removes its rows); unique `fichier`; `nom` 1 to 200 characters; `taille` > 0; `secrete` false at creation unless requested by the GM; index `pieces_jointes (section_id)` |

**On disk**: `/data/attachments/<fichier>` (one flat file per attachment, name = UUID); ongoing
uploads are written to `/data/attachments/tmp/` then moved at once to their final names
(AD-65); the `tmp/` directory is emptied at startup (except for an in-memory database). A row and its file go together: never
a row without a file, and a file without a row cannot be reached (random name, no static
route).

What the database does not express, and the service enforces, with the reason (the rule spans section,
role and mode): at most **100 attached files** per section (AD-111; 50 attachments before `kanevas-import`); adding or removing requires
**write** permission on the section; `secrete` can be set and cleared only by a GM; an attachment can be **read** if
the section is readable and, if secret, by a GM outside Player mode; an empty file is refused.
Adding or removing an attachment changes neither the section's `version` nor its `modifie_le` (it is
not a write to its content, AD-59).

Removing an attachment or a section deletes the row **then** the file from disk; if deleting
the file fails, the row is already gone and the orphan is unreachable (accepted
risk: there is no orphan sweep in V1).

## Migration `kanevas-cartes-graphes` (`0007-cartes.sql`, final number, AD-51)

Two tables; no new entity (the map and map element are those in the scope). Background
bytes are not in the database (AD-7): they live under `/data/attachments/` (AD-69).

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `cartes` | `id`, `univers_id`, `titre`, `forme` (`illustree` \| `graphe`), `visible` (boolean), `fond` (disk filename, UUID, optional), `fond_type` (MIME type detected by the server), `cree_le` | `univers_id` → `univers`; non-empty `titre`, 1 to 80 characters; `forme` constrained to these two values and **never changed**; `visible` **false at creation**; `fond` and `fond_type` present together or absent together, and absent from a graph (`CHECK`); unique `fond`; index `cartes (univers_id)`; **no deletion** |
| `elements_carte` | `id`, `carte_id`, `fiche_id`, `x`, `y` (real numbers, percentage, AD-70), `cree_le` | `carte_id` → `cartes`; `fiche_id` → `fiches` **ON DELETE RESTRICT** (safety net: `supprimerFiche` first removes the sheet's placements, AD-119); `UNIQUE (carte_id, fiche_id)`; `x` and `y` both null or both between 0 and 100 (`CHECK`) |

What the database does not express, and the service enforces, with the reason (the rule spans map,
sheet and role): an element's sheet is **in the same universe** as the map; an
**illustrated** map carries elements with positions, a **graph** elements without positions; at most **100
elements** per map (AD-72); only a GM outside Player mode creates a map, configures it (title,
visibility), changes its background, places, moves or removes an element; a background is only an image of
at most 25 MB (AD-69; *`kanevas-synchro`: the instance setting, now `fichiers_max_mo`, AD-143*). Removing an element deletes its row, never the sheet.

Reading, evaluated for **the caller's account and mode** (AD-68): a map is readable if the
account is a GM outside Player mode, or if it is visible. An element is returned if its sheet is readable
(at least one readable section; the GM outside Player mode reads every sheet in their universe, AD-38). Graph
links are not stored (AD-41): for two returned elements A and B, an “A → B,
type” link exists for each relation in `relations` carried by a section of A that the reader reads, that
targets B and is readable under both guards of AD-64 (through the same relation-reading function as
the sheet). A link is returned only if both its ends are. No response says how many
elements or links were filtered out. A player's map list contains only visible
maps; a GM in Player mode sees the same list.


## Migration `kanevas-illustrations` (number assigned at merge, AD-51)

> File: `src/db/migrations/0006-illustrations.sql` — **final** number (0006); it was reassigned at merge if another slice
> arrived first (AD-51). Decision: AD-93.

**Conceptual.** A sheet has **zero or one** illustration: an image (PNG, JPEG, GIF or WebP)
chosen by the GM to represent it in the list (E-8) and at the top of the sheet (E-9). It is
not an attachment: it belongs to no section, does not take a section's visibility and has
no original name to display. Invariants: (1) a sheet has at most one illustration; (2) an
illustration is complete or absent — its file, type and size go together; (3) its
type is one of the four image types served inline (AD-66); (4) a file on disk
belongs to only one illustration.

**Logical: three columns on `fiches`, no table.** “At most one” is the cardinality
of a column: a linked table would have to reconstruct it with a `UNIQUE (fiche_id)` and would add
an entity absent from the scope (“a slice adds attributes, never an entity”).

| Column (added to `fiches`) | Type | Absence (`NULL`) | Constraint (invariant) |
|---|---|---|---|
| `illustration_fichier` | text: disk filename, a UUID (AD-35) | the sheet has no illustration | unique index `fiches_illustration_fichier` (4) — `ALTER TABLE … ADD COLUMN` cannot carry `UNIQUE`, hence the index; multiple `NULL` values are allowed |
| `illustration_type` | text: MIME type **detected by the server** from the signature (AD-66) | same | `CHECK (illustration_type IN ('image/png','image/jpeg','image/gif','image/webp'))` (3) |
| `illustration_taille` | integer: bytes | same | `CHECK (illustration_taille > 0 AND (illustration_fichier IS NULL) = (illustration_type IS NULL) AND (illustration_type IS NULL) = (illustration_taille IS NULL))` (2); (1) holds by construction |

Verified on SQLite 3.46: `ADD COLUMN` accepts these `CHECK` constraints (which can name an already
present column), existing rows (all `NULL`) pass them, an incomplete triplet or an
`image/svg+xml` type is refused. No foreign key (nothing is referenced), hence no `ON DELETE`;
RESTRICT keys are a safety net: `supprimerFiche` (AD-119) first removes what targets the sheet (migration 0001).

**Physical.** Same database, same settings (WAL, `foreign_keys`). Bytes go to disk through
the AD-65 storage module, in the same directory as attachments
(`/data/attachments/<illustration_fichier>`), never in the database (AD-7). Index: only the unique
index above, which enforces invariant (4); no query looks up a sheet by its
illustration. The E-8 list reads the columns with the sheet row it already reads.

**Migration plan.** One step, **expand**: three nullable columns and one index, no
data migrated, no column read by the old code. The slice's code ships with it; a
rollback leaves ignored columns. Nothing to contract. Multi-tenant: unchanged (the sheet
is already in its universe).

**Writing.** Set and replace: the server writes the stream to `tmp/`, reads its signature,
moves it to its final name, then **in a transaction** rechecks that the account is a GM of
the sheet's universe and writes the three columns; **after** commit, it deletes the
replaced file. Remove: resets the three columns to `NULL`, then deletes the file. A failure
or cancellation writes neither column nor file; a replaced or removed file whose
deletion fails remains orphaned and unreachable (same accepted risk as attachments).
*(`kanevas-synchro`: it does now, B-93, AD-147.)* Setting, replacing or removing does not change the sheet's `modifie_le` (it is not a write to
its sections). The `tmp/` directory is emptied at startup, as for attachments.

**Permissions, one sentence each.**
- **View** the illustration: anyone who sees the sheet (at least one readable section; the GM, every sheet in
  their universe), according to their actual permissions — a GM's Player mode changes only what the screen shows.
- **Set, replace, remove**: a GM of the sheet's universe; a Player cannot, even
  as a section's author or writer.
- **Never secret**: it is at sheet level, like its title; anyone who sees the title sees
  the illustration. *Superseded by `kanevas-import` (AD-111, decision by Monsieur on 2026-10-11): the illustration is a
  media library file; it is seen if the sheet **and** the file are readable.*
- **Invisible sheet**: its illustration does not exist for the account (same response as for an
  unknown identifier, AD-22, AD-67).

## `kanevas-import` scope: the model

> Proposed on 2026-10-11 (`epic/kanevas-import`). Decisions: AD-95 to AD-111. Eight new entities —
> link, alias, label, type setting, API token, import batch, file (media library) and file
> reference — and attributes on sheet,
> section, campaign, scenario (the attachment becomes a file reference); the media library is a decision by Monsieur on 2026-10-11. The epic's slices will add attributes,
> never an entity. Migration numbers: assigned at merge (AD-51); names below are
> provisional.

### Conceptual

```mermaid
erDiagram
  UNIVERS ||--o{ FICHE : "contains"
  FICHE |o--o{ FICHE : "parent of"
  FICHE ||--o{ ALIAS : "carries"
  UNIVERS ||--o{ ETIQUETTE : "has"
  FICHE }o--o{ ETIQUETTE : "carries"
  FICHE ||--o{ SECTION : "has"
  SECTION ||--o{ LIEN : "contains"
  LIEN }o--o| FICHE : "targets"
  SYSTEME ||--o{ REGLAGE_TYPE_SYSTEME : "enables"
  UNIVERS ||--o{ REGLAGE_TYPE_UNIVERS : "overrides"
  UNIVERS ||--o{ JETON : "has"
  COMPTE ||--o{ JETON : "acts through"
  JETON ||--o{ LOT : "opens"
  UNIVERS ||--o{ FICHIER : "media library"
  SECTION }o--o{ FICHIER : "references (text, attached)"
  FICHE }o--o| FICHIER : "illustration"
```

Invariants, in sentences:
1. A sheet's parent is another sheet **in the same universe**, and a sheet is never its
   own ancestor (no cycle).
2. An **origin key** identifies at most one sheet per universe, at most one section per sheet, at most
   one file per universe, one campaign per universe, one scenario per campaign.
3. A sheet identifier is **never reused**: a `[[42|…]]` link to a deleted sheet
   stays broken; it never targets another sheet.
4. A link targets a sheet, or waits for an origin key, or is broken — never two at once.
5. A sheet type belongs to the product list; a type setting exists only for a type
   on that list, at most one per (system, type) and per (universe, type).
6. A label has a case-insensitively unique name in its universe; an alias is
   likewise unique per sheet.
7. A token belongs to a universe and to an account that was a GM there at creation; its value is
   never stored, only its unique fingerprint.
8. A section's public content is its content **without its GM blocks**; it always reflects the
   current content.
9. A section containing a GM block can be written only by a GM.
10. Deleting a sheet leaves no row targeting it: its sections (and what they carry),
    the relations and map elements targeting it are removed; its children move up under its parent;
    links targeting it become broken.
11. Deleting a universe leaves no row targeting it (the game system does not belong to it).
12. *(`kanevas-synchro`: **retired** with B-48, AD-138 — Kanevas no longer keeps what an import wrote;
    an import write may carry a fingerprint precondition, AD-140; a file's visibility omitted by a
    replay is left as it is, B-91.)* An import never overwrites a field that a human has changed in Kanevas since the last import:
    the sheet, section, campaign, scenario and file know what the last import wrote
    (B-48); a file visibility changed in Kanevas is never restored by a replay.
    A field the import could not write (missing parent or one that would cause a cycle, file not yet
    uploaded) is **pending**, never a human change.

### Logical

**`fiches`: two columns added first, then rebuilt once** (the product's only table
rebuild, AD-102). Epic plan order: the `kanevas-import-fil` slice adds `cle_origine` (with
its unique index) and `dernier_import` through `ALTER TABLE … ADD COLUMN`, without rebuilding; the
`kanevas-import-types` slice rebuilds the table — `CHECK` removed, `parent_id` and `sous_type` added, all
other columns copied, including `cle_origine`, `dernier_import` and AD-93's three illustration
columns; the `kanevas-import-mediatheque` slice adds `illustration_fichier_id` through `ADD COLUMN`,
migrates illustrations to it, and leaves AD-93's three columns **unused** — removing them is a
contraction in a later slice, outside this epic. The table describes the epic's final state:

| Column | Change | Constraint (invariant) |
|---|---|---|
| `type` | the seven-value `CHECK` is **removed** | validated by the service against the code list (5) — the database can no longer guarantee it: this is the cost of a type without a migration, chosen by Monsieur |
| `parent_id` | new, → `fiches`, **ON DELETE SET NULL**; null: the sheet is at the root | (1) same universe and no cycle: **service** (the rule spans the table; a recursive trigger is rejected, AD-99); `CHECK (parent_id <> id)` |
| `cle_origine` | new, text 1 to 200; null: sheet created in Kanevas *(`kanevas-synchro`: becomes `cle`, not null, B-99)* | (2) unique index `(univers_id, cle_origine)` (multiple `NULL` values allowed) |
| `sous_type` | new, text 1 to 60 after trimming; null: no subtype (B-52, decision by Monsieur on 2026-10-11) | `CHECK (sous_type IS NULL OR length(trim(sous_type)) BETWEEN 1 AND 60)`; specific to the type: the service clears it when the type changes; index `fiches (univers_id, type, sous_type)` — the E-8 filter and E-9 completion (case-insensitively distinct subtypes for a type in the universe) |
| `dernier_import` | *(`kanevas-synchro`: dropped, AD-138)* new, JSON: values written by the last import — title, type (and PC), subtype, aliases, labels; illustration (key); for the parent, the **requested** key and the **written** parent; null: never written by an import | (12) written by the service on each import write; a field whose current value differs from the **written** value has been changed in Kanevas; a field left alone by B-48 keeps its previous written value (it remains changed); while the written parent differs from the requested parent (missing target, cycle), the sheet has a **pending parent**: each replay retries setting the requested parent, and this is never treated as a human change |
| `cree_le`, `modifie_le` | unchanged; `cree_le` can come from the import (B-50) | — |
| `illustration_fichier_id` | New (`ADD COLUMN` in the media library slice), → `fichiers` **ON DELETE SET NULL**; null: no illustration | Replaces the three AD-93 illustration columns (`illustration_fichier`, `_type`, `_taille`), left **unused** until removal in a later tightening slice outside this epic. Migration turns each existing illustration into a media library file (`mj` if the sheet has no section readable by players, `joueurs` otherwise) and sets this reference (AD-111). Same universe as the sheet, image files only: enforced by the service. |
| `id` | `AUTOINCREMENT` retained | (3) — checked in `0001-premiere-fiche.sql`: SQLite does not reuse an `AUTOINCREMENT` identifier |

Other columns and indexes (illustration, AD-93, and columns added by the import foundation) are copied
as is; `recherche_fiches` triggers are recreated.

**New tables:**

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `fichiers` | `id`, `univers_id`, `nom`, `type` (server-detected MIME), `taille`, `disque` (UUID filename on disk), `empreinte` (null for files predating the library, AD-117), `visibilite`, `cle_origine`, `ajoute_par` (non-null account that added it; for imports: the token’s GM), `ajoute_le`, `dernier_import` *(dropped by `kanevas-synchro`, AD-138)* (JSON: name and visibility written by the last import; null: never imported) | → `univers`; → `comptes`; `taille > 0`; unique `disque`; `visibilite` `CHECK IN ('joueurs','mj')`, default `joueurs` (decision of 2026-10-11); `nom` 1–200 characters; nature (image for one of the four supported image MIME types, document otherwise) is not stored; unique index `(univers_id, cle_origine)`; index `(univers_id, ajoute_le)` for the E-19 grid. |
| `fichiers_sections` | `fichier_id`, `section_id`, `joint` (boolean), `dans_texte` (boolean), `dans_bloc_mj` (boolean) | primary key `(fichier_id, section_id)`; → `fichiers` ON DELETE CASCADE; → `sections` ON DELETE CASCADE; `CHECK (joint OR dans_texte)`; same universe: service; at most 100 `joint` per section: service; `dans_texte` and `dans_bloc_mj` recomputed on each content write (like `liens`); index `(section_id)` — rendering, and `(fichier_id)` — « Utilisé dans » and deletion |
| `fichiers_attente` | `id`, `univers_id`, `cle`, `section_id` (null for an illustration), `fiche_id` (null except for an illustration), `maniere` (`texte` \| `joint` \| `illustration`) | → `univers`; → `sections` and → `fiches` ON DELETE CASCADE; `CHECK ((section_id IS NULL) = (maniere = 'illustration'))` and `CHECK ((fiche_id IS NULL) <> (maniere = 'illustration'))`; `UNIQUE (univers_id, cle, section_id, fiche_id, maniere)`; index `(univers_id, cle)` — a file arriving through the API finds what is waiting for it (C1: like `liens (cible_cle)`); rows are deleted on resolution |
| `fiche_alias` | `fiche_id`, `alias` | → `fiches` ON DELETE CASCADE; `alias` 1 to 120; `UNIQUE (fiche_id, alias COLLATE NOCASE)` (6); at most 20 per sheet: service |
| `etiquettes` | `id`, `univers_id`, `nom`, `cree_le` | → `univers`; `nom` 1 to 40; `UNIQUE (univers_id, nom COLLATE NOCASE)` (6) |
| `fiche_etiquettes` | `fiche_id`, `etiquette_id` | primary key on both; → `fiches` and → `etiquettes` ON DELETE CASCADE; same universe: service; at most 20 per sheet: service |
| `liens` | `id`, `section_id`, `cible_fiche_id` (null if pending or broken), `cible_cle` (null unless pending), `texte`, `dans_bloc_mj` (boolean) | → `sections` ON DELETE CASCADE; `cible_fiche_id` → `fiches` **ON DELETE SET NULL** (the deleted sheet leaves a broken link, 10); `CHECK (cible_fiche_id IS NULL OR cible_cle IS NULL)` (4); indexes `liens (cible_fiche_id)` and `liens (cible_cle)` |
| `types_systeme` | `systeme_id`, `type`, `active` (boolean) | primary key `(systeme_id, type)` (5); → `systemes_jeu`; no row: the product default (enabled) |
| `types_univers` | `univers_id`, `type`, `active` (boolean) | primary key `(univers_id, type)` (5); → `univers`; no row: the universe inherits from its system |
| `jetons_api` | *(since migration 0038 there is no `univers_id`: the universes a token reaches are in `jetons_univers`, see the amendment below)* `id`, `compte_id`, `nom`, `empreinte`, `cree_le`, `expire_le`, `revoque_le` (null: active), `dernier_usage_le` (null: never) | → `comptes`; unique `empreinte` (7); `nom` 1 to 80; `CHECK (expire_le > cree_le)`; at most one year: service |
| `lots_import` | `id`, `univers_id`, `jeton_id`, `ouvert_le`, `clos_le` (null: in progress), `dernier_ecrit_le`, `compteurs` (JSON: per nature — `fiches`, `fichiers`, `relations` (`campagnes` and `scenarios` no longer exist since `kanevas-scenarios-suivi`: adventures are sheets, counted in `fiches`) — `{creees, mises_a_jour, inchangees, refusees}`, integers ≥ 0; nature `fiches` adds `supprimees`, written by `DELETE /fiches/:cle`, `kanevas-import-tenir`; nature `fichiers` adds it too, written by `DELETE /fichiers/:cle` and absent until a first file is deleted in the batch), `avertissements`, `en_attente` (integers ≥ 0; pending links and references at closure), `rapport` (JSON: at most 1,000 entries, `{cle, objet, raison, gravite}`) | → `univers`, → `jetons_api`; « abandonné » (abandoned) is not stored: open with `dernier_ecrit_le` older than 24 h |

**Added columns** (`ALTER TABLE … ADD COLUMN`, as in 0002 and 0006):

| Table | Columns | Constraint |
|---|---|---|
| `sections` | `contenu_public` (text `NOT NULL DEFAULT ''`; content without GM blocks; “the section contains a block” is `contenu_public ≠ contenu`, AD-114; empty by default: a missed write site shows an empty section, it does not leak), `cle_origine` (null: created in Kanevas), `version_importee` (integer; null: never written by an import), `dernier_import` (JSON: title, audience and set of attached files (keys) written by the last import; null: never) | (12) content has been changed in Kanevas if `version` ≠ `version_importee`, title or audience if the current value ≠ `dernier_import`; (8) written by the service in the same transaction as `contenu` (AD-98) — a Markdown function cannot be written in SQL; unique index `(fiche_id, cle_origine)` (2) |
| `pieces_jointes` | No new columns: **neither written nor read** since AD-111. Migration turns each row into a media library file (`mj` if `secrete` or if the section is not readable by players, `joueurs` otherwise), attached to its section, then empties the table. Only rows of a universe with at least one member are converted (the uploader is taken from the members); rows of a member-less universe are dropped and their bytes stay on disk, orphaned (`src/db/migration-mediatheque.test.ts`). Illustrations become `mj` if their sheet has no section readable by players, `joueurs` otherwise. Disk filenames stay unchanged; no byte copying. The table will be removed in a later tightening slice, once the previous image is no longer running. |

**Detail of `kanevas-outils-vaisseaux` (`ARCHITECTURE.md` V-2, V-10).** The « computation fields » of `swn_catalogue_<nature>` are: `coques` — `classe` (1–4), `cout`, `pv`, `ca`, `puissance`, `masse`, `emports`, `facteur_cout`, `facteur_puissance`, `facteur_masse` (integers ≥ 1; **`masse` is a real number, a multiple of 0.5**, B-80); `moteurs`, `amenagements`, `defenses`, `modifications` — `cout`, `puissance`, `masse`, `pv`, `ca`, `limite` (integers ≥ 0, `limite` 0 = none; `masse` a real multiple of 0.5, B-80), `x_cout`, `x_puissance`, `x_masse` (booleans: multiplied by the hull's factor), and for `moteurs` `niveau` (1–6); `armes` — those plus `emport`, `munitions`, `cout_munition` (integers ≥ 0) and `classe_min` (1–4, default 1: munitions double per hull class above it, migration `0028-swn-armes-classe-min.sql`); `exemples` — `coque` and `choix` as above. Every one is `NOT NULL` with a `CHECK` for its range (`masse`: `masse * 2 = CAST(masse * 2 AS INTEGER)`; the migration of `kanevas-outils-format-evolue` rebuilds the six tables, ARCHITECTURE.md V-10, *Mass*). `swn_conceptions.choix` is `[{ nature, cle, quantite, magasins? }]` (quantity 1–99, `magasins` 1–9 on a weapon line only: extra magazines, at most 100 lines, one per pair); `resultat` is the calculation at the last save: `{ coque: { cle, nom, classe }, lignes: [{ nature, cle, nom, quantite, magasins? }], prix, pv, ca, puissanceLibre, masseLibre, emports: { utilises, total }, chantierJours, entretien, porteeSaut, alertes: [{ niveau, code, texte, ligne? }] }` — the names are kept so that a withdrawn element still reads; `version` is the design's own counter (bumped by every write of its section, V-4) and is the one a save supplies. `swn_conceptions` has no column the section does not already say beyond these and `equipage` (below).

**Detail of `kanevas-outils-format-vaisseaux-fiches` (`ARCHITECTURE.md` F-1 to F-8, B-82).** Optional columns, all nullable (`NULL` = not stated, a `CHECK` on the range when not null; two migrations of `ALTER TABLE … ADD COLUMN` only, the catalogue columns then `swn_conceptions.equipage`): `swn_catalogue_coques` — `vitesse`, `armure` (0–99), `equipage_min`, `equipage_max` (0–100 000, min ≤ max); `swn_catalogue_{moteurs,amenagements,defenses}` — `classe_min`, `classe_max` (1–4, min ≤ max), `condition` (text 1–200); `swn_catalogue_defenses` — `bonus_vitesse` (0–9); `swn_catalogue_armes` — `degats` (text 1–40), `perforation` (0–99), `qualites` (text 1–120), `niveau_tech` (0–9) (its `classe_min` keeps its meaning of E-2); `swn_catalogue_exemples` — `equipage` (0–100 000, JSON key of the example); `swn_conceptions` — `equipage` (0–100 000): the crew chosen in the workshop, resolved at the save (the hull's `equipage_min` when none is given and the hull states one). `resultat` gains `vitesse`, `armure` (numbers or `null`) and `equipage: { choisi, min, max } | null`; a result stored before the slice has none of them and reads as `null`. No row is rewritten and the catalogue version does not move at migration.

**Detail of `kanevas-outils-format-vaisseaux-effets` (`ARCHITECTURE.md` X-1 to X-8, B-83).** Optional nullable columns, two migrations of `ALTER TABLE … ADD COLUMN` only: `swn_catalogue_modifications` — `cout_pct` (1–1 000), `effet` (`vitesse`, `armure`, `echange`, `soutes_doublees`, `magasins_doubles`, `reparation_min`), `valeur` (−9 to 9, not 0, or 1–20 for the skill), `points_max` (1–99), `sens` (`puissance_vers_masse`, `masse_vers_puissance`), `echange_puissance` (1–99), `echange_masse` (0.5–99, multiple of 0.5); `swn_catalogue_amenagements` — `effet` (`moteur_systeme`), `rend_puissance`, `rend_masse` (JSON text, four numbers, one per hull class), `soute` (0–1 000 000); `swn_conceptions` — `reparation` (0–20, default 0). `swn_conceptions.choix` lines gain `points?` and `vise?: { nature, cle }`. `resultat` gains `soutes` (number or `null`) and `reparation: { choisie, min } | null`, and `lignes[].cout`, `points`, `echange: { puissance, masse }`, `vise` where they apply; a result stored before the slice has none of them and reads as `null`. Cross-column rules (a parameter belongs to its effect) are the import's. No row is rewritten and the catalogue version does not move at migration.

**Detail of `kanevas-outils-format-vaisseaux-ecarts` (`ARCHITECTURE.md` Y-1 to Y-6, B-85).** One migration: `swn_catalogue_defenses` is **rebuilt** (a `CHECK` cannot be widened by `ALTER`; the procedure of `0026-swn-masses.sql`) so that `bonus_vitesse` is −9 to 9; and three nullable columns are added by `ALTER TABLE … ADD COLUMN`: `swn_catalogue_modifications.reparation_min` (1–20), `swn_catalogue_amenagements.soute_par_classe` (JSON text of four integers 0–1 000 000, one per hull class) and `swn_catalogue_amenagements.reduction_cout_pct` (1–100). Cross-column rules (the effect `reparation_min` and the field are exclusive; the reduction belongs to the effect `moteur_systeme`) are the import's. `resultat` gains nothing new (`lignes[].cout` also appears on a line with a reduction); no row is rewritten and the catalogue version does not move at migration.

**Detail of `kanevas-outils-format-vaisseaux-suite` (`ARCHITECTURE.md` Z-1 to Z-7, B-86).** One migration: `swn_catalogue_modifications` is **rebuilt** (its `effet` `CHECK` lists the codes and cannot be widened by `ALTER`; the procedure of `0026-swn-masses.sql`) and gains `effet_pct` (1–1 000), `armure_par_classe` (JSON text of four integers 0–9, one per hull class) and `echange_arrondi` (`installation`); `swn_catalogue_amenagements` gains `reduction_base` (`coque` or `amenagement`) by `ALTER TABLE … ADD COLUMN`. All nullable; the rules between columns (a parameter belongs to its effect, the targeted effects need `limite` 1, the rounded exchange does not) are the import's. `resultat` gains `ajuste` on the line of a targeted modification; no row is rewritten and the catalogue version does not move at migration.

**Detail of `kanevas-outils-format-vaisseaux-regles-livre` (`ARCHITECTURE.md` W-1 to W-7, B-87).** One migration: `swn_catalogue_modifications` is rebuilt again (the `effet` `CHECK` takes the four new codes `soutes_optimisees_livre`, `blindage_renforce`, `montages_specialises`, `surcharge_cumulable`) and loses `armure_par_classe`; `effet_pct` stays for the overload alone. Rows with an old code are converted in the same transaction (`surcharge_arme` → `surcharge_cumulable`; the three other old effects are dropped, the row stays a plain modification). Nothing else is added; the rules between columns (`limite` 1 for three of the effects, none for the overload) are the import's.

**Reinforced armour cost (`kanevas-vaisseaux-blindage-registre`, `ARCHITECTURE.md` AD-blindage-1).** The row of a `blindage_renforce` modification carries `puissance` 0 and `masse` 0 (absent = 0), at the system and the universe level: its cost (1 Power, 1 Mass, once per design) is taken by the calculation as the effect's own, and the import refuses any other value (`champ` named, « paramètre réservé à son effet »). Migration 0059 sets stored rows to 0 and 0; no column changes.

**Detail of `kanevas-concepteur-vaisseaux` (`moteur_spike` and `limite_par` exist since migration 0052; `capacite`, `effet_jeu`, `pj` and `robots` since migration 0053, `kanevas-concepteur-vaisseaux-capacites-equipage`; the design's `cibles` and the rebuilt effect `CHECK` since migration 0054, `kanevas-concepteur-vaisseaux-cibles`; `composants`, `composants_par_classe` of the modifications, `mod_int_con` of the designs and of the catalogue examples (column, −10..10) since migration 0055, `kanevas-concepteur-vaisseaux-mods-livre`, while `integre` is a key of the JSON line, no column; the other columns and fields come with the next slices; see `ARCHITECTURE.md` H-1 to H-10, B-88 to B-95; the ledger of the rules is `docs/vaisseaux-regles.md`).** The shape does not change: seven catalogue tables, one JSON line list per design. Additions, all optional or defaulted so that a row written before reads as before (B-94): `coques.moteur_spike` (0/1, default 1; 0 for a station — H-2); on `amenagements` `limite_par` (`NULL` or `armes` — H-3) and `capacite` (a code of a closed list in code, `NULL` = none — H-4); on **every** catalogue table but `exemples` `effet_jeu` (text 1-200, the « effect » line of the book, shown and never evaluated — H-4); on `modifications` `composants` (0..99) and `composants_par_classe` (0/1) (H-9) and **three new effect codes** (`surdimensionne`, `moteur_niveau`, and `magasins_doubles` loses its target; `montages_specialises` and `surcharge_cumulable` keep theirs **on the design only** — H-8; the `effet` `CHECK` is rebuilt, as in W-1). The catalogue **no longer states a target** (gap EC-14 of `docs/vaisseaux-regles.md` § 9): `vise` of a row is tolerated and ignored by the import, never required. A **design** (`swn_conceptions`) gains `pj`, `robots`, `mod_int_con` (integers, default 0, H-5, H-9) and its `choix` line changes `vise {nature,cle}` into `cibles [{nature,cle,quantite}]` (the sum of the quantities is the line's, H-8) and gains `integre` (0..`quantite`, H-9); a stored line with `vise` is read as `cibles` of the whole line (B-94). The settings (`reglages` of the tool `swn/vaisseaux`, level system + universe; `portee_saut` stays with the module) gain `solde_jour` (100), `vivres_jour` (20), `diviseur_prix` (1, 2 or 4) and `cadence_chantier` (25 000), built since 0047. The result gains `capacites`, `fraisEquipage`, `composants`, `installation`, `refonte`, `maintenance`, `effetsJeu`, and a `vitesse` that may be negative; the stored `resultat` is read with the new keys at `null` (as F-1 did).

**What the database does not express, and the service enforces**, with the reason: same universe for parent,
label, link and relation target (the rule spans two tables); no cycle (recursive); the
type in the code list (Monsieur's choice, above); only a GM writing a section with a GM block
(spans content and role, 9); public content (Markdown); a token created by a GM, still a
GM at each use (the role changes without touching the token). **Deletion** (10, 11): one
service function per action, one transaction, deleting in order what targets the sheet or
the universe; existing foreign keys, without `ON DELETE` or with `RESTRICT` (`relations.cible_fiche_id`,
`elements_carte.fiche_id`, every `univers_id`), **remain**: a service omission fails the
transaction instead of leaving an orphan row. Deleting a sheet **deletes no media library
file**: its references go with it, files remain (« Non utilisés » if no longer used
elsewhere, AD-111). Deleting a universe deletes its media library: files (and map
backgrounds) are deleted from disk **after** commit; a failure leaves an unreachable orphan (risk already
accepted, `kanevas-fichiers`).

**Permissions, one sentence each** (in addition to the rules above): aliases and labels are seen by anyone who
sees the sheet, written by the GM; a label is suggested to an account if it carries at least one
sheet they see; a system type setting is written by a GM of an attached universe, read by
members of attached universes; a universe setting is written by a universe GM; a token and
a batch are read by universe GMs, a token is revoked by any universe GM *(`kanevas-synchro`: a batch only; a token is read and revoked by its owner and the instance admin)*; the origin
key is read by the GM.

### Physical

Same database, same settings (WAL, `foreign_keys`, one write connection, AD-5). Indexes and the queries
they serve: `fiches (parent_id)` — children (« Contient » block, E-8 tree) and
reparenting on deletion; unique `fiches (univers_id, cle_origine)` — sheet lookup by
key at each API call; `liens (cible_fiche_id)` and **`relations (cible_fiche_id)`** (absent
until now) — « Mentionnée dans » (AD-100) and deletion; `liens (cible_cle)` — resolution of
pending links when a sheet is created; `fiche_etiquettes (etiquette_id)` — the E-17 label
filter; unique `jetons_api (empreinte)` — authentication of each API request;
`lots_import (univers_id, ouvert_le)` — the E-18 list. Rebuilt **search indexes**:
`recherche_fiches (titre, alias, sous_type)` (concatenated aliases, maintained by triggers on
`fiches` and `fiche_alias`) and `recherche_sections (titre, contenu_public, contenu)`: a non-GM (or a GM in
Player mode) searches `titre` and `contenu_public`, a GM `titre` and `contenu` (FTS5 column
filter, AD-101). Triggers remain the sole source of the indexes (AD-21); the service writes only
`contenu_public`, which triggers index.

**Multi-tenant**: unchanged — everything is in a universe; each new table carries `univers_id` or
hangs off a row carrying it, and every query filters on it. A game system remains outside universes.

Migration `0016-import-suivi.sql` gave `campagnes` and `scenarios` origin keys and import markers; `0017` carries them to the `aventure` sheets (`fiches.cle_origine`, `dernier_import`, `version_importee`) and drops both tables. *(`kanevas-synchro`: the sheets took `dernier_import` only; a scenario's `version_importee` went to its section — `sections.version_importee`.)*

### Migration plan

0. **Expand** (the import foundation slice): `ALTER TABLE fiches ADD COLUMN cle_origine`, its unique index
   `(univers_id, cle_origine)`, and `ADD COLUMN dernier_import`; columns added to `sections`
   (`contenu_public` comes with GM blocks, `cle_origine`, `version_importee`, `dernier_import` with the
   foundation).
1. **Expand** (one migration, the types slice): rebuild `fiches` without a `CHECK` on the type, with
   `parent_id` and `sous_type`, copying `cle_origine` and `dernier_import` — SQLite rebuild procedure (new table, copy, drop,
   rename, indexes and triggers recreated, empty `PRAGMA foreign_key_check`). **Key fact**:
   the migration runner opens one transaction per file with `foreign_keys` enabled
   (`src/db/db.ts:18` and `:50`), and SQLite ignores `PRAGMA foreign_keys` inside a transaction; dropping
   `fiches` with keys enabled would fail (sections, relations, map elements, proposals target
   it). The slice must therefore teach the runner to play **this** file with keys disabled, then
   check `foreign_key_check` before committing. Row counts before and after, on a copy of
   the production database (`/mnt/data/kanevas/data/kanevas.db`).
2. **Expand** (one migration per slice that needs it): new tables and added
   columns, all nullable or with defaults; no data migrated, except `contenu_public = contenu` (`UPDATE` in the GM block slice's migration, before rebuilding the index, whose number is assigned at merge, AD-51)
   for existing sections (there were no GM blocks: the `:::mj` syntax is new) and
   filling the rebuilt search indexes.
3. **Migrate**: not applicable — no old reader survives (frontend and backend ship in the same
   image). Plain text content is **read as is as Markdown**, without a format
   column (AD-95; decision by Monsieur on 2026-10-11: the production database is empty).
4. **Contract**: nothing to contract; no column is removed.

Rollback: an image from before the `fiches` rebuild reads the table (same columns and more);
added types would be unknown to it — a sheet of a new type would not appear in
the old image, and illustrations and attachments, moved into the media library (AD-111), would no
longer appear there. Restoring the volume backup from before the update remains the full rollback.

## `kanevas-scenarios` scope: the model

No new entity: an adventure is a row of `fiches`. What changes, at the three levels:

**Conceptual.** « An adventure is a sheet » ; « a scenario belongs to at most one campaign, by the
tree » ; « an adventure has exactly one status among four » ; « a task belongs to one adventure » ;
« a compte-rendu names one adventure ».

**Logical.**
- `fiches.type = 'aventure'` (no `CHECK`, AD-102) ; `fiches.charge` validated by the type's schema
  `{v:1, statut ∈ en_preparation|prete|en_cours|terminee}` at creation, at the status change and
  at the import — the base only checks valid JSON, the schema is the application's (AD-123) ; the
  default at creation is `en_preparation`.
- `parent_id` as today (`ON DELETE SET NULL`, no cycle, depth 50) : a campaign's deletion sends
  its scenarios to the root.
- `taches_preparation` : the column `campagne_id` becomes `fiche_id REFERENCES fiches(id) ON DELETE
  CASCADE` (a deleted adventure takes its tasks) ; the `CHECK` on category and `faite ⇔ faite_le`
  stay ; index `(fiche_id, faite)` for the block and the E-3 block.
- Comptes-rendus : `charge.campagne_id` keeps its name and references `fiches.id` of an adventure ;
  not a foreign key (JSON), as today — the deletion of the adventure leaves it dangling on purpose
  (« Aventure supprimée », told to a GM only: the server sends the deleted adventure to nobody else, so a player cannot tell it from one closed to him).
- `campagnes` and `scenarios` are **dropped** ; `cle_origine`, `dernier_import`, `version_importee`
  of a scenario move to the sheet (same columns on `fiches`, same unique `(univers_id, cle_origine)`).
  *(`kanevas-synchro`, checked against `0017-scenarios-pivot.sql`: the sheet took `dernier_import`;
  a scenario's `version_importee` went to its section.)*

**Physical.** SQLite, unchanged. The status filter reads `json_extract(charge, '$.statut')` : no
index — a universe counts tens of adventures, hundreds at most ; reopened above ten thousand.

**Migration `kanevas-scenarios`** (one script, number taken at the merge, AD-51 — `0017` while
the branch is alone ; first line `-- migrate: sans-cles-etrangeres` since the task table is rebuilt
and its parents dropped, `foreign_key_check` before commit, `db.ts` ; played at
start-up after backup, as every migration) :
1. For each row of `campagnes` : a `fiches` row (`type='aventure'`, `sous_type='Campagne'`,
   `titre=nom`, `charge={"v":1,"statut":s}` with `en_preparation→en_preparation`,
   `active→en_cours`, `terminee→terminee`, `cree_le`, `cle_origine`, `dernier_import`) and one
   section « Présentation », empty, open to the players (`joueurs_lisent=1`) only when the
   campaign was `active` or `terminee` — the players saw it ; a campaign `en_preparation` stays
   closed (decision of Monsieur, 2026-10-25) ; a `cle_origine` already used by a sheet of the universe takes the prefix
   `campagne:` — verified on 2026-10-25 : the stub seed sets no origin key on a campaign or a
   scenario (`src/bouchon/`), and the production has no campaign : the prefix is a safety, never
   exercised.
2. For each row of `scenarios` : a `fiches` row (`sous_type='Scénario'`, `titre`, `statut
   en_preparation`, `parent_id` = its campaign's sheet, `cree_le`, `cle_origine` prefixed
   `scenario:` on collision, `version_importee`) and one section « Scénario » closed to the
   players with `contenu` (its `version` becomes the section's). `contenu_public` (AD-114) is
   `contenu` when it holds no `:::` and `''` otherwise: SQL cannot parse the container, and a
   scenario's `:::mj` was plain text that becomes a GM block, so the safe value hides it (never a
   leak) until the next write through `poserContenu` recomputes it ; likewise the `liens` rows of
   the text are born at that next write — accepted, no production campaign exists.
3. `taches_preparation.campagne_id` → `fiche_id` (table rebuilt, SQLite) ; the CR charges
   rewritten (`campagne_id` : old campaign id → its sheet id).
4. `DROP TABLE scenarios`, `DROP TABLE campagnes`.
5. Checks : as many adventures as campaigns + scenarios ; every task has a sheet ; every CR charge
   points to an existing adventure ; `PRAGMA foreign_key_check` empty.

Test : the example base is built by the test itself (migrations 0001 to 0016, then SQL rows: two
campaigns, three scenarios one of which has an origin key already taken, tasks, CR; no binary file
committed, and the stub seeds no campaign); after start-up the campaign « La Couronne brisée » is a sheet « En cours »
with its « Présentation » open (it was active), a campaign in preparation has it closed, « Acte II » is under it with its content in a closed section, the
tasks are on the campaign, the CR shows « Campagne : La Couronne brisée ».

## `kanevas-fiches-liees` scope: the model

No new entity. What changes, at the three levels :

**Conceptual.** « A relation has at most one nature, taken from the product's list, allowed for
its pair of types » ; « a nature reads in both directions » ; « a relation has at most one
qualifier » ; « a sheet of a type that can be gone is there or gone (mort, détruite, éteinte, détruit by type), there at birth » ; « a family is a
sheet ».

**Logical.**
- `relations` : `type` **becomes `qualificatif`** (trimmed, 0 to 80 ; empty allowed in the base, `''` — the service requires
  one for a free relation, as the former `type`) and a column `nature TEXT NOT NULL DEFAULT ''` (`''` = free ; a key of the list
  otherwise, validated by the application against the list and the pair of types — no `CHECK` on
  the keys : the list is the product's, like the types, AD-102). `UNIQUE(section_id, cible_fiche_id,
  nature, qualificatif)` replaces `UNIQUE(section_id, cible_fiche_id, type)` : the same target may be
  « se situe à — habite » and « se situe à — y travaille » from one section. Index
  `relations_par_cible_nature (cible_fiche_id, nature)` for « Fiches liées » and the search.
- `fiches.charge` : `disparu?` boolean, absent = false, on the types that carry the mark —
  personnage `{v:1, pj, disparu?}`, créature, faction, famille, lieu, objet, vaisseau `{v:1,
  disparu?}` (the schemas are strict : the key is added to these seven, refused elsewhere) ; written
  by the GM alone through the sheet's charge route (`PATCH {disparu}`, AD-132) and the import.
- `fiches.type = 'famille'` : no migration (AD-102).

**Physical.** SQLite, unchanged. The descent of the tree for « sous-lieux compris » is a recursive
CTE bounded to 50 levels (AD-130) on `fiches_par_parent` ; the natured lookup reads
`relations_par_cible_nature` then joins `sections` and `fiches` under the two guards.

**Migration `kanevas-fiches-liees`** (one script, number taken at the merge, AD-51) : rebuild
`relations` with `qualificatif` (values of `type`), `nature = ''`, the new unique index, the new
index ; counts before and after equal ; `PRAGMA foreign_key_check` empty. No data moves (decision of
Monsieur, 2026-10-25 : he redoes the import once the model is delivered). Test : the stub's base at
the previous schema, three relations (`src/bouchon/depart.ts`) ; after start-up the three are free,
with their former text as qualifier, and the graph of Port-Sel still shows them.

## `kanevas-outils` scope: the model

> Proposed on 2026-10-16 (`epic/kanevas-outils`). Decisions: AD-121 to AD-137. The **core** adds three
> generic entities — tool setting (system, universe), token scope and a section's attachment to its tool — and
> attributes; **each module** owns its prefixed tables (`swn_*`), never read outside its functions.
> Slices will add attributes, never a core entity. Migration numbers: assigned at merge
> (AD-51); names below are provisional.

### Conceptual

```mermaid
erDiagram
  SYSTEME ||--o{ OUTIL_SYSTEME : "enables / configures"
  UNIVERS ||--o{ OUTIL_UNIVERS : "overrides / configures"
  SYSTEME }o--|| COMPTE : "maintainer"
  SECTION }o--o| OUTIL_SECTION : "managed by"
  JETON }o--o{ OUTIL : "scope"
  SYSTEME ||--o{ CATALOGUE_SYSTEME : "owns"
  UNIVERS ||--o{ CATALOGUE_UNIVERS : "extends / replaces"
  UNIVERS ||--o{ GALAXIE : "has (deleted by a separate action)"
  GALAXIE ||--o{ SYSTEME_PLACE : "places"
  SYSTEME_PLACE ||--o{ ROUTE : "connects"
  GALAXIE ||--o{ ZONE : "draws"
  GALAXIE }o--o| FICHE : "GM document"
  FICHE ||--o| CONCEPTION : "carries"
  CONCEPTION }o--|| CATALOGUE_SYSTEME : "computed with"
```

Invariants, in sentences:
1. A game system has **at most one maintainer**, an account. They count as maintainer while they are a GM of an attached universe, or while no universe is attached (the creator prepares their system before attaching it); otherwise — null, or no longer a GM of an attached universe (state computed on read, nothing written) — any GM of an attached universe acts as maintainer, today's rule, until a maintainer is named (systems predating the epic have none: `systemes_jeu` does not retain its creator).
2. A tool is identified by `(module, outil)` in a **code list**; a tool setting exists only for
   a tool on that list, at most one per (system, tool) and per (universe, tool).
3. No row: the system has the tool **disabled** (default declared by the tool); the universe **inherits** from its system.
4. A setting value follows the shape **declared by the tool** (validated by the service; the database cannot enforce it).
5. Tool data has a **key** (unique per level and nature), a **level** (system or universe) and a **version**;
   universe data with the same key **replaces** system data for that universe alone.
6. A section is managed by at most one tool; only that tool's write function changes its content (AD-127); it carries
   the version of the source that produced it and always its text version.
7. A design is attached to **one sheet** in the same universe and to **one managed section** of that sheet.
8. A placed system, a route, a zone, a design belong to **one universe**; deleting the universe deletes them.
9. A route connects two **placed** systems in the same universe; its grid length is that of the coordinates.
10. A token carries a **scope** *(kanevas-jeton-unique, B-jeton-1)*: the content (`jetons_api.contenu`) and/or the set of tools it can write (`jetons_outils`); never neither. Without tools it writes no tool; without `contenu` it opens no content route.
11. Disabling deletes no row; only the delete action does, in a transaction.

### Logical

**Core (generic tables)**:

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `outils_systeme` | `systeme_id`, `outil` (`module/outil`, or `module` alone for settings shared by a module's tools, which has neither activation nor catalogue), `active`, `visibilite_mj`, `visibilite_joueur` (booleans), `reglages` (JSON of base values), `version_reglages` (integer, +1 on each settings write), `version_catalogue` (text, set by the import; null: no catalogue) | primary key `(systeme_id, outil)` (2); → `systemes_jeu`; `outil` validated by the service against the registry (2); a value outside the shape is refused by the service (4) |
| `outils_univers` | `univers_id`, `outil`, `active` (null: inherits), `visibilite_mj`, `visibilite_joueur` (null: inherit), `reglages` (JSON of overridden values only), `version_reglages`, `version_catalogue` (as above, for the universe's catalogue) | primary key `(univers_id, outil)`; → `univers`; null = inherits (3) |
| `systemes_jeu` | added column `responsable_id` | → `comptes` ON DELETE SET NULL; null: no maintainer (1); set at system creation (its creator); GM of an attached universe: service (1) |
| `sections` | added columns `gere_par` (`module/outil/type`, null: free), `source_version` (text) | (6) the service function refuses a write from another caller; `contenu` is always the text version |
| `jetons_api` | child table `jetons_outils` `(jeton_id, outil)` | → `jetons_api` ON DELETE CASCADE; (10); a token belongs to an account and reaches the universes of `jetons_univers`: it writes the **system's** catalogue only if its account is its maintainer (or, without a maintainer, a GM of an attached universe) **at each use**, like an import token's GM role |
| `lots_import` | added column `outil` (null: sheet batch) | a tool import has its own batch, counters per module element nature |

**SWN module (module tables, `swn_*`)**, organized into typed tables because computation reads specific fields (AD-123):

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `swn_catalogue_<nature>` (one per nature: `coques`, `moteurs`, `amenagements`, `defenses`, `armes`, `modifications`) | `proprietaire` (`systeme`/`univers`; not `niveau`, the engines' own field), `systeme_id` or `univers_id`, `cle`, `nom`, `nom_en`, `description`, `source`, computation fields for the nature, `masque` (boolean, default false), `version`, `version_catalogue` | `UNIQUE (proprietaire, owner id, cle)` (5); `CHECK` on numeric values; the universe overrides using the same `cle`; `CHECK (proprietaire = 'univers' OR NOT masque)` — a system element is never masked |
| `swn_catalogue_exemples` (seventh catalogue nature, B-77) | same foundation columns as other natures, including `masque`; `coque` (`cle` of a hull), `choix` (list of `(nature, cle)` catalogue elements) | `UNIQUE (proprietaire, owner id, cle)`; each `(nature, cle)` in `choix` must exist in the universe's visible catalogue on import (otherwise the example is refused with its field); an example has no computation of its own: it is replayed through the design computation |
| `swn_catalogue_retraits` | `univers_id`, `nature`, `cle` (of a system element), `version` | primary key `(univers_id, nature, cle)`; → `univers` ON DELETE CASCADE; a withdrawal applies to the universe alone; deleting it restores the element |
| `swn_galaxies` | `univers_id`, `titre`, `visible` (boolean, default false), `graine` (text, protected setting), `densite_defaut` (real 0–1, default the core's `DENSITE_DEFAUT` = 0.68: the chance that a block of 5 × 5 hexagons holds a drawn star when its candidate hexagon is outside any density zone, AD-138, AD-etoiles-7; formerly 0.2, the share of hexagons holding a system), `fiche_id`, `section_id` (null: no GM document), `version` | → `univers`, → `fiches`, → `sections` ON DELETE SET NULL; E-10 lists these maps alongside those in `cartes` (AD-122); `fiche_id` and `section_id` are null together or set together, kept so by the services that write them (no `CHECK`: the `SET NULL` of `section_id` on deleting a sheet would break it) |
| `swn_systemes` | `galaxie_id`, `univers_id`, `cle`, `nom`, `q`, `r` (hex coordinates), `taille` (`petite`/`moyenne`/`grande`), `couleur` (one of six palette names), `notes`, `secret` (boolean), `promu` (boolean), `version`, `version_importee` (null: never written by an import; added by `kanevas-outils-galaxie-tenir`) | `UNIQUE (galaxie_id, q, r)`; `UNIQUE (galaxie_id, cle)`; `CHECK (abs(q) <= 100000 AND abs(r) <= 100000)`; per-row permissions |
| `swn_routes` | `galaxie_id`, `univers_id`, `depuis_id`, `vers_id`, `publique` (boolean), `type_lien` (text, nullable, 1 to 40 characters: the route's type of link, B-81; `CHECK (type_lien IS NULL OR length(type_lien) BETWEEN 1 AND 40)`; routes drawn before it have none), `longueur` (always computed from the grid, never supplied), `version`, `version_importee` (as for systems) | → `swn_systemes` ON DELETE CASCADE; `CHECK (depuis_id <> vers_id)`; `UNIQUE (depuis_id, vers_id)` (9) |
| `swn_zones` | `galaxie_id`, `univers_id`, `cle`, `nom`, `contour` (JSON: vertices `[q, r]` of a simple polygon in axial coordinates, closed implicitly; `[]` for a set zone), `plages` (nullable JSON: canonical ranges `[[r, q0, q1], …]` of a zone that is a set of 1 to 5 000 hexagons, B-84; exactly one of `contour` and `plages` carries the shape), `couleur`, `densite` (real 0–1, null: the zone does not change the generated density; read as the chance that a block holds a star when its candidate hexagon lies in the zone, AD-etoiles-7; several readable zones over a hexagon: the lowest wins), `secret`, `version`, `version_importee` (as for systems) | `UNIQUE (galaxie_id, cle)`; `CHECK (densite IS NULL OR densite BETWEEN 0 AND 1)` |
| `swn_astres` (`kanevas-carte-spatiale`) | `systeme_id`, `cle`, `genre` (`etoile`/`planete`/`lune`/`comete`), `parent_id` (the planet a moon turns round; null otherwise), `etoile_rang` (integer ≥ 0: the rank of the star itself for a star, 0 the main one and 1 and above its companions; for a planet or comet, the rank of the star it belongs to; for a moon, that of its planet), `type` (text: star class or body type, from the aspects catalogue; the types of Éneria's catalogue include `anomalie`), `nom` (nullable: nameless until the GM names it), `description` (nullable text, at most 2 000 characters, shown as plain text), `orbite` (real ≥ 0; null for a moon, which the draw gives an hour around its planet and no orbit of its own), `heure` (real, 0 included, 12 excluded; for a moon, around its planet), `taille` (real > 0), `aspect` (JSON, bounded: the drawing parameters, validated by the core), `fiche_id` (nullable), `version`, `version_importee` | → `swn_systemes` ON DELETE CASCADE; → `swn_astres` (`parent_id`) ON DELETE CASCADE; → `fiches` ON DELETE SET NULL; `UNIQUE (systeme_id, cle)`; `CHECK (genre IN ('etoile','planete','lune','comete'))`; `CHECK (orbite IS NULL OR orbite >= 0)`; `CHECK (heure >= 0 AND heure < 12)`; `CHECK ((genre = 'lune') = (parent_id IS NOT NULL))`; no uniqueness on the place: two bodies may share an orbit and an hour; per-row permissions: **a body has no secret of its own** — it is readable by whoever reads its system (decision of Monsieur, 2026-11-11); the secret of the system (`swn_systemes.secret`) is the only one that hides it |
| `swn_formations` | `systeme_id`, `cle`, `forme` (`anneau`/`nuage`), `nom` (nullable), `description` (nullable, as above), `parametres` (JSON, bounded: `de`/`a` and arc for a ring; centres, haze, rocks, materials for a cloud), `fiche_id`, `version`, `version_importee` | as `swn_astres` (no secret of its own); `UNIQUE (systeme_id, cle)`; `CHECK (forme IN ('anneau','nuage'))` |
| `swn_elements` (`kanevas-carte-spatiale`) | `systeme_id`, `cle`, `genre` (`vaisseau`/`ville`/`station`/`base`/`autre`), `nom` (1 to 80, required: an element is something the GM named), `description` (nullable, at most 2 000 characters, plain text), `astre_id` (nullable: the body it sits on; then `orbite`/`heure` are null and the element follows the body), `orbite` (real ≥ 0, nullable), `heure` (real, 0 included, 12 excluded, nullable), `aspect` (JSON, bounded: icon and colour among the core's list), `fiche_id` (nullable), `secret` (boolean, default false), `version`, `version_importee` | → `swn_systemes` ON DELETE CASCADE; → `swn_astres` (`astre_id`) ON DELETE CASCADE (the element goes with its body: the delete dialogue counts it); → `fiches` ON DELETE SET NULL; `UNIQUE (systeme_id, cle)`; `CHECK (genre IN (…))`; `CHECK ((astre_id IS NOT NULL) = (orbite IS NULL AND heure IS NULL))`; `CHECK (orbite IS NULL OR (orbite >= 0 AND heure >= 0 AND heure < 12))`; per-row permissions: readable if the system is, `secret` is false (an element sits on a body or at an orbit and an hour, never on another element); GM outside Player mode: all |
| `swn_reglages` | `galaxie_id` (primary key), `version_generateur` (integer: the core's algorithm version this galaxy draws with, AD-148), `valeurs` (JSON, bounded to 8 KiB: **only the keys the GM moved** — frequencies, ranges per star class, total range; validated by the core, absent key = the core's default; the complete object is never stored, AD-reglages-1), `version` | → `swn_galaxies` ON DELETE CASCADE; GM only; **no row = the core's defaults and generator version 1** (every galaxy existing at the migration; `creerGalaxie` inserts its row with the core's current version, AD-reglages-2); written only by `services/swn/reglages.ts` |
| `swn_aspects` | `galaxie_id`, `type`, `parametres` (JSON, bounded to 4 KiB: only the parameters the GM moved for this body type; the defaults live in the core, the types are the core's — a GM cannot add one), `version` | → `swn_galaxies` ON DELETE CASCADE; `UNIQUE (galaxie_id, type)`; GM only to read and write — a Player sees only the merged aspect of a body (AD-reglages-6); written only by `services/swn/reglages.ts`; « Revenir au défaut » deletes the row |
| `swn_fiches_generees` | `univers_id`, `cle` (`regles-coques`, `regles-moteurs`, `regles-amenagements`, `regles-defenses`, `regles-armes`, `regles-modifications`, `exemples`), `fiche_id`, `section_id`, `source_version` | `UNIQUE (univers_id, cle)`, `UNIQUE (section_id)`; → `fiches`, `sections` ON DELETE CASCADE (deleting the sheet forgets it; the « Générer » action recreates it); written only by the section hook (`apresEcriture`), so it follows every write of the section, including an applied proposal; rule and example sheets of B-77, created by `kanevas-outils-vaisseaux-regles` |
| `swn_conceptions` | `univers_id`, `fiche_id`, `section_id`, `coque_cle`, `choix` (JSON: choice rows), `version_reglages` (text: the system's and universe's `version_reglages` for the `module` row and for the `module/outil` row, at computation time; stale if any differs from the current one), `version_catalogue` (text: the system's then the universe's), `resultat` (JSON: computed values), `version` | → `fiches` ON DELETE CASCADE; `UNIQUE (fiche_id)` (7); → `sections` |

**Spatial map (`kanevas-carte-spatiale`).** `swn_systemes` gains `transition` (real ≥ 0, nullable: radius of the transition zone; null: the core's default for the system). There is **one state, the row** (the hidden state of a drawn system is on its row too: hiding anchors, B-97): a hexagon with no `swn_systemes` row has a **drawn** system, computed by the core from the seed, `(q, r)`, `version_generateur`, `valeurs` and the densities of `swn_zones`, and never stored (AD-141); a hexagon with a row has a **defined** system, whose elements are the only truth (a system placed by hand starts with none; « Ancrer » writes the drawn interior as its first rows; `promu` keeps its meaning of origin). No column says « anchored »: it would repeat the row. No galaxy of production exists yet: the migration adds `transition` and leaves the rows already there empty. `swn_systemes.secret` is the only way to hide a system, drawn or defined: for a Player the hexagon is then an empty cell, its routes are not readable (a route needs both ends readable) and `lireSysteme` answers `introuvable` (the existing rule for a secret system, extended to the interior and to the routes). Deleting a system deletes its elements and bodies (CASCADE); deleting a sheet unlinks (SET NULL), never deletes an element. Multi-tenant: no new locale column — an element belongs to a universe through its system. The illustration cache is files under `<db dir>/cache/astres/`, not a table, and is lost without damage (AD-142).


**Trial module (`essai_*`, `kanevas-outils-catalogue`, K-8)**: the invented module that proves the contracts. Its tables exist in every database (the migration does not depend on the stub switch) and stay empty outside tests and the stub.

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `essai_catalogue_elements` | `niveau` (`systeme`/`univers`), `systeme_id` or `univers_id`, `nature` (`coques`/`armes`), `cle`, `nom`, `masse` (real), `cout` (integer), `portee` (`courte`/`longue`, null for a hull), `masque` (boolean, default false), `version` (integer, +1 on each change), `version_catalogue` (text) | the owner is two nullable columns (exactly one set: `CHECK`), so uniqueness is two partial unique indexes: `(systeme_id, nature, cle)` where `niveau = 'systeme'`, `(univers_id, nature, cle)` where `niveau = 'univers'`; `CHECK (masse >= 0 AND cout >= 0)`; `CHECK (niveau = 'univers' OR masque = 0)` — a system element is never masked; `portee` set exactly for `armes`; → `systemes_jeu`, → `univers` ON DELETE CASCADE |
| `essai_catalogue_retraits` | `univers_id`, `nature`, `cle` (of a system element) | primary key `(univers_id, nature, cle)`; → `univers` ON DELETE CASCADE; deleting the row restores the element |
| `jetons_outils` | `jeton_id`, `outil` | (core, K-6) primary key `(jeton_id, outil)`; → `jetons_api` ON DELETE CASCADE; no row = no tool (*kanevas-jeton-unique*: it no longer says « content token », `jetons_api.contenu` does) |
| `jetons_api.contenu` *(kanevas-jeton-unique, migration 0051, renumbered from 0046 when `main` was caught up, AD-51)* | column | `INTEGER NOT NULL DEFAULT 1 CHECK (contenu IN (0, 1))`; 1 = the token opens the content routes (`/api/v1` sheets, files, maps, export, `/mcp`). The migration sets 0 on every token that has a `jetons_outils` row (they keep working as today: tools only) and leaves 1 on the others. « At least one of `contenu` or a tool » is the service's rule (`permissionsVoulues`, shared by `creerJeton` and `modifierAcces`; `invalide`, `champ: permissions`), not a `CHECK` (a `CHECK` cannot read another table); a token whose tools are deleted with the tool's data keeps the permissions it has, `contenu` included |

`lots_import.outil` (core): null for a content batch, else the `module/outil` whose natures the counters carry. A tool batch's `compteurs` keys are the tool's declared natures (the content batch keeps the fixed list).

**What the database does not express, and the service enforces**: the maintainer is a GM of an attached universe (spans two tables); the `version_importee` columns of systems, routes and zones arrive by `ALTER TABLE … ADD COLUMN` in the migration of `kanevas-outils-galaxie-tenir` (nullable, no backfill);
the shape of settings and catalogues (declared by the module); the override key of a universe catalogue
(the same `cle` as the system's); **a route's consistency with the grid** (computed on the spot); each row's permissions.
**Permissions, one sentence each**: a **catalogue** is read by any member for whom the tool is visible — the entire system catalogue, and the universe catalogue except its `masque` elements, read by the GM only; a withdrawn element is read by nobody in that universe; masking, making visible, withdrawing and restoring are actions of a universe GM; a tool is read if enabled, visible to the role and if the account can use it; a setting is read by members, written by the
maintainer (system base) or by any universe GM (universe override); a secret placed system, route or zone is read by the
GM only, the others by anyone who reads the map; a design is read by anyone who reads its sheet, written by the section's author and the GM.

### Physical

Same database, same settings (WAL, `foreign_keys`, one write connection, AD-5). Indexes: `swn_systemes (univers_id, q, r)` — loading a 5×5 block;
`swn_routes (depuis_id)` and `(vers_id)` — a system's routes and the shortest path; `swn_catalogue_* (systeme_id, cle)` and `(univers_id, cle)` —
“universe then system” resolution; unique `swn_conceptions (fiche_id)` — E-9 and E-22. The generated **block cache** is in memory (lost
on restart without harm, AD-132). No generated data is stored.
**Multi-tenant**: unchanged — everything is in a universe; a system-level catalogue carries `systeme_id` (a system remains outside universes).

### Migration plan

1. **Expand**: `outils_systeme`, `outils_univers`, `jetons_outils`, columns added to `sections`, `lots_import`; nullable `systemes_jeu.responsable_id`.
2. **Migrate**: `responsable_id` remains null for existing systems (no stored creator); module tables arrive with their module migrations (same runner, AD-14, numbering at
   merge, AD-51; one module = migrations creating only its prefixed tables).
3. **Contract**: nothing — `responsable_id` remains nullable (1).

**`kanevas-outils-sections-gerees`** (one core migration, number taken at merge, AD-51): `sections.gere_par` (column `CHECK` on the form `module/outil/type`) and `sections.source_version`, both nullable, no backfill — set together or null together, held by the service; `propositions` rebuilt (procedure of migration 0009, foreign keys off then `foreign_key_check`) with `cr_id` nullable, `source_version TEXT` and `CHECK ((cr_id IS NULL) = (source_version IS NOT NULL))`: a proposal comes from a session report or from the recalculation of a managed section, never both. Rollback: an earlier image ignores the two columns and reads every section as free text (the text version is in `contenu`); before going back, delete the proposals whose `cr_id` is null (an earlier image expects a report on every proposal).
Rollback: an earlier image ignores the new tables; managed sections keep their text (text version) and are read normally.
**Rule `kanevas-taille-images` (B-taille-1).** No column: an image's size and placement are the title of its
reference in the text of a section (`![alt](fichier:N "moyen-droite")`, AD-taille-1). Same read and write
rights as the text; a title that is not one of the nine `<size>-<placement>` pairs changes nothing.

## `kanevas-battlemap` — data

Module tables, prefixed `bm_`, created by the module's migrations (number taken at merge, AD-51). No change to the core
tables: a composed map is **not** a row of `cartes` (its `forme` stays `illustree` | `graphe`); it is a tool map that E-10
lists through `DeclarationCarte.cartes()` (AD-155). Every row is in a universe; deleting the universe or the tool's data
removes them (the files stay in the media library unless the GM removes them).

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `bm_assets` | `id`, `univers_id`, `fichier_id` → `fichiers`, `nom`, `categorie` (`objet` \| `vaisseau` \| `decor` \| `sol` \| `mur`), `largeur`, `hauteur` (cells, null for `sol`/`mur`), `vue_dessus` (bool), `tags` (JSON array, ≤ 10 × 30 chars), `etat` (`valide` \| `brouillon`), `cree_le` | `nom` 1–80; footprint 1–20; one file may back one asset only; ≤ 5 000 per universe; the file's visibility is that of the library (AD-117), `mj` makes the asset GM-only |
| `bm_direction` | `univers_id` (primary), `texte`, `texte_precedent`, `version`, `source` (`mj` \| `assistant`, AD-battlemap-assistant-3), `modifie_le` | `texte` ≤ 5 000 chars |
| `bm_direction_images` | `univers_id`, `fichier_id`, `legende`, `rang` | ≤ 8 per universe |
| `bm_lots` | `id`, `univers_id`, `cree_par`, `etat` (`prepare` \| `en_cours` \| `termine`), `cree_le`, `modifie_le` | ≤ 1 batch not `termine` per universe; `prepare` = built (by the GM's list or the assistant), not started; a batch is `termine` when every line is `accepte` or `ecarte` (a draft or a failure keeps it open, so « Régénérer » / « Réessayer » leave it `en_cours`; a `termine` batch is never reopened) |
| `bm_lots_lignes` | `id`, `lot_id`, `rang` (order in the batch, from 1), `nom`, `categorie`, `largeur`, `hauteur` (1 by default for `objet`, `vaisseau`, `decor`; null for `sol`/`mur`), `indice` (optional hint, ≤ 200), `remarque` (≤ 500), `etat` (`attente` \| `en_cours` \| `brouillon` \| `echec` \| `interrompu` \| `accepte` \| `ecarte`), `asset_id` (the draft asset; the only link between a line and its asset), `code_echec` | ≤ 20 lines per batch; `(lot_id, rang)` unique; `code_echec` is a fixed code, never an engine message; « regenerate » and « discard » delete the draft asset and its file (`asset_id` becomes null); removing an accepted asset sets the line's `asset_id` to null (`ON DELETE SET NULL`); the draft file is created `mj` and becomes `joueurs` only when accepted |
| `bm_cartes` | `id`, `univers_id`, `titre`, `visible`, `largeur`, `hauteur` (cells, ≤ 200), `taille_case` (px of the reference raster, 70 by default), `document` (JSON, AD-154), `version`, `cree_le`, `modifie_le` | `titre` 1–80; `document` ≤ 2 MB, validated by the core |
| `bm_tables` | `carte_id` (primary, → `bm_cartes` ON DELETE CASCADE), `etat` (JSON: tokens, fog bitmap, shared view, hidden layers), `version`, `modifie_le` | one per map; tokens ≤ 200; the fog is a bitmap of the map's cells |
| `bm_pions_proprietaires` | `carte_id` (→ `bm_cartes` ON DELETE CASCADE), `pion` (token id in `etat`), `compte_id` | `compte_id` is a member of the universe; the token owner is read only here (AD-159); removing a token or resetting the table deletes its lines in the same transaction, and a line without a token in `etat` is ignored at read |

**The map document** (`bm_cartes.document`) holds: `calques[]` (id, nom, type `sol` \| `mur` \| `objet`, `visible` (the editor's eye, never read by a player), `verrouille`, `mj_seul`),
`sols` (per layer, a sparse list of cells with `asset_id`), `murs[]` (cell-edge segments with `asset_id`, `porte` and `calque`, a layer of type `mur`),
`elements[]` (`asset_id`, x, y in cells with a fraction, `rotation` 0/90/180/270, `miroir`, `echelle`, `calque`, optional
`fiche_id`). It never carries bytes or HTML. **The table state** holds `pions[]` (id, nom, `asset_id` or null, `fiche_id` or null,
x, y, `visible`), the fog, the shared view (center, zoom) and the layers **hidden** from the players, a list of layer ids (`calques_masques`; the only per-layer switch a player's read follows, besides `mj_seul` which always hides): empty at the table's creation, so a layer created later is shown, and an id whose layer no longer exists is ignored. A token is a table object, an *element* a document object: the sheet link of an element is `elements[].fiche_id`, that of a token `pions[].fiche_id`.

**Rules.** (1) Only the GM outside player mode writes a map, the library, the art direction, a batch, and moves any token; a
player moves only the tokens of `bm_pions_proprietaires` whose `compte_id` is hers, within the map. (2) A player's read of a
map or of the table state is **filtered on the server by the core** (AD-156): GM-only layers and elements, hidden tokens, GM-only
assets, and everything under the fog are absent from what is sent; no count says what was filtered. (3) An `asset_id` or
`fiche_id` in a document belongs to the same universe; a `fiche_id` reaches a player only if the sheet is readable (the
element then carries no title otherwise). (4) Removing an asset leaves its references in the documents and in `pions[].asset_id` (the GM sees a
placeholder, players nothing; a visible token whose asset is GM-only shows the players a plain disc with its name); `bm_direction_images.fichier_id` is `ON DELETE CASCADE` (the reference vanishes with its file); a media-library file still backing an asset cannot be deleted, E-19 saying « Ce fichier est utilisé par la bibliothèque d'assets. »; `bm_assets.fichier_id` is `ON DELETE RESTRICT` as `elements_carte` is, so rows of `bm_*` are always deleted before library files (see AD-150). (5) A draft asset (`brouillon`) is not
offered by the editor, the assistant or players. (6) `bm_tables.version` and `bm_cartes.version` rise at each accepted write;
a write with an older version is refused `conflit`.

**Migration plan.** Expand only — new tables; nothing to migrate or contract; rollback: an earlier image ignores the tables.
## Framing of `kanevas-synchro` (2026-11-01): the model

**Conceptual.** No new entity of the game: a map gains an **origin key**, an **attached sheet** and a
**text**; the instance gains **settings**; the import's memory (`dernier_import`,
`version_importee`) leaves the model (B-48 retired, AD-138). A **fingerprint** is computed, never
stored (AD-139).

**Logical.**
- `cartes` + `cle_origine` (text, 1–200, unique per universe when set), `fiche_id` (a sheet of the
  same universe, or none; the sheet deleted → none), `texte` (Markdown, 0–5,000 characters, with GM
  blocks), `texte_public` (the text without its GM blocks, written with `texte` at each write, as
  `sections.contenu_public`, AD-114), `version` (integer, +1 at each text write, AD-59's rule). No
  `[[…]]` link is active in a map's text: no row in `liens`. A map attaches to one sheet at most; a sheet has any number of maps.
- `reglages_instance` (`cle` primary key, `valeur`, `modifie_le`, `modifie_par`): one row
  `fichiers_max_mo` (formerly `fond_carte_max_mo`; one limit for every file, `kanevas-sons-bibliotheque`) (integer 1–500; absent = 75).
- `lots_import`: the counters gain the nature `cartes`.
- Removed: `fiches.dernier_import`, `sections.dernier_import`, `sections.version_importee`,
  `fichiers.dernier_import` (the `campagnes` and `scenarios` tables that also had them are gone
  since `kanevas-scenarios`).
  `sections.version` stays: it serves concurrent editing (AD-59), not the import.

**Rights.** A map's text is read under the map's visibility, its GM blocks for the GM only (AD-114);
the attached sheet is named only to a reader who may read it (AD-38). The settings: instance admin
only, read by the upload checks. The import token reads what its GM reads (AD-103): the whole
universe, GM blocks included. *(Extension: a token is its account's — a player's token reads as the
player; see below.)*

**Tokens, in detail** (`kanevas-synchro-jetons`). `jetons_api` is rebuilt (table copy, ids kept so `lots_import.jeton_id`
and `jetons_outils.jeton_id` still point at the same rows — the migration starts with
`-- migrate: sans-cles-etrangeres`, then `foreign_key_check`): `id`, `compte_id` → `comptes` (the owner), `nom` 1 to 80,
`empreinte` unique, `cree_le`, `expire_le` (> `cree_le`), `revoque_le` (null: active), `revoque_par` → `comptes` (null
until revoked; the owner or an admin), `dernier_usage_le`, `tous` (0 or 1), `niveau_tous` (`lecture` | `ecriture` | `administrateur` — the last added by `kanevas-jeton-administrateur-main`, AD-jeton-admin-1, the same code as `kanevas-sons`, AD-sons-8; the `CHECK` widened by migration 0063; **not null
exactly when `tous` = 1**, a `CHECK`), `modifie_par_admin_par` → `comptes` and `modifie_par_admin_le` (both null or both set; set when an admin
changes the accesses, cleared when the owner saves them). The column `univers_id` and the index `jetons_api_par_univers` are gone; an index
`jetons_api_par_compte (compte_id, cree_le)`. `jetons_univers (jeton_id → jetons_api ON DELETE CASCADE, univers_id →
univers, niveau)`, primary key `(jeton_id, univers_id)`, `niveau` in `lecture` | `ecriture` | `aucun` (`aucun` only
with `tous` = 1: the exception that leaves a universe out; a list token never stores `aucun` — a universe left at « — » has no row). Rules held by the
service: a list token has at least one row; an exception row never repeats the level of `tous` (a line put back on « Comme le reste » deletes its row);
only universes the owner belongs to are accepted (`invalide`, `champ: acces`); the accesses of a revoked or expired token cannot be changed (409
`jeton_revoque`). Existing tokens: `compte_id` = the creator, `tous` = 0, one `jetons_univers` row at `ecriture` for the former universe,
`revoque_par` = `compte_id` when `revoque_le` is set (a revocation made by another GM was
not recorded: the owner is the nearest honest answer, so « Révoqué » rather than « par l'admin »), the other columns unchanged. Deleting a
universe deletes its `jetons_univers` rows (tokens stay). Reading the effective right at a request is `niveau d'accès ∧ rôle courant`
(AD-144, AD-jetons-1); nothing is stored.

**The level « Administrateur » of a token** (`kanevas-jeton-administrateur-main`, migration 0063, AD-jeton-admin-1; taken from
`epic/kanevas-sons`, where `kanevas-sons-administration` built it, byte for byte, so that the epic's catch-up of `main` receives it once):
- `jetons_api` is rebuilt (`-- migrate: sans-cles-etrangeres`) with `niveau_tous` CHECK `IN ('lecture', 'ecriture', 'administrateur')`;
  every other constraint of 0038 and the `contenu` column of 0051 kept, ids and rows copied unchanged, `sqlite_sequence` carried over, so
  `jetons_univers`, `jetons_outils`, `jetons_systemes`, `lots_import` and `historique` still point at the same rows; the index
  `jetons_api_par_compte` recreated. A token of that level is always a `tous` token with no system row (checked by the service).
- `comptes.admin_vu_le` (TEXT, nullable): the time of the account's last sign-in at which the session groups contained the admin group
  (`parents`), else null. Written at every sign-in, read only by `estAdministrateurJeton`; the session never reads it. It is not a role
  (AD-9 holds: the right of a session is its cookie's groups).
- The number 0063 is kept although `main` stops at 0059 (an exception to AD-51, AD-jeton-admin-1): `migrate` applies every file whose
  number is not recorded, in order, so the 0060 to 0062 of `epic/kanevas-sons` (which touch neither `jetons_api` nor `comptes`) still
  apply after it on a base that already has 0063.

**Physical and migration.** The migration is cut by slice, each numbered at merge (AD-51) in the slice that needs it (`ecriture`: the column removal; `cartes`: the map model and settings): on `cartes`, five columns (`cle_origine`, `fiche_id`, `texte`, `texte_public`, `version`) and a partial
unique index `(univers_id, cle_origine) WHERE cle_origine IS NOT NULL` on `cartes`, a foreign key
`fiche_id → fiches(id) ON DELETE SET NULL` (SQLite: the table is rebuilt, as for `cartes` in
0007; the `forme` trigger is recreated), `reglages_instance`, and `DROP COLUMN` of the four import
columns (SQLite ≥ 3.35; `better-sqlite3` 12 embeds a later one). Played at start-up;
the backup of the file is a manual gesture before the deploy.

### Extension of `kanevas-synchro` (2026-11-01): tokens, keys, history

**Conceptual.** A **token** belongs to an **account** and reaches **universes** at a **level**; a
**sheet** and a **universe** have a **readable key**, with their **former keys**; a **history line**
records one write, with a **previous value** for 30 days.

- `jetons_api`: `univers_id` and the « GM who created it » give way to `compte_id` (the owner) and
  `tous` (boolean) with `niveau_tous` (`lecture` | `ecriture` | `administrateur`, when `tous`); child
  `jetons_univers (jeton_id, univers_id, niveau)` — the list when not `tous`; with `tous`, the exceptions —
  a row at the other level, or at `aucun` to leave a universe out — set by the owner or the admin alike;
  `modifie_par_admin` (account, date) on the token, cleared when the owner saves the accesses again;
  `revoque_par` (account: the owner or an admin; « révoqué par l'admin » when it is not the owner).
  `jetons_outils (jeton_id, outil)` (`kanevas-outils`) stays a child of the token: a token with tool
  rows writes only those tools.
- `fiches.creee_via` (`ecran` | `assistant` | `import` | `mcp`, set at creation; existing sheets: `import`
  if they had an origin key, else `ecran`) — « née dans Kanevas » is every value but `import`.
- `fiches.cle_origine` becomes `fiches.cle`, **not null**, unique per universe; the migration gives one
  to every sheet without (type and title, AD-146). `cles_anciennes (univers_id, cle, fiche_id)`: a former
  key leads to its sheet; a key in use cannot be the former key of another sheet (`cle_prise`), the owner may take its
  own former key back (the row is removed). A key is drawn at creation: sheet `type:name` from the title, section from
  its title, universe from its name (collision suffixed `-2`, `-3`…).
- `sections.cle_origine` becomes `sections.cle`, **not null**, unique per sheet; generated from the title
  for the sections without one.
- `univers.cle` (form: lowercase letters, digits and hyphens, 2 to 40, at least one letter; unique on the instance, not null; the migration derives it from the name) and
  `univers_cles_anciennes (cle, univers_id)`.
- `fiches.modifie_le` moves on every write to what the read returns, held by **triggers** (AD-147).
- `historique (id, univers_id, fiche_id (null once the sheet is deleted), fiche_cle, fiche_titre, objet
  (entete | section | relation | fiche), objet_cle, action, empreinte_apres, compte_id, jeton_id,
  origine (ecran | assistant | import | mcp | outil | inconnu), lot_id, cree_le, valeur_avant (JSON, null after 30 days))`.
  Written by triggers from a per-transaction context (AD-147). `compte_id` is nullable (an import
  through the existing session-less path, a write without context). A daily purge empties
  `valeur_avant` over 30 days and deletes lines over 90.
- `contexte_ecriture (id (always 1, CHECK), compte_id (null), jeton_id (null), origine (ecran | assistant |
  import | mcp | outil | inconnu | systeme), lot_id (null))`: a one-row table the service layer fills at the
  start of each write transaction and clears at commit (AD-147). Empty, a write is recorded with origin
  `inconnu`; `systeme` (link resolution, cache rewrite) writes no line. `systeme` is never stored in
  `historique`.

**Rights.** A token reads and writes what its account may — a player's token reads what that player
reads, and the fingerprints it receives are computed on that —  in the universes it reaches at its level,
re-checked at each request (role lost → refused there). The history: GMs of the universe and tokens of
a GM; never a player (a line can reveal a GM block exists). A previous value in the history is served
under the same rule as the GM view.

**Physical and migration.** The migration is cut by slice, each numbered at merge (AD-51) (`cles`: keys and `creee_via`; `jetons`: tokens; `historique`: triggers and history): tokens re-homed (each existing
token gets `compte_id` = its creator and one `jetons_univers` row at `ecriture`), keys generated
(collisions suffixed `-2`, `-3`… in id order; an existing key without a letter becomes `cle-<digits>`, its former form not kept in `cles_anciennes` (it would read as an id), and a
universe name without a letter gives `univers-<id>`), triggers created, the history table empty at start.
`better-sqlite3` runs triggers inside the write's transaction: a write and its history line are
atomic.


## `kanevas-systemes-jeu` scope: the model (2026-11-22)

**A system owns a space**: a technical row of `univers` (`univers.espace_systeme_id` → `systemes_jeu`, unique, `NULL` for a
real universe) that holds the system's element sheets. It is never listed (selector, E-1, admin counts), has no key in the
URL and cannot be entered as a universe. This reuses `fiches`, `sections`, FTS5, links, history, keys and the import without a second
sheet table. Its `membres` rows (role `mj`) are **the GMs of the system** (B-114): written only by the admin.

| Entity | Change |
|---|---|
| `univers` | + `espace_systeme_id` (nullable, unique) |
| `fiches` | + `surcharge_de` (nullable, → a sheet of the system's space): set only on the universe's copy; at most one per (universe, element); the copy's `type` equals the original's |
| `gabarits` | **dropped** (no data kept, owner's decision); `systemes_jeu.nom` stays |
| `jetons_systemes` | `jeton_id`, `systeme_id`, `niveau` (`lecture` \| `ecriture`), like `jetons_univers` (AD-144) |

**Rights** (rule 14, new): read of a system's sheet = member of an attached universe (any role) or GM of the system, to the sections
`joueurs_lisent` for the first, all for the second; an account that is both reads **all** of them, whichever address it enters by (the right is the account's, not the address's; `lectureSysteme` takes it into account), while the copy of `personnaliser` always carries the players' sections; write = GM of the system (a `membres` row of the space), never deduced from a universe
role; the instance admin writes `membres` of a space only. An element with no readable section is « Page introuvable. » (AD-22). The instance admin reads no element of a system he is not a GM of: E-15 opens for him on the « GMs of the system » tab only (the only thing he writes there). A system is addressed by its `id` only, `systemes_jeu` has no key.
Customisation: `personnaliser` copies the sheet and **the sections the universe's players read** (the only ones `lectureSysteme` hands to a universe, same visibility flags; the GM-only sections of the system's GMs are not copied and the customised sheet is therefore a player-level one) into the universe, GM outside player mode only;
Deleting an element or detaching the universe from its system, or moving it to another system, sets `surcharge_de` to `NULL` on the copies (AD-158, B-120). `revenir` deletes the copy (`supprimerFiche`, AD-119). The universe's views substitute the copy for the original by `surcharge_de`.
Migration: next free number when the slice merges (AD-51); existing systems get no GM until the admin grants one.

### `jetons_systemes` (`kanevas-systemes-jeu-api`, AD-155, AD-systemes-api-3 and 4)

| Column | Type | Rule |
|---|---|---|
| `jeton_id` | INTEGER NOT NULL | → `jetons_api(id)` ON DELETE CASCADE |
| `systeme_id` | INTEGER NOT NULL | → `systemes_jeu(id)` ON DELETE CASCADE (no system is deleted today, the clause keeps the table clean the day one is) |
| `niveau` | TEXT NOT NULL | `CHECK (niveau IN ('lecture', 'ecriture'))`; there is **no** `aucun` row: a system the token does not reach has no row |

Primary key `(jeton_id, systeme_id)`; index on `systeme_id`. Written only by `services/jetons.ts` (creation, change of accesses), in the transaction that
writes the token or replaces its rows; read only there (`systemesDe`, private; `niveauSysteme`, exported). A token revoked or expired keeps its rows, like `jetons_univers`.
**Never stored: the account's right.** A row says what the token may reach; whether the account is a GM of the system or reads it is read from `membres` of the space and of the
attached universes at each use (AD-144, AD-152) — removing a GM of a system, or an account from a universe, changes no `jetons_systemes` row.
Rule (token and system): a row may be written only for a system the account **reads** at that moment, and `ecriture` only where it is a GM of the system; a row already carried
for a system no longer read stays until the owner saves (it may be lowered or removed, never raised or added), as for a universe left.
No existing token gets a row: after the migration every token reads nothing on `/api/v1/systemes/…`, and its universe door is unchanged.
Migration: `CREATE TABLE jetons_systemes …`, no data to move; the number is the next free one when the slice merges (AD-51); a rise test plays it on a base of the previous schema
holding a content token, a tool token and a revoked one, and finds the three unchanged and without a row.

## `kanevas-cr-aventure` scope: the model

No new entity, no migration. A session report's adventure is `fiches.charge.campagne_id` (unchanged); it becomes **writable by the GM** after creation.

Rules:
1. `campagne_id` is written by `creerCompteRendu` and by one new service function of `services/comptes_rendus.ts`, `changerAventureDuCompteRendu`, run inside `ecrire` (history, AD-147, and `modifie_le` by the triggers). The target is read with `aventureLue` (same guard as the creation); GM outside player mode only; an id that is not a readable sheet, or a target that is not a readable adventure of the universe: `introuvable` (as the creation); a readable sheet that is not a session report: `invalide` (400 on the route, as the other type-bound fields of `PATCH`); a player or a GM in player mode: the refusals of `changerStatutFiche` (AD-cr-aventure-5); the same adventure: no write.
2. Nothing else of the sheet moves (id, key, sections, relations, `liens`, `parent_id`).
3. The list `listerComptesRendus({campagneId})` returns the reports whose adventure is that one **or any descendant of it of type `aventure` that the caller reads** (reached through a chain of `aventure` sheets by `parent_id`, at any depth — the 50 levels of AD-115 cannot be exceeded; the walk tests the caller's read at each node, so a scenario the caller does not read brings nothing, nor does what is under it; an adventure under a sheet of another type is not a scenario); each line carries its own adventure (`campagneId`, `campagneNom`), from which the screen shows the scenario's name when it differs from the page's adventure. The deletion count of an adventure (AD-119) stays on direct reports. The filter is one for every reader of `listerComptesRendus({campagneId})` (the route `?campagne=`, E-9's block, E-13's list (through the route's filter, there is no screen filter); no assistant list calls it): all give the widened result with each line's own adventure; nothing else widens (the deletion count, the « Campagne » line of a report, the bilan).
4. The import fingerprint of the header (AD-139) already holds `campagne_id` for a report: a change of adventure is a change of header.

## `kanevas-sons` scope: the sound library (2026-11-27; migration 0060 for the first slice, the following ones numbered when each slice merges, AD-51)

A library is **a universe or a system's space** (AD-151: a system's space is a hidden `univers` row), so one table of
library parts serves the three levels; the global library is not stored, it is a query.

| Entity | Content |
|---|---|
| `sons` | the **common part**: `id`, `cle` (unique in the instance, `cles_anciennes`-style history like AD-146), `nom`, `type` (`musique`\|`fond`\|`bruitage`), `description` (Markdown), `source`, `auteur`, `licence`, `adresse`, `reference_origine`, `boucle_sans_couture`, `ecoute`, `prive`, `octets_id`, `version` (optimistic check of the common part: a stale edit is refused `son_modifie`, conflit), `depose_le`, `modifie_le` |
| `sons_cles_anciennes` | `cle` (unique), `son_id`, `change_le`: the former keys of a sound, which keep resolving (AD-146); written by `cles.ts` only |
| `sons_octets` | **one row per file on disk**: `id`, `empreinte` (SHA-256, unique), `disque` (name under `<db dir>/attachments/`), `taille`, measures: `format`, `duree_ms`, `debit`, `frequence`, `canaux`, `lufs`, `crete_dbtp`, `lra`, `mesure_le` (null while measuring). Written only by the sound services; erased only by the purge |
| `sons_bibliotheques` | the **part per library**: `son_id`, `univers_id` (a universe or a space), `visibilite` (`joueurs`\|`mj`), `notes` (Markdown), `notes_public` (the Notes without their `:::mj` blocks, computed by `contenuPublic`, AD-114, written with `notes` only), `ajoute_le`; unique (`son_id`, `univers_id`). A sound with no row is an **orphan** |
| `sons_tags_locaux` | `son_id`, `univers_id`, `tag` (free text, 1 to 40 characters, unique per library and sound) |
| `sons_categories`, `sons_valeurs` | the generic tags: a category (`nom`, `position`) and its values (`nom`, `position`); seeded by the migration with *Genre* and *Émotion* (the starting list is data, kept by the admin, never in code) |
| `sons_tags` | `son_id`, `valeur_id`: generic tags of the common part |
| `sections_sons` | the sounds of a section, ordered: `section_id`, `position`, `son_id` (nullable), `manquant_nom`, `manquant_description`, `manquant_ou` (when `son_id` is null; `manquant_nom` is written by the purge, which keeps the sound's name), `libelle`, `lecture` (`fond`\|`musique`\|`bruitage`\|null = the sound's type), `gain_db`, `boucle`, `consigne`  **Bounds** (`kanevas-sons-sections`): `gain_db` an integer from −24 to 12 (default 0), `consigne` and `manquant_ou` up to 500 characters, `manquant_nom` and `libelle` up to 120, `manquant_description` up to 1,000; at most 50 entries per section; `CHECK` on `lecture` and on the bounds, an entry has a `son_id` or a `manquant_nom` (never both empty); unique (`section_id`, `position`). |
| `recherche_sons`, `recherche_sons_notes` | FTS5, candidates only (AD-21): the common part (name, description, author, reference); the Notes per library, indexing `notes_public` for a player's search and `notes` for a GM's (never the GM's text for a player). Kept by triggers |
| `reglages_instance` | `fichiers_max_mo` replaces `fond_carte_max_mo` (same value kept by the migration; one limit for every file, B-135) |

**Rules** (rule 15, new; the rules numbered 14 by `kanevas-systemes-jeu` and 15 here are listed with the others at the
first slice's merge):
1. **Reading a sound in a universe**: a row of `sons_bibliotheques` for the universe or for its system's space, and for a
   player `visibilite = 'joueurs'`; the system's row decides in every universe of the system. **A GM of the universe reads every
   row of its system's space, « GM only » ones included** (exception to AD-152, for sounds only, 2026-11-28: E-31 shows them to him, he
   places them in his scenes); a player never. No role: `introuvable`.
2. **Writing the common part**: GM (outside player mode) of any library holding the sound, **a GM of a universe for a sound he reads in
   its system's space (rule 1, « GM only » ones included)**, or any GM for a sound he sees in the global library; players never. **Exception: « private » (`prive`) is written only by a GM of a library that holds the sound** (B-129, AD-sons-globale-1). This covers **replacing the file** and its measures (the sound keeps name, key, tags and places;
   « listened » goes back to false; the former `sons_octets` row waits for the purge, AD-sons-2). **Writing the library part**: GM of that
   universe, GM of that system — never a universe's GM for his system's sounds.
3. **Global library**: the account is GM of at least one universe or system; a sound with `prive` shows only to the GMs
   of the libraries that hold it; an orphan is public or private as it was; no deposit there.
4. **A section's entry** is read when the reader reads the section **and** the sound (rule 1); for a GM of the section's
   universe, a sound he does not read (removed from the library, or of a library the universe does not read) is a **missing
   sound under its name** (computed at read; `manquant_nom` after a purge); a player never sees a missing sound nor the
   name of a sound he cannot read, whatever the reason. A section of a system's space may carry only sounds of that system's library.
5. **Deleting**: removing a sound from a library deletes its `sons_bibliotheques` and `sons_tags_locaux` rows, nothing
   else; `supprimerUnivers` does the same for the universe; an orphan is erased only by the purge, which deletes the
   `sons`, sets `son_id` to null and `manquant_nom` to the name in their `sections_sons` entries (the only write of an entry
   apart from `poserSonsDeSection` and the deletion below), `sons_octets` goes when nothing refers to it, then the file.
   Deleting a section, a sheet or a universe deletes its `sections_sons` rows in the same transaction, by a function of
   `services/sons.ts` that `supprimerFiche`, `supprimerUnivers` **and the deletion of a single section of a living sheet** (E-9) call; their bilan does not count them.
   A key is drawn by `cles.ts` (`tirerCleSon`) at a screen's deposit, never typed; the import carries its own: on a key held by
   a sound outside the target library it answers `cle_prise` (the key is the only thing it tells); changed only by
   `changerCleSon` (the old key keeps resolving, AD-146): the former keys are rows of `sons_cles_anciennes` (`cle`, `son_id`, `change_le`; a key in use cannot be a former key of another sound, `cle_prise`), read and written by `cles.ts` only; the key is changed from E-32 (field « Clé », common part, any GM who sees the sound) and by `PATCH` of the common part (`cle`).
   **Concurrent edit**: the common part carries `version`; `PATCH /sons/:cle` and the screen's save send the `version` they read, a stale one is refused `son_modifie` (conflit, the current common part in the body).
6. **Deduplication**: the digest is computed while the file is written (`ecrireFlux`); an existing `sons_octets` row is
   reused; the reply says `son_existant` (409, with the key) **only** when the identical sound is visible to the account;
   otherwise a new sound shares the bytes without any word about the other (no leak of a private sound).
7. **Measures** are written by the measuring service only, never by a caller; `gain` of reading is computed from them and
   the type (never stored apart from the measures).
8. **Admin**: the purge's list shows each orphan's name, type, privacy and the size it frees, never its description nor Notes, and
   changes nothing of what other screens show of a private sound; no history line is kept for sounds (the sound has no
   history screen; to be taken up if use shows the common part too open, decision of the owner, 2026-11-28). The purge lists orphan sounds **and unused files**
   (a `sons_octets` row no sound refers to) and erases only the ids it is given, never « all ». Generic tags and purge are the instance admin's, by
   session (AD-86) **or by a token of level `administrateur`** (a level added to `lecture` and `ecriture` in `jetons_api.niveau_tous`, created only by an
   admin account, effective right = the lesser of token and account, AD-sons-8); every other token gets 403 `niveau_insuffisant`. Reading the categories
   and values is open to any account and any `contenu` token.
9. **Placing a sound**: a sound the universe **holds** — in its own library or in its system's (the exception of rule 1) — is placed as it is, by reference,
   with its visibility (never copied into the universe). A sound neither holds but the GM sees in the global library is imported into that
   library in the same transaction, « GM only » (AD-sons-7); a sound he does not see and an unknown key are the same `introuvable`.
10. **A system's library, its door and its two refusals** (`kanevas-sons-systeme`): a system's library is read and written, by its own door (`/api/systemes/:sid/sons…`, by id), by **a GM of the system** only (a `membres` row of the system's space, AD-152; for a token, `jetons_systemes`, AD-155); a member or a player of an attached universe, the admin who is not a GM, and anyone else get `introuvable`, byte for byte as for an unknown id (their way to the system's sounds is their universe's door, rule 1). One function of `services/sons.ts` takes a space (`{univers: id}` or `{systeme: id}`) and decides the read and the write of both parts for both doors; `lectureSysteme` is not used. A GM of a universe who sends the **library part** of a sound of his system (`ouvert_aux_joueurs`, own tags, Notes, import, removal) through the universe's door is refused whole: `refuse`, `detail: 'bibliotheque_systeme'`, nothing written. A section of a system's space refuses a sound that is not of that system's library: `invalide`, `champ: 'son'`, `detail: 'section_systeme'`; a global sound is not imported there on the way by a GM who is not a GM of the system (same `section_systeme`), by a GM of the system it is imported into the system's library (rule 9).

## Migration `kanevas-sons-administration`

> `src/db/migrations/`, number assigned when the slice merges (AD-51). Played with foreign keys off, `foreign_key_check` before the commit (`-- migrate: sans-cles-etrangeres`).

- `jetons_api` is rebuilt with `niveau_tous` CHECK `IN ('lecture', 'ecriture', 'administrateur')` (the other checks of migration 0038 kept, every row copied unchanged: the test starts from a base of the previous schema and replays an `ecriture` token as it was).
- `comptes.admin_vu_le` (TEXT, nullable): the time of the account's last sign-in at which the session groups contained the admin group, else null (AD-sons-admin-1). Read only by `estAdministrateurJeton`; the session never reads it. It is not a role (AD-9 holds: the right of a session is its cookie's groups).
- Unique indexes `sons_categories(nom COLLATE NOCASE)` and `sons_valeurs(categorie_id, nom COLLATE NOCASE)`; names 1 to 40 characters (`CHECK`).
- No other table. Removing a value deletes its `sons_tags` rows; removing a category deletes its values and their `sons_tags` rows; `sections_sons` is written by the purge only as rule 5 says.
- The purge identifies a line by `son:<id>` (a `sons` row without `sons_bibliotheques` row) or `octets:<id>` (a `sons_octets` row no `sons` row refers to); nothing is stored for it.

## `kanevas-systemes-jeu-surcharge`: the customisation (2026-11-22)

- `fiches.surcharge_de INTEGER NULL REFERENCES fiches(id)` and a **unique partial index** on `(univers_id, surcharge_de) WHERE surcharge_de IS NOT NULL`: at most one copy per (universe, element). The foreign key has no `ON DELETE` action: a service that deletes an original detaches its copies first, in the same transaction (AD-surcharge-3), so a forgotten path fails loudly instead of silently orphaning a copy. What SQL cannot check is checked in the service (`services/surcharge.ts`): the original lives in the space of the system **attached to the copy's universe**, the copy's `type` is the original's, a copy is never an original (no chain), and the copy's universe is a real one.
- `personnaliser` copies: the title, the `type`, the payload (`charge`) of the type, the aliases, and every section the universe's players read, with the same `joueurs_lisent` and the same order. It never copies: GM-only sections, labels, relations, attachments and the header illustration (the files belong to the space, AD-65; the copy starts without them and the GM adds his own), `parent_id` (the copy is a root sheet of the universe, like any element listed there), the keys (the copy draws its own, AD-146: a key is never shared between two sheets) and `source_version`. Sections are written through `insererSection`, so their links are extracted and their `contenu_public` computed (AD-114, AD-116); the copy is created by `creerFiche`, origin as the gesture's (`ecran`, `mcp`, `assistant`).
- **The history line** (AD-147): the single migration of the slice (owned by the `socle` task) rebuilds `historique` to widen the `action` CHECK with `'detachee'` and gives the trigger of `fiches` a branch for `UPDATE OF surcharge_de` from a value to `NULL`: a line `objet = 'fiche'`, `action = 'detachee'`, shown as « devenue fiche ordinaire » (E-24), in the universe of the copy, with the account that deleted the element or detached the universe as author (`contexte_ecriture` of that write). The same update does not move `modifie_le` (the sheet's content did not change). The creation of the copy is an ordinary `creation` line; its deletion by `revenir` an ordinary deletion.
- **Migration**: `0058-surcharge.sql` (renumbered 0053 → 0054 → 0058 when the slice caught up with its target; `jetons_systemes` took 0057, AD-51); one `ALTER TABLE … ADD COLUMN` (nullable, no default), the index, the rebuild of `historique` (the widened `action` CHECK) and the trigger branch. No sheet row changes: every existing sheet has `surcharge_de = NULL`. The climb test plays it on a base of the previous schema (sheets, sections, history lines present) and checks that nothing moved and that a copy can then be created.

## `kanevas-agentique` scope: the model (framing, 2026-11-28)

### Conceptual
- **Agentic element** (added): a named text of one of three kinds, global or not, put in the library by the administrator. **Import**: the link between a non-global element and a universe or a game system. Delivered elements are **not data**: they live in the code (AD-agentique-2) and have no row.
- Relations: an element has 0..n imports; an import targets exactly one universe **or** one game system; a universe or a system has 0..n imports.

### Logical
- `elements_agentiques(id, sorte, nom, description, contenu, outils, global, version, cree_le, modifie_le, modifie_par)`:
  - `sorte` ∈ `instruction | skill | agent` (CHECK); `nom` unique per `sorte`, case-insensitive (`COLLATE NOCASE`), 1 to 80 characters; `description` 1 to 500 characters, mandatory for a skill and an agent, optional for an instruction (empty string); `contenu` Markdown source, 1 to 100 000 characters for a skill and an agent, **1 to 10 000** for an instruction (`MAX_CONTENU_SECTION` is the ceiling, AD-95; the instruction's lower one keeps the system prompt bounded);
  - `outils` JSON array of tool names, **agent only** (NULL otherwise, CHECK), at most 60 names, each 1 to 80 characters of `[a-z0-9_]`; a name that is no tool of the caller's catalogue is inert, not an error (AD-agentique-5);
  - `global` 0 or 1; `version` starts at 1 and moves at every modification (optimistic check, `element_modifie`); `modifie_par` references `comptes(id)`.
- `elements_agentiques_imports(id, element_id, univers_id, systeme_id, visibilite, importe_le, importe_par)`:
  - `visibilite` `tous` | `mj` (CHECK, not null): who of the target's members the element is active for (AD-agentique-1); a second import on the same target replaces it; an element reached by two imports (universe and its system) takes the wider one, `tous`;
  - `element_id` references `elements_agentiques(id)` `ON DELETE CASCADE`; `univers_id` references `univers(id)` `ON DELETE CASCADE`; `systeme_id` references `systemes_jeu(id)` `ON DELETE CASCADE`; CHECK exactly one of `univers_id` / `systeme_id` is set; unique partial indexes on `(element_id, univers_id)` and `(element_id, systeme_id)`.
- **Rules.** (1) An element with `global = 1` is for everyone and has no import — to reserve an element for the GMs it is not made global, it is imported `mj`: importing it is refused `element_global`, and making an element global while it has imports is refused `imports_existants` (nothing is deleted behind the administrator's back). (2) An element's identity in the API is its row id as a string; a delivered element is `livre:<cle>`. (3) A name equal to a delivered one of the same kind is refused `nom_pris`. (4) Nothing here is a sheet: no history line (AD-147), no `fiche`, no section, no search index, and the library's text is never copied into another table.
- **Names of universes.** The instance administrator already lists every universe of the instance by name (E-5); E-39 and `GET /elements` give an import's universe name and a system's name with its count of attached universes under that same right, and nothing else of a universe (no sheet, no member).
- **`jetons_api`.** Nothing is added by this epic: the level `administrateur` (a `niveau_tous` value, AD-sons-6, AD-sons-8) is built by `kanevas-sons-administration`; the library only reads it.
- **Who reads and writes.** Only `src/services/assistant/elements.ts` reads or writes `elements_agentiques*` (AD-2; a source-scan test, as for `etiquettes.ts`). Reads go to the administrator (screen and API), and, for the **active** set of one universe, to the assistant's composition (AD-agentique-3) — never to anyone else.

### Physical
One migration, the next number at the merge of its slice (AD-51), and **only** this: the two tables `elements_agentiques` and `elements_agentiques_imports` (with `visibilite`), their indexes and checks. It does not touch `jetons_api` (the token level belongs to `kanevas-sons-administration`'s migration) nor any other table; the cascades on `univers` and `systemes_jeu` are foreign keys of the new table, no change to those. `ON DELETE CASCADE` carries B-148 (the services that delete a universe or a system need no new line); `foreign_key_check` applies as for any migration. No data migration: the library starts empty, the delivered elements come with the code.

## `kanevas-espace-systeme` (2026-11-29, reopened 2026-12-02)

**No table, no column, no migration.** The activity of E-40 reads `historique` (AD-147) on the system's hidden space (`univers_id` of the space, AD-151) for `origine IN ('import', 'mcp')` (a write by token; `objet` `fiche`, `section` or `entete`, never `relation`), 90 days at most (the purge of AD-147), the title of a section read from `sections` by `objet_cle` while it exists, the author being the account of the line (`historique.compte_id`, named as E-24 names it) and the token's name `jetons_api.nom` through `historique.jeton_id` (the line already carries it; `jetons_systemes` only scopes a token to systems and is not read; a revoked token's row stays, so its name stays). The existing `jeton` read of `historique.ts` (`SELECT_LIGNE`) does that join. No batch: `lots_import` belongs to a universe (`univers_id NOT NULL`), and an import into a system keeps leaving `lotId` null; the rule is stated, not changed. Rights: the read of the activity is for the GM of the system (`estMJDuSysteme`); everyone else gets `introuvable`.

« Vos univers » (E-41) reads nothing new: `mesUnivers` of `GET /api/systemes/:sid` already lists the account's own roles in the attached universes (AD-84: a universe without a role of the account is never in it). « Paramètres » shows by `peutEcrire` (GM of the system) or a GM role in `mesUnivers` outside `?mode=joueur`; the responsible (`systemes_jeu.responsable_id`) is read and transferred where E-20 says, from this page.

## `kanevas-factions` scope: the model (framing, 2026-12-15)

### Conceptual
- **Faction game** (« partie »): the factions of one galaxy map (`swn_galaxies`, tool `swn/galaxie`) of a universe. A universe has 0..n games; a map carries at most one.
- **Turn**: a numbered round of a game (0 = the game's set-up: `brouillon` while its starting state is edited, validated by the opening of turn 1), with an in-game date, optionally the session report sheet it follows, a status (`brouillon` / `joue` / `valide`), a **seed**, its **starting state** and, once played, its **end state**. A game has 1..n turns; at most one is not `valide`.
- **Step**: one engine event of a turn (order, incomes, an action's step, a traveller's move), in sequence, with its dice (the recorded draws), struck through or not, and an optional GM annotation. A turn has 0..n steps.
- **Proposal**: a leader's (or the GM's) proposed action for one faction in one turn, with its check results and its fate. A faction has 0..n proposals per turn (returns), at most one retained.
- **Public text**: what the public saw of one faction in one turn; published with the turn.
- **Correction**: a dated, reasoned retouch of a validated turn's consequences, applied to the next turn's starting state.
- **Fact** (register): something some factions of the game know, with its source, who knows, who may, the betraying words, since which turn, its kind (`fait`, `route_privee`, `secret_ignore`), settled or doubtful.
- **Faction** and **traveller** are **not tables**: they live in the state document (below), as Éneria's `etat.yaml` — the engine's own input; a faction may be `masquee` (the public does not know it exists — Éneria's `cachee`, checked in `factions_menu.js` at `6c6320f`: `cachee(f) = f.id === 'obscura' || !!f.cachee`, the port keeps the field only, never a hard-coded faction; the same file's `masques` — per faction, the factions it does not see — enter the state document too, and `vueDe` hides a masked or `masques`-listed faction's assets from the viewer). **Sheet link**: a faction of a game links to 0..1 `faction` sheet, outside the state (it is not frozen with a turn).
- **Run** (« exécution »): one execution of a tool agent — a faction's leader for one turn, or the intelligence analysis after a turn — with its status, its input snapshot (the dossier, or the analysis's inputs), the versions of the texts it used, its events and outcome (AD-factions-16). A turn has 0..n runs.
- **Tool text** (« élément de l'outil »): one of the tool's three texts — agents « Chef de faction » and « Renseignement », skill « Tour de faction » — delivered by code; a universe holds 0..n versions of each written by its GM, the last one effective (none: the delivered text). Not an element of the agentic library (AD-factions-15).
- **Publication switches**: the game's, and each faction's (AD-factions-10, Monsieur 2026-12-15); a faction is public when both are on.
- Notebooks (« carnets ») are not an entity: a faction's notebook is the `intention` of its retained proposals, read back.

### Logical
- `swn_factions_parties(id, univers_id, galaxie_id, nom, cle, publication_active, cree_le, cree_par)`: `publication_active` 0/1, default 1 (the game's switch); `univers_id` → `univers(id)` ON DELETE CASCADE; `galaxie_id` → `swn_galaxies(id)` ON DELETE CASCADE, unique (the API calls it `carteId`: galaxy maps are rows of `swn_galaxies`, not of `cartes`, corrected by `kanevas-factions-partie`) — but deleting a galaxy that carries a game is refused by `supprimerGalaxie` (`conflit`, `detail: 'carte_avec_partie'`: the tool's data deletion goes first), so the cascade only plays inside `supprimerUnivers`; `cle` unique per universe (import key, AD-146 shape).
- `swn_factions_factions(partie_id, faction, fiche_id, publication_active, portrait_fichier_id, chef_nom, couleur)`: primary key `(partie_id, faction)` — what the GM sets on a faction outside the frozen state; `fiche_id` → `fiches(id)` ON DELETE SET NULL, unique per game when not NULL (the sheet link); `publication_active` 0/1, default 1 (the faction's switch); `portrait_fichier_id` → `fichiers(id)` ON DELETE SET NULL (the leader's portrait on E-47, a file of the media library added by `ajouterFichier`, GM visibility; NULL: the linked sheet's illustration, else the faction's initial) and `chef_nom` 1..120 or NULL (« La direction de <faction> »); `couleur` the name of one of the charter's faction colours (`--faction-1` … `--faction-12`, AD-factions-partie-6), chosen at the faction's creation, unique per game while the palette lasts; a row exists for every faction of the game's state (written with the faction); written at any time by the GM (not frozen).
- `swn_factions_tours(id, partie_id, numero, date_jeu, apres_fiche_id, statut, graine, etat_depart, etat_fin, version, origine, publie_le, valide_le, valide_par, cree_le)`:
  - `statut` ∈ `brouillon | joue | valide` (CHECK); unique `(partie_id, numero)`; a partial unique index allows one non-`valide` turn per game;
  - `graine` 32 hex characters (128 bits) drawn at opening, NULL only for turn 0 (the set-up draws no die) and for an imported turn (`origine = 'import'`, its dice are recorded per step); `origine` ∈ `jeu | import`;
  - `etat_depart`, `etat_fin` JSON documents of the state schema (zod `EtatFactions`, version-tagged `v`), `etat_fin` NULL until `joue`; `apres_fiche_id` → `fiches(id)` ON DELETE SET NULL (a session report sheet);
  - `version` moves at every write on the turn (optimistic check, `tour_modifie`).
- `swn_factions_etapes(id, tour_id, rang, faction, nature, demande, lignes, jets, annulee, annotation, cree_le, cree_par)`: `rang` unique per turn; `faction` the faction's key in the state (NULL for order/incomes); `nature` the engine's event type, plus `correction` (a correction applied to an open turn, no die), `rien` and `cloture` (a faction's closing: its progress in the turn is derived from these rows, AD-factions-4); `demande` JSON (the action as decided), `lignes` JSON (the engine's journal lines), `jets` JSON array `[[faces, valeur], …]` in draw order; `annulee` 0/1; `annotation` text ≤ 2 000.
- `swn_factions_propositions(id, tour_id, faction, contenu, verification, sort, motif, auteur, execution_id, remplace_id, cree_le)`: `contenu` JSON of the leader's format (`action{type, etapes, recit}`, `pourquoi`, `justification`, `defense[]`, `objectif`, `intention`, `envisage`); `verification` JSON (`moteur: ok | message`, `fuites: [mots]`); `sort` ∈ `proposee | renvoyee | refusee | retenue | modifiee | ecartee` (CHECK; `renvoyee` = refused by the checks inside its run, the leader's automatic return — at most two per run, AD-factions-6; `refusee` = refused by the GM, `motif` 1..1 000 required — at most two per faction and turn, counted on these rows, a third refused `conflit`, `detail: 'refus_epuises'`; `modifiee` = replaced by the GM's own proposal, which is the one `retenue`); `execution_id` → `swn_factions_executions(id)` the run that deposited it (NULL for the GM's or a script's); `auteur` ∈ `chef | mj`; `remplace_id` the proposal a GM's one replaces.
- `swn_factions_publics(id, tour_id, faction, texte, fuites, modifie_le)`: unique `(tour_id, faction)`; `texte` ≤ 5 000; `fuites` JSON (last check). Editable until the turn's `publie_le` is set.
- `swn_factions_corrections(id, tour_id, motif, retouche, cree_le, cree_par, appliquee_tour_id)`: `tour_id` → `swn_factions_tours`, a `valide` turn, the game's last validated one at insertion (trigger: an insertion on a non-`valide` turn aborts); `motif` 1..500, required; `retouche` JSON or NULL (NULL = an annotation of the validated turn, applied nowhere; otherwise `{faction, op, cible?, valeur?}` in the engine's retouch vocabulary — `pv`, `retirer`, `deplacer`, `dissimuler`, `reveler`, `reparer_neutralise`, `base_pv`, `base_retirer`, `pv_faction`, `tresor`, `xp`, `score`, `ajouter` — plus `masquer_faction` / `reveler_faction` on the state's `cachee`; `cible` the engine's `_id` of the asset or base in the state the correction applies to, AD-factions-corrections-1); `appliquee_tour_id` → `swn_factions_tours`, the turn whose starting state took it, or which carries it as a step of nature `correction` (`demande.correction` = this id); NULL while pending; written once (trigger: no other `UPDATE`). A correction's state (`note`, `en_attente`, `au_depart`, `en_etape`, `annulee`) and its line are derived at each read, never stored (AD-factions-corrections-3). *(Detailed by `kanevas-factions-corrections`.)*
- `swn_factions_faits(id, partie_id, cle, nature, texte, source, source_fiche_id, source_tour_id, qui, doute, indices, valide, depuis_tour, suppression_proposee, retire_le, retire_motif, cree_le, modifie_le)`: `cle` unique per game, NULL for a fact made on screen (the import's key, idempotence); `source` free text (always), `source_fiche_id` → `fiches(id)` ON DELETE SET NULL and `source_tour_id` → `swn_factions_tours(id)` optional links; `suppression_proposee` text (the analysis's reason) or NULL — a proposed deletion is a doubt for the GM; `retire_le` / `retire_motif` set instead of deleting; `nature` ∈ `fait | route_privee | secret_ignore`; `qui`, `doute` JSON arrays of faction keys (`public` is a key: the public's knowledge); `indices` JSON array of strings, `a+b` meaning both words; `valide` 0/1 (0 = a doubt for the GM); a validated fact is never removed silently (retired with a reason, kept listed).
- `swn_factions_executions(id, partie_id, tour_id, nature, faction, statut, entree, versions, evenements, proposition_id, erreur, demande_le, demande_par, debut_le, fin_le)`: `nature` ∈ `chef | renseignement` (CHECK); `faction` the faction's key (NULL for `renseignement`); `statut` ∈ `en_attente | en_cours | terminee | echouee | annulee` (CHECK), a partial unique index allows one `en_cours` per instance (the worker, AD-factions-16) and one non-final run per `(tour_id, nature, faction)`; `entree` the input snapshot (text, ≤ 200 000: the dossier, and the GM's reason when the run follows a « Refuser… »), written when the run starts; `versions` JSON `{chef|renseignement: n, tour: n}` (0 = the delivered text); `evenements` JSON (the tool calls and their results, ≤ 200 entries); `proposition_id` → `swn_factions_propositions(id)` the leader's deposit; `erreur` ∈ `interrompue | sans_proposition | delai | indisponible | echec | NULL` (a fixed code, never a cause). `tour_id` → `swn_factions_tours(id)` ON DELETE CASCADE.
- `swn_factions_catalogue_elements(id, niveau, systeme_id, univers_id, nature, cle, nom, famille, niveau_atout, pv, cout, nt, type, attaque, riposte, special, permission, difficulte, texte, masque, version, version_catalogue)` and `swn_factions_catalogue_retraits(univers_id, nature, cle)` (`kanevas-factions-partie`, AD-factions-partie-3): the aid's catalogue in the K-8 shape — `niveau` ∈ `systeme | univers` with exactly one of `systeme_id` / `univers_id`; `nature` ∈ `atouts | traits | objectifs` (CHECK); `cle` the book's English name, unique per (level owner, nature); the nature's columns NULL for the others (`famille` ∈ `force | ruse | richesse`, `niveau_atout` 1..8, `pv` ≥ 1, `cout` ≥ 0, `nt` 0..5, `permission` 0/1). Written only by `services/catalogues.ts` through the aid's `StockageCatalogue` (K-1/K-2); not in rule 1's « only `ecriture.ts` » (the catalogue's writer is the core's).
- `swn_factions_elements(id, univers_id, cle, numero, contenu, cree_le, cree_par)`: `cle` ∈ `chef | renseignement | tour` (CHECK); `numero` 1..n, unique `(univers_id, cle, numero)`; `contenu` 1..50 000 characters, or NULL = back to the delivered text; `univers_id` → `univers(id)` ON DELETE CASCADE. Rows are only inserted (history kept), never updated.
- **Managed section.** Each linked faction sheet receives, at the first publication, the section « Chronique des factions » `gere_par = 'swn/factions/chronique'`, readable by players (`joueurs_lisent`), written only through `poserSectionGeree` (AD-127/128).

### Rules
1. Only `src/services/swn/factions/ecriture.ts` writes `swn_factions_*` — except `swn_factions_catalogue_*` (the core's `catalogues.ts` through the aid's storage, K-1), `swn_factions_elements`, written only by `elements.ts`, and the run columns `statut`, `debut_le`, `fin_le`, `entree`, `versions`, `evenements`, `erreur` of `swn_factions_executions`, written only by `execution/travailleur.ts` (source-scan test, as `ecriture-systeme.ts`); only `services/outils-donnees.ts` deletes them (D-1).
2. A `valide` turn's game columns (`numero`, `statut`, `graine`, `etat_depart`, `etat_fin`, `date_jeu`) and its steps are never written, nor its public texts after publication (`publie_le`, `version`, `apres_fiche_id` stay writable); the service refuses `tour_valide` (`refuse`), and triggers abort any `UPDATE` of a validated turn's `swn_factions_etapes` and any `UPDATE OF numero, statut, graine, etat_depart, etat_fin, date_jeu` of a validated `swn_factions_tours` (AD-factions-4) (belt and braces: the freeze is a promise) — `DELETE` is not trapped, so the tool's data deletion (`outils-donnees.ts`) and `supprimerUnivers`'s cascade still erase a game whole; the service refuses any other delete of a validated turn's rows.
3. Dice exist only in `swn_factions_etapes.jets`; they are written once, at the step's insertion, by the server's draw (AD-factions-3) — or, for a turn with `origine = 'import'`, as recorded by the import (AD-factions-13), the only exception.
4. Every read is GM-only (outside player mode), except: the published public texts of public factions through the managed section (its own visibility), and the map layer's public view (AD-factions-11); with the game's switch off, no read reaches a player. `swn_factions_elements` and `swn_factions_executions` are never read by the assistant, the agentic library or its routes (AD-factions-15).
5. A dossier is computed, never stored (AD-factions-6). So is a draft turn's **current state**: `etat_depart` replayed through its non-cancelled steps by the pure engine at each read (menu, dossier, GM layer); only `etat_fin` is stored, when the turn becomes `joue`.
6. Refusal codes of the aid (in `ErreurService.detail`, sent as `code`): `tour_valide`, `correction_ancienne` (refuse); `tour_modifie`, `element_modifie`, `refus_epuises`, `carte_avec_partie`, `historique_different`, and from `kanevas-factions-partie` `fiche_deja_liee`, `faction_existante`, `voyageur_existant`, `cle_existante` (conflit); `lieu_inconnu`, `etat_refuse` (the engine's refusal, its entries in the body) (invalide); from `kanevas-factions-tour` `tour_ouvert`, `tour_inacheve`, `tour_joue` (conflit), `etape_ancienne` (refuse), `etape_refusee` (the engine's message as `message`), `etapes_jouees` (invalide) (AD-factions-tour-3, -4); from `kanevas-factions-propositions` `faction_decidee`, `proposition_en_attente`, `proposition_tranchee` (conflit), `moteur_refuse` (invalide) (AD-factions-propositions-2, -4); from `kanevas-factions-corrections` `tour_non_valide` (refuse) — a correction on a turn that is not validated —, `tour_joue` for a correction while the next turn is `joue`, `etape_refusee` for the engine's refusal of a retouch, `champ: 'motif'` / `champ: 'retouche'` (invalide) (AD-factions-corrections-1, -2); from `kanevas-factions-historique` `historique_ferme`, `mise_en_place_commencee`, `tour_hors_suite`, `corrections_en_attente` (conflit) (AD-factions-historique-1, -3).

### Physical
One migration per slice that needs one, the next number at its merge (AD-51); the first creates `swn_factions_parties`, `_factions`, `_tours`, `_etapes` (with the freeze trigger); later ones add `_propositions`, `_publics`, `_corrections`, `_faits`, `_elements`, `_executions`. No column is added to an existing table.

### `kanevas-factions-tour` — detail of the turn's rows (slice detail, 2026-12-15)

- **Migration** (next number at the slice's merge, AD-51): `swn_factions_propositions` and `swn_factions_publics` as modelled above; `execution_id` is a plain `INTEGER` (no `REFERENCES`: `swn_factions_executions` comes with the leaders' slice; AD-factions-tour-7). Indexes: `swn_factions_propositions (tour_id, faction)`; a partial unique index allows one `sort = 'retenue'` per `(tour_id, faction)`. Triggers (rule 2): `UPDATE` of a proposal whose turn is `valide` aborts; `UPDATE` of a public text whose turn has `publie_le` aborts.
- **Steps written by this slice** (`swn_factions_etapes`): `ouverture` (rank 1, faction NULL, `demande` `{dateJeu}`, `jets` the order die's draws), the engine's action natures (faction set, `demande` the engine step), `rien`, `cloture` (`demande` `{texte}` or `{rien: true}`, no die), `voyage` (faction NULL, `demande` `{voyageur}`, `jets` the jumps' dice). `rang` = the turn's highest + 1, cancelled included. Only `annulee` (0 → 1) and `annotation` are ever updated, on a non-`valide` turn (rule 2's trigger).
- **Turn columns written**: at opening `numero` (previous + 1), `date_jeu`, `apres_fiche_id`, `graine` (32 hex), `etat_depart`, `origine = 'jeu'`, `version = 1`, `statut = 'brouillon'`; turn 0 at that moment: `statut = 'valide'`, `etat_fin = etat_depart`, `valide_le`, `valide_par`. `POST …/voyageurs`: `etat_fin`, `statut = 'joue'`; reopening: `etat_fin = NULL`, `statut = 'brouillon'`; validation: `statut = 'valide'`, `valide_le`, `valide_par`. `version` + 1 on each.
- **Proposals written by this slice**: the GM's (`auteur = 'mj'`, `sort = 'retenue'`, `contenu` `{action}`, `verification` `{moteur: 'ok', fuites: []}`), inserted by `POST /tours/:t/etapes` when the faction has none retained; a retained one replaced by another action becomes `modifiee` (`remplace_id` on the new one).


### `kanevas-factions-registre` — detail of the register's rows (slice detail, 2026-12-15)

- **Migration** (next number at the slice's merge, AD-51; AD-factions-registre-4): `swn_factions_faits` as modelled above, with `partie_id` ON DELETE CASCADE, `source_fiche_id` and `source_tour_id` ON DELETE SET NULL, CHECKs on `nature`, `valide`, the text's length (1..1 000) and `retire_le` / `retire_motif` set together; a partial unique index `(partie_id, cle) WHERE cle IS NOT NULL`; an index `(partie_id, retire_le)`.
- **Rows written by this slice**: a GM's fact (`cle` NULL, `valide = 1`, `doute` `[]`, `suppression_proposee` NULL; `source` the given text, else the linked sheet's title); a settled doubt (`qui` gains the chosen keys, `doute` `[]`, `valide = 1`); a refused deletion (`suppression_proposee` NULL); a retirement (`retire_le`, `retire_motif` 1..500). `modifie_le` moves at each write and is the optimistic check (`fait_modifie`). Rows with `valide = 0` or `suppression_proposee` are written by the analysis (`kanevas-factions-analyse`) and the history import (`kanevas-factions-historique`); this slice's tests insert them through `ecriture.ts`'s own function.
- **Public texts**: `swn_factions_publics.fuites` now holds the last check (AD-factions-registre-1's list, `plages` included) written by `PUT /tours/:t/publics/:f` and by the closing; `[]` for a faction whose publication is off.
- **What a check reads**: the facts of the game with `valide = 1` and `retire_le IS NULL`, whatever their `depuis_tour` (Éneria checks against the register as it stands); the turn's current state for `cachee` and `masques`.

### `kanevas-factions-propositions` — detail of the proposals' rows (slice detail, 2026-12-15)

- **No migration**: `swn_factions_propositions` and its CHECK, its index `(tour_id, faction)`, its unique `retenue` per `(tour_id, faction)` and its trigger are the tour slice's. `ecriture.ts` stays the only writer.
- **`contenu`**: the `PropositionChef` document (AD-factions-propositions-1) for a leader's (`auteur = 'chef'`, deposited by the API or, with the leaders' slice, by a run); `{action}` for the GM's (`auteur = 'mj'`).
- **`verification`**: `{moteur: 'ok' | <the engine's message>, fuites: [{champ, mots, texte, fait, plages}], message}` (`message` the text answered to the author, AD-factions-propositions-2) — refines the framing's `fuites: [mots]`: one entry per flag, `champ` the leader's field (`justification`, `action.recit`, `defense.0`, …), `plages` the UTF-16 ranges in that field, `fait` the fact's id or null (a masked faction's name). Written once at the deposit, never recomputed (a proposal is judged on the register as it stood; the GM's reads show it as written).
- **Rows written by this slice**: a deposit (`sort` `renvoyee` or `proposee`, `execution_id` NULL for the API's); the GM's verdict (`proposee` → `retenue`, `refusee` with `motif` 1..1 000, `ecartee`); the marks of a played action (`proposee` → `modifiee` with the GM's new row carrying `remplace_id`, or → `ecartee`). `sort` moves only from `proposee`; `renvoyee`, `refusee`, `modifiee`, `ecartee` are final; `retenue` goes back only through the tour slice's replacement (`modifiee`, on a cancelled action replayed differently). `motif` is set only with `refusee`. Counts read on the rows: the round's `renvoyee` (at most two before a flagged deposit stays `proposee`), the turn's `refusee` per faction (at most two).

### `kanevas-factions-chefs` — detail of the runs' rows (slice detail, 2026-12-15)

- **Migration** (next number at the slice's merge, AD-51): `swn_factions_executions` as modelled above — `id INTEGER PRIMARY KEY`, `partie_id` → `swn_factions_parties(id)` ON DELETE CASCADE, `tour_id` → `swn_factions_tours(id)` ON DELETE CASCADE, `nature TEXT NOT NULL CHECK (nature IN ('chef','renseignement'))`, `faction TEXT` with `CHECK ((nature = 'chef') = (faction IS NOT NULL))`, `statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente','en_cours','terminee','echouee','annulee'))`, `entree TEXT CHECK (entree IS NULL OR length(entree) <= 200000)`, `versions TEXT` (JSON), `evenements TEXT NOT NULL DEFAULT '[]'` (JSON array, ≤ 200 entries, kept by the worker), `proposition_id INTEGER` → `swn_factions_propositions(id)` ON DELETE SET NULL, `erreur TEXT CHECK (erreur IS NULL OR erreur IN ('interrompue','sans_proposition','delai','indisponible','echec'))` and `CHECK ((erreur IS NOT NULL) = (statut = 'echouee'))`, `demande_le TEXT NOT NULL`, `demande_par INTEGER NOT NULL` → `comptes(id)`, `debut_le`, `fin_le` (ISO texts, NULL until set). Indexes: `swn_factions_executions (tour_id, faction)`; partial unique `(statut) WHERE statut = 'en_cours'` (one run in progress per instance); partial unique `(tour_id, nature, COALESCE(faction, '')) WHERE statut IN ('en_attente','en_cours')` (one live run per faction and nature). No trigger: a run on a validated turn cannot start (the worker ends it `sans_proposition`) and its rows are bookkeeping, not part of the frozen turn (rule 2 freezes steps, dice and proposals). `swn_factions_propositions.execution_id` stays a plain `INTEGER` (AD-factions-tour-7).
- **Transitions** (AD-factions-chefs-1, -5): `en_attente → en_cours → terminee | echouee | annulee`, and `en_attente → annulee | echouee` (cancelled, without object, or its turn no longer a draft); final states never move. `entree`, `versions`, `debut_le` are written together when the run starts; `fin_le` and `evenements` at its end; `proposition_id` by the deposit's transaction (`ecriture.ts`).
- **`versions`**: `{chef: n, tour: n}` — `0` in this slice (the delivered texts, AD-factions-chefs-3); the textes slice writes the universe's numbers.
- **`evenements`**: one entry per call of the leader's tool, `{a, outil: 'deposer_proposition', statut: 'renvoyee' | 'transmise' | 'refusee', renvoi?: 'n/2', champ?}` (`a` the call's time); never a text of the proposal or of the dossier.
- **Kept with the game**: runs are deleted only with their turn (cascade) or the tool's data (D-1, `outils-donnees.ts`); rule 4 holds: never read by the assistant, the agentic library or its routes.

### `kanevas-factions-analyse` — detail of the analysis's rows (slice detail, 2026-12-15)

- **Migration** (next number at the slice's merge, AD-51; first line `-- migrate: sans-cles-etrangeres`): `swn_factions_executions` rebuilt with one more column, `fiche_id INTEGER REFERENCES fiches(id) ON DELETE SET NULL`, and `CHECK (nature = 'renseignement' OR fiche_id IS NULL)` (AD-factions-analyse-1); rows, indexes and CHECKs of the leaders' slice copied as they are. No other table changes.
- **A `renseignement` run**: `faction` NULL, `tour_id` the analysed turn (`valide` or `joue`), `fiche_id` the report picked or NULL, `versions` `{renseignement: n}`, `erreur` never `sans_proposition`, `proposition_id` NULL. One live per game: the leaders' index on `(tour_id, nature, COALESCE(faction, ''))` holds one per turn; `ecriture.ts` refuses a second for another turn of the same game (`execution_en_cours`) in the transaction that inserts it.
- **Facts written by the analysis** (`ecriture.ts`, AD-factions-analyse-3): a new fact (`cle` NULL, `valide` 1 when sure — `doute` its possible knowers — or 0, `source` the analyst's text, `source_tour_id` the analysed turn, `source_fiche_id` the report when the source names it, `depuis_tour` the turn's number); a proposed deletion (`suppression_proposee` = the reason, 1..500, on a settled non-retired fact); added knowers (`qui`, `doute` gain keys, `indices` replaced) — `modifie_le` moves at each write, so a GM's stale screen gets `fait_modifie`. Nothing is retired, nothing deleted (B-206).

### `kanevas-factions-textes` — detail of the texts' rows (slice detail, 2026-12-15)

- **Migration** (next number at the slice's merge, AD-51; AD-factions-textes-1): `swn_factions_elements` as modelled above — `univers_id` ON DELETE CASCADE, `cle` CHECK, `numero` ≥ 1 and unique per `(univers_id, cle)`, `contenu` NULL or 1..50 000, `cree_par` → `comptes(id)` ON DELETE SET NULL; an index `(univers_id, cle, numero DESC)` is the unique one.
- **Rows**: a GM's version (`contenu` the text as typed), a return to the delivered text (`contenu` NULL); `numero` = the latest + 1, in the transaction that checks the version (`element_modifie`). Only `elements.ts` writes them; never updated.
- **Reads**: the effective text = the latest row's `contenu`, else the delivered file (`src/outils/swn/factions/elements/<cle>.md`); a run's `versions` keep the number it used (0 = delivered, no row).


### `kanevas-factions-publication` — what publishing writes (slice detail, 2026-12-15)

- **No migration.** The columns exist: `swn_factions_tours.publie_le` (set once, by `POST /tours/:t/publication`, with `version` + 1), `swn_factions_parties.publication_active`, `swn_factions_factions.publication_active` (written by the two switch routes through `ecriture.ts`).
- **The chronicle section** (`sections`, written only through `chronique.ts` → `poserSectionGeree` / `changerAudience`, AD-factions-publication-2): one per linked faction with at least one published public text; `gere_par = 'swn/factions/chronique'`, title « Chronique des factions », `joueurs_lisent` = the faction is public (game on, faction on, not `cachee` in the latest published end state), never `joueurs_ecrivent`; `source_version` as AD-factions-publication-1. « Délier » sets `gere_par = NULL` on it through `libererSections(…, [id])` (AD-factions-publication-3); the text stays.
- **Reads for players**: the chronicle through the sheet's own reading (B-57: a section players read makes its sheet visible to them); the layer's public level from the latest published turn's `etat_fin` (AD-factions-publication-5). Nothing else of the aid.

### `kanevas-factions-historique` — what the history import writes (slice detail, 2026-12-15)

- **No migration**: every column exists — `swn_factions_tours.origine` (`import`), `graine` NULL for an imported turn, `swn_factions_parties.cle` and `swn_factions_faits.cle` (the import's keys). `ecriture.ts` stays the only writer (rule 1): `historique.ts` decides, `ecriture.ts` writes (AD-factions-historique-1).
- **Turn 0 at the import of turn 1**: `etat_depart` = `etat_fin` = turn 1's starting state (`tour` 0), `origine` `jeu` → `import`, `statut` `brouillon` → `valide`, `valide_le`, `valide_par` — only while it is the empty state and the only turn (AD-factions-historique-3).
- **An imported turn**: `origine = 'import'`, `statut = 'valide'` at insertion (it never passes through `brouillon` or `joue`), `graine` NULL, `version` 1, `publie_le` the carried date or NULL. Its steps are inserted as carried, `jets` included — rule 3's one exception; the freeze triggers of rule 2 apply from the insertion (the rows are inserted, never updated). Its proposals: `sort = 'retenue'`, `auteur = 'chef'`, `execution_id` NULL, `remplace_id` NULL, `verification` `{moteur: 'ok', fuites: [], message: null}`. Its public texts: `fuites` `[]`.
- **`swn_factions_factions`**: one row per faction of an imported starting state that has none (colour chosen as at creation); an existing row (link, switch, portrait) is never rewritten by the import.
- **An imported fact**: `cle` the URL's key, the columns of the body, `source_tour_id` resolved from `sourceTour`, `retire_le` = now when `retire` is given; replayed identical: nothing written.
- **Idempotence is computed, never stored**: a replay compares the stored rows with the body (canonical JSON); no hash column.
