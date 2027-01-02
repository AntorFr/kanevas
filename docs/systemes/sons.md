# Sons

The sound library (`services/sons.ts`, `listerSons`, FTS5 `recherche_sons`): sounds of a universe and of a system, the shared library, classification and loudness measures, sounds attached to sections, the table of sounds played during a session, their API and MCP tools, screens E-35 and E-36.

## Pages

| Page | Covers |
|---|---|
| [bibliotheque.md](sons/bibliotheque.md) | The library screens E-31 (list, deposit, search and filters), E-32 (the sound: common part, library part, measures, « Utilisé dans »), E-33 (the global library, « Sonothèque »), the system's library, measures and gain, the API and MCP doors, P-30, P-31, P-36 |
| [sections.md](sons/sections.md) | E-36 « Sons » block of a section, missing sounds, the play button `son:cle:K` in a text, « Utilisé dans », P-32 |
| [table.md](sons/table.md) | E-34 player bar, E-35 table, the playing rules by type, preload and ranges, P-33, P-34 |
| [administration.md](sons/administration.md) | E-37 generic tags, E-38 purge, the level « Administrateur » of a token in E-23 and E-5, the file size limit, P-35 |
| [recipes.md](sons/recipes.md) | hand-run recipes in stub mode: libraries, classifying, measures, table, administration, MCP door, token |

## Needs

*Libraries and the sound itself*

- **B-121** — Each universe has a **sound library** written by its GMs; each game system has one, written by the GMs of the system; a universe reads the sounds of its own library and of its system's. *(P-30)*
- **B-122** — A sound is **one** sound in the instance: a **common part** (name, key, description, type, generic tags, source, author, licence, address and origin reference, « seamless loop », « listened », « private » (hidden from the GMs of libraries that do not hold it, B-129), and the **file with its measures**, which a GM can replace: the sound keeps its name, key, tags and places in sections, the former file waits for the purge) that **any GM who sees the sound** edits, and a **part per library** (visibility to players, the library's own tags, Notes in Markdown with GM blocks) that only that library's GMs write. Importing never copies. *(P-31)*
- **B-123** — A sound's file exists **once on the disk**, however many libraries hold it; two deposits of identical bytes take one place; when the first is visible to the depositor, Kanevas says so and offers to import it instead of creating a duplicate. The file is erased only by the purge (B-134). *(P-30, P-35)*
- **B-124** — A sound has a **type**, fixed (`musique`, `fond`, `bruitage`), that says how it plays by default (B-137); the type is edited with the common part. *(P-30)*
- **B-125** — **Generic tags** are a list of categories and values kept by the admin (starting with *Genre* and *Émotion*); a sound takes several values of one category; they are the only tags visible in the global library. A library's **own tags** are free, written by its GMs, read only there. Neither is the sheets' labels (AD-118). *(P-30, P-35)*
- **B-126** — On deposit Kanevas **measures** the file (duration, format, bit rate, sample rate, channels, size, integrated loudness, true peak, loudness range) and derives a **playback gain** per type; none of it is typed. *(P-30)*
- **B-127** — **Search**: free text (name, description, Notes, author), type, generic tags (values of a category add up, categories cumulate), own tags, « no tag in category X » (to classify), duration range, source, seamless loop, listened or not, since a date; every sound is **heard in one click** before being imported, classified or placed. *(P-30, P-31, P-34)*
- **B-128** — The **global library** gathers every sound of every universe and system; any GM (of a universe or of a system) searches, hears and **imports** into a library he writes; players never see it. A sound is **never deposited into it**: it enters through a universe or a system. *(P-31)*
- **B-129** — A sound deposited **private** appears in the global library only to the GMs of libraries that already hold it; any of them may make it public or private again; there is no owner. *(P-31)*
- **B-130** — In a universe each sound is « for the players » or « GM only »; players browse and hear what it opens to them, in their universe and its system; a system sound carries its visibility in every universe of the system. **A GM of a universe hears, in the library of his universe (E-31), every sound of the system, « GM only » ones included**, and may place them in his scenes; a player never. *(P-34)*
- **B-131** — A sound held by **no** universe and no system stays in the instance, in the global library, and can be imported again, until the purge. Removing a sound from a library first shows the sections that carry it. *(P-30, P-35)*

*Links*

- **B-132** — A section of any sheet carries an **ordered list of sounds** (a sound or a **missing sound** with its description and where to find it; a label; the playing mode; a gain; a loop; an instruction). A scenario has **one section per scene**. A player sees an entry only if he reads the section **and** the sound (two guards). A sound removed from the universe leaves a missing sound under its name, never a hole. *(P-32, P-34)*
- **B-133** — A text can hold a sound (`son:cle:K`), shown as a play button; a reader without the right sees what a hidden file link shows. A sound lists « Used in » for the sections the reader reads, never a count of the others. *(P-32)*

*Administration*

- **B-134** — The admin **adds, renames and removes** generic categories and values (the screen says how many sounds a removal touches); and **purges**: the sounds in no library and the files no sound uses any more, listed with their size, **each with a box**, only the ticked ones erased, file included — never « all at once ». The same through the API (the list is read, then the route erases the ids it names) and the MCP door, for an administrator. *(P-35, P-36)*
- **B-135** — **One size limit for every file** of the instance (sounds, media library, map backgrounds), set by the admin in « Limites ». *(P-35)*

*Playing*

- **B-136** — A sheet opens as a **table**: each section carrying sounds is a group of buttons, in the order of the sections; a general volume, one per type, one per sound, the list of what plays, « Tout couper ». *(P-33)*
- **B-137** — Playing rules by type: **fond** loops, several at once; **musique** one at a time, the next replaces the previous in a crossfade, loops if « boucle » is on; **bruitage** once, over the rest. A click starts, a second stops, with a 1.5 s fade; the entry's playing mode can override the sound's type. *(P-33)*
- **B-138** — **The sound does not stop when the GM navigates**: the player lives above the pages, with an always-visible bar of what plays. Outside the table any sound found in a library plays with its type's rule, and every entry of E-36 on a sheet carries its own play button, for a player as for the GM, with the same rules. *(P-33)*
- **B-139** — A sound **starts at once**: the section's sounds are preloaded, a 30-minute file plays by ranges without waiting for the whole file, at its real type; a background and a track from another source come out at a similar level without touching a volume. *(P-33)*

*Doors*

- **B-140** — **Whatever the screen does on sounds, the API and the MCP door do too**, within the right of the token (its level on a universe or a system, AD-155; the lesser of it and the account's right, AD-144): search (the global library included), read, hear, deposit, **replace the file**, import, edit the common part (from a library or from the global one) and the library part, remove from a library, place in sections — a sound the universe does not hold is imported on the way (invariant 9). The categories and values are readable by any token; adding, renaming and removing them, and the purge (a list, then the ids named), need a **token of level « administrateur »**, a level above `lecture` and `ecriture` that gives `ecriture` on everything the account reads plus the instance routes (tags, purge), never an access to a universe the account does not read, and that only an administrator account creates, for an « all universes » token. *(P-36)*

## Journeys

Audience: the GM writes and plays; the system's GMs write the system's library; a player browses and hears what is opened to him; the instance admin keeps the generic tags and purges; an agent or a script (API, MCP) searches, deposits and places sounds. The GM is at his computer, in Chrome, mid-session, and opens an NPC sheet, the map or a rule **without the music stopping**.

- **P-30** — The GM builds and classifies a library (GM, system's GM): deposit, measure, classify, find what is still unheard, work the system's library. Told in [bibliotheque.md](sons/bibliotheque.md).
- **P-31** — The GM imports from the global library (GM): search generic tags, hear, « Importer dans… », correct the shared common part, switch « Privé ». Told in [bibliotheque.md](sons/bibliotheque.md).
- **P-32** — The GM prepares a scene (GM, agent): the « Sons » list of a section, a missing sound, `son:cle:K` in a text. Told in [sections.md](sons/sections.md).
- **P-33** — The GM plays the session (GM): the table, the bar that keeps playing while he navigates. Told in [table.md](sons/table.md).
- **P-34** — A player hears what is opened to him (player): the library he reads, the buttons of the sections he reads, the bar. Told in [table.md](sons/table.md).
- **P-35** — The admin keeps tags and purges (instance admin): tags, purge, the one size limit, the token level « Administrateur ». Told in [administration.md](sons/administration.md).
- **P-36** — An agent or a script deposits and places sounds (token, MCP): the deposit `PUT /sons/:son`, the file replacement, the search, the placement, and for an administrator token the tags and the purge. Told in [bibliotheque.md](sons/bibliotheque.md).

Out of scope: the players' screen (scene images on a second screen); producing a sound inside Kanevas; random variants of an effect (an entry carrying several sounds); sound on the players' devices (a player listening to the library from his own device is supported: E-31 and E-34 at 390 px, no deposit there); online services (Spotify, YouTube); copying the key `son:cle:K` from a section's entry (the key is read on the sound's sheet); a count of sounds on a scene's title. Playing from a phone or tablet is not a target for the GM: the table aims at the GM's computer, in Chrome. The media library is untouched except for the shared size limit (B-135).

## Screens

| Screen | Address | Reached from | Purpose |
|---|---|---|---|
| **E-31 Sound library** | `/univers/:id/sons`, `/systemes/:sid/sons` | sidebar « Sons » (GM and players; on a system, its GM only) | list and search the library (own and system's, marked), hear in one click, « Ajouter un son » (GM) |
| **E-32 Sound** | `/univers/:id/sons/:cle`, `/systemes/:sid/sons/:cle`, `/sons/:cle` | a row of E-31, of E-33, an entry of E-36 | common part, library part, measures, « Utilisé dans », import and removal |
| **E-33 Global sound library** | `/sons` | « Sonothèque » in the home bar and, inside a universe, in the instance block of the universe menu (E-42, line `sonotheque`) (GM only; others get « Page introuvable. ») | search by generic tags, hear, « Importer dans… » |
| **E-34 Player bar** | `Cadre.tsx`, on every page once something plays | any page | what plays, stop each, volumes, « Tout couper » |
| **E-35 Table** | `/univers/:id/fiches/:fid/table` | « Table » button of E-9 (GM outside player mode) | groups of buttons per section, rules of B-137 |
| **E-36 Section sounds** | block of E-9, per section, after the text and the attached files | the sheet | the ordered list of entries, each with its play button |
| **E-37 Generic sound tags** | panel « Tags de sons » of E-5 | administration (instance admin) | categories and values, counts before removal |
| **E-38 Sound purge** | panel « Purge des sons » of E-5 | administration (instance admin) | orphan sounds and unused files, a box each |

The « Sons » line of a universe's menu (E-42) is a line of `frontend/src/menu.ts`; the system's one is an item of its own bar, shown to a GM of the system only. The one file limit « Taille maximale d'un fichier (Mo) » is a field of the panel « Limites » of E-5 (`fichiers_max_mo`). E-9 carries E-36 and the play button of `son:cle:K`.

Roles × screens: the **player** reads E-31 (sounds opened to him), E-32 read-only (common part, his library's part where visible, Notes without their GM blocks), E-34 and E-36; the **GM** has E-31 to E-36 on the libraries he writes, the common part of the system's sounds he reads (never their library part) and E-33 as a GM of any universe or system; the **system's GM** has E-31 and E-32 on the system; the **admin** has E-37, E-38 and the limit, and E-31 to E-36 as the GM or player he is in each universe, nothing more. A GM in player mode sees and plays what a player does. An action a role lacks is absent, never greyed out.

Mockups: `docs/maquettes/e31-table-lecteur.html` (E-34, E-35), `e31-bibliotheque-sons.html` (E-31, E-32), `e15-sons-du-systeme.html` (the system's library), `e36-sons-de-section.html` (E-36), `e37-administration-sons.html` (E-37, E-38). The page wins where a mockup differs. Components and tokens: `docs/charte.md`; colours only through `frontend/src/ui/tokens.css`.

## Data

A library is **a universe or a system's space** (a system's space is a hidden `univers` row, AD-151), so one table of library parts serves the three levels; the global library is not stored, it is a query. One migration set of the sound library holds these tables; only `services/sons.ts` (and `services/sons-admin.ts` for the categories) reads or writes them, a source-scan test fails on any other file.

| Entity | Content |
|---|---|
| `sons` | the **common part**: `id`, `cle` (unique in the instance), `nom`, `type` (`musique`\|`fond`\|`bruitage`), `description` (Markdown), `source`, `auteur`, `licence`, `adresse`, `reference_origine`, `boucle_sans_couture`, `ecoute`, `prive`, `octets_id`, `version` (optimistic check of the common part: a stale edit is refused `son_modifie`, conflit), `depose_le`, `modifie_le` |
| `sons_cles_anciennes` | `cle` (unique), `son_id`, `change_le`: the former keys of a sound, which keep resolving (AD-146); written by `cles.ts` only |
| `sons_octets` | **one row per file on disk**: `id`, `empreinte` (SHA-256, unique), `disque` (name under `<db dir>/attachments/`), `taille`, measures `format`, `duree_ms`, `debit`, `frequence`, `canaux`, `lufs`, `crete_dbtp`, `lra`, `mesure_le` (null while measuring). Written only by the sound services; erased only by the purge |
| `sons_bibliotheques` | the **part per library**: `son_id`, `univers_id` (a universe or a space), `visibilite` (`joueurs`\|`mj`), `notes` (Markdown), `notes_public` (the Notes without their `:::mj` blocks, computed by `contenuPublic`, AD-114, written with `notes` only), `ajoute_le`; unique (`son_id`, `univers_id`). A sound with no row is an **orphan** |
| `sons_tags_locaux` | `son_id`, `univers_id`, `tag` (free text, 1 to 40 characters, unique per library and sound) |
| `sons_categories`, `sons_valeurs` | the generic tags: a category (`nom`, `position`) and its values (`nom`, `position`); seeded with *Genre* and *Émotion* (the starting list is data, kept by the admin, never in code); names 1 to 40 characters, unique case-insensitively in their scope (`sons_categories(nom COLLATE NOCASE)`, `sons_valeurs(categorie_id, nom COLLATE NOCASE)`) |
| `sons_tags` | `son_id`, `valeur_id`: generic tags of the common part |
| `sections_sons` | the sounds of a section, ordered: `section_id`, `position`, `son_id` (nullable), `manquant_nom`, `manquant_description`, `manquant_ou` (when `son_id` is null; `manquant_nom` is written by the purge, which keeps the sound's name), `libelle`, `lecture` (`fond`\|`musique`\|`bruitage`\|null = the sound's type), `gain_db`, `boucle`, `consigne`. Bounds: `gain_db` an integer from −24 to 12 (default 0), `consigne` and `manquant_ou` up to 500 characters, `manquant_nom` and `libelle` up to 120, `manquant_description` up to 1,000; at most 50 entries per section; `CHECK` on `lecture` and on the bounds; an entry has a `son_id` or a `manquant_nom`; unique (`section_id`, `position`) |
| `recherche_sons`, `recherche_sons_notes` | FTS5, candidates only (AD-21): the common part (name, description, author, reference); the Notes per library, indexing `notes_public` for a player's search and `notes` for a GM's (never the GM's text for a player). Kept by triggers |
| `reglages_instance.fichiers_max_mo` | the one size limit of every file (integer 1 to 500, default 75, B-135): sounds, media library, map backgrounds |
| `jetons_api.niveau_tous` | accepts `lecture`, `ecriture`, `administrateur` (B-140) |
| `comptes.admin_vu_le` | the time of the account's last sign-in at which the session groups contained the admin group, else null (AD-sons-admin-1); read only by `estAdministrateurJeton`, never a role (AD-9) |

The purge identifies a line by `son:<id>` (a `sons` row with no `sons_bibliotheques` row) or `octets:<id>` (a `sons_octets` row no `sons` row refers to); nothing is stored for it. Removing a value deletes its `sons_tags` rows; removing a category deletes its values and their `sons_tags` rows. The Dockerfile pins `ffmpeg` (`ffprobe`) for the measures.

## Invariants

The numbering is the one the ADRs cite.

1. **Reading a sound in a universe**: a row of `sons_bibliotheques` for the universe or for its system's space, and for a player `visibilite = 'joueurs'`; the system's row decides in every universe of the system. **A GM of the universe reads every row of its system's space, « GM only » ones included** (the exception to AD-152, for sounds only: E-31 shows them to him, he places them in his scenes); a player never. No role: `introuvable` (AD-sons-1).
2. **Writing the common part**: a GM (outside player mode) of any library holding the sound, a GM of a universe for a sound he reads in its system's space, or any GM for a sound he sees in the global library; players never. **Exception: `prive` is written only by a GM of a library that holds the sound** (B-129, AD-sons-globale-1). This covers **replacing the file** and its measures (the sound keeps name, key, tags and places; « listened » goes back to false; the former `sons_octets` row waits for the purge, AD-sons-2). **Writing the library part**: a GM of that universe or of that system — never a universe's GM for his system's sounds.
3. **Global library**: the account is GM of at least one universe or system; a sound with `prive` shows only to the GMs of the libraries that hold it; an orphan is public or private as it was; no deposit there (AD-sons-globale-1).
4. **A section's entry** is read when the reader reads the section **and** the sound (invariant 1); for a GM of the section's universe, a sound he does not read is a **missing sound under its name**, computed at read (`manquant_nom` after a purge); a player never sees a missing sound nor the name of a sound he cannot read, whatever the reason. A section of a system's space carries only sounds of that system's library (AD-sons-7).
5. **Deleting**: removing a sound from a library deletes its `sons_bibliotheques` and `sons_tags_locaux` rows, nothing else; `supprimerUnivers` does the same for the universe; an orphan is erased only by the purge, which deletes the `sons`, sets `son_id` to null and `manquant_nom` to the name in their `sections_sons` entries (the only write of an entry apart from `poserSonsDeSection` and the deletion below), removes `sons_octets` when nothing refers to it, then the file. Deleting a section, a sheet or a universe deletes its `sections_sons` rows in the same transaction, by a function of `services/sons.ts` that `supprimerFiche`, `supprimerUnivers` and the deletion of a single section call; their bilan does not count them. A key is drawn by `cles.ts` (`tirerCleSon`) at a screen's deposit, never typed; the import carries its own and answers `cle_prise` on a key held by a sound outside the target library; a key is changed only by `changerCleSon` (the old key keeps resolving, AD-146; a key in use cannot be a former key of another sound), from the field « Clé » of E-32 and by `PATCH` of the common part. **Concurrent edit**: the common part carries `version`; a stale one is refused `son_modifie` (conflit, the current common part in the body); the library part has none (last write wins).
6. **Deduplication**: the digest is computed while the file is written (`ecrireFlux`); an existing `sons_octets` row is reused; the reply says `son_existant` (409, with the key) **only** when the identical sound is visible to the account; otherwise a new sound shares the bytes without any word about the other (AD-sons-2).
7. **Measures** are written by the measuring service only, never by a caller; the playback gain is computed from them and the type at each read, never stored (AD-sons-3, AD-sons-mesures-1).
8. **Admin**: the purge's list shows each orphan's name, type, privacy and the size it frees, never its description nor Notes, and changes nothing of what other screens show of a private sound. No history line is kept for sounds. The purge lists orphan sounds **and unused files** and erases only the ids it is given, never « all ». Generic tags and purge are the instance admin's, by session (AD-86) **or by a token of level `administrateur`**, effective right = the lesser of token and account (AD-sons-8); every other token gets 403 `niveau_insuffisant`. Reading the categories and values is open to any account and any `contenu` token (AD-sons-6, AD-sons-admin-1).
9. **Placing a sound**: a sound the universe **holds** — in its own library or in its system's — is placed as it is, by reference, with its visibility (never copied into the universe). A sound neither holds but the GM sees in the global library is imported into that library in the same transaction, « GM only » (AD-sons-7); a sound he does not see and an unknown key are the same `introuvable`.
10. **A system's library, its door and its two refusals**: a system's library is read and written, by its own door (`/api/systemes/:sid/sons…`, by id), by **a GM of the system** only (a `membres` row of the system's space, AD-152; for a token, `jetons_systemes`, AD-155); a member or a player of an attached universe, the admin who is not a GM, and anyone else get `introuvable`, byte for byte as for an unknown id (their way to the system's sounds is their universe's door, invariant 1). One function of `services/sons.ts` takes a space (`{univers: id}` or `{systeme: id}`) and decides the read and the write of both parts for both doors. A GM of a universe who sends the **library part** of a sound of his system (`ouvert_aux_joueurs`, own tags, Notes, import, removal) through the universe's door is refused whole: `refuse`, `detail: 'bibliotheque_systeme'`, nothing written. A section of a system's space refuses a sound that is not of that system's library: `invalide`, `champ: 'son'`, `detail: 'section_systeme'`; a global sound is imported there only by a GM of the system, into the system's library (AD-sons-9).
11. **One search**: `listerSons` in `services/sons.ts` is the one search of the sounds, never a second; FTS5 only yields candidate ids, the other filters run on the rows as read, a player's query uses `notes_public`, chosen by role in the service (AD-sons-classement-1).
12. **One door for the bytes**: a sound's file is read by ranges through `ouvrirSon` (`206`, `416`, `ETag` = the digest), only for a reader of the sound, never by a signed address or a disk path (AD-sons-4).
13. **The player is a module above the router**, not a screen's state; the playing rules are the pure `decider`, the entry's mode first; nothing is kept in browser storage (AD-sons-5, AD-table-2).
14. **The token door and the MCP tools mirror the screens** (everything but playing), within the right of the token; the system is never an MCP parameter; a path of the host is never accepted (AD-sons-8, AD-sons-api-1, AD-sons-mcp-1).

## Decisions

Each decision is stated in the invariants above and in the page of its topic, with what it rejects.

| Decision | Title | ADR | Status |
|---|---|---|---|
| AD-sons-1 | **One sound = common part + part per library, on one row of bytes** | `adr/ad-sons-1-one-sound-common-part-part-per-library.md` | in force |
| AD-sons-2 | **Bytes and digest: one file per SHA-256** | `adr/ad-sons-2-bytes-and-digest.md` | in force |
| AD-sons-3 | **Measures by `ffprobe`/`ffmpeg`, never typed** | `adr/ad-sons-3-measures-by-ffprobe-ffmpeg-never-typed.md` | in force |
| AD-sons-4 | **Reading by ranges, one door** | `adr/ad-sons-4-reading-by-ranges-one-door.md` | in force |
| AD-sons-5 | **The player lives above the pages** | `adr/ad-sons-5-the-player-lives-above-the-pages.md` | in force |
| AD-sons-6 | **Generic tags and purge: the admin's, by session or by a token of level `administrateur`** | `adr/ad-sons-6-generic-tags-and-purge.md` | in force |
| AD-sons-7 | **Sound entries of a section: two guards, a missing sound computed** | `adr/ad-sons-7-sound-entries-of-a-section.md` | in force |
| AD-sons-8 | **The door: API, import and MCP, one service — and everything the screen does** | `adr/ad-sons-8-the-door.md` | in force |
| AD-sons-9 | **The system's library: one service, two doors, a part never crossed** | `adr/ad-sons-9-the-system-s-library.md` | in force |
| AD-sons-admin-1 | **« Administrateur » is proven by a login stamp, the purge by two kinds of named ids** | `adr/ad-sons-admin-1-administrateur-is-proven-by-a-login-stamp.md` | in force |
| AD-sons-api-1 | **The shape of a sound request on the token door** | `adr/ad-sons-api-1-the-shape-of-a-sound-request-on.md` | in force |
| AD-sons-classement-1 | **Classifying and searching: one query, FTS only for candidates, the rest filtered on the rows as read** | `adr/ad-sons-classement-1-classifying-and-searching.md` | in force |
| AD-sons-globale-1 | **The global library is a query, its door a guard on the reader** | `adr/ad-sons-globale-1-the-global-library-is-a-query-its.md` | in force |
| AD-sons-mcp-1 | **The sound tools: one file, tool by tool, the door's parameters** | `adr/ad-sons-mcp-1-the-sound-tools.md` | in force |
| AD-sons-mesures-1 | **The measure's mechanics and the gain's formula** | `adr/ad-sons-mesures-1-the-measure-s-mechanics-and-the-gain.md` | in force |
| AD-table-1 | **The table reads once, as the GM, through the sections' door** | `adr/ad-table-1-the-table-reads-once-as-the-gm.md` | in force |
| AD-table-2 | **The rules of B-137 are one pure function, the entry's mode first** | `adr/ad-table-2-the-rules-of-b-137-are-one.md` | in force |
