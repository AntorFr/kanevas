# Kanevas — audience, needs, journeys

> Product documentation. On `epic/kanevas`, the scoping target; on `main`, exactly what has
> been built. Stable identifiers: `B-n` (needs), `P-n` (journeys), `E-n` (screens,
> `docs/ecrans.md`), `AD-n` (decisions, `ARCHITECTURE.md`).
>
> **Built so far** (`kanevas-premiere-fiche`, systems, `kanevas-suivi`, `kanevas-fichiers`, `kanevas-relier-chercher`, `kanevas-recours-admin`): all of P-1, all of P-2 (step 3: the admin repairs membership, E-5),
> P-3 steps 1 to 4, all of P-4, P-5 step 1 (sheets and sections), P-6 steps 1-2 (search within a type), P-7 step 1 and the writing part of
> step 2, all of P-8 (B-13, B-14: E-14 then E-15), P-14 steps 2-3 and P-10 step 8 (`kanevas-import-tenir`: rename, delete a sheet, delete a universe). All of P-10 with `kanevas-import-reprise` (campaigns, scenarios, dated session reports and relations through the import API; sample replayed without duplicates by the test client, B-47 to B-50). All of P-16 with `kanevas-import-mediatheque` (the universe media library, E-19; add a file from a sheet, « Fichier » in the editor and « Joindre un fichier »: B-24, B-25, B-44, B-53 to B-56), hence P-3 step 4 and P-7 step 2 through this path. Also built: maps and graphs (E-10, E-11), sheet illustrations, systems outside universes (E-16), the assistant (E-12) and world updates from a session report (`kanevas-monde`): built screens are listed in `docs/ecrans.md`, which is authoritative for deciding which step of which journey exists. The rest of this document is the target.
>
> **Epic `kanevas-import`** (scoping proposed on 2026-10-11, on `epic/kanevas-import`): open
> Kanevas to an existing collection — first Monsieur's Kanka collection (501 sheets), pushed by a script
> running on his Mac — and provide what it needs to live there: Markdown, `[[…]]` links, GM blocks
> within text, sheet tree, incoming links, search across all types, aliases and labels, more sheet
> types chosen per system and universe, deletion, API token, subtype, media library. B-32 to B-56,
> P-10 to P-16, E-17 to E-19, AD-95 to AD-111. Monsieur resolved the scoping's `[TO DECIDE]` items on 2026-10-11; anything still open is marked `[TO DECIDE]` in place.

Kanevas is for **preparing** tabletop roleplaying sessions and **keeping their memory** between
sessions: universe lore shared between the GM and players with fine-grained section permissions,
campaigns, session reports, maps, and an assistant working with the same permissions as the
person talking to it. The table remains physical: Kanevas is not a live play tool.

## Audience

| Role | Who, when, where | Device |
|---|---|---|
| **GM** | prepares sessions in the evening or on Sundays at a desk; updates the world after a game. Several GMs can manage the same universe, all equal. | computer, mouse and keyboard |
| **Player** | rereads what they know between sessions, often on the bus or couch; writes a session report the next day; maintains their character's story. | phone for reading, computer for writing |
| **Instance admin** | last resort when a universe has no reachable GM; corrects membership without reading content. | computer |
| **Agent** | a GM's or player's assistant: never a role of its own, always the permissions of the person talking to it. | — |
| **Import script** | a program running **outside Kanevas** (the first: on Monsieur's Mac, reading his Kanka export) and pushing through the import API; never a role of its own: it uses a GM's API token, hence that GM's permissions in a single universe. Kanevas does not know Kanka: the script translates. | Monsieur's Mac, over the network |

Roles apply **per universe**: the same account can be a GM in one universe and a Player in another.
Without a membership row, an account sees nothing of the universe, not even its existence.

## Needs

Format from the `exigences` skill; each need cites the journeys that fulfill it.

### Accounts, universes, members
- **B-1** — When a person signs in for the first time (Authelia), Kanevas creates an account
  with access to no universe. *(P-1)*
- **B-2** — When an account creates a universe from the home page (E-2), it becomes its GM. *(P-1)*
- **B-3** — When a GM adds an account to their universe from the members page (E-4), as GM or
  Player, by typing its exact identifier, that account sees the universe; the GM changes or removes
  the role there too. An account can only be added if it has signed in at least once; no list
  of instance accounts is shown. *(P-2)*
- **B-4** — If an account loses its last role in a universe, Kanevas responds as though
  the universe did not exist. *(P-2)*
- **B-5** — As long as a universe has a GM, it keeps at least one: removing the last is refused.
  *(P-2)*
- **B-6** — The instance admin sees every universe's name and members and manages them
  from administration (E-5), without ever reading content; to read it, the admin adds themselves, visibly. *(P-2)*

### Lore and visibility
- **B-7** — A GM creates typed sheets — character (PC or NPC), place, faction, item,
  event, quest, and since `kanevas-import`, creature, ship, race, knowledge, story, rule, note
  (the product's list, B-42), among the types enabled for their universe — from a type's list (E-8). *(P-3, P-4, P-13)*
- **B-8** — A sheet consists of sections that the GM adds, reorders and removes on the sheet
  (E-9); for each, the GM chooses whether
  players may read or write it, and which player is its author with their own permissions. The GM
  reads and writes everything. *(P-3, P-7)*
- **B-9** — When an account opens a sheet, it only sees sections it may read, without
  titles or traces of others; a sheet with nothing readable does not exist for it. *(P-6)*
- **B-10** — *(`kanevas-fiches-liees`: the relation carries a nature from the product's list and a free qualifier, B-63; « typée en texte libre » reads « qualifiée en texte libre »)* A GM connects one sheet to another with a relation whose type is free text, carried by
  a section: it has that section's visibility, and an unreadable target is not named.
  *(P-3, P-9)*
- **B-11** — When an account searches a type's list (E-8), Kanevas only returns sheets
  it may read, including titles. *(P-6)*
- **B-12** — A GM switches their reading to Player mode on a sheet or map to see what
  a player at their table who authors no section would see. *(P-3)*
- **B-30** — A GM sets, replaces or removes a sheet's **illustration** (a PNG, JPEG,
  GIF or WebP image only, from its header, E-9); anyone who sees the sheet sees it at the top
  and as a thumbnail in the type's list (E-8), where a sheet without an illustration has a
  drawn fallback thumbnail; a Player cannot set it, and anyone who cannot see the sheet gets
  nothing from it (its address responds like an unknown address). *(P-3, P-6)*

### Write, link, organize (`kanevas-import`)
- **B-32** — *(`kanevas-scenarios`: « un scénario » reads « a section of an adventure's sheet », E-7 being retired)* The content of a section, scenario and system entry is **Markdown**:
  when an account saves it (E-9, E-7, E-15), Kanevas displays it formatted — headings, bold,
  italics, lists, quotes, tables, links, section images — and never interprets HTML written in
  the text, which is displayed as is; the editor has a **preview**. *(P-12, P-14)*
- **B-33** — *(`kanevas-scenarios`: the same in an adventure's sections)* When an account writing a section types `[[`, E-9 suggests sheets it may
  read and inserts a **link** to the chosen one; when reading, a link to a sheet the reader
  sees opens that sheet; a link to a sheet they cannot see appears like surrounding
  text, without underlining or any trace; a link whose target does not exist (deleted, never
  imported) appears as text for a player and marked « lien cassé » for a GM. In a scenario,
  a link targets a sheet in its campaign's universe under the same permissions; in a game
  system entry, shared across universes, `[[…]]` remains text. *(P-12, P-14)*
- **B-34** — A GM places a **GM block** in a section (E-9, « Bloc MJ » in the editor, or
  the import); unless the reader is a GM outside Player mode, Kanevas delivers none of it:
  on the sheet, through the assistant, through search (a word found only in a GM block does not
  find the sheet), through incoming links (a link written in a GM block does not count), or
  through the images it contains. A section containing a GM block may only be written by a GM. A
  file **added from a GM block** enters the media library as « Réservé au MJ » (B-55). *(P-12, P-14;
  Monsieur's decision of 2026-10-11)*
- **B-35** — A GM places a sheet **under another** in the same universe (E-9, « Déplacer sous… », or
  the import); the sheet then shows its ancestors in the breadcrumb and its **children** in a block;
  a type's list (E-8) can also be read **as a tree**. A reader only sees sheets they may
  read: unreadable ancestors are skipped, unreadable children absent, without a count. *(P-12, P-14)*
- **B-36** — When an account opens a sheet (E-9), it sees sheets that **mention** it — through
  a link in a section it reads (outside GM blocks unless it is a GM) or a relation it reads —,
  and nothing from sheets it cannot read. *(P-12)*
- **B-37** — When an account uses **search** (E-17), Kanevas searches all
  types at once, in titles, **aliases** and readable sections, filters by type and
  **label**, and only returns sheets the account may read (B-11, B-34). *(P-12)*
- **B-38** — A GM gives a sheet **aliases** (other names) and **labels** (E-9); anyone
  who sees the sheet sees them, like its title; tapping a label opens search filtered by it
  (E-17). An alias or label is never secret. *(P-12, P-14)*
- **B-39** — A GM changes a sheet's **title**, **type** and **parent** after creation,
  from its header (E-9). A session report's type cannot change, and a sheet cannot become a
  session report. *(P-14)*
- **B-40** — *(`kanevas-synchro`: a deletion now leaves a history line, 90 days, and its content stays readable 30 days, B-102, B-103 — decision of Monsieur, 2026-11-01)* A GM **deletes a sheet** from its header (E-9), after a confirmation naming what
  goes with it (sections and their file references, relations targeting it, placements on
  maps; files themselves remain in the media library); its
  children move up under its parent; links targeting it become broken links (B-33).
  *(P-14)* A deleted imported sheet **returns** on the next replay if the script still sends it:
  to prevent its return, delete it from the export. No trace of deletion is
  kept (Monsieur's decision of 2026-10-11).
- **B-41** — A GM **deletes a universe** from its settings (E-14), typing its name to
  confirm; all its content and tokens go, its members lose access, and its address
  responds like an unknown address. An attached game system remains. *(P-10)*
- **B-42** — **Sheet types** are a fixed product list, extended by a Kanevas release,
  never created by a user. A GM of an attached universe **enables or disables** each
  type for the system (E-15); a GM **overrides** a type to enabled or disabled for their universe, or
  lets it **follow the system** (E-14); a universe without a system follows the product default (all
  enabled). A disabled type leaves the sidebar, creation (E-8) and
  search filters (E-17); its sheets remain reachable through links, search or the tree. The
  session report type is not configurable. *(P-13)*
- **B-52** — A GM gives a sheet a free-text **subtype**, specific to its type (« Savoir · Ressource »,
  « Lieu · Planète », « Vaisseau · Frégate »), at creation (E-8) or from its header (E-9), by typing it;
  E-9 suggests subtypes already used for that type in the universe. Anyone who sees the sheet sees
  its subtype on its card (E-8), in its header (E-9) and in search (E-17), which finds it;
  a type's list (E-8) **filters by subtype** among those of sheets the reader sees. Labels
  remain cross-cutting (B-38). *(P-12, P-14; Monsieur's decision of 2026-10-11)*
- **B-43** — Any Markdown text — section content (and a session report's text), a
  scenario, a system entry — holds up to **100,000 characters** (instead of 20,000);
  beyond that, writing is refused as today (AD-91, AD-106). *(P-10, P-14)*
- **B-44** — Every file on a sheet — its illustration (an image), a section attachment
  (image or document), an image or file link in text — is a file in the universe's
  **media library** (B-53), **referenced**, never copied. When an account reads a section
  showing one, it sees it if both the section (and, within a GM block, the block) **and** the file
  are accessible; if the section is accessible but the file is not, « Image réservée au MJ. » (or « Fichier
  réservé au MJ. » for a document) takes its place; a file within a GM block disappears with the block.
  The illustration follows the same double guard (sheet and image). *(P-12, P-16; Monsieur's decisions
  of 2026-10-11)*
- **B-taille-1** — *(`kanevas-taille-images`)* When a GM, or a player who may write a section, has an image in its text
  (`![…](fichier:N)`, E-9), they can set its **size** (small, medium, large) and its **placement**
  (left or right with the text wrapping it, or centred without wrapping) from the editor's « Image » button;
  in reading, the image shows at that size and placement, on desktop and on a phone where it stays a
  readable centred block; an image with no setting shows as before. The setting is the image's Markdown
  title (`"moyen-droite"`), so the import and the export carry it as text. *(P-12)*

### Import and API access (`kanevas-import`)
- **B-45** — *(`kanevas-synchro`: tokens belong to an account, every member creates them on E-23, they reach the universes chosen, B-94)* A GM creates an **API token** for their universe from « Accès par API » (E-18): a name,
  a lifetime (30 days by default, one year at most); Kanevas shows it **once only**; the token acts
  with that GM's permissions in that universe only, and only on the import API. *(P-11, P-10)*
- **B-46** — *(`kanevas-synchro`: a token is seen and revoked by its owner on E-23, B-94, and by the instance admin on E-5, B-95; a GM no longer sees nor revokes the tokens that reach his universe, and E-18 keeps the batches only; a revoked or expired token is still a 401; a lost role no longer refuses the token, it lowers it to the account's current rights there, AD-144)* A GM sees their universe's tokens (name, created by, last use, expiry) and
  **revokes** one from E-18; if the token is revoked, expired, or its GM has lost that role, then
  every request presenting it is refused (401) and nothing is written. *(P-11)*
- **B-47** — *(`kanevas-synchro`: a replay writes every field it carries, B-111; « nothing changes if nothing changed » holds)* *(`kanevas-scenarios`: adventures go through this same route, B-61)* When a script pushes a sheet through the import API with an **origin key**, Kanevas
  creates it if the key is unknown in the universe, updates it if known, and changes nothing if
  nothing has changed — sheet, sections, relations, aliases, labels, parent, attachments, illustration,
  campaigns and scenarios; replaying the same import creates no duplicates. *(P-10)*
- **B-48** — *(`kanevas-synchro`: **retired** — Kanevas no longer keeps what an import wrote; an import write may carry the fingerprint it read and is refused if it is no longer current, B-110, AD-138)* *(`kanevas-scenarios`: the `statut` of an adventure is protected like its sub-type and its parent)* If anything an import wrote has since been **modified in Kanevas** (by a human or their
  assistant) — a sheet's title, type, subtype, parent, aliases, labels; a section's title,
  content, audience, attachments; a sheet's illustration; a campaign's name and
  status; a scenario's title and content; a media library file's name and **visibility** —,
  then a new import does not overwrite what was modified,
  writes the rest, and the batch report names each field left untouched. *(P-10, P-14)*
- **B-49** — *(`kanevas-scenarios`: the lot counts adventures among the sheets — no « campagnes » nor « scénarios » counters any more, AD-125)* A GM sees their universe's **import batches** on E-18: when, through which token, how many
  objects were created, updated, unchanged, refused, **by kind** (sheets, files, campaigns,
  scenarios, relations), how many links and references remain pending, and each refusal's
  origin key and reason. *(P-10)*
- **B-50** — An imported sheet keeps its **origin key** (visible only to the GM, E-9) and may carry its
  **original creation date**, which orders session reports (E-13) like a Kanevas date.
  *(P-10, P-12)*

### Media library (`kanevas-import`, Monsieur's decisions of 2026-10-11)
- **B-53** — Each universe has a **media library** (E-19) holding **all** its files, images
  (PNG, JPEG, GIF, WebP) and documents (PDF and any other file), each with its **visibility** —
  « Visible des joueurs » (the default) or « Réservée au MJ ». A GM adds files, changes their
  names and visibility, deletes them; any member sees accessible files there (a
  player: player-visible ones), filtered into **« Images »** or **« Documents »** (a document shows as
  its type icon, name and size), and for each the sheets **they read** that use it.
  *(P-16, P-10)*
- **B-54** — When a GM deletes a file in use (E-19), Kanevas asks for confirmation listing the
  sheets using it; afterward those sheets no longer show it (« Fichier supprimé de la
  médiathèque. » for a GM, nothing for a player). When a GM makes a file GM-only while it is used in a
  player-readable section (E-19, or the attachment menu on E-9), Kanevas likewise warns them,
  listing those sections. *(P-16)*
- **B-55** — An account writing a section puts a file there through **two paths**, on E-9 (when editing,
  from the toolbar, or through « Joindre un fichier » in the « Pièces jointes » block):
  (1) **add a file** from their device — in one action, the file enters the
  media library **and** integrates into the sheet: image in text, section attachment, or
  illustration (GM); its visibility **follows where it is added**: in a GM block, or in a section
  not readable by all players, « Réservé au MJ »; elsewhere, « Visible des joueurs »; (2)
  **choose from the media library** a file they see, through the picker — its visibility does not
  change. Whoever added a file **always sees it**, in the library and on the sheet. If the
  inserted file is GM-only while the section (or the sheet, for an
  illustration) is player-readable, the editor warns: « Ce fichier est réservé au MJ : les joueurs
  qui lisent cette section ne le verront pas. » *(P-16, P-3, P-7; Monsieur's decision of 2026-10-11: the « Visible
  des joueurs » default now only applies to direct additions to the media library and to imports)*
- **B-56** — The import API pushes files into the media library, images and documents, with an origin
  key and explicit permissions (« Visible des joueurs » by default), then sheets
  reference them; exported files unused by any sheet enter it too. The script **must**
  send « Réservée au MJ » for a file that the source only uses in GM content. *(P-10;
  Monsieur's decision of 2026-10-11)*
- **B-57** — *(kanevas-fiche-mj-seul)* A GM sees at a glance, in GM mode, which sheets the players
  cannot see: a sheet none of whose sections is readable by players (or with no section at all)
  carries the amber « MJ seul » badge on its card (E-8), on its tree line and in its header (E-9),
  like a GM-only file in the media library; and the GM filters the list by visibility (« Toutes »,
  « Visibles des joueurs », « Réservées au MJ »). Nothing is stored: the state is read from the
  sections, and opening one section to the players removes the badge. A player, and the GM in
  player mode, see neither badge nor filter. *(P-3 step 4 ; decision of Monsieur, 2026-10-25)*

### Assistant: its token set from administration (`kanevas-import`)
- **B-51** — When the instance admin
  opens « Jeton de l'assistant » in administration (E-5), they start the Claude subscription
  connection (`claude setup-token`), open the address Kanevas shows, paste the returned code, and
  the assistant becomes available without redeployment; the screen says whether a token is set and since
  when, never its value. *(P-15)* — **Included, as the last independent slice** (Monsieur's decision of 2026-10-11).
  The code exists in Antre-du-maitre (a window and three routes; the
  `claude` binary is bundled by the Agent SDK, already a Kanevas dependency; `script` for the
  pseudo-terminal), E-5 exists, and currently setting or renewing the token goes through OpenBao and a
  restart. This slice has no link to import: it runs independently, last.

### Kanevas as the main source (`kanevas-synchro`, 2026-11-01)
*Kanevas is the source of truth. The tools around it — an import script, an agent working with
Monsieur — remember what they sent; Kanevas tells them that something moved, lets them write one
thing at a time, and keeps the trace of who changed what (decisions of Monsieur, 2026-11-01).*
- **B-105** — A script reads, with an import token, the **list of the universe's sheets**: for each,
  its id, its key (B-99), whether it was **born in Kanevas** or created by an import, its type, its title, its
  **fingerprint** and its **header fingerprint** (the header fields alone), and its **date of last
  change**; the script may ask only the sheets changed since a date (`depuis`), a date that moves on
  every write to what the read returns (B-93); a thousand at a time, in a stable order. *(P-22)*
- **B-106** — A script reads **one sheet** by its origin key or its id: its header fields (the typed ones and the fields its type carries in its
  charge — an adventure's status, the mark « disparu » —, PJ, origin creation date), its
  sections (key, title, Markdown content, audience, keys of the joined files, managed
  by a tool or not, fingerprint), the relations of its sections (id, section, target, nature,
  qualifier, fingerprint), the sheet's fingerprint and its header fingerprint. The content is given in import form: a link or
  a file whose target has an origin key is written with that key (`[[cle:…|…]]`,
  `fichier:cle:…`). A fingerprint changes when, and only when, something the read returns
  changes; a waiting link that resolves does not change it. *(P-22)*
- **B-90** — A script reads, with the same token, the **media library's files** (id, origin key or
  none, name, visibility, size, SHA-256, fingerprint) and the **universe's maps** (id, origin key or
  none, title, form, visible, attached sheet, text, background SHA-256, fingerprint), a thousand at a
  time. *(P-22)*
- **B-91** — A replay of a file writes only the fields it sends: a file's visibility is set to
  `joueurs` by default **at its creation only**; a replay without `visibilite` leaves the one Kanevas
  holds, so a file reserved to the GM in Kanevas never reopens by omission. *(P-22)*
- **B-92** — A script **exports a whole universe in one call**: one line per sheet in the form of
  B-106, one per file and per map in the form of B-90, as they are at one instant; a file's bytes
  are downloaded apart, one by one, with the same token. The export opens with a header line and ends with a
  closing line carrying the number of lines, so a cut stream is recognised; `?depuis` keeps the sheets changed
  since a date (files and maps are always all listed); `?empreintes=1` returns the fingerprint list alone;
  a sheet deleted in Kanevas is found by comparing ids with the list. *(P-24)*
- **B-93** — The **date of last change** of a sheet moves on every write to anything its read
  returns (header, sections, relations, aliases, labels, parent, illustration), whoever writes;
  a false alarm is allowed (a waiting link that resolves), a missed change is not. *(P-22, P-24)*
- **B-107** — A script changes **only the header fields it sends** of a sheet (title, type,
  sub-type, PJ, parent, aliases, labels, illustration, origin creation date, and the charge fields
  of its type: an adventure's status, « disparu »); the others stay. *(P-22)*
- **B-108** — A script **creates, rewrites or deletes one section** of a sheet, named by its
  origin key, without sending the rest of the sheet. Deleting it removes its relations and its file
  joins; the files stay in the media library. A section born in Kanevas (no origin key) and a section
  managed by a tool are never written by the import: refused, with their code. *(P-22)* *(`kanevas-synchro`, extension: every section has a key, B-104 — only a tool-managed section stays refused.)*
- **B-109** — A script **adds, modifies (nature, qualifier) or removes one relation**, the existing
  one named by the id the read gave. *(P-22)*
- **B-110** — Every import write may carry the **fingerprint the script read**. If it is no longer
  the current one, the write is refused (412) and nothing is written; the batch counts it as refused
  with its key and the reason « modifiée depuis la lecture ». A write without a fingerprint applies.
  Adding a relation takes none (an identical one is « inchangée »); a creation may require that the
  key is new (`If-None-Match: *`), so a script never overwrites by mistake a sheet born in Kanevas
  that took the same key.
  *(P-22)*
- **B-111** — Nothing is removed by omission (AD-104 holds): a full `PUT` of a sheet writes what it
  carries and leaves what it does not name; removing is a targeted gesture (B-108, B-109, `DELETE`
  of a sheet). *(P-22)*
- **B-112** — A script imports an **illustrated map** by origin key: title, visible to the players or
  not, background image, the sheet it belongs to (a key), a short text in Markdown with GM blocks.
  An unknown sheet key is refused with its field (`fiche`), counted, and nothing is written;
  `fiche` absent leaves the attachment, `null` detaches. The background travels with the map, not
  taken from the media library; a new map may come without one (a neutral 16/10 frame, as on E-11, AD-70;
  its background SHA-256 is null); on an existing map, `fond` absent leaves the background, so a script
  that reads the background's SHA-256 (B-90) sends it only when it changed. Replaying it creates no duplicate; it counts in the batch; it accepts the fingerprint like any
  write. Its tokens are not imported. *(P-22)*
- **B-88** — A GM **attaches a map to a sheet** (a place, a ship, an adventure…), changes that sheet
  or detaches it, and writes, rewrites or empties its **text** on E-11; the sheet shows, on E-9, the maps attached to it that the reader may read; a
  player reads the text without its GM blocks. *(P-23)*
- **B-94** — Every member (GM or player) manages **their own API tokens** on « Mes jetons d'API »
  (E-23): a name, a lifetime (7, 30, 90 or 365 days), and the universes it reaches — either a list,
  each in « lecture » or « lecture + écriture », or « tous mes univers » at one level, which also
  covers every universe the account joins later. The token is shown once; its accesses can be
  changed afterwards; it can be revoked. A token never exceeds its account's rights: a player's token
  in « lecture + écriture » writes only where that player may write. A token restricted to tools
  (`kanevas-outils`, B-65) keeps that restriction, set on E-23: it writes those tools' data and no
  content, whatever its level. *(P-25)*
- **B-jeton-1** *(kanevas-jeton-unique)* — A token's permissions **add up**: when creating it, its owner chooses « Contenu » and/or any offerable tools (at least one), so that **one key** can import the galaxy and write sheets, or several keys split the work — his choice. The accesses (universes, level) are shared by all its permissions and the account's role decides at each use, as before; permissions can be changed afterwards in « Modifier les accès » (B-jeton-2) without changing the value; tokens created before keep their value, scope and behaviour. *(P-jeton-unique-1, E-23, E-5)*
- **B-jeton-2** *(kanevas-jeton-permissions)* — The owner of an active token (or the instance admin, as for the accesses) can change its permissions — « Contenu » and the offerable tools — after its creation, in « Modifier les accès », with the same rule as at creation (at least one permission; a tool only if offerable). The value, name and expiry never change: a script keeps its key when its need grows (the galaxy tool added to a content token) or shrinks (« Contenu » removed: 401 `jeton_invalide` on the content routes and `/mcp` from the next request). *(P-25, E-23, E-5)*
- **B-jeton-admin-1** *(kanevas-jeton-administrateur-main, decision of Monsieur, 2026-12-13)* — The **instance admin** can create, on E-23,
  a « Tous mes univers » token of level **« Administrateur »**: it writes as « Lecture + écriture » wherever his account reads, and it
  alone opens the instance administration routes of the API (`/api/v1/instance/…`, AD-jeton-admin-1), so that a script or an agent can
  administer the instance without a browser. No other account is offered the level; once the account stops being the admin, the token
  says « inactif » and falls back to « Lecture + écriture ». *(P-25, E-23, E-5)*
- **B-95** — The **instance admin** sees every token of the instance on E-5 (name, owner, accesses,
  last use), **revokes** any of them and **changes its accesses**; the owner sees on E-23 « Modifié par
  l'admin » or « Révoqué par l'admin ». « Tous mes univers » takes **exceptions** — a universe at another
  level, or at « — » —, so the admin cuts one universe without cutting the others nor the ones to come;
  the owner may change the accesses again, and an admin who wants a token gone revokes it. A GM has no gesture on the tokens that reach his universe: a token is its owner's (decision
  of Monsieur, 2026-11-01). *(P-25)*
- **B-96** — Everything a token writes is **attributed to its account**, naming the token. *(P-26)*
- **B-97** — An agent reaches Kanevas through an **MCP server** (`/mcp`) with an API token: it lists
  the universes of the token, searches, reads a sheet or a section, lists the sheets that mention one,
  reads the history (B-102) where its account is GM, and — with « lecture + écriture » — creates a sheet and writes
  through the targeted writes of B-107 to B-109, each with its precondition (B-110), directly. The tools are the assistant's (one catalogue); image generation
  is not offered. *(P-24)*
- **B-98** — A **text search returns passages**: for each match, the sheet, the section and an
  excerpt around the words (« …les troupes de **Sevrak** franchissent le col… »), paginated; a reader
  never matches a word that sits only in a GM block he cannot read. *(P-24)*
- **B-99** — Every sheet has a **readable key** `type:name`, unique in the universe: an imported
  sheet keeps its origin key; a sheet born in Kanevas receives one at creation from its type and
  title (« Ormévane », a place → `lieu:ormevane`; taken → `lieu:ormevane-2`). Renaming the sheet or
  changing its type does not change it. The GM sees it on E-9 and changes it, warned that what cites
  it will no longer find it; a former key keeps leading to the sheet — an import or a read by a former key reaches the
  same sheet, never a duplicate. A key is `<type>:<name>` for a sheet born in Kanevas (lowercase
  letters, digits, dashes); an imported key keeps the import's form (1–200 characters). A key holds **at least one letter** —
  one made of digits alone would be read as an id: the import refuses it (`invalide`, field `cle`).
  The key the GM types on E-9 is lowercase letters, digits, `-`, `_` and at most one `:`, 2–200
  characters, with a letter (`compte_rendu:seance-3` is one). An imported key made of digits alone
  before this epic is renamed `cle-<digits>` once, and its script must send the new one. *(P-24, P-26)*
- **B-104** — Every **section** has a key too, unique in its sheet: an imported one keeps its origin
  key; one born in Kanevas receives one at creation from its title (« Histoire » → `histoire`), stable
  across renames. The import and the MCP address any section by it — a section born in Kanevas is no
  longer out of their reach (B-108 amended); a section managed by a tool stays refused. *(P-24)*
- **B-100** — Every universe has a **readable identifier** (`eneria`), unique on the instance, set at
  creation from its name and changed by its GM on E-14 (lowercase letters, digits, dashes, 2–40, at
  least one letter, so it is never mistaken for an id; a name without a letter gives `univers-<id>`);
  a former one keeps leading to it. *(P-24, P-26)*
- **B-101** — Addresses use them: a sheet is `/univers/eneria/lieu/nyx` (its key's two parts; a key
  without that form, or whose first part is not a sheet type of the product, is
  `/univers/eneria/fiche/<key>`, so no key ever takes a page's address), the
  API and the MCP accept the key; a numeric address or id is still accepted and leads to the same
  sheet. *(P-24)*
- **B-102** — Kanevas keeps the **history of every write to a sheet** — header field, section created,
  rewritten or deleted, relation added, modified or removed, the sheet created or deleted: the date,
  what changed, the fingerprint after, the account, the token or « assistant » or « import » (with its
  batch). This line is kept **90 days**; the **previous value** (a text included) **30 days**. A GM
  reads it on the sheet (E-9, « Historique ») and for the whole universe (E-24), filtered by
  contributor (an account, or one of its tokens), by sheet or by action; a token reads it through the API and the MCP; a player does not.
  *(P-26)*
- **B-103** — Within 30 days, a GM **restores** a previous value of a section or a header field from
  the history; restoring is a write, and is itself in the history. It covers a section and the header (title, type,
  sub-type, parent, and the aliases and labels as a whole); a line « section créée » has no previous
  value and no button. It writes over the value the GM sees next to it:
  if the section or the field changed since he opened the line — rewritten, or deleted —, it is refused and he reloads — never
  over a write he has not seen. A deleted section comes back under its key, at the end of the sheet,
  unless a section took that key since (refused). A relation's previous value is shown, not
  restored. A deleted sheet stays **readable**
  in the history 30 days (its sections as they were), and is not restored by a gesture. *(P-26)*
- **B-89** — The **largest map background** is an instance setting the admin changes on E-5
  (75 MB by default); it holds for a background set on E-11 and for one sent by the import. *(P-23)*

### Game system
- **B-13** — A GM attaches their universe to a shared game system, or creates one, from
  universe settings (E-14). *(P-8)*
- **B-14** — GMs of universes sharing a system enrich its common reference material (rules,
  creatures, items) from the system page (E-15); members of those universes read it,
  others do not see it. *(P-8)*
- **B-31** — An account finds, **outside any universe**, the game systems attached to its
  universes (E-16), each with those of its universes using it and never others, and opens a
  system page (E-15) at its own address, without going through a universe; it reads it if it is
  a member of an attached universe, edits it if it is a GM of one, and the address of a system
  it cannot see responds like an unknown address. *(P-8)*

### Campaigns, scenarios, preparation

> *Amended by `kanevas-scenarios` (decision of Monsieur, 2026-10-25): campaigns and scenarios
> become sheets of the « Aventure » type. B-58 to B-62 replace B-15, B-16 and B-17 and amend
> B-18 and B-19; E-6 Campagne and E-7 Scénario are retired. The reason: a scenario kept apart
> received no incoming link, no image, no relation and no tree — the import of a real campaign
> (ten documents cited by thirty sheets, fourteen table handouts) showed what that cost.*

- **B-15** — *(replaced by B-58 and B-59)* A GM creates a universe's campaigns and changes their status — in preparation,
  active, completed — from the campaign list and page (E-6). *(P-3)*
- **B-16** — *(replaced by B-58; a scenario's sections are born closed to the players, and the GM may open one — a handout — which B-16 forbade)* A GM creates a campaign's scenarios from its page (E-6) and writes them (E-7); players
  never see them.
  *(P-3)*
- **B-17** — *(replaced by B-60, same five categories)* A GM maintains a campaign's preparation list on its page (E-6): tasks in
  five categories (monsters, NPCs, maps, sequences, other) to check off; a checked task
  leaves the active list without disappearing. Players see none of it. *(P-3)*
- **B-18** — A player sees the universe's campaign list, names and statuses. *(P-4, P-6)*
  *Amended (`kanevas-scenarios`, decision of Monsieur, 2026-10-25)*: **the GM decides which
  adventures the players see**, campaign or scenario alike: a player sees, in the « Aventures »
  list (E-8) and in the « Campagnes en cours » block of E-3, the adventures one section of which
  the GM opened to the players — typically « Présentation » when the campaign starts; nothing is
  open at creation, a campaign in preparation stays the GM's — with their status (B-59).
- **B-58** — *(kanevas-scenarios)* An **adventure** — a campaign, a scenario, a one-shot — is a
  sheet of the « Aventure » type: sections with their audience, links from and to any sheet,
  relations, files and illustration, search, and the tree. The sub-type is free (B-52); the
  product proposes « Campagne » and « Scénario »; a scenario belongs to its campaign by the tree
  (its parent), a one-shot stands at the root. The GM creates an adventure from the type's list
  (E-8, where the tree is the default view) and reads and writes it in E-9, like any sheet;
  deleting, renaming, changing the type follow the sheets' rules (B-… of `kanevas-import-tenir`).
  *(P-3)*
- **B-59** — *(kanevas-scenarios)* Every adventure carries a **play status**: « En préparation »
  (at birth), « Prête », « En cours », « Terminée ». The GM changes it in place from the header
  of E-9 and from the menu of its card or of its tree line in E-8; a change touches no other adventure. The status shows as
  a badge on the card, on the tree line, in the header and in the results of E-17; every reader filters
  the list by status; a player sees the status of the adventures he sees. *(P-3, P-4, P-6)*
- **B-60** — *(kanevas-scenarios)* The **preparation** list (five categories, cocher/décocher,
  GM only, as B-17 said) and the **comptes-rendus** of an adventure live on its sheet (E-9) as
  blocks of the sheet, above its sections; « Nouveau compte-rendu » stands in that block, for any
  member, and the CR names that adventure (B-19). The blocks of E-3 read the adventures
  « En cours »: « Campagnes en cours » (sub-type Campagne), « Derniers comptes-rendus »
  (unchanged), « Préparation » (the open tasks of the adventures en cours, GM). *(P-3, P-4)*
- **B-61** — *(kanevas-scenarios)* The **import API** pushes an adventure through the sheets
  route (`type: aventure`, `sousType`, `parent` by origin key, sections; `statut` too, built by `kanevas-scenarios-import-assistant`); a reimport
  never overwrites a status, a sub-type or a parent changed in Kanevas (B-48 extended; *`kanevas-synchro`: B-48 retired, B-110*); a
  compte-rendu names its adventure by its origin key as before. The former campaign and scenario
  routes of the import disappear. *(P-10)*
- **B-62** — *(kanevas-scenarios)* The GM's **assistant** creates a sheet of any activated type
  — title, sub-type, parent — and so an adventure; « créer une campagne » and « créer un
  scénario » become that one gesture. *(P-3)*

### Session reports and world updates
- **B-19** — When a member writes a session report from a campaign page (E-6), the report is
  readable by the whole table and editable by its author; the GM reads and writes every report. Several
  reports can coexist for the same session. *(P-4)* *Amended (`kanevas-scenarios`)*: « depuis la page
  d'une campagne (E-6) » reads « from the sheet of an adventure (E-9, block « Comptes-rendus »),
  campaign or scenario »; the CR names that adventure, and E-13 shows it.
- **B-20** — A universe's session reports are read together, from newest creation to oldest
  (editing a report does not move it up), in the report list (E-13). *(P-4, P-6)*
- **B-21** — When a GM asks their assistant (E-12) to update the world from a report,
  the assistant proposes new section content without writing anything; the GM sees the current and
  proposed content, then applies or abandons it in one action. Nothing applies itself. *(P-5)*

- **B-cr-aventure-1** — *(`kanevas-cr-aventure`)* The GM **changes the adventure of an existing session
  report**, from the report's sheet (E-9), among the adventures of the universe, with the rules of its creation
  (B-19: an adventure he reads, of the same universe). The sheet keeps its id, its sections, its relations and the links that
  aim at it; nothing is deleted and recreated. A member who is not a GM does not see the gesture. *(P-4, step 3)*
- **B-cr-aventure-2** — *(`kanevas-cr-aventure`)* The **import** writes the adventure (`campagne`, an origin key)
  of a report that already exists, like the other header fields (B-47) and under the header fingerprint
  (AD-139); the batch counts it as a written sheet; it no longer answers « campagne non modifiable, ignorée ». A key that is not an
  adventure of the universe stays refused (« campagne inconnue »). *(P-10)*
- **B-cr-aventure-3** — *(`kanevas-cr-aventure`)* The **export** gives the new adventure of a moved report, with no
  work of its own once B-cr-aventure-1 and 2 are delivered (`GET /export`, AD-export-1, gives each sheet in its read form, at the instant of the snapshot): verified, not built. *(P-10)*
- **B-cr-aventure-4** — *(`kanevas-cr-aventure`)* The block « Comptes-rendus » of an **adventure's sheet** (B-60) also lists
  the reports of its scenarios (all its descendants of type adventure reached through an unbroken chain of adventures by parent, at any depth, that the reader reads; an adventure filed under a sheet of another type is left out; an unread scenario cuts off what is under it), each with the **name of its own scenario**;
  the sheet of a scenario lists its own, as before. Without it, filing a report under its scenario would make it disappear from its
  campaign's page. *(P-4)*

### Maps
- **B-22** — A GM creates an illustrated map (a background image dropped onto the map, freely
  placed tokens linked to sheets) or a graph (chosen sheets connected by their relations) from
  the map list (E-10). *(P-3, P-9)*
- **B-23** — A GM makes a map player-visible; a player only sees tokens and links
  whose sheets they may read, and opens a token's sheet. *(P-3, P-6)*

### Attachments and images
- **B-24** — When an account writing a section drops a file onto it (E-9), in one action it
  becomes a section attachment with its visibility; the GM may mark it secret. *Since
  `kanevas-import` (B-44, B-55): the file enters the media library and the section references it;
  « secrète » becomes « Réservée au MJ », the file's own visibility.* An
  attachment is served only through a route that rechecks permissions. *(P-3, P-7)*
- **B-25** — When a GM asks their assistant (E-12) for a section image, the image is
  generated and attached in one action; a failure attaches nothing. *(P-3)*

### Assistant
- **B-26** — Each member has an assistant opened from a button present on every screen
  of a universe (E-12): it searches, summarizes and edits what the person may read and write, no
  more and no less; a refusal is the same as through the interface. *(P-3, P-6, P-7)*
- **B-27** — A GM's assistant may also create a campaign or scenario, propose a world
  update and generate an image; a player's cannot. *(P-3, P-5)*

### Specialized tools (`kanevas-outils`)

> Epic `kanevas-outils` (scoping proposed on 2026-10-16). A **tool** is code, rules,
> data and an interface entry point, specific to a game system (AD-121). The first two
> are for Stars Without Number Revised (« SWN »): the **galaxy map** and the
> **ship designer**. Monsieur's decisions (epic discussion, 2026-10-15 and 16)
> are reproduced as is; the scoping gives them structure.

**The common framework** (independent of SWN):
- **B-57** — A game system has an **owner**: its creator by default, a role transferable to another
  GM of an attached universe (a system created before this epic has none: any GM of an attached
  universe acts as owner, today's rule, until one is appointed). Only the owner, at system level, enables or disables a tool, imports
  or edits the system catalogue, sets base settings and deletes system data;
  any other GM of an attached universe reads all this without editing it. Within their universe, every GM
  retains full freedom (B-58, B-60, B-62). The instance admin does not intervene (no content
  access). *(P-17)*
- **B-58** — An **« Outils »** tab (E-20) sits beside « Types de fiche » on the system page
  (E-15) and in universe settings (E-14). It lists tools applicable to the system
  (a specific game system, or all); the system enables each or not, the universe follows the system or
  overrides to « Activé » or « Désactivé ». A tool declares its dependencies: the screen refuses to enable one
  without the other and explains why (no tool in this epic declares any; the mechanism is exercised with the
  tests' trial module). *(P-17, P-21)*
- **B-59** — Each tool has **visibility by role** (GM, player), declaring its default, which
  E-20 configures at system then universe level. Players only see entry points for tools
  that are enabled **and** visible to them, and what their permissions allow; a tool an account cannot
  use is **not found** for it (unknown address, absent from the bar, search and
  assistant). Each tool also declares its **uses** (view, design, propose…: who may
  create, who may only read), which it enforces itself, down to the data row. *(P-17, P-18)*
- **B-60** — Each tool declares its **settings** and their shape; E-20 displays them without a screen specific
  to the tool. The system sets the base value, the universe overrides it (this is where house rules belong:
  Éneria's jump range, no fuel charges). A setting too rich for a form remains
  in the tool. A **protected** setting (a galaxy's seed, set on E-21) requires confirmation stating what it
  moves. *(P-17)*
- **B-61** — The owner imports a **catalogue** (a JSON file, one section per kind
  of element) from E-20: Kanevas checks the file, shows a **preview** (added, modified, refused,
  each refusal with its field), then applies on confirmation. Each element has a **key**: reimporting
  updates without duplicates; an element removed from the file is **not** silently deleted; the catalogue
  carries a version. A GM does the same for their universe's catalogue. *(P-17)*
- **B-62** — Tool data has **two levels**: system (shared by its universes:
  SWN hulls, weapons, modifications) and universe (a campaign: custom hull, Orak'Ziel
  crystals, all of Éneria's map). A universe sees its system's data plus its own; a
  universe entry adds an element, **replaces** one using the same key, or **removes** it (the system
  element does not exist in that universe; restoring it brings it back). **Catalogue visibility**: every
  system element is readable by anyone who sees the tool, without exception; a universe element is too by
  default, and the GM may **hide it from players** (GM-readable only, absent for a player without a trace
  of hiding, like a secret map system) then make it visible. A design containing a
  **removed** element keeps its text; reopened in the designer, it carries the blocking alert « Élément
  retiré de cet univers » and cannot be saved again until it is replaced; nothing recalculates without
  action. A **hidden** element disappears only from a player's choice list: a design already
  containing it keeps it, shows it to its readers and saves again without an alert. A universe element
  **replacing** a system element replaces it entirely: the system element never applies again in that
  universe, in display or calculation; when hidden, the replacement follows the hiding rule, and the system
  element does not reappear for the player. *(P-17, P-19; Monsieur's decisions,
  2026-10-17)*
- **B-63** — **Disabling** a tool keeps and hides its data; **deleting** data is a
  separate, explicit, restricted action whose confirmation states what will be erased; deleting system
  data states which universes, local elements and ships still use it. Disabled tools leave
  their sections readable as text with an « outil désactivé » banner; deleting a universe erases
  its tools' data. *(P-21)*
- **B-64** — A write to editable tool data (design, placed system, route, zone…)
  based on a stale version is **refused** with the same response as a section, and the screen explains it
  with a way to reload (on the screen of a design, placed system, route or zone, and in the « Voir les éléments » panel; the catalogue import dialog has no reload: it says the data « changed meanwhile » and shows what was applied, and the file is chosen again to preview a new import). No live collaborative editing. *(P-18, P-19)*
- **B-65** — An API token has a **scope per tool**; the import API accepts a tool's data
  (catalogue, placed systems, routes, zones, designs): one key per element, replay without duplicates,
  batch report, shape checked by the module (which also checks conversion). *(P-20)*
- **B-66** — A **tool-managed section** is written only by that tool (the editor and API refuse
  anyone else); all the rest of Kanevas reads it normally. It carries the version of the source that
  produced it, a « Générée par <outil> » banner linking to the tool, and a **text version**
  (Markdown) for search, the assistant and display when the tool is disabled. A sheet mixes
  managed and free sections. The tool writes **on behalf of the account**, after checking its usage permissions and its
  authorship of the section. *(P-19)*
- **B-67** — Changing a setting or catalogue **silently rewrites nothing**: a ship signals
  « calculé avec d'anciens réglages » and offers recalculation; a managed section regenerates itself
  or on proposal, according to what the tool declares. *(P-19)*
- **B-68** — A **shareable link** leads to stored content (a map system, a ship's
  sheet) and is read according to the opener's permissions; no content is encoded in the address. *(P-18, P-19)*
- **B-69** — Each tool may expose its **capabilities to the assistant** (calculate a route, calculate a
  ship): the assistant receives them when the tool is enabled and visible to the account's role, with the same
  permissions as that account. *(P-18, P-19)*
- **B-70** — Each tool works on **phones and tablets** from its first version
  (acceptance criterion for each tool); its code loads only when used, never for an account
  without access. *(P-18, P-19)*

**The galaxy map (SWN)**:
- **B-71** — The galaxy map is a map in the Maps section (E-10 lists it with illustrated maps and graphs, then E-21; it has its own « Visible des joueurs » visibility; a GM creates, renames and deletes it, deletion being a separate action with confirmation): an infinite
  hexagonal grid, with defined systems, routes, zones and territories. Undefined systems
  are not stored: they are generated in 5×5 hexagon blocks from coordinates and
  the galaxy seed, **on the server**, always identical at the same location. The view receives only what
  it requests and permissions allow. *(P-18)*
- **B-72** — An account measures distance on hover and calculates a **route** (shortest path using
  all routes or public routes only) with its duration according to the **engine it chooses** in the tool and the
  configured jump range (a leg is usable up to `portée × (moteur + 1)` cases, and lasts length ÷ engine + 1 day of transit); a route is exact on the grid. *(P-18)*
- **B-73** — The GM **places** a system, **promotes** an anonymous system (name, notes, size, colour: it
  keeps its location and becomes universe data with its permissions), **draws** a route, **draws**
  a zone; a ghost system, private route or secret territory is absent for a player and for
  the GM in Player mode, including from search, routing and generated system density. *(P-18)*
- **B-74** — The **GM document** derived from the map (the system and route list to read during preparation)
  is a tool-managed section on a sheet the GM chooses (or the tool creates, of type Knowledge) from E-21, GM-only. *(P-18)*

**The ship designer (SWN)**:
- **B-75** — The designer calculates a ship from construction choices (hull, engine,
  fittings, defences, weapons, modifications) taken from the system catalogue supplemented by the
  universe catalogue: power and mass budgets, class multipliers, ammunition, price, hit
  points, armour class, construction time and cost, maintenance, and **two levels of alerts**
  (blocking, watch). What the tool calculates cannot be manually edited anywhere else. *(P-19)*
- **B-76** — A design is attached to a ship **sheet**: its « Caractéristiques » section
  is managed by the designer (B-66), history and GM notes remain free; construction
  choices are tool data, with the version of the catalogue and settings that
  calculated them. The GM creates the sheet; the section's designer is its **author** (a player
  entrusted with it by the GM) or a GM. *(P-19)*
- **B-77** — The designer's **rule sheets** (one per kind of element) and **examples** sheet are
  managed sections generated from catalogue data by a GM action (« Générer les fiches de règles… », E-22) that creates missing sheets and updates
  the others, then regenerated on proposal when the catalogue changes, read-only elsewhere; anything
  absent from the catalogue is absent there too. Examples are a seventh kind in the catalogue (`exemples`, imported with it). *(P-19)*

**Migration and accuracy**:
- **B-78** — Accuracy is proven through **reference cases**: the example ships of the current
  tools (price, HP, AC, free power and mass, construction, maintenance, alerts) and named corrections against the book
  (the book's construction: 949,000 cr and 38 days, not 954,000 and 39; buildable battleship: a single
  laser, a single cargo hold); every route of the current map, exact (the counts of routes and ships are read in the
  source files by the tests, never copied: Monsieur's figures of 2026-10-16, 49 routes and 11 ships, were wrong,
  decision of 2026-11-05); stability of generated systems, manually
  calculated durations (7 hexes with engine 2 = 4.5 days). The public repository runs the same tests on its
  **invented** fixture in CI; real expected values come from Monsieur's current tools, calculated
  once and frozen on the private side, run in pods. *(P-20, P-18, P-19)*
- **B-79** — Éneria's current data (map, catalogues, ships) is converted to the
  module format by a script in the private `AntorFr/eneria` repository (replayable), and imported through the API
  (B-65); current tools remain usable until switchover. None of that data — SWN
  catalogues, rule sheets, expected values calculated from them — enters the public repository.
  **Nothing is left out of the conversion for want of a format** (decision of 2026-11-05): when the
  data says something the format cannot, the format grows (B-80 to B-84) before the conversion. Decision of 2026-11-08: the SWN tool replaces the
  prototype, so it carries **all** of its rules; the elements the conversion first listed as not converted
  all enter the format. *(P-20)*
- **B-80** — A **mass** — a hull's or an element's, in the catalogue — is a number, not only an
  integer: a multiple of 0.5 (the workshop weighs 0.5 × the hull class: 0.5, 1, 1.5…). Free mass,
  the sum of the lines and the alerts stay exact; the screens show the decimal with a comma. *(P-19, P-20)*
- **B-81** — A **route** of the galaxy map may carry a **type of link**: a short free label (« Pirate »,
  « Privée »…, 40 characters at most), set by the GM and imported with the route. It is shown beside the
  route on the map and in the route's panel, to whoever can read the route (a private route is
  absent for a player, label included). A route without label is as before. *(P-18, P-20)*
- **B-82** — A **hull** and an **element** of the ship catalogue say everything the book's tables say about them,
  not only what the first workshop computed. A hull has a **speed**, an **armour** and a **minimum and a maximum crew**;
  an element (accommodation, defence, engine) may have a **smallest hull class** and a **largest hull class** it fits,
  and a text **condition** on its cost or technology; a defence may add a speed bonus; a weapon has its **damage**,
  **armour piercing**, **qualities** and **technology level**; an example design carries its **crew**. The
  workshop shows them, alerts when a design leaves them (a hull too small for an element, a crew under the hull's
  minimum or over the hull's maximum) and keeps them in the rule sheets. A catalogue without these fields keeps
  working as before. *(P-19, P-20)*
- **B-83** — A **modification** may cost a **percentage of the hull** (not only a fixed amount) and carries an **effect
  in play** the workshop applies to the result: a change of speed or armour, an exchange between power and mass, a
  doubling of cargo or magazines, a minimum repair skill. The **system engine** is the same kind of rule: an
  accommodation that replaces the hull's engine and gives back power and mass according to the hull class. These effects are
  **data of the catalogue, chosen among a closed list of effects the module knows** — never a formula or code
  carried by the data. A catalogue without them keeps working as before. *(P-19, P-20)*
- **B-84** — A **zone** of the galaxy map may cover any set of hexagons, however large (hundreds to thousands), not only
  what a simple outline of 64 vertices says exactly. It is drawn, imported, listed and read like any zone; a
  player sees it only if it is public (B-73). Zones already stored are unchanged. *(P-18, P-20)*
- **B-85** — Three more things the book's tables say, found when the real data were converted (decision of
  Monsieur, 2026-11-10; no gap is accepted, B-79 holds). A **defence's speed bonus** may be negative (−9 to 9): it takes
  that much speed off the result. A **modification's minimum repair skill** is a field of its own, apart from its
  effect: a modification that changes speed, armour, exchanges points or doubles cargo may also ask for a repair
  skill. An **accommodation's cargo** may be stated **per hull class** (it then replaces the single cargo of that
  accommodation), and the **system engine** states the **percentage by which it reduces its cost** (10 % in the book).
  A catalogue that says none of it keeps working as before. *(P-19, P-20)*
- **B-86** — When a catalogue states them, the system shall take the system engine's cost reduction on the cost it names, apply the four new game effects and round an exchange per installation. Two gaps (the reduction's base; the effects and the exchange's rounding) the replay of the reference cases on the real data left open (decision of Monsieur,
  2026-11-11; no gap is accepted, B-79 holds). The **system engine's cost reduction** says what the percentage is taken
  of: the cost of the accommodation that carries it (as before, and when nothing is said) or the **cost of the hull**.
  Four more **game effects** join the closed list, all data of the catalogue and never a formula: a modification that
  **lightens the mass an optimised cargo hold occupies** by a percentage, one that gives **armour per hull class**, one
  that **changes the emports a weapon takes** (a specialised mounting), and one that **raises the power a weapon draws**
  by a percentage (an overload). The **exchange between power and mass** may round its mass **down to a whole number per
  installation**, instead of counting half a unit per point. A catalogue that says none of it keeps working as before.
  *(P-19, P-20)*

- **B-87** — When a catalogue states them, the system shall apply the four rules of the book that the effects of B-86
  had only derived from their labels. Four gaps the replay of the reference cases on the real data left open (decision of
  Monsieur, 2026-11-13; no gap is accepted, B-79 holds). **Optimised holds** reduce the design's free mass by 10 %
  (rounded up) and double its cargo; **reinforced armour** adds the armour it states and the engineer's repair skill, and takes 1 power and 1 mass;
  **specialised mountings** take half, at least 1, of the power and of the mass of the weapon they aim at; **overloading
  a weapon** may be taken several times and the installations add up. The four effects of B-86 are replaced, not kept.
  A catalogue that employs none of them keeps working as before. *(P-19, P-20)*

### Ship designer rules (`kanevas-concepteur-vaisseaux`)

*(kanevas-concepteur-vaisseaux — the rule ledger is `docs/vaisseaux-regles.md`; Monsieur's instruction of 2026-11-15: every
rule of the book, one by one, before any proposal, so that no conversion meets one more.)*

- **B-88** — The designer shall carry **every rule of the book** on hulls, fittings, defences, weapons and modifications:
  each rule has a row in the ledger with its verdict (carried, text, outside the designer, or gap and the change that closes
  it), and **no gap is left « to see at conversion »**. A rule that the designer shows without computing (a game effect) is
  stated on the element, never silently dropped. *(P-19, P-22)*
- **B-89** — The **target of a modification is chosen on the design, at installation**, never stated by the catalogue
  (gap EC-14 of the ledger): a catalogue row says what the mod does, a design line says which weapon or fitting each installation aims at.
  Several installations of one mod (specialised mountings, weapon overcharge, oversized mountings) may aim at **different**
  elements; a mod that aims at nothing (compact magazines) is not asked for a target. Specialised mountings take **half,
  rounded down, at least 1, of the power and of the mass of the target, per installation**; a weapon overcharge adds
  50 % of the target's power per installation; oversized mountings let the ship mount a weapon or fitting of the class
  above. *(P-19, P-22)*
- **B-90** — The designer shall enforce the structure of the hulls and fittings as the book states it: a **weapon's minimum
  class**; the **rounded-up** product of a hash multiplier; hulls **without a Spike drive** (stations); a fitting whose
  count depends on another (auto-targeting: once per gun); a **speed that goes below 0**. *(P-19)*
- **B-91** — The designer shall **compute the capacities** the book gives to fittings from the design (hidden cargo,
  maximum crew, life-support duration, hydroponic and cold-sleep people, exodus colonists, lifeboats, luxury cabins, colony)
  and **show the effect line** of every element; both read from the catalogue, never typed on the design. *(P-19)*
- **B-92** — The designer shall give the **running cost of the crew** (pay and food per day, robots at 1 000 cr each, player
  characters unpaid), a **build time** that follows the pace of the yard, and a **price divisor** (1, 2 or 4) for regions
  where ships are easy to get; the three are settings of the module, kept by system, then universe. *(P-19)*
- **B-93** — The designer shall carry the **modification rules of the book**: pretech components (flat or per hull class),
  the engineer's **Maintenance** score and the alert when more mods are maintained than it allows, **installation days** (with
  or without a yard), and the **refit** (a mod made part of the hull: no Maintenance, 5 × the credits, 2 × the components,
  at most twice the Repair skill). *(P-19, P-22)*
- **B-94** — A **design or catalogue saved before** this epic keeps working: a target stated as one for the whole line
  stays valid, a catalogue that says none of the new fields reads as before, and no saved result changes without a new
  save. *(P-19, P-22)*
- **B-95** — The **ships of Éneria** (the ten examples and the four ships of the campaign) shall be converted by a replayable
  script and pushed by the import API, **without any difference left open**: the reference figures (the prototype's prices,
  HP, AC, power, mass, hardpoints, build days, upkeep) are replayed on the real data, and the report of what was not
  converted is empty. *(P-22)*

### Spatial map (`kanevas-carte-spatiale`, Monsieur's decisions of 2026-11-11)

The SWN galaxy of the tool (`swn/galaxie`, B-68 to B-85) gets its interior: every star system, drawn or defined, opens on a
map of its own, with illustrated bodies. Éneria's generator and atlas are the reference (decision 1 of the triage); Kanevas
becomes the source of the map and Éneria keeps none (decision 3). Nothing in this public repository carries Éneria data (AD-131).

- **B-86** — The generator of Éneria is the generator of Kanevas, ported to Rust (AD-138). For a seed and a hexagon it draws the
  same nameless star at the same place and the same system interior as Éneria's does: planets, moons, belts, comet,
  nebula, companion stars. It replaces the SHA-256 draw of `regles/generation.ts` for the stars of the galaxy. *Done when:* the
  golden fixtures drawn by Éneria's own generator on a neutral seed are read back by the Rust core, hexagon by hexagon (positions,
  classes, counts exactly; real numbers to 1e-9), and a galaxy created on the seed of Éneria's current galaxy shows its stars at their places.
- **B-87** — One Rust core, compiled to WebAssembly, is loaded by the browser (map, live thumbnails, zoom) and by the Node
  server (high-definition illustrations, cached); there is no service of its own (AD-139). *Done when:* the same fixtures pass
  through the browser binding and the Node binding with identical results, and the image build carries the compiled core (the Cargo/Wasm/Docker foundation is carried by the feature `kanevas-socle-rust`, on which this need depends).
- **B-88** — A system opens on **its map** (E-23): the star at the centre, each body at its **orbit and hour**, belts and
  nebulae as ring and cloud zones, the transition zone and the exits towards neighbouring systems. **Every celestial body is
  always visible** in a system the reader sees (stars, planets, moons, belts, comets, nebulae, anomalies, zones): no body has a secret of its own. Anyone who reads
  the system reads its map; the GM edits it. *Done when:* the map and its illustrations are judged on captures, in the themes and widths of the charter, **against the system map
  of Éneria today** (`carte-interactive/systeme.html`): more beautiful, each body drawn with its engine illustration and never as a plain disc.
- **B-89** — Every body, star and comet has an **illustration** drawn by the core from its aspect (type, palette, relief), **more beautiful than the thumbnails of Éneria's `astres.py`**
  (same families of bodies, richer surfaces, light and atmosphere; the engine redraws every body, AD-149): the illustration is the body on the map, live
  thumbnails at the size of the zoom, a high-definition image on demand, cached on the server. The GM may set it as the illustration of the linked sheet (existing
  media library path, AD-117). *Done when:* two renderings of one aspect are the same image, and an aspect changed in the catalogue changes it. The recette compares captures of the system map and of the illustrations (every theme, desktop and 390 px) with Éneria's `systeme.html` and `astres.py` thumbnails, and judges them more beautiful; no label overlaps a body, an element or another label at 390 px (E-23).
- **B-90** — **Configuration**, per galaxy (so per universe): the generator settings (seed, density, frequencies of comets and
  zones, ranges of planets, moons and belts per star class) and the **catalogue of aspects** (the palettes and parameters of each body type)
  (E-24). A change to the generator settings says how many drawn systems it moves before it is applied (like « Graine… », E-21); a change to the aspects moves no row and counts nothing, it only changes the pictures of the bodies of its type.
- **B-91** — Two **coordinate systems** are shown and accepted wherever an element is placed: the galactic one (hexagon `q`, `r`,
  as E-21) and the system's own (orbit, a real ≥ 0, and hour, a real in [0, 12), 12 at the top). Conversions are the core's.
- **B-92** — A star, body, zone or non-celestial element (B-96) **links to a sheet** when one exists: the map links to the sheet and the sheet shows « Sur la carte spatiale »
  towards the element — each side only when the other is readable by the reader, without any count or placeholder for hidden ones (AD-64).
- **B-93** — The **atlas format** of Éneria (bodies with moons, zones, points, `transition`, aspects) is the import format of a system
  (JSON body of the import API, new natures). A system is either *drawn* (nobody wrote it: the generator gives it) or *defined* (it has a row and its elements are stored). To **anchor** a drawn system is to define it: the GM freezes its interior as drawn (the promotion of E-21), and the elements are then edited; what is stored wins over what would be drawn. In the atlas, `points` are the comets, and the per-body `aspect` and the entries of Éneria's `astres.yaml` become the body's aspect; the catalogue of aspects per type is not imported.
- **B-94** — The elements of the map are read, edited, completed and defined (anchored) by **gestures of the tools catalogue** (read a
  system, place or move a body or an element, complete their aspect and link, trace a zone, anchor a system, hide an element or a system), hence by the internal assistant
  and, through kanevas-synchro's MCP, by an external agent holding a token — under the guards of the GM role (AD-26, AD-103).
- **B-95** — The map of Éneria is **taken over once**: its defined systems, atlas bodies and aspects enter Kanevas by the import API, from a
  script of the private Éneria repository (AD-131); Éneria keeps no map afterwards. *Done when:* the exit criterion of the epic holds on the taken-over galaxy.

### Spatial map rendering (`kanevas-carte-rendu`, Monsieur's request of 2026-11-22)

After the atlas of Éneria entered Kanevas 0.44, the drawing of the map is « very far » from the reference map of Éneria
(« Clyra does not look like our Clyra »). The bar is Monsieur's: **the same allure, and more beautiful**, judged side by side
(the reference document's own bar, kept outside this repository). First **parity** with the reference map, then « more beautiful ». The data are right
(same bodies, orbits, hours, same drawn stars for the seed): what is wrong is the **drawing**, the **use** and a few **formats**.
Nothing of Éneria enters this repository (AD-131): captures, atlas and comparison tables stay in its private repository; fixtures stay neutral.

- **B-113** — *Scale.* A body of a system map is drawn at a size proportional to the orbit spacing (the reference scale: a body is about half
  an orbit at most, a star far less than today), with a minimum that stays readable and **no growth with the zoom**; a star's corona
  does not swallow its neighbours. *(P-27)*
- **B-114** — *Each body its own look.* A body is drawn from **its own settings**: the core accepts the vocabulary of the GM's catalogue of
  settings through a **correspondence table** (same name and another meaning are converted, never copied: sea, clouds, caps, relief),
  named palettes, a seed per body (no two clones), rings only when set, the lit side turned toward the star and the picture tinted by its light.
  A setting the core cannot render is reported by the import, never silently dropped. *(P-27, P-30)*
- **B-115** — *Dressing of a system.* The map shows the name of every body and of every jump point (a name is never hidden by a corona),
  each jump point with an arrow toward the neighbour, its distance and the colour of its route by type, the transition zone as a legended
  halo, hour marks, belts as grains of rock along the ring, clouds as soft gas of their own colour with rocks drawn as asteroids,
  a starfield background. Companions: the planets of a companion star turn around **it**. The orbit of **each** body is traced at its own
  distance (a ring per body, not regular rings; a moon's distance follows its rank around the planet; amends AD-carte-3's regular rings); a
  station or any body round a planet sits at its **hour** around it (B-122), as a small mark, never a fixed angle. Sites in orbit are not
  a drawing of their own (the atlas sends them as bodies). *(P-27)*
- **B-116** — *Comets.* A comet is drawn with its tail turned away from the star (longer near it) and its **trajectory** (a very long ellipse from its
  perihelion, the star at a focus, in the sense of its settings), the chosen one highlighted. *(P-27)*
- **B-124** — *The night side.* A body that sets them shows its **cities** (lights on the night side) and its **glow** (the bioluminescence of
  a living world: Clyra II, Méridia-7, Ithara-8, Zeltrux III in the reference) with a strength setting (`force_lueur`); both are drawn by the core
  from the body's settings, on the side turned away from the star, in the illustration and on the map. *(P-27, P-30)*
- **B-117** — *The galaxy drawn.* A drawn star shows its class and size. A **defined system** carries a **star class** (those of the drawn
  stars and of the reference) and a **continuous size**, and is drawn like a drawn star of that class; with no class given, it is drawn from
  its key and its size, never one default for all (the variety of the systems is the point). An optional **free colour**, as data (the GM's
  sheet or the atlas), takes precedence over the class: « if the lore says a star is violet, it can be drawn ». Vortexis is its class and
  its colour, not a class of its own. The opening view shows the whole known galaxy, with names; grid limited to the known zone; readable
  in both themes. **The background aggregates with the zoom**: dust tiles of 700 px; detail veils (three per tile, then two, then one as the
  zoom goes out); large tinted regions in tiles of 3200 px fading in under the middle zoom (eight tints); the ambience of a zone from its
  colour, never from a hidden system. *(P-28)*
- **B-118** — *Zones and routes.* Each zone of the galaxy (the polygonal areas; the rings and clouds of a system are called *formations*) has a colour and a switch **« Affichée à l'ouverture de la carte »** (`affichage_defaut`, the GM's, with the
  reference's values for the atlas: the asteroid belt and the pirates shown, Vael'Korr and the Ancients hidden); the map offers « Par défaut / Toutes / Aucune » (a screen state). A route is drawn in the colour and stroke of its type (public, private, pirate…); the labels of the types
  keep « Privée » (a type) and « MJ seul » (a visibility) apart (the reference confuses them). Touching the **void** of a zone selects nothing (it opens no form);
  on a system map, a click on a formation (ring, cloud) opens its panel, with its illustration (B-119). *(P-28)*
- **B-119** — *Navigate by previews.* From the galaxy panel, the portrait of a system opens it (« Enter the system »), as does a double click; from
  a system, a jump point shows the neighbour's portrait and enters it; « Galaxy » and « Another system » leave it; a body shows its illustration
  and its text. A body or a system has an address that can be shared (deep link, P-29 « Share a place »). The **portrait** of a system is the reference's painted
  thumbnail (the star's edge on the left, the bodies in a row), composed from the guarded read so that no hidden body leaks. The panel of a
  **formation** of a system (a ring: belt; a cloud: nebula; a cloud with a lens: anomaly) shows the **illustration** of its family, drawn by the
  browser from the formation's own settings (its veil, the lens of an anomaly: optional keys of the formation's `parametres`, B-122). The distance shown is from the system that is open (not from a fixed one). A player reads the public text
  of what she reads (the reference withholds it: a defect, not kept). *(P-28, P-29 « Share a place »)*
- **B-120** — *Full screen.* Both maps open in the whole window; controls and panel float over the map. The zoom is not capped at 0.5×–4×: it
  goes from the fit of the known zone to the detail of a body. *(P-27, P-28, P-29 « Share a place »)*
- **B-121** — *Modes.* The controls sit **inside the map** and the list shown depends on the **mode**: consult (default: search, names, routes, zones,
  recentre), travel simulation (the reach of a jump is Kanevas's: 5 + 5 × engine), and create / edit (GM outside Player mode: place, route, zone,
  move bodies). The mode « factions » stays with `kanevas-factions`. The display choices (names, orbits, hours, the mode) are remembered **by
  browser**, never in a datum of the game. *(P-28, P-30)*
- **B-122** — *The atlas format says what the atlas knows.* Moon types beyond rocky/ice/lava, the star a formation or a point turns around, an hour around
  a planet, the veil of a system, the class, size and free colour of a defined system, a star's state « vanished » (a star gone, as Arkhan,
  drawn as such, not as an ordinary star: a key of its `aspect`), the veil and the lens of a formation (an atlas `zones[]` entry) are fields of the format. *(P-30)*
- **B-123** — *The atlas looks like the reference side by side.* The recipe plays at the same framing both maps (Lybrata, Clyra, Éneria, Gamma, Sol,
  Ophyra, plus Alpha Centauri; the illustrations of Clyra II, Clyra IV, Éneria Prime, Jupiter) and Monsieur judges. The recipe adds three
  sets at the same framing: 50 systems drawn on the trial galaxy (seed `eneria-1`, taken at a regular step, four per sheet), the default galaxy,
  and the galaxy with its zones, in GM mode and in Player mode (the trial galaxy is made visible to players for the comparison). *(P-27, P-28, P-30)*

### Character sheet (`kanevas-personnages`, tool `swn/personnages`)

*(kanevas-personnages — the request is Éneria's `.agent/kanevas-fiche-pj/cadrage-fiche-personnage.md` at commit 6c6320f1, with its prototype, its 22 choices
(`decisions.md`, taken over as they stand, none reopened but choice 18, withdrawn by Monsieur, B-191) and its oracle `_outils/pj_moteur.test.js`. That repository is private, so what the slices need of it is written here in English, with invented
examples: the screen choices in `docs/ecrans.md` (E-45, E-46, and the table « The 22 choices of the request » there), the rule interpretations in `ARCHITECTURE.md` (AD-personnages-12), the format in `docs/donnees.md`.
**Who may do what is decided** (decision of Monsieur, 2026-12-11): a character is read and written by **its linked player and the GMs** of the universe and does not exist for anyone else; the GM alone gives experience, links the character to a player or to a sheet of the base, sets « modification libre » and re-rolls a die of a choice (B-195; the whole table is `docs/donnees.md` « Rights of a character », R-1 to R-14, held by the single guard of AD-personnages-5). The two other points the request reserved to Monsieur are decided the same day: the character is **outside the knowledge base** (PJ-1, B-184) and the sheet is **made for the tablet at the table** (PJ-2, B-189).
**Who sits at the table**: children choose in front of the screen with the GM, so clarity counts as much as correctness — plain words, the reason of a refusal said, one choice at a time.)*

- **B-175** — A character is **an object of its own, outside the knowledge base** (decision of Monsieur, 2026-12-11): creating one never creates a sheet, and the `personnage` sheet of the base stays as it is (B-184). It is **computed by a pure module** from the system's catalogue, as a ship design is (B-88): the character never holds a number the module did not compute.
  *Done when:* the same choices and the same catalogue give the same sheet on every run; creating a character adds no row to `fiches`.
- **B-176** — What is kept is **the history of the choices**, not the computed sheet: identity (name, portrait, notes — nothing else, B-195), class and partial classes, creation choices (the species and the background among them) or an imported snapshot, one entry per level gained (hit-point dice or a maximum typed by hand, purchases, talent, free techniques), equipment, experience, credits, and the state of play
  (current hit points, system strain, committed Effort, charges, ready / stowed / aboard); beside it, the linked account (or none), the sheet of the base it is linked to (or none) and the GM's « modification libre ». Everything else is recomputed, so every level can be checked and a purchase undone. The format is the prototype's (`docs/donnees.md` says each difference and why).
- **B-177** — **The sheet knows the rules**: it offers only what the character may take, greys the rest with the reason in plain words, hides what will never concern the character (nothing psychic for a non-psychic, a talent already at its maximum), and **can never become wrong**.
  The screen's principles go with it: purchase buttons short (« +1 · 4 pts »), the detail in a tooltip; a « ? » on every skill, talent, power, weapon and object unfolds its description in place; **one alphabetical list of skills**; the permanent effects of talents are **in the figures** (damage, armour class, hit points), never in a summary of talents on the visible sheet. Choices 2, 3, 5, 6, 10.
  *Done when:* the random-walk test (creation then several levels, random purchases, in the normal order and shuffled — purchases before the talent, the talent changed, a purchase undone) finds, at each step, no maximum exceeded (a skill's level for the character's level, an attribute at 18, a talent at its maximum level, the objects carried), no skill received twice from different sources, no points spent different from the points received **recounted outside the module**, no value that falls when levelling, no hit points inconsistent with the dice, and no offered option that leads to an error.
- **B-178** — **Playing**: rolls with no dice button — the name of a skill or a weapon, the box of a save or of the initiative is what one taps (skill with the choice of attribute and the talents' options, weapon attack then damage and « si c'est raté », saving throws, initiative, the Expert re-roll, the armour penalty), the last rolls in a folding panel; hit points and system strain edited by typing or − / +, Effort as tokens
  (free, committed for the scene, for the day; « + scène », « + jour », « fin de scène », « après une nuit »), charges of objects as tokens (« utiliser », « recharger », with the catalogue's effect at zero charge). **No ammunition counter** (a table rule). Each write of play enters the journal (B-192). Choices 9, 12 to 15.
- **B-179** — **Levelling up in the sheet**: « Passer au niveau N » once the experience reaches it — or at once while the GM has set **« modification libre »** on the character, which does nothing else (B-183); a sticky banner (points to spend by kind, each in its box — free, Expert, psychic, set by a talent —, steps ticked, « C'est fini », « Annuler le passage au niveau N »), buttons in the frames (skills, attributes — an attribute's « +1 » says whether its modifier changes and at which score), hit points in Health (one field per die, « Lancer pour moi » or the maximum typed, under the dice rule of B-196, the calculation explained), the talent as filtered cards with the effect of its bonus skill,
  what changes in yellow with the value before, and the undoing of a purchase at the same place. **Points not spent are kept**; a talent taken when levelling gives 3 points in its bonus skill. The last level gained stays open to change (« changer les choix du niveau N ») until the next one. **Undoing a level** stays possible to the linked player and the GM, repeated level by level, and enters the journal (decision of Monsieur, 2026-12-11). Choices 3, 4, 7, 8, 16, 17, 22; the rule interpretations of AD-personnages-12, each with its test.
- **B-180** — **Creating a character, in the sheet**: **any member creates characters at will, the GM too** (B-195). « Nouveau personnage » (on the characters' list, E-45) opens the sheet's page in creation mode — a bar of steps Attributes, Background, Class, Talents, Finishing and a « Création » tab with the step's choices as cards or buttons, only what is allowed, while the sheet's other tabs fill live; a step is finished when the module has no error left for it and « Pour finir cette étape » says what is missing.
  The **species** chosen from the catalogue's list (« Humain » alone in this epic, without effect, B-185), then the background drawn, chosen or custom; its gains as two Learning picks, three rolls (with the « Comment choisir la table ? » box) or the quick skills; the psychic power chosen with the class (« Ton pouvoir psychique »); the talent slots (one free, plus Expert's and/or Warrior's); finishing with hobby, hit points, kit or credits, the name. The dice of the creation follow B-196. « Créer » makes the character, **linked to the member who created it**; a GM chooses a member of the universe or nobody (« Qui joue ce personnage ? »). No sheet of the base is created (B-175). Choices 19 to 21.
- **B-181** — **Equipment**: quantity, ready / stowed / aboard in one click, name on the sheet, mods, removal; adding from the catalogue by paying (credits debited, greyed if short) or without paying, the object added going « prêt » if there is room, else « rangé »; the credits typed in the header (as the prototype). The linked player and the GM do all of it, the free addition and the credits typed by hand included, each write entering the journal (B-192). Choice 11.
- **B-182** — **Printing**: an A4 landscape sheet, front and back (an even page count), the look of the SWN sheet (frames with cut corners, hexagons, the portrait), only the blocks that have content; the back carries the detail of talents, powers and special objects. The header and the print show **no homeworld, employer nor player** (B-195). The printing is an output, not a permanent preview. Choice 1.
- **B-183** — **The GM's menu** (a GM of the universe, outside Player mode): give experience (**the GM alone**), « Qui joue ce personnage ? » (link the character to a member, reassign it — a lost account, a transfer — or leave it « sans joueur »), set or lift **« modification libre »** (it only lets the linked player pass a level without waiting for the experience), link the character to a `personnage` sheet of the base (B-184), and lay an **imported base** (a character taken over from a paper sheet, at a given level, of which only the following levels are checked). The identity is no longer the GM's: the linked player and the GM edit it (B-195). « Relancer » is at the roll's place (B-196).
- **B-184** — **The character and the knowledge base** (PJ-1, decision of Monsieur, 2026-12-11): the `personnage` sheet of the base stays **exactly as it is today** — no managed section, no figure of the character on it; the homeworld and the employer live there, with the character's story. The GM may link a character to an existing `personnage` sheet of the universe (B-183); the link is shown **only to the linked player and the GMs**, on the sheet (E-9: « Ouvrir le personnage ») and on the character (E-45: the sheet's title), never to another reader. Deleting the character leaves the sheet untouched; deleting the sheet only unlinks the character.
  *Done when:* a player who is not linked reads the sheet as before, with no link and no trace of the character; deleting either one leaves the other.
- **B-185** — **The rules live in three places** (as the ship designer's): the book's mechanics in the code; the closed list of effect codes of talents and objects in the code; the book's lists (skills, backgrounds and their tables, classes, talents, psychic disciplines and techniques, equipment, **species**) in the **system's catalogue**, sent by the import — the species list holds **« Humain » alone in this epic, without effect** (decision of Monsieur, 2026-12-11);
  the campaign's own objects in the universe's catalogue; the universe's house rules (the surplus of an attribute bonus above 18, request interpretation 7) in the tool's settings. **Kanevas ships no text of the book** and no fixture carries a datum of Éneria (AD-131).
- **B-186** — **Characters and catalogue come in through the import API, for the GM alone** (a GM's token of the tool, on the ship designs' model, I-1 to I-5, without a sheet: a character is named by its own key; decision of Monsieur, 2026-12-11): the catalogue, then the campaign's objects, then the characters — the two reference characters of Éneria. The import keeps the file's experience and links neither a player nor a sheet (the GM does, B-183). One conversion only, written once: *who* writes it is decided in the epic's plan, before the first task.
- **B-187** — **Assistant and MCP**: **every gesture of the screen also exists through the MCP door and through the assistant, with the same rights as on the screen** (B-195) — reading, playing, levelling up, equipping, the identity, creating, a creation choice changed, deleting, and the GM's gestures for the GM —, each write entering the journal with its door (B-192; decision of Monsieur, 2026-12-11). An assistant tool also computes a character from given choices (read and compute only, as `swn_vaisseau_calculer`) (P-57).
- **B-188** — **Proof on reference values**: the 46 tests of the engine and the 7 of the dice are carried onto invented characters; on the real data, in the pods, the two reference characters fall back on the prototype's figures (armour class, attacks, damage, saves, skills, hit points, Effort), frozen as the ship designs' were.
- **B-189** — **Which screen** (PJ-2, decision of Monsieur, 2026-12-11): **the tablet first at the table** (the iPad app wraps the web page, B-172): no behaviour that needs hovering — the prototype's tooltips (cost detail, die of a roll) have a tap equivalent —, 44 px targets on a coarse pointer, dark and light themes; **the computer to create and to print**. A write on a sheet that changed meanwhile is refused (« Cette fiche a changé », « Recharger »); a write that fails (a connection lost) says so and saves nothing; **no play without a connection** (R-7). A phone is outside this epic (B-173 reserves its place).
- **B-190** — The sheet takes place in the navigation as **an object of the tool's line** (frame nature `objet` of `kanevas-navigation-univers`, B-173 and its hand-over): the epic builds the first screen of that frame if the navigation epic did not, without editing the shell (B-161).
- **B-191** — *Withdrawn (decision of Monsieur, 2026-12-11).* « Ouvrir un fichier… » (choice 18) served the HTML prototype, which can neither save nor open a file; Kanevas has a base. No control opens a character file.
- **B-192** — **The character's journal** (decision of Monsieur, 2026-12-11): every write of a character enters it — a choice, a die, a tick of hit points in a fight, equipment, credits, experience, a GM's re-roll, a deletion —, and so does every write of a **creation draft** (the rolls abandoned show there): who, which gesture, when, through which door (screen, assistant, MCP, import). It is the universe's history of `kanevas-synchro` (AD-147) extended, with its keeping: a line 90 days, the value before 30 days. A character's lines are read by the GMs and by its linked player (the « Journal » tab of E-45; the GM's history, E-24); a draft's lines by its account and the GMs, the draft itself staying unreadable to anyone else.
  *Done when:* each gesture of E-45 and E-46, at every door, leaves one line naming its author, its gesture and its door, and a player who is not linked reads none of them.
- **B-193** — **Deleting a character**: the linked player and the GM delete it, after a confirmation, under the principle of every deleted element (AD-105, AD-147): a line of the history kept 90 days, the content readable 30 days by the GMs (E-24), read-only. The sheet of the base it was linked to is untouched (B-184).
- **B-194** — **Changing a creation choice afterwards** (class, background, species, attributes, starting skills…): the « Création » tab stays open to the linked player and the GM after « Créer »; a change is **accepted if the whole history stays valid**, refused otherwise with a message naming the first broken level (« Le niveau 3 achète Tir-1, qui n'est plus possible. »); the player then undoes his levels down to that one (B-179) and plays them again (decision of Monsieur, 2026-12-11).
  *Done when:* a change that breaks no level is saved and journaled, and one that breaks level 3 is refused with level 3 named and nothing written.
- **B-195** — **Who may do what** (decision of Monsieur, 2026-12-11; the table is `docs/donnees.md` « Rights of a character »): a character has **one player at most**, a member any number of characters; it is **read by its linked player and the GMs** and does not exist for anyone else (rule 3; a character « sans joueur »: the GMs alone). The linked player and the GM play it, level it up and make the level's choices, equip it (credits included), edit its identity — **name, portrait, notes, nothing else** —, change its creation choices, undo a level and delete it; **the GM alone** gives experience, links or reassigns the player, links the sheet of the base, sets « modification libre » and re-rolls a die of a choice. The portrait is an ordinary image of the media library, visible to the players (any member may see it there, without knowing whose it is).
  *Done when:* the guard table of AD-personnages-5 holds at every door (screen, assistant, MCP, import), one answer per gesture.
- **B-196** — **The dice of a choice are not locked; cheating shows in the journal** (decision of Monsieur, 2026-12-11). A roll of the creation or of a level — the attributes' 3d6, the background's draws, the hit-point die, the starting credits, a level's hit-point dice — offers the linked player « Lancer pour moi » **once**, then no button to roll it again; its dice fields, and a maximum of hit points typed by hand, **stay editable** by him (the table's real dice), each change entering the journal (B-192). **The GM alone** has « Relancer » on these rolls, at creation and at a level. Nothing is locked on the server and nothing is « unlocked »: a button is never offered to whom has not the right, and getting round the screen is not stopped — the journal shows it.
- **B-197** — **The sheet says whether it still holds the rules** (decision of Monsieur, 2026-12-17: the prototype's « conforme aux règles » line, kept, but in the header). Near the level, a mark: « ✓ Conforme aux règles », or « ⚠ N problèmes de règles » with the list — each line the module's own words naming the first broken level (« Le niveau 3 achète Tir-1, qui n'est plus possible. »). The module judges the stored history against the catalogue and the universe's rules **of today** (AD-personnages-16): a character made through the screen, the assistant, the MCP door or the import can be wrong only afterwards, when the catalogue or the house rule moved under it. What is left to do (a free technique, a talent, hit points to roll), « modification libre », a typed hit-point maximum and the levels before an imported base are never a problem. Read by whoever reads the character; never printed; absent in creation mode (the bar of steps says it).
  *Done when:* once a roll has a value, the linked player sees no roll button for it and the GM sees « Relancer »; a die typed by the player is saved and journaled.

### Cross-cutting
- **B-28** — Every page requires sign-in; no content is served without an account, and
  `/healthz` only states the name and version. *(P-1)*
- **B-29** — Each screen has its states: empty, loading, error, lost connection, refusal (hidden
  or explained), long content. *(all)*

## Journeys

Each step: who acts, through which action, on which screen. “Agent” means the person
asks their assistant (E-12).

### P-1 — Get started (any new account, first visit)
1. The person opens Kanevas; Authelia authenticates them; they arrive on the **home page** (E-1):
   « aucun univers ».
2. If they want to run a game: **« Créer un univers »** (E-2) — name, description; they arrive
   on its **overview** (E-3) as GM.
3. If they are a player: the home page shows their identifier and tells them to give it to their GM;
   after being added, the universe appears on the home page.
*Failure*: Authelia refuses — Kanevas only shows « La connexion a été refusée. » (and a « Réessayer » link), no content; Authelia unreachable — « Authelia ne répond pas pour l'instant. Réessayez dans un moment. »; each page has a « Réessayer » link that restarts sign-in.

### P-2 — Gather the table (GM; admin as last resort)
1. The GM opens **« Membres »** (E-4) from universe navigation.
2. They add an account by identifier, choose GM or Player; change a role; remove a
   member.
3. As a last resort, the admin opens **administration** (E-5), chooses the universe, performs the same action.
   *Example*: a universe's only GM has left the table; the admin adds a GM who has already opened
   Kanevas. The admin still reads none of the content; to read it, they add themselves, and
   that addition appears in the member list seen by the universe's GM.
4. Once a member, they open the universe from E-5: its **overview** (E-3).
*Failure*: identifier that has never signed in — « ce compte ne s'est jamais connecté »; removing the
last GM — refused with the reason; a non-admin account opens the address — « Page
introuvable. ».

### P-3 — Prepare Saturday's session (GM, Sunday evening, at a desk)
1. **Overview** (E-3): ongoing campaigns, latest reports, ongoing preparation.
2. *(kanevas-scenarios)* **Aventures** (E-8, tree view): he creates the campaign « La Couronne
   brisée » (sub-type Campagne, born « En préparation », nothing open to the players yet) or
   opens the existing one, sets it « En cours » from its header (E-9) and opens « Présentation »
   to the players, now that the campaign starts; under it he creates the
   scenario « Acte II — Le sceau brisé » (sub-type Scénario, parent the campaign, sections closed
   to the players), writes it in E-9 like any sheet — links to Aldric and Port-Sel, the plan of the
   crypt from the media library, a relation to the Guilde —, and sets it « Prête » when it is — from the status line of its sheet, or in place from its tree line or its card in E-8, where he can also filter by « Statut »; when a status change or a creation fails, « L'action n'a pas abouti. Réessayez. » and nothing changes —; or
   he asks his **assistant** (E-12) to create it: the writing block leads to its sheet.
3. On the campaign's sheet (E-9), block « Préparation »: he ticks or adds tasks.
   *Échec*: the campaign's page is open in two tabs; a status set in one is shown stale in the
   other until it reloads — the status menu writes the whole value, no conflict to resolve.
4. **Lore**: from a **type's list** (E-8, among enabled types), they create an NPC or place, with a **subtype** if needed; on the **sheet** (E-9), they
   write « Apparence » (player-readable) and « Vérité — MJ seul », link the NPC to their faction
   (*kanevas-fiches-liees*: nature « membre de », qualifier « trésorier ») and to Port-Sel
   (« se situe à », « habite »),
   upload a place's plan, and set Aldric's portrait as the sheet's **illustration** (visible
   to anyone seeing the sheet); back on the list, Aldric's card carries that portrait. *(kanevas-fiche-mj-seul)*
   A PNJ he has described only in « Vérité — MJ seul » carries the « MJ seul » badge in the list of
   personnages until he writes « Apparence » for the players; « Visibilité » ▸ « Réservées au MJ »
   lists what the table will not see (B-57).
5. They ask their **assistant** (E-12) « rappelle-moi tout ce qu'on sait d'Aldric » then
   « fais un portrait pour Apparence »: the image is attached to the section, and they follow « Ouvrir la section »
   in the thread to see it on the sheet (E-9).
6. **Maps** (E-10, E-11): they place the NPC on the city map, switch to **Player mode**
   to check, then make the map visible.
*Assistant failure*: a creation request fails or the assistant is unavailable: the panel says so (« Je n'ai pas pu répondre — réessayer » or « L'assistant n'est pas disponible pour le moment. »); creation may have occurred before the response was lost (timeout, broken connection): before retrying, Antor checks E-6 or E-7 to avoid creating twice, then creates manually if needed (step 2).
*Image failure* (step 5): generation fails or times out, the section already has 50
attachments, write permission has been removed, the description exceeds 500 characters or no engine
is available — the assistant says so, nothing is attached; Antor
can ask again, or upload an image himself on E-9 (P-3 step 4).
*Highlight*: the sheet in Player mode betrays no secret.
*Failure* (illustration, step 4): they choose a PDF or an empty file — « « plan.pdf » n'est pas
une image… » or « « portrait.png » est vide. », the previous illustration remains; upload is interrupted —
« l'envoi n'a pas abouti », with « Réessayer »; another GM has meanwhile demoted them to Player —
« Vous ne pouvez plus modifier l'illustration de cette fiche. » and the actions disappear; removal
fails — « L'action n'a pas abouti. Réessayez. », the illustration remains; the image does not load —
the frame says « Image indisponible. » and keeps « Remplacer » and « Retirer ».

### P-4 — Write the session report (player or GM, the day after the game)
1. From the **overview** (E-3) or the **Aventures** list (E-8), they open the campaign — or
   the scenario played that night — (E-9). *(amended by `kanevas-scenarios`)*
2. **« Nouveau compte-rendu »**, in the block « Comptes-rendus » of that sheet: title, text; they
   publish it — it opens as a **sheet** (E-9) of type session report, which names the adventure.
3. They edit it later; others read it from the adventure or the **report list**
   (E-13).
   *(`kanevas-cr-aventure`)* Maëlle, the GM, finds a report filed under the whole campaign instead of its scenario: she opens it, « Changer d'aventure… » (E-9), picks the scenario and confirms; the « Campagne » line names it at once and the report keeps its address, its relations and the links that aim at it. If the write fails, the dialog says so and keeps her choice; if the scenario was deleted meanwhile, it says « Introuvable. » and offers the list again. Under a campaign, the reports of all its scenarios, however deep, show on its page with the scenario's name.

### P-5 — Update the world after the game (GM)
1. They read reports (E-13 → E-9).
2. From a report, they ask their **assistant** (E-12), naming that report (the assistant does not know which
   screen is open): « mets à jour la section Vérité d'Aldric d'après le compte-rendu de la séance 3 ».
3. The panel shows current and proposed content; they **apply** or **abandon** with one click.
4. Otherwise, they edit the sheet themselves (E-9).
*Failure*: the section has changed since the proposal — applying is refused, with the reason.

### P-6 — Catch up before the session (player, Wednesday evening, phone)
1. **Home** (E-1) → universe **overview** (E-3): latest reports, visible
   maps.
2. They browse the **character list** (E-8), a grid of illustrated cards, and recognize
   Aldric by his portrait — or search for his name —; on the place list, they can filter by
   **subtype** (« Taverne ») among those of sheets they see; then open the **sheet** (E-9): only what
   the table knows.
3. They open the **map** (E-11), tap a token, reread the sheet.
4. Or ask their **assistant** (E-12) « que sait-on d'Aldric ? ».
6. *(kanevas-fiches-liees)* On « Port-Sel » (E-9), Léa reads « S'y trouvent : Personnages (1) » —
   Maître Aldric, whose relation is in « Apparence », which she reads; the Prieur, linked from
   « Secret — MJ seul », is neither counted nor named — and, in the grid of characters (E-8),
   the « mort » mark on Bran Corvalis's portrait — once Antor has marked him dead (P-17,
   step 4); before that, Bran is alive in the seed.
5. *(kanevas-scenarios)* **Aventures** (E-8): he sees « La Couronne brisée », « En cours », and
   reads what its sheet shows to the players (E-9) — its « Présentation », never the scenarios
   beneath it, whose sections are closed.
*Failure*: they ask to read « Vérité »: the assistant answers « Introuvable. », like the interface;
the assistant is unavailable or fails: the panel says so, and the sheet remains readable (E-9).
*Failure* (illustration, step 2): an image does not load (phone network) — the card
shows the fallback thumbnail, never a broken image, and the sheet « Image indisponible. »; a
sheet the GM has since closed to players disappears from the grid, and its illustration's
address responds like an unknown address.

### P-7 — Maintain a character's story (player)
1. The GM has created the PC's sheet and entrusted a section to the player as author (E-9).
2. The player writes it on the **sheet** (E-9), uploads a portrait, or asks their **assistant**
   (E-12) to add a paragraph.
*Failure*: they ask to write in a section they can read but cannot write: « Vous ne pouvez pas modifier
cette section. », nothing is written.
*Upload failure*: empty file, section already at its attachment limit (50 before
`kanevas-import`, 100 since, AD-111), interrupted upload or lost write permission — the file
is not attached; the section (E-9) explains why; no partial operation remains.

### P-8 — Build a universe on a shared system (GM)
*Antor, GM of « Lame d'Ébène », on Sunday evening; Mira, GM of « Landes grises », playing the same
system.*
1. **Universe settings** (E-14): he chooses a system from the catalogue or creates one
   (« Créer et rattacher »); he can also detach the universe (« Aucun système ») and, on the same screen, correct its name and description.
2. **Game system** (E-15), opened from « Systèmes de jeu » (E-16, outside his universes) or
   through « Ouvrir le système » (E-14): he finds the shared bestiary and adds a creature, which the
   system's other universes see immediately; Mira, attached to the same system, reads it.
   *Highlight*: the creature added by Antor appears for Mira without her seeing a word of
   Antor's lore — not even his universe's name: her « Systèmes de jeu » list only shows
   « Les Landes grises ».
   *Player variant*: Léa, Player in « Lame d'Ébène », opens the overview's « Système de jeu » block
   (E-3) and reads the same creature, without being able to edit it.
*Failure*: system name already taken — « Un système porte déjà ce nom. »; creature modified
in the meantime by the other GM — « Cette entrée a changé depuis que vous l'avez ouverte. », the current
text is kept; universe detached while a player reads the system — the player's page answers
« Page introuvable. » on the next load.

### P-9 — See who is connected to whom (GM, then the table)
1. **Maps** (E-10) → new **graph** (E-11): they choose factions; links come
   from their relations.
2. They make it visible; a player only sees what they may read.

### P-10 — Prepare then replay the Kanka collection import (Monsieur, GM, Saturday, Mac and browser)
*Antor (Monsieur) has brought his Kanka collection onto his Mac; his script reads it and pushes it into Kanevas.
He first wants a disposable trial, then the real collection, without duplicates or leaks.*
1. **Home** (E-1) → **« Créer un univers »** (E-2) « Essai Kanka »; he is its GM.
2. **Settings** (E-14): he attaches the universe to his system, then in « Types de fiche » overrides
   « Vaisseau » to enabled (the system disables it) — P-13.
3. **« Accès par API »** (E-18): « Nouveau jeton », name « Script Kanka — Mac », lifetime 30 days;
   Kanevas shows the token once; he copies it into the script's configuration.
4. *(`kanevas-fiches-liees`: a relation entry carries `nature` and `qualificatif` — `type` still read as the qualifier for one version —, a `disparu` mark on a sheet of a type that carries it, a `famille` sheet; an unknown or incompatible nature is a refusal counted, `nature_incompatible`)* *(`kanevas-scenarios`: campaigns and scenarios are pushed as sheets of type `aventure`, and counted with them)* *Outside Kanevas*: he runs the script; the script opens a **batch**, pushes
   **campaigns** first, then sheets, parents first (origin key, type, title, parent, aliases,
   labels, Markdown sections with their `[[…]]` links, GM blocks, images,
   audience) — session reports with their campaign key —, then relations, and closes the batch
   (the order from AD-104). *(`kanevas-cr-aventure`)* A report already in Kanevas whose `campagne` key now names another adventure
   (a scenario, say) is moved by the replay: the sheet is counted as written, its id, relations and links stay, and no
   « campagne non modifiable » warning appears; a key that is not an adventure of the universe is a counted refusal « campagne inconnue ».
   The next export gives the new adventure.
   Files, images and documents, first go into the **media library** (E-19), each with its
   permissions — « Réservée au MJ » for those Kanka only displays in GM content, « Visible des
   joueurs » otherwise —, including the 385 MB unused by any sheet; sheets reference them.
5. *(`kanevas-scenarios`: campaigns and scenarios are pushed as sheets of type `aventure`, and counted with them)* **Accès par API** (E-18), bloc « Lots d'import » : « Fiches : 498 créées, 3 refusées · Fichiers :
   1 140 créés · Relations : 324 créées, 2 refusées (nature incompatible, *`kanevas-fiches-liees`*) · 6 en attente » ; il
   expands refusals: « personnage:aldric-le-gris — section « Vérité » : 112 000 caractères, 100 000
   au plus ».
6. He opens a few sheets (**E-8** as a tree, **E-9**, **E-17**) and switches to **Player mode** to
   check that no GM block appears, on sheets or in search — P-12; in **« Comptes-rendus »** (E-13), the 36 Kanka
   journals follow their original dates; on a sheet, the « ⋯ » menu shows its origin
   key (« lieu:port-sel »).
   A sheet sent before its files shows the GM « Fichier en attente d'import :
   « img:quais ». » instead of the image until the file arrives (Léa sees nothing).
7. He corrects the script (splits the overlong section in two), runs it again: the new batch says
   « Fiches : 3 créées · 498 inchangées · Fichiers : 1 140 inchangés · … · 0 en attente » — no duplicates.
   Pending file references are counted with links as « liens et références en attente »;
   when nothing is pending, that count is omitted from the batch report.
8. **Settings** (E-14), « Supprimer l'univers », he types « Essai Kanka »: the universe disappears from
   the home page.
9. He repeats 2 to 7 on the real universe; in the following days, Léa writes in an imported section and
   Antor renames « Port-Sel » to « Port-Sel-sur-Brume » (P-14); a replayed import overwrites neither
   and the batch says so: « section « Notes » de personnage:lea-pj modifiée dans Kanevas : non
   écrasée »; « lieu:port-sel : titre modifié dans Kanevas : non écrasé »; likewise a file
   Antor changed to « Visible des joueurs » (E-19) is not restored to « Réservé au MJ »: « visibilité
   modifiée dans Kanevas : non écrasée ». *(`kanevas-synchro`: these warnings disappear with B-48; a
   script that wants this protection sends the fingerprint it read, B-110; a file's visibility is not
   reset by a replay that omits it, B-91.)*
10. **« Accès par API »** (E-18): he revokes the token (P-11). *(`kanevas-synchro`: he revokes it on « Mes jetons d'API », E-23, P-25.)*
*Highlight*: the second batch « Fiches : 501 inchangées » and nothing created in any other
kind — replay is safe.
*Failure*: token copied incorrectly or revoked — the script receives 401 « Jeton invalide. », nothing is written,
and no batch appears; unknown parent or relation target — the sheet is written without that
parent or relation, with a warning in the batch; a `[[…]]` link to a still-unknown
key — it remains pending and resolves when the sheet arrives (in the same batch or the next);
the network breaks midway — the batch remains « En cours » on E-18, without damage: replay resumes where
it left off, since everything already written comes back « inchangé »; a zero-byte image — refused, the
reason in the batch; deleting the universe while typing a different name — the button remains inactive; failed deletion — « L'action n'a pas abouti. Réessayez. » in the dialog, the universe is intact (states: E-14).

### P-11 — Create and revoke an API token (GM)
*(`kanevas-synchro`: replaced by P-25 — a token is created and revoked on « Mes jetons d'API », E-23, by any member; E-18 keeps only the batches.)*
1. **« Accès par API »** (E-18), from « Univers » ▸ « Accès par API » in the bar (GM-only).
2. « Nouveau jeton »: a name, a lifetime (7, 30, 90 days or one year); « Créer le jeton ».
3. The window shows the token, « Copier », and « Il ne sera plus jamais affiché. »; he closes it.
4. The list shows the token: name, created by, created on, last use (« jamais »), expires on.
5. Later: « Révoquer » on the row, confirmation « Révoquer « Script Kanka — Mac » ? Le script
   qui l'utilise ne pourra plus rien écrire. »; the row changes to « Révoqué ».
*Failure*: another GM has removed Antor's role — his tokens stop working (401) and he no longer sees
E-18 (« Page introuvable. ») and, for another GM, his token rows carry the « Inactif » badge; a Player forces E-18's address — « Page introuvable. »; the token
has expired — the row says « Expiré », the script receives 401.

### P-12 — Read the imported collection (Antor, GM, then Léa, Player, on a phone)
1. Antor opens **« Lieux »** (E-8), switches the list **to a tree**: « Les Sphères » (« Lieu · Sphère »)
   expanded shows « Port-Sel » (« Lieu · Port »), which expanded shows « La Taverne du Kraken » and « Les
   Docks »; he filters by subtype « Port »: « Port-Sel » and « Havre-Gris » (after an import carrying those subtypes: the stub seed sets « Les Sphères » and « Port-Sel » without subtypes, and no « Havre-Gris »).
2. He opens « Port-Sel » (**E-9**): the breadcrumb « Lame d'Ébène › Lieux › Les Sphères ›
   Port-Sel »; Markdown text (subheadings, a district table, an inserted image); links
   to « Maître Aldric » and « La Guilde des Brumes »; amid « Histoire », a **GM block**
   hatched in amber (« Le port est tenu par la Guilde… »); at the bottom, « Contient » (its children) and
   « Mentionnée dans » (sheets citing it); beside the type, its subtype « Lieu · Port »;
   below the title, its aliases and labels.
3. He switches to **Player mode**: the GM block has disappeared without leaving a gap; the link to « La
   Guilde des Brumes », a GM-only sheet, has become text; « Mentionnée dans » has lost « Rapport
   secret de l'amirauté » and « La Guilde des Brumes », which a player cannot read.
4. Léa, on her phone, opens **search** (E-17), types « sous-main », a word found only
   in the GM block: no result. She types « guilde »: she finds « Port-Sel » (the link text
   is written in « Histoire », which she reads) but never the « La Guilde des Brumes » sheet; she finds
   « Port-Sel » by its alias « Salport »; she taps the « Côte des Brumes » badge (on E-17, or on the « Port-Sel » sheet which opens it filtered) and sees sheets she reads.
5. She opens « Maître Aldric » through a link, then returns through the breadcrumb.
6. She asks her **assistant** (E-12) « que sait-on de Port-Sel ? »: it cites nothing from the GM
   block.
7. *(kanevas-taille-images, B-taille-1)* Antor, back on « Port-Sel », puts the caret in the port's image,
   opens « Image » (E-9, « Écrire ») and chooses « Moyen » then « À droite »; he saves. In reading, the text of
   « Histoire » wraps the image on the right; on Léa's phone the image is a centred, readable block.
*Highlight*: the same sheet, read by Antor then Léa — the secret is neither shown, findable,
nor hinted at. (Step 7 is an editing gesture, outside this key moment.)
*Failure*: an inserted image does not load — « Image indisponible. » in its place; a link to a
removed sheet — plain text for Léa, « lien cassé » for Antor; a sheet with nothing readable by Léa
since the last import — absent from the tree, search and « Mentionnée dans ». Image setting (step 7): « Image » is greyed out while the caret is not in an image; if saving fails, the written title stays in the field with the section's save message.

### P-13 — Choose a system's and universe's types (GM)
*Antor plays « CoF Mini » in « Lame d'Ébène », except his universe has ships.*
1. **Game system** (E-15), « Types de fiche » tab: he disables « Vaisseau » and « Note » for
   the system; Mira, GM of another universe using the system, sees those types leave her bar.
2. **Settings** of « Lame d'Ébène » (E-14), « Types de fiche » panel: each type says « Système · activé »
   or « Système · désactivé »; he overrides « Vaisseau » to **« Activé »**.
3. The sidebar of « Lame d'Ébène » shows « Vaisseaux », not « Notes ».
4. Later, the system re-enables « Note »: « Lame d'Ébène », which follows it, shows it on the next load;
   « Vaisseau », overridden, does not change.
*Failure*: he disables « Lieu » while the universe has 201 places — confirmation says « Les 201 lieux
restent ; on les atteint par un lien, la recherche ou l'arbre. »; a Player does not see the E-14
panel (« Page introuvable. ») and reads E-15's tab as « Lecture seule », switches inert.

### P-14 — Maintain the collection after import (Antor, GM, at a desk)
1. On « Port-Sel » (**E-9**), « Modifier » the « Histoire » section: he types `[[`, chooses « Maître
   Aldric » from the list that opens; he selects a sentence and makes it a **GM block**; « Aperçu »,
   then « Enregistrer ».
2. In the header, he renames the sheet « Port-Sel-sur-Brume »; changes its subtype « Port » to
   « Port franc » (the list suggests place subtypes already used: « Sphère », « Port », « Taverne »…);
   « ⋯ » menu: « Déplacer sous… » « Les Sphères »; « Alias et étiquettes ». On « Les Cristaux
   d'Ombre », imported as Note, « Changer le type »: « Note » → « Savoir », subtype « Ressource ».
   *(kanevas-sous-type-dialogue, B-52)* « Maître Aldric » is an NPC with sub-type « Capitaine » (badge
   « PNJ · Capitaine »; in the stub, the seeded sheet has none: Antor first sets it in the badge). Antor opens his sheet from « Personnages », then its « ⋯ » menu, « Changer le type… », and leaves « Personnage (actuel) »:
   the field holds « Capitaine »; he types « Amiral » and clicks « Changer le type »; the badge says
   « PNJ · Amiral ».
   *(kanevas-sous-type-dialogue, B-52)* The sub-type « Port » of « Port-Sel », above, he changed in
   place, in the badge: on hover, the pencil that appeared next to « Port » showed him that it is editable.
   *(kanevas-deplacer-arborescence)* Another day, Antor moves « La Taverne du Kraken »: « Déplacer sous… » opens
   on the level where it is — « Lame d'Ébène › Les Sphères › Port-Sel », its siblings listed, the Taverne marked
   « (cette fiche) » — and he chooses « Les Docks » without typing anything (moment fort: he sees where the sheet
   is before choosing where it goes); « Recherche » stays one click away when he knows the title. Failure: a
   level that does not load says « Impossible de charger ce niveau. » with « Réessayer », the path still usable;
   connection lost — the banner, navigation and « Déplacer » inactive, the shown level stays.
3. A duplicate's « ⋯ » menu: « Supprimer la fiche… »; the dialog counts what goes with it
   (sections, relations targeting it, placements on a map; its files remain in the media library),
   says under which sheet
   its children move up and that links targeting it will become broken links (exact wording:
   E-9); the duplicate came from Kanka: Antor also removes it from the export, otherwise the next import
   recreates it (B-40).
4. In a **scenario** (E-7 — `kanevas-scenarios`: a section of the scenario's sheet, E-9), the same action: `[[` opens the same list (sheets in the campaign's universe) and the link
   opens the sheet; in a system entry (E-15), `[[` does nothing.
*Link failure*: Léa, an author with write permission, manually types `[[<id>]]` of a sheet she cannot read (the identifier from an address Antor gave her) — « Cette fiche n'existe
pas ou vous ne pouvez pas la lire. » below the field, her text intact; the list does not respond — « Impossible de
chercher. » and « Réessayer »; a link to a sheet not imported yet — « en attente » for Antor,
text for Léa until the sheet arrives; in a scenario, a failed list — « Impossible de chercher. ».
*Failure*: a move that would form a cycle (the box no longer offers the child; the case of a hierarchy changed while the box is open remains) — « Une fiche
ne peut pas être rangée sous l'un de ses descendants. »; an emptied title — « Erreur : le titre est obligatoire. », the field remains; a deletion summary that fails to load — « Impossible de charger le détail. », « Réessayer » (states: E-9); a Player authoring a section containing
a GM block — « Modifier » does not appear; text exceeding 100,000 characters — « Erreur : 100 000
caractères au plus. », the text remains.
*(kanevas-sous-type-dialogue)* The sub-type « Amiral » is not saved from « Changer le type… » —
« Le sous-type n'a pas changé. Réessayez. », the box stays open with « Amiral »; the connection drops —
the banner, « Changer le type » disabled, and the badge's sub-type no longer offers a background or pencil.

### P-15 — Set the assistant's token (Admin, instance admin) (B-51)
*Admin has just deployed Kanevas: the assistant has no token yet, and they do not want to redeploy.*
1. **Administration** (E-5), « Jeton de l'assistant » block: « Aucun jeton posé »; « Connecter
   l'abonnement ».
2. Kanevas shows an address; they open it, authenticate with Anthropic, copy the code.
3. They paste the code, « Valider »: « Jeton posé le 11 octobre 2026. »; the assistant is available
   in every universe, without redeployment. *(Highlight: « Jeton posé le … » appears, without the token value being shown anywhere.)*
*Failure*: incorrect code — « La connexion n'a pas abouti. Recommencez. »; the window has expired (10 minutes)
or the server has restarted — « La connexion a expiré. Recommencez. »; the connection program does not start —
« La connexion n'a pas pu démarrer. Réessayez. »; in every case the previous state remains. If the token comes from
the deployment, the panel says « Jeton fourni par le déploiement. » and reconnects in the same way.

#### P-15 bis — Connect the image engine (Admin, instance admin) (*`kanevas-connexion-codex`*)
*Admin, who already connected the assistant (P-15), wants the battle map's image generation: the assistant works; « Génération » of the battle map is absent from « Outils » because the instance has no signed-in image engine.*
1. **Administration** (E-5), « Moteur d'images » block: « Moteur non connecté. »; « Connecter le moteur ».
2. Kanevas shows an address and a code (« Ouvrir », « Copier » for each). Admin opens the address, signs in to ChatGPT, types the code.
3. Without pasting anything back, the block says « Moteur connecté le 1 décembre 2026. » within seconds; in a universe where Admin is a GM (or where a GM looks), Réglages › « Outils » now lists « Génération » (it is the GM's to enable, as ever). *(Highlight: the code is typed on the other side; the screen finds out by itself.)*
4. « Déconnecter le moteur » (confirmation) takes the engine away: « Moteur non connecté. »; « Génération » disappears from « Outils », and the assistant can no longer generate images.
*Failure*: the state read fails — « Impossible de charger l'état du moteur. » with « Réessayer »; the disconnection fails — « La déconnexion n'a pas abouti. »; Admin cancels — the previous state is shown again; the network is cut or the poll fails — the block keeps its content, a banner or « La connexion n'a pas pu être suivie. » says so; the code is not accepted or the connection ends in error — « La connexion n'a pas abouti. Recommencez. »; the 15 minutes pass — « La connexion a expiré. Recommencez. »; the program does not start — « La connexion n'a pas pu démarrer. Réessayez. »; in every case the previous state remains.

### P-16 — Organize and share files (Antor, GM, then Léa, Player)
*After import, the media library of « Lame d'Ébène » holds 1,100 images and 40 documents, including those
unused by any sheet in Kanka.*
1. From the sidebar, Antor opens **« Médiathèque »** (E-19), filters « Images », then searches by name
   for « carte-des-sphères.png » (used in three sheets) and renames it « Carte des Sphères ».
   He switches to « Documents »: « Règles de la Guilde.pdf » (PDF, 2,4 Mo).
2. He opens « plan-du-repaire.png » (« Visible des joueurs », inserted in « Histoire » of « Docks »
   and attached to « Description » of « Port-Sel », two player-readable sections) and changes it to
   « Réservée au MJ »: Kanevas lists both places, where players will no longer see it; he
   confirms.
3. On « Port-Sel » (**E-9**), he edits « Description » (player-readable): « Fichier » ▸ « Choisir
   dans la médiathèque », he chooses « Plan secret de la Guilde » (GM-only): the editor warns
   « Ce fichier est réservé au MJ : les joueurs qui lisent cette section ne le verront pas. »; he moves it
   into a GM block, the warning disappears. Then « Fichier » ▸ « Ajouter depuis l'appareil »
   « tarifs-du-port.pdf »: the document enters the media library, player-visible, and attaches to the
   section; he saves.
4. Léa opens « Les Docks »: instead of the lair map image in « Histoire », she reads
   « Image réservée au MJ. ». She opens « Port-Sel » and downloads « tarifs-du-port.pdf » from
   the attachments of « Description ». Her **« Médiathèque »** (E-19) only shows player-visible
   files; for « Carte des Sphères », it only lists sheets she can read.
5. Antor deletes a duplicate image: the confirmation lists « Val-Fortin — « Description » »,
   « Maître Aldric — « Apparence » (jointe) » and « Port-Sel (illustration) ». He first replaces
   the illustration, then deletes the file.
*Highlight*: the same file, used in three sheets, changes permissions in one action, and Kanevas
states exactly where players lose it.
*Failure*: an empty file — « « notes.txt » est vide. », nothing is added; interrupted upload —
« L'envoi n'a pas abouti. », nothing is added or attached; an illustration that is not an image —
« « regles.pdf » n'est pas une image. »; a player forces the address of a GM-only file — « Page
introuvable. ».

### P-17 — Enable and configure a system's tools (Antor, GM owning the « SWN » system, then the « Éneria » universe)
*Antor has created the « Stars Without Number révisé » system; he wants the map and designer for
Éneria, with his house rules.*
1. System page (**E-15**), « Outils » tab (**E-20**): the galaxy map and ship designer
   are listed as « Désactivé ». He enables both. Visibility: designer « MJ et
   joueurs », map « MJ et joueurs ».
2. He sets the system's base settings (jump range: 1 hex), then imports a **catalogue**: « Importer un catalogue », JSON file; the preview says « 11 ajoutés,
   0 modifié, 1 refusé : arme « laser-lourd », champ `masse` : nombre attendu »; he confirms.
3. Settings of « Éneria » (**E-14**), « Outils » tab: both tools follow the system; he overrides the
   designer to « Activé », sets « Charges de carburant » to « Non » (house rule) and adds Orak'Ziel
   crystals (a new element) to the universe catalogue by importing a file.
   *(Detail from `kanevas-outils-catalogue`.)* The two imports are the same dialog on two tabs: step 2 on
   the system's tab of E-15 (the preview counts elements — « 11 ajoutés, 0 modifié, 1 refusé » for
   a file of 12; the numbers above are an illustration), step 3 on the universe's tab of E-14,
   whose preview adds « dont N remplacent un élément du système ». Still on E-14, « Voir les éléments »
   lets him **hide** the Orak'Ziel weapon from the players until the session, **withdraw** a system hull
   the campaign does not use, and bring it back (B-62). For his conversion script he creates, on E-18, a
   token whose scope is the designer alone (B-65, P-20); the script's import comes back as a batch named
   after the tool.
4. On the galaxy (E-21), he changes the seed: confirmation says « Tous les systèmes non définis changent de
   place ; les systèmes définis et promus ne bougent pas. ».
*Highlight*: the « Outils » tab shows « Système · 1 » then « Univers · 2 » for each setting: the value's
origin is readable.
*Failure*: he enables a tool depending on a disabled one — « <Outil> demande <autre outil> : activez-le
d'abord. » (no SWN tool has dependencies: the text is exercised with the trial module); Mira, GM of another universe using the system,
sees tools and values but neither « Activer » nor « Importer » at system level (hidden, read-only);
unreadable catalogue file — « Ce fichier n'est pas un catalogue valide. »; a tool token refused (revoked, expired, out of scope) — 401 `jeton_invalide`, no batch opened; a refused element in a tool batch — counted « 1 refusé » in the batch of E-18; connection lost
during application — nothing is partially applied.

### P-18 — Explore the galaxy, then maintain it (Léa, Player, on a phone; Antor, GM, at a desk)
*Wednesday evening, Léa prepares her ship's next jump; on Sunday, Antor adds a system before the
session.*
1. Léa: **Maps** (**E-10**), « Galaxie d'Éneria » (« Galaxie d'essai » in the stub seed) ▸ **E-21**; a shared link to a system opens the same map centred on it, or « Page introuvable. » if she cannot read it. The map opens on systems she
   may read (all non-secret ones); she drags, pinches, hovers over (on touch: presses) a system: name and distance from the departure system she
   set, else from the galaxy's default reference (the system at the hexagon 0, 0 when she may read it, as the reference map measures, else the first system the GM defined).
2. She chooses departure and arrival: « Port-Sel » → « Vael », and engine (2). The path along public
   routes appears with its duration (« 7 cases · 4,5 jours »).
3. She copies the « Vael » link (stable address); the assistant, on request, calculates the same path.
4. Antor (E-21, GM mode; the galaxy was created from E-10 « Nouvelle carte » ▸ « Carte de la galaxie », not visible until he makes it so): he **places** a system in an anonymous hex (promotes it: name, notes, size,
   colour), **draws** a route to « Vael » (exact length) and types it « Pirate » (the type is optional), **draws** a territory marked secret, then
   switches to **Player mode**: the ghost system, private route and territory no longer exist.
   From the « Galaxie ▾ » menu he also renames the galaxy, makes it visible (« Rendre visible »; he can hide it again),
   changes its **seed** (« Graine… »: the undefined systems move, those he placed or promoted stay) and, apart,
   « Supprimer la galaxie… » (the dialog counts what will be erased).
   Léa, reloading the map at the next step, reads « Pirate » on the route while it is public; once Antor makes it private, she reads nothing of it.
5. « Document MJ… »: he chooses the « Galaxie — notes MJ » sheet (or creates one); the tool writes the managed « Document MJ » section there, GM-only. When he later places a system, the tool files an update **proposal** (« Proposition en attente »); the section changes only when he applies it, never on its own.
*Highlight*: the same journey, seen by Léa then Antor, does not follow the same route: the smuggling
route does not exist for her.
*Failure*: a type of 41 characters — « Le type de lien fait 1 à 40 caractères. » under the field, nothing sent; Léa searches for « Station fantôme » — no result, never « masqué »; a write refused while Antor's form is open (role lost, tool disabled) — the form keeps his input and says « Action refusée. »; he abandons the document proposal — « Proposer la mise à jour » comes back; Antor saves a system from a
stale version (modified meanwhile by the other GM) — « Ce système a changé depuis que vous l'avez ouvert. »
and « Recharger »; connection lost — the map keeps the displayed view, writing actions are disabled;
the density of generated systems never changes based on a territory she cannot see.

### P-19 — Design a ship (Antor, GM; Léa, Player, section author)
*Léa wants the « Vent d'Orak »; Antor creates its sheet and entrusts her with the design.*
1. Antor creates the **« Vaisseau »** sheet « Vent d'Orak » (E-8/E-9): free sections « Histoire » and « Notes MJ »;
   in **E-22**, « Nouvelle conception » on that sheet, hull chosen; the « Caractéristiques » section
   is created, managed by the designer, and he makes **Léa** its author.
2. Léa opens the **designer** from the sheet (the banner link) or the « Outils » bar, where she first sees the
   **list** of the designs she may read (E-22), then opens « Vent d'Orak »: she chooses an engine, a hold, a laser
   and a test lance; free power and mass, price, HP and AC recalculate with each choice; she adds a second test
   lance, a blocking alert appears (« Puissance insuffisante : −2 »), then disappears when she removes it. When the catalogue states the rules of the hull (`kanevas-outils-format-vaisseaux-fiches`, B-82), she also sets the **crew** (prefilled with the hull's minimum), reads the speed and the armour in the results, and sees that a fitting of too low a class for her hull raises the blocking alert « classe de coque 3 au moins » while a crew of 5 on a hull needing 6 only raises a watch alert and does not stop the save. A test
   element of mass 0,5 taken three times lowers the free mass by 1,5 (a hull of mass 7 reads « 5,5 »); a half unit too many reads « Masse insuffisante : −0,5 ». When the catalogue carries modifications at a percentage of the hull (`kanevas-outils-format-vaisseaux-effets`, B-83), she chooses a test modification at 10 %, reads « Ligne : 30 000 cr » and the armour change, sets the **points exchanged** between power and mass within the modification's maximum, picks the **target element** of a doubling, enters her **repair skill**, and reads the watch alert « réparation 2 au moins (1 choisie) » that does not stop the save, while a doubling with no target raises a blocking alert. When the catalogue states the gaps of B-85 (`kanevas-outils-format-vaisseaux-ecarts`), a defence with a negative speed bonus lowers the speed she reads by exactly that number, a modification that changes armour and also asks for a repair skill applies its armour and raises the watch alert at the bound, a cargo stated per class reads the cargo of the chosen hull's class, and the system engine reads its 10 % reduction in the line's cost. When it states the gaps of B-86 (`kanevas-outils-format-vaisseaux-suite`), the system engine's reduction can be read on the hull's cost, an optimised cargo hold lightens by its percentage, a per-class armour reads the chosen hull's class, a specialised mounting and an overload change the emports and the power of the weapon they aim at, and an exchange rounded per installation reads whole units of mass. When it states the gaps of B-87 (`kanevas-outils-format-vaisseaux-regles-livre`), which replace the four effects just named, optimised holds lower the free mass by a tenth (rounded up) and double the cargo she reads, reinforced armour adds its value and her repair skill to the armour, a specialised mounting takes half the power and the mass of its weapon (at least 1 each), and an overload taken several times adds up. If an imported file states one of these fields wrongly (an unknown effect, a percentage out of range, a parameter without its effect), the import report names the field with its refusal text (E-20) and applies the other rows, as in P-20; P-20 step 2 shows the same report.
3. She saves: the sheet (**E-9**) shows « Caractéristiques » under the « Générée par le concepteur de
   vaisseaux » banner linking to the tool; Léa cannot manually edit the text.
4. Later, Antor changes the jump range of the universe setting (or imports a catalogue of the universe): the design is
   « Calculée avec d'anciens réglages » on E-22 and on E-9, and its text has not moved. Léa opens it: the workshop shows the
   result **stored** in the section, the banner and « Recalculer ». She confirms: the text and the figures take the new
   calculation together. Until she does, nothing is rewritten; Roxane, who only reads, sees the banner and no button. An
   « Enregistrer » after an edit also brings the design up to date, and the banner says so.
5. Antor chooses « Générer les fiches de règles… » in E-22: seven sheets of type Règle appear (one per kind of element,
   « Règles — Armes », « Règles — Moteurs »…, and « Exemples de vaisseaux », the examples of the catalogue replayed
   through the same calculation), each with one managed section, readable and uneditable. Run again, it updates without a
   duplicate. Antor then masks an element, or reimports the universe catalogue with a changed weapon: the sheets he
   concerns **propose** their update (E-9, E-12), which he accepts or ignores; their text changes only on his agreement.
   Players read these sheets with what *they* may see: a masked element is absent, and so is any example that uses it.
   In the first slice, Léa shares the ship link with Roxane, a player
   who has no design of her own on it: Roxane reads « Étoile du soir » (Léa's second design, on a hull of the system, which she may read) read-only, with « Enregistrer » and « Annuler »
   absent, and « Vent d'Orak » is « Page introuvable. » for her (not hers to read).
6. *(kanevas-concepteur-vaisseaux, B-90 to B-94; Léa goes on with the design of step 2, saved.)* **First, the compatibility (B-94):** a design saved before this epic (a line of specialised mountings carrying one `vise` for the whole line, written by an earlier slice) opens without error: each installation of the line shows that target in its own « Visée » row, the totals are those shown before, and nothing is rewritten until she saves; a design whose line had no target opens with the blocking alert of its line, « Choisissez l'élément visé » (with its count, « (1 installation sur 3) », when the line has several installations). Then Léa puts a weapon of class 3 on a hull of class 2: the blocking
   alert « Classe de coque inadaptée » refuses the save; she chooses a lighter weapon. She sets « dont joueurs » and « dont robots »
   and reads the crew cost per day and the robots' one-off cost (a robot without an automation fitting raises the blocking alert « Des robots exigent un système d'automatisation. »; she adds the fitting first, then the robots; more players than living crew, or a crew made only of robots, raise the two other blocking alerts of E-22); the results show the capacities the fittings give (hidden cargo,
   maximum crew, provisions, lifeboats) and each element's effect line. On a station there is no Spike drive to choose and the
   speed reads « N/A »; on another hull a speed malus reads « −1 » with the watch alert « Vitesse négative : malus aux jets de Pilotage »; an auto-targeting system beyond her number of weapons is refused with « Limite dépassée : … », and an element whose mass follows the hull factor weighs a whole number per installation, rounded up (B-90). She adds a specialised mounting and, in its « Visée » row (E-22), chooses which of her weapons it aims at (a second row for a second installation; a second specialised mounting on the same weapon is refused with « Cet élément est déjà visé par un montage spécialisé », while an overcharge may be aimed at it again); she adds a pretech modification, reads the components, the installation days and the Maintenance alert, and
   makes one mod part of the hull (refit), then reads its cost. Antor changes the price divisor, the yard pace, the daily pay or the daily food on E-20 (a cadence of 0 is refused with « Valeur hors limites. »): her
   design is « Calculée avec d'anciens réglages »; after « Recalculer » she reads « Chantier : N jours » (⌈price / pace⌉, 25 000 cr by default) for the new pace and the price « (÷2) » for a divisor of 2.
*Highlight*: budgets recalculate before their eyes, and the sheet's section stays consistent with what
is calculated.
*Failure*: a recalculation that fails — « Le recalcul n'a pas abouti. Réessayez. », the text unchanged; the usage removed meanwhile — « Vous ne pouvez plus recalculer cette section. »; connection lost — « Connexion perdue. », the buttons disabled. Antor disables the designer — the sheet shows « Caractéristiques » as text with « Outil
désactivé », without editing; Roxane opens Léa's « Vent d'Orak », which she cannot read — « Page introuvable. »;
two concurrent writes — the second refused with « Recharger »; calculating an invalid design —
blocking alerts (a doubling with no target, a second system engine), « Enregistrer » refuses and explains why; Antor withdraws the hull of « Étoile du soir » from the universe or masks « Lance d'essai » — the design keeps its text, the line says « Élément retiré de cet univers » and « Enregistrer » stays disabled (withdrawn), or Léa still sees the masked element on her design but does not find it in her choices; a save that fails reads « L'action n'a pas abouti. Réessayez. » and keeps every value typed (a forced « Intégrées à la coque » or « Modificateurs Int + Con » out of bounds is refused by the server the same way); on a phone, the catalogue is browsed in one column.

### P-20 — Migrate Éneria's current tools (Monsieur, Saturday, Mac and private repository)
*Current files (map, ships) remain usable; Monsieur wants to switch over.*
1. In `AntorFr/eneria` (private), a script converts files to the module format (`_outils/kanevas/`
   folder); converted output and reference values are versioned alongside.
2. With an API token scoped to « galaxie » then « vaisseaux » (**E-18**), he pushes batches; **E-18**
   shows created, updated, refused, each refusal with its field.
3. He replays: no duplicates. Tests on real data (every route and every example ship of the sources) run **in
   pods**, which read `eneria`; `kanevas` CI remains synthetic (Monsieur's decision, 2026-10-16). The two gaps the replay
   left open (B-86: the reduction's base; the new effects and the rounded exchange; then B-87: the four rules of the book) are closed by
   the format, not accepted: the replay is green only with none left open (B-79).
*Failure*: malformed element — refused with its field, the rest goes through; a token lacking the tool's scope —
refused (401/403 depending on the import API) and nothing written.

### P-21 — Remove a tool (Antor, GM, at a desk)
1. **E-20** of « Éneria »: he disables the designer. Ship sheets show « Caractéristiques » as
   text with « Outil désactivé »; the bar entry and tool addresses disappear for everyone.
2. Later he re-enables it: everything is there. Or « Supprimer les données de l'outil… »: the dialog says « 14
   conceptions, 3 éléments locaux de catalogue seront effacés »; at system level, it adds universes
   still using them.
*Failure*: a GM who is not the system owner does not see system data deletion.

### P-22 — Put Éneria's ships through the complete designer (Antor, GM, after the build)
*(kanevas-concepteur-vaisseaux; the build waits for `kanevas-synchro`, Monsieur's decision of 2026-11-15)*
1. At the Mac, **the conversion script** of the `eneria` repository (`_outils/kanevas`) reads the prototype's data and
   writes the catalogue (12 hulls, 6 drives, 40 fittings, 9 defences, 19 weapons, 18 modifications, 10 examples) and the
   14 designs; it states for each modification what it does, never which element it aims at. It pushes them through the
   import API with an API token of the GM's account that reaches the universe and carries the tool `swn/vaisseaux` (AD-144, B-65; E-23; P-20 steps 1 to 3; the script, the token and the report are P-20's).
2. **E-22** of « Éneria »: Antor opens a converted design, sees the price, HP, AC, power and mass of the prototype's
   reference figures, the capacities and the crew costs, and the sheet's section in step. The campaign's ships
   (`classe-hyperion`, `le-pie-rouge`, …) are opened and checked against their sheets.
3. *(B-93)* The ten examples carry no modification, so the book's rules of modification (components, installation days, Maintenance, refit) are read on the four campaign designs that carry some: Antor opens one, reads « Composants prétech », « Installation » and « Maintenance » and checks them against the ledger's § 13.1. Only if a converted design carries a specialised mounting or an overcharge (none of the prototype's ten examples carries any modification), **E-22** asks which weapon each installation aims at:
   the choice is on the design line and the section shows it. Otherwise the step is empty, and the rule is proved on constructed designs by the construction tasks (B-95, § 13 of `vaisseaux-regles.md`).
4. The report of the conversion says « 0 non converti »; the figures replayed on the real data are the proof of B-95.
*Failure*: a rule of the book that the catalogue cannot state stops the conversion with the rule named (the ledger's
row): this is what B-88 forbids to remain.

### From properties to sheets and links (`kanevas-fiches-liees`)

> *Decisions of Monsieur, 2026-10-25: a relation carries a **nature** from a finite list of the
> product, whose meaning Kanevas knows, and a free **qualifier**; the search and the sheets use
> the nature; a « Famille » type; an alive-or-dead mark on characters and creatures. Kanka was
> read for reference (connections in free text with a mirrored `two_way`, organisation members
> apart with a free `role`, a list of locations on a character): one mechanism here instead of
> three. No migration of the existing free relations: Monsieur redoes the import.*

- **B-63** — A relation carries two things: a **nature**, chosen in the product's list, specific
  to the pair (type of the source sheet, type of the target sheet) and whose meaning Kanevas knows
  in both directions — « se situe à » read from the place as « s'y trouvent », « membre de » read
  from the organisation as « membres » —, or no nature (a free relation, as today); and an optional
  free **qualifier** (« habite », « capitaine », « en exil ») that says more and decides nothing.
  The GM picks the nature when he links (E-9); the list offered is the one of the two types. A
  relation keeps its section, its audience and the two guards of AD-64. *(P-3, P-17)*
- **B-64** — From the sheet of a place, an organisation, a family — any sheet that natures can
  target —, the GM and the players see the **linked sheets**, grouped by nature read backwards
  and by type (« S'y trouvent : Personnages (12), Créatures (3) », « Membres : Personnages (8) »),
  each as a card line with its qualifier; on a place, « sous-lieux compris » adds what is linked to
  its descendants in the tree, saying from which sub-place; a reader sees only the relations he
  reads (the section and the source sheet, AD-64). *(P-17, P-6)*
- **B-65** — The **advanced search** (E-17) finds the sheets linked to a given sheet by a given
  nature (or by any relation), « sous-lieux compris » when that sheet is a place, combined with the
  type, the label, the words and — for the seven types that can be gone — the state filter (« vivants / morts », « intacts / détruits »…); the result
  is the list of E-17, under the same rights. *(P-17)*
- **B-66** — « **Famille** » is a type of the product's list (reglable, activated by default,
  icon `users`): a family is a sheet like a faction, members are characters linked to it by the
  nature « membre de ». *(P-17)*
- **B-67** — A sheet can be **gone**: a character or a creature is **mort**, a faction
  **détruite**, a family **éteinte**, a place, an object or a vessel **détruit** (decision of
  Monsieur, 2026-10-25 : one mark, a word per type). The GM sets it in place from the header of E-9
  (« Marquer mort » / « Marquer détruite » … and the reverse), it shows by a sober mark on the image
  of the card (E-8, E-17, the linked-sheet lines, the relation lines) and a badge with the type's
  word in the header, visible to whoever sees the sheet, with a filter per list (« Vivants / Morts /
  Tous » on characters and creatures, « Intacts / Détruits / Tous » on places, objects and
  vessels, « Actives / Détruites / Tous » on factions, « Vivantes / Éteintes / Tous » on families).
  No date, no cause: the text says the rest. *(P-17, P-6)*
- **B-68** — The **import API** pushes the nature and the qualifier of a relation, the « gone » mark
  (`disparu`) of a sheet of a type that carries it, and families (the protection of B-48 is withdrawn); the former free `type` of
  a relation is the qualifier. *(P-10)*
- **B-69** — The graph (E-11) and « Mentionnée dans » (E-9) read the nature where there is one:
  the link of a graph shows the nature's label, the qualifier after it; « Mentionnée dans » keeps
  the free relations and the links, the natured ones move to « Fiches liées » (B-64). *(P-6)*

### P-17 — Prepare a scene in a district (Antor, GM, Friday evening, office)

1. **Place** (E-9): he opens « Port-Sel ». The **« Fiches liées »** block says « S'y trouvent :
   Personnages (12) » ; il coche **« sous-lieux compris »** : « Les Docks », « Le Pendu Joyeux »
   add theirs, each with its district in grey and its qualifier (« habite »,
   « tient la taverne »). He spots those he has not played in a long time.
2. **Advanced search** (E-17): « lié à Port-Sel », « s'y trouvent » (the nature « se situe à » read backwards), sub-places included, type
   Personnage, « Vivants »: the list of the port's living; he narrows it with the label
   « contrebande ».
3. **Fiche** (E-9) d'un contrebandier : il relie « membre de » → « La Guilde des Brumes »,
   qualifier « passeur »; on the Guilde's sheet, « Membres : Personnages (9) » counts him;
   the Guilde's leader is « membre de » there with the qualifier « dirige » (« dirige » is not a
   nature : décision de Monsieur).
   He creates the **family** « Les Corvalis » (E-8, type Famille, B-66) and links Bran and Dame
   Ombeline to it by « membre de » (« aîné », « veuve »); on the Corvalis sheet, « Membres :
   Personnages (2) ».
4. An NPC died at session 12: on its sheet, **« Marquer mort »**; its card carries the mark
   in the grid and in « S'y trouvent », and « Vivants » no longer lists it. In the grid of
   characters (E-8), the filter « Vivants / Morts / Tous » (kept in the address) lists the dead
   only; if he picked the wrong NPC, **« Marquer vivant »** undoes the gesture.
*Highlight*: step 1, the place that shows at a glance who is there, sub-places included.
*Failure*: if « Marquer mort » fails, the sheet stays as it was and a message says so (E-9); he links « se situe à » an **object**: the nature is not offered for this pair of
types, the form shows only the natures of the pair (or « sans nature »); a relation whose
section is closed to the players does not appear in « Fiches liées » for Léa, nor in her
search, nor in the count.
- **B-96** — A system's map carries **non-celestial elements**: ship, city, station, base, or another kind from a short list. An element is placed
  by orbit and hour, or **on a body** (then it follows the body), links to its sheet when one exists (B-92), and the GM may set it **« Réservé au MJ »**, one by one:
  a hidden element is absent for a Player — no slot, no count, no line, no link from a sheet. The GM places, moves, names, completes and removes elements; the catalogue tools (B-94) read and write
  them under the same guards. Placing an element on a drawn system anchors it first (B-93). *Done when:* a Player reads the elements the GM left readable and none of the others, on the map, in the list and from the sheets.
- **B-97** — A GM can **hide a whole system**. For a Player the hexagon of a hidden system is **an empty cell on the galaxy map** (E-21): neither star nor name, no panel content, and the routes towards it
  are hidden too (a route is readable only if both ends are, no gap and no count); the system's own address answers « Page introuvable. ». A drawn system can be hidden: hiding anchors it (B-93) and the row written is promoted (`promu` true), so the neighbouring drawn systems stay exactly as they were
  and the hidden state is stored with its row. The GM sees and marks hidden systems (« MJ seul »). Inside a system a Player reads, **nothing celestial is hidden** (B-88).

### P-22 — Read and tend a star system (Antor, GM, at a desk; Léa, Player, on a phone)

Antor opens the galaxy (E-21) of Lame d'Ébène on the Éneria seed, taps a star and chooses « Ouvrir le système » (E-23).
With `kanevas-carte-spatiale-carte` the map is testable as a canvas, and the lists of `-systeme` stay under it as the text alternative: the same system as lists « Corps » and « Zones » (each line: name, type, orbit and hour), read alike by Antor and by Léa, with « Page introuvable. » for a hidden system. Its strong moment: Léa, on her phone, reads the very lines Antor read, anomaly included. Steps 1 to 5 below are those of the map: `-carte` brings the taps and the illustrations (step 1 without the sheet link, and the high-definition image of step 2), `-liens` the link and « Illustrer la fiche », `-edition` the drag and the names, `-elements` the ship. Moment fort of `-carte`: Léa, on her phone, taps a planet and sees its illustration sharpen, the same planet Antor sees.
1. **E-23** shows the star at the centre, three planets, a belt, a comet, and the exits. He taps the second planet: the panel shows its illustration,
   « Orbite 4 · 7 h », its type, and the link to its sheet when one exists (B-92). *Amended by `kanevas-vue3d-panneau`:* the illustration turns in 3D once its maps are in (its photograph until then, or for good on a browser without WebGL2); a horizontal drag turns round the planet, « Voir en 3D » opens it full screen; tapping one of its moons under « Autour » shows the moon in front of the planet. *Amended by `kanevas-vue3d-lunes`:* the moon's view starts zoomed on the moon, whatever its rank (a fifth moon included), the planet toward the bottom right as large as the moon's orbit makes it, the other moons at their place; going back in the planet's dialog frames all its moons.
2. « Voir l'illustration » opens the high-definition image (cached after the first time); « Illustrer la fiche » makes it the linked sheet's illustration, live: the sheet shows the body as the map draws it, and follows its changes, with nothing added to the media library (`kanevas-fiche-image-astre`: Léa, who reads the sheet, sees the image only while she reads the body's system — hidden, the sheet shows her no illustration at all; if Antor unlinks the body, the sheet tells him « L'astre de cette illustration n'est plus lié à la fiche. » and he replaces or removes it; if the write fails, the `Alerte` of E-23 and « Réessayer ». The moment that matters: Antor recolours Vael II in E-23 and the sheet, reopened, shows the new photograph with no gesture on it; the grid's tile follows too. On the sheet he may still « Remplacer » the image by a file, or « Retirer » it — the body stays on the map —; an image that fails to render reads « Image indisponible. ») (offered only on a linked body: for the planet of step 1 it is there because its sheet exists; otherwise he first links it, « Lier à une fiche… », then illustrates). « Délier » takes the link off at once.
3. He drags the planet to another hour: orbit and hour update, the change is saved (it **anchors** the system if it was only drawn, that is defines it — the dialogue
   says so first, B-93; the same dialog opens from the menu « Système › Ancrer ce système », and « Annuler » there leaves the system drawn). He may also enter the place by « Déplacer » in plane or hexagon coordinates, add a body or a zone from the menu « Système », remove a body (the dialog counts its moons) and set the transition radius. He names the planet (a drawn element has no name until he gives one) and links it to the sheet « Vael II ».
4. He places the ship « Aube-Brisée » on the second planet, orbit and hour following the planet, linked to its sheet (B-96).
5. **Moment fort:** Léa, on her phone, opens the same system: every body is there with its illustration, the new name and, from the sheet, « Sur la carte spatiale ». The ship is there
   too, unless Antor set it « Réservé au MJ »: then there is no empty slot and no count.

*Failure path:* an illustration that cannot arrive → the blurred version with « Illustration indisponible. » + « Réessayer »; the server does not answer → « Impossible de lire ce système. » + « Réessayer », or the list already read under « Connexion perdue. »; the core fails to load in the browser → the map is replaced by the list of bodies (text, illustrations by the server) and
« La carte ne peut pas s'afficher ici. » (E-23 states); a body moved by another GM meanwhile → « Cet astre a changé depuis que vous l'avez ouvert. » + « Recharger »; an orbit or hour out of bounds in « Déplacer » → « Orbite invalide. » and nothing saved. A link that fails → « Impossible d'enregistrer. » with « Réessayer »; the sheet deleted while he chose → « Cette fiche n'existe plus. »; an illustration that cannot be added to the sheet → « L'illustration n'a pas pu être ajoutée. » + « Réessayer »; Léa, before a body whose sheet she cannot read, sees the body with no link at all.

### P-23 — Tune the generator (Antor, GM)

From E-21 « Réglages du générateur… » opens **E-24**. Antor lowers the comet frequency, widens the planets of red dwarfs, and then, on the « Aspects » tab, changes the palette of the « glace » type
and saves it (no count, nothing moves: only the pictures change). Before applying the generator values, E-24 says « 214 systèmes tirés changent d'intérieur. 12 systèmes définis ne bougent pas. » *Moment fort:* the live thumbnails of three sample systems
redraw as he moves the sliders. *Failure path:* a value out of range is refused at the field with the bound; a seed change asks the confirmation of E-21; a save that fails keeps the draft and offers « Réessayer »; leaving with an unapplied draft asks « Quitter sans appliquer ? »; a lost connection makes the form read-only without losing the draft.

### P-24 — An external agent completes a system (agent with a token, GM watching)

The GM asks his agent (via kanevas-synchro's MCP) to flesh out a drawn system. The agent reads the system (all elements, coordinates, links), completes the aspect and the description of a body,
names it, links it to an existing sheet, then **anchors** the system. *Moment fort:* the GM reloads E-23 and sees the named body, its link and the « Défini » mark. *Failure path:*
a token whose creator is no longer GM, or an unknown system, gets the usual `jeton_invalide` / `introuvable` (AD-103); a body asked at an orbit out of bounds is refused with its code.

### P-25 — Take over Éneria's map (Monsieur, Saturday, Mac and private repository)

From the private Éneria repository, a script reads `atlas/systemes/*.yaml`, `systemes.yaml` and `astres.yaml` (the ships, cities and stations of a system's file travel as its `elements` list), and sends them to the import API of the target galaxy
(the galaxy already created on Éneria's seed by the conversion of P-20); the batch report counts created, unchanged and refused elements (bodies and map elements alike, each by its key). *Moment fort:* the GM opens the galaxy and a system of
the lore and finds Éneria's bodies at their places with their illustrations. *Failure path:* a refused element is reported with its path in the file and nothing is half written (as P-20).

### P-jeton-unique-1 — One key for the galaxy and the sheets (Monsieur, GM, Éneria's import)
1. On « Mes jetons d'API » (E-23) Monsieur chooses « Créer un jeton », names it « Import Éneria », and in « Ce que le jeton peut faire » leaves « Contenu » checked and checks « Galaxie ». He picks « Une liste d'univers » (Éneria, lecture + écriture) and creates it; the value is shown once.
2. His script uses that one key: it imports the galaxy (`PUT …/outils/swn/galaxie/…`, batch opened with `?outil=swn/galaxie`) and writes sheets (`PUT …/fiches/<cle>`, batch without `?outil=`). No second key, no second variable in the script.
3. *Alternative:* he prefers one key per script (a content key for the lore, a tool key for the galaxy): the same form, one box each. Nothing forces either choice.
4. *Failure path:* nothing checked → « Cochez au moins une permission. » and nothing is created. A key without « Galaxie » on the galaxy route: 401 `jeton_invalide`, as today. Tokens made before this slice work as they did.

### P-22 — Bring Kanevas up to date from the Éneria base (Monsieur, GM, a Saturday, Mac)
1. The script opens a batch (`POST /lots`), then reads the lists of sheets, files and maps (B-105,
   B-90) and compares each fingerprint with the one it kept at its last run. A file sent again
   without its visibility keeps the one Kanevas holds (B-91).
2. A sheet whose fingerprint moved: the script reads it (B-106), sees what the GM changed in Kanevas
   (« Velarion LUMA-7 » renamed, its Description rewritten), and tells Monsieur, who carries it into
   the base. A sheet born in Kanevas is listed too, with its key and marked « née dans Kanevas »; a
   sheet missing from the list was deleted (its line is in the history, B-102).
3. For what changed in the base, the script writes only that: a renamed header field (B-107), the
   section « Relations » deleted on 130 sheets (B-108), a relation whose nature changes (B-109) — each
   with the fingerprint it read (B-110).
4. A write refused because the sheet moved meanwhile: the script reads it again and retries, or
   leaves it to Monsieur. Nothing was written.
5. The 17 « map » sheets of the base become maps (B-112), each attached to its place, ship class or
   adventure, with its caption as text; the batch is closed and E-18 shows its counts, maps included.
   Failure: a background over the instance's limit is refused with its key, the rest goes on.

### P-23 — Tidy a map (Antor, GM; the admin for the limit)
1. On « Cartes de combat de Tyros-7 » (**E-11**), Antor reads the text, edits it, puts a sentence in a
   GM block, and attaches the map to the sheet « Tyros-7 »; on Tyros-7 (**E-9**), the block « Cartes »
   lists it. Léa, a player, sees the map on Tyros-7 once it is visible, and its text without the GM block.
2. A background of 90 MB set on the frame of **E-11** is refused (« Image trop lourde : 75 Mo au plus. »): the admin raises the limit on **E-5** (B-89), Antor sets it again on E-11.

### P-24 — Work the lore with an agent (Monsieur, with his agent, a session on the Mac)
1. At the start, the agent exports Éneria (B-92) into its local copy, then downloads the images whose
   fingerprint changed; during the session it checks the list « changed since » the export (B-93).
2. Monsieur asks for a coherence review of Sevrak: the agent searches the passages (B-98) through the
   MCP (B-97), reads the sheets that mention `personnage:sevrak` (B-97), and shows the contradictions.
3. They decide together, in the agent's worktree; once Monsieur says go, the agent writes each change
   through the MCP, with the fingerprints it read (B-107 to B-110). A write refused because the sheet
   moved: the agent reads it again and asks Monsieur.
4. The agent creates « Les Veilleurs », a faction: Kanevas gives it `faction:les-veilleurs` (B-99),
   which the agent writes into its faction data; the agent's data cite sheets by key
   (`lieu:ormevane`), and Monsieur opens `/univers/eneria/lieu/ormevane` (B-101) to read what it wrote.

### P-25 — Manage one's tokens (Léa, player; Antor, GM)
1. Léa opens « Mes jetons d'API » (**E-23**), creates « Agent de Léa », « tous mes univers », in
   « lecture » (B-94); she copies the value shown once — the strong moment: it is never shown again. A save that fails says
   « Impossible d'enregistrer. » and keeps her entries; a change on a token revoked meanwhile says « Ce jeton est révoqué. ».
2. A token of Léa's misbehaves in Éneria: Antor asks the admin, who on **E-5** adds to the token's « tous mes
   univers » (« Tous les univers du compte » on E-5) the exception « Éneria : — » (B-95); Léa's page shows « Modifié par l'admin », her other
   universes unchanged, and so will every universe she joins later.
3. Léa changes the accesses and the permissions of her token (« Modifier les accès », E-23; she adds the Galaxie tool to a
   token that had « Contenu » alone): the pill goes, the value is
   unchanged and her script keeps working with it. Later, her import script no longer needs content: she unchecks « Contenu », and the script gets 401 `jeton_invalide` on the content routes from its next request. The admin can do the same on **E-5**, which marks the token « Modifié par l'admin » on her page. If she loses the value before copying it, there is no way to read it again: she revokes the
   token (« Révoquer », confirmation) and creates another.
4. Another token, forgotten by its owner, still works: the admin revokes it on **E-5** (confirmation naming
   the token and its owner); its owner then reads « Révoqué par l'admin » on E-23, and the script gets 401
   `jeton_invalide`. Antor, a GM, sees none of these tokens and has no gesture on them.

5. *(`kanevas-jeton-administrateur-main`, B-jeton-admin-1)* Monsieur, the instance admin, opens **E-23**, creates « Agent d'instance »,
   « Tous mes univers », and picks the third level « Administrateur » (the note says what it opens); the token reads « Tous mes univers —
   Administrateur ». His script reaches `/api/v1/instance/…` with it (a « Lecture + écriture » token gets 403 `niveau_insuffisant` there).
   *Failure paths*: Léa, not the admin, never sees the segment; if Monsieur leaves the admin group and does not sign in as admin within a
   session's life, the token reads « Administrateur — inactif (compte non administrateur) » on E-23 and E-5 and its script gets 403
   `niveau_insuffisant` on the instance routes, while its universe routes keep working.

### P-26 — See who changed what, and undo a mistake (Antor, GM, the day after)
1. On « Historique » of Éneria (**E-24**), Antor filters on the token « Agent Éneria » (B-102): twelve
   lines yesterday evening, one of them « Section Histoire de Sevrak réécrite ».
2. He opens it, compares with the previous value, and restores it (B-103); the history now carries his
   restoration. A sheet deleted by mistake two weeks ago: he reads its sections in the history and
   copies back what he needs.
3. He changes the key `lieu:ormevane-2` to `lieu:ormevane-la-noire` on E-9 (B-99), and the universe's
   identifier `eneria-v2` back to `eneria` on E-14 (B-100); the former addresses still open the sheet.

### P-27 — Read a system as a map (Antor, GM; Léa, Player — `kanevas-carte-rendu`)

Antor opens Clyra from the galaxy: the map takes the whole window below the header over a starfield (B-120); he presses « Plein écran » to have the header and the sidebar covered too, zooms to a body with « + » or the wheel, and leaves with Escape, back at his scroll position (on a phone that refuses the API, the map takes the window by layout). The star is a modest disc with its halo; the
bodies are at the scale of the orbits (B-113), each with its allure: a violet world with turquoise glow, a giant with its rings turned toward the
sun, a belt as grains of rock, a nebula as a soft orange gas with asteroids; the sky behind is tinted by the system's veil and the twelve hours are marks on its rim. The names are there, never hidden by the corona. *Moment fort:* the
comet of the system crosses the transition zone on a long ellipse, tail away from the star; he chooses it, its trajectory turns gold, its illustration
and text open in the panel. A jump point shows an arrow, « 3 cases » and the colour of its route; he clicks it: the neighbour's portrait, « Enter the system ». Léa, on her
phone, sees the same map with what she may read. *Failure path:* a setting the core does not render is named in the import report; a comet whose perihelion is missing or too large is drawn with a bounded perihelion, one on its star has its tail straight up, and none is ever hidden (no body has a secret); a hidden system is
absent for Léa, and so are its name and its route; an invalid veil or a belt without rocks changes nothing but the tint and the grain count, with no error; a map that does not load shows « La carte ne peut pas s'afficher ici. » and « Réessayer », and a lost connection shows « Connexion perdue. » on the map and disables the writes, as in P-28.

### P-28 — Cross the galaxy (Antor, GM; Léa, Player — `kanevas-carte-rendu`)

The galaxy opens on the whole known zone, centred, with the names of the defined systems, differing in size and colour; the drawn stars show their class.
In the map, Antor chooses « Zones » (all, none, default) and sees the Pirates zone in red, routes in the colour of their type; he types « Lyb » in the
search and the map goes there. *Moment fort:* he double-clicks a system: it opens on its map; « Galaxy » brings him back to where he was. In « Voyage » mode he
picks two systems and reads the duration by engine; Léa has « Consulter » and « Voyage », and a link he copied in `?mode=voyage` opens there. On a system map the same mode offers a jump point's card as arrival. *Failure path of the travel:* a lost connection or a server failure says so and keeps the choices; a jump beyond the reach says so, two identical systems or no path say it too, and the choices stay. Léa sees only what the GM lets her see (B-97). *Failure path:* a hidden zone does not hide the routes that cross it from the list; no system → the empty sky says so. *Plein écran* works as in P-27 of this feature (`kanevas-carte-rendu`, not the battlemap's), and « + » stops when a hexagon fills the window. She opens a system's panel and reads its star, « Étoile de classe G — jaune », with no field to change. She too has « Zones », opens the map on the zones the GM marked to open with it, reads the legend of the four route types (no « MJ seul » line), and a click in the void of a zone selects nothing. *Other failures:* a zone block that does not arrive → « Impossible de charger une partie de la carte. »; a map that does not load shows « La carte ne peut pas s'afficher ici. » and « Réessayer », with no full-screen button; a lost connection shows « Connexion perdue. » on the map and disables the writes.

### P-29 — Share a place (Léa, Player; Antor, GM — `kanevas-carte-rendu`)

*(This id is shared with « Play remotely » of `kanevas-battlemap`, further down: the two are cited by their title where it matters.)*

1. On the system map (E-23), Antor selects Clyra II: its panel opens.
2. In the panel he presses « Copier l'adresse » (E-23): the toast « Adresse copiée. » confirms; the address carries the body's `cle` and never the player mode.
3. He sends it to Léa, who opens it (signed in, with a role in the universe): the system of Clyra opens with Clyra II chosen and its panel open, floating over the map (a bottom sheet on her phone); Escape closes it, the map stays where it is, and she can go to full screen and zoom on the body from there. *Moment fort:* the link lands on the body, not on the galaxy.

*Failure paths:* the browser refuses the clipboard → the address is shown in the panel to copy by hand, no toast; the system is hidden from Léa, unknown, or she has no role in the universe → « Page introuvable. », byte for byte like an unknown one (no body has a secret of its own: a body is unreadable only when its system is); a `cle` that is no body of a readable system → the same « Page introuvable. »; Léa not signed in → she is sent to the sign-in page and, once signed in, lands on the home page: no return address is kept, she opens the link again.

### P-30 — Prepare and correct the map (Antor, GM; his script)

In « Créer / modifier » mode Antor places a system, draws a route, moves a body by hand (B-121): Escape during the drag abandons it, a written move can be undone by « Annuler le déplacement », and switching to Player mode takes the writing modes away without a reload. On a defined system he sets its **star** — class, continuous size, optional free colour — in the system's dialogue (B-117), and on each zone of the galaxy the switch « Affichée à l'ouverture de la carte » (B-118). His atlas script pushes the new
format (B-122) and the bodies' settings; the report names the settings that stay unrendered. On his system map he then sees what the format said: the planets of a companion round it, a moon at its hour round its planet, a star gone as a dim remnant (« Étoile disparue · <class> » in the list), and under « Lieux » in a body's dialog the elements put on it; Léa, a Player, reads the same except the elements reserved to the GM. *Failure path (the dialogue):* a colour typed « violet » is refused under its field (« Couleur invalide : #rrggbb attendu. »), nothing is saved and the other values stay typed. *Moment fort:* the recipe: both maps side by side at the same framing, and Monsieur judges (B-123).

### The battle map (`kanevas-battlemap`)

> *Decisions of Monsieur, 2026-11-11 (triage): a dedicated tool of the tool registry (`kanevas-outils`);
> a Rust core compiled to WebAssembly, no separate service; the table first, then remote play; an image
> engine that makes **assets only** — a map is a composition, never one generated picture. Inspired by
> Dungeonfog, which Monsieur is not satisfied with: its principles (asset libraries, layered composition,
> a table display), done better. Ids B-96…B-110, P-26…P-29, E-25…E-30, AD-150…AD-165 are this epic's; the
> sibling epic `kanevas-carte-spatiale` holds B-86…B-95, P-22…P-25, E-23…E-24, AD-138…AD-149.*

- **B-96** — Each universe has an **asset library**: pictures of a **category** (object, vessel, scenery,
  floor texture, wall texture) that a map knows how to place. An asset carries a name, its category, its
  **footprint in cells** (width × height, whole cells; a floor or wall texture has none), whether it is
  **seen from above** (an asset that is not top-down is flagged and still usable), free tags, and is a file of the media
  library (B-54), so it keeps its visibility rule. The GM and the players read the library (a player sees
  the assets the GM left visible); only the GM writes it. *(P-26)*
- **B-97** — The GM **adds assets by hand**: dropping images in the library (several at once, each
  named from its file and given the category chosen for the drop), picking images already in the media
  library, then correcting any property one by one or by selection. Removing an asset used by maps first
  says on how many maps it is placed. *(P-26)*
- **B-98** — Each universe has an **art direction**: a text (Markdown, the style, palette, mood, what to avoid) and
  **reference images** (media-library files). The GM edits it by hand; the assistant can propose and write it on
  request, the previous text being kept one step for « Annuler ». Players do not see it: its reference images and the draft files are GM-only files of the library. *(P-26)*
- **B-99** — **Optional — batch generation**: the GM lists the assets he wants (a name, a category, a
  footprint, an optional hint each; or asks the assistant to draft the list from a theme), starts a **batch**
  and the image engine makes them one after the other, each prompt built from the art direction. Each result
  lands in the library as a **draft** to accept, regenerate with a remark, or discard; nothing enters a map
  before it is accepted. The batch shows its progress, the GM can **stop** it (every line not yet accepted is discarded after a confirmation, drafts and failures included — AD-157), and it survives a restart: the line that was running and the lines still waiting are marked *interrupted* and the GM resumes them with one click, never silently. Without an image engine the
  entry is absent and everything else works with a library filled by hand. *(P-26)*
- **B-100** — The assistant has **dedicated skills** for the tool (writing an art direction, briefing an
  asset batch, composing a map from the library): instruction documents shipped with the tool, which it loads
  on demand, so that an agent that knows nothing of battle maps does the work in the universe's style. *(P-26, P-27)*
- **B-101** — The GM **composes a map**: a grid (size in cells, cell size in pixels of the reference raster, 70 by default; both editable later, a reduction refused while elements lie outside the new limits), **floors**
  painted by texture, **walls** drawn along the cell edges (with doors as a wall variant: a door is a drawn passage that stays a limit for a room and has no open / closed state), **assets placed**
  anywhere on the grid (snapped to the grid or free, a switch of the editor, rotated by quarter turns, mirrored, scaled), organised in **layers**
  (floor, walls, objects, plus layers the GM creates, renames, orders and deletes, each of a type floor, wall or object). The map is saved as the GM works. *(P-27)*
- **B-102** — The editor has the comforts of a real tool: select several elements and move, duplicate (copy / paste), delete them;
  **undo and redo** (this session); a layer can be hidden, locked, or made **GM-only** (its content never
  reaches a player); zoom and pan; a search in the library from the editor. *(P-27)*
- **B-103** — The **assistant composes a map** from the library on request (« une taverne de 20×14 cases,
  deux salles, une cave »): it uses only assets of the library, creates the map, and the GM opens it in the
  editor and retouches it by hand. A request that needs an asset the library lacks says which one. *(P-27)*
- **B-104** — A composed map is **one of the universe's maps** (E-10, with its visibility); an **element** of the document (E-28) or a **token** of the table (E-29) can
  be linked to a **sheet** of the universe; from the map, a reader opens it under the usual reading rules (AD-64), in the GM's
  and the players' play screen (E-29) — not on the table display (E-30), which has no control. *(P-27, P-3)*
- **B-105** — **At the table**: the GM opens the map in play mode and a **display for the players**
  (a second screen — a TV, a tablet — opened on the same account type, chrome-less) shows it, **driven by the GM**: he
  chooses what part of the map is shown (zoom and position) and which layers (a layer menu of the play screen). The table account is any member account of the universe (a player member left logged in on the TV, or the GM in a second window): the display always shows the player view. *(P-28)*
- **B-106** — **Tokens**: the GM puts tokens on the map (from a character or creature sheet, an asset of the library or
  a plain disc with a name; « Ajouter un pion » in the play screen), moves them, shows or hides them, removes them, links a sheet to one. Each token may belong to a player. *(P-28)*
- **B-107** — **Fog of war**: the map starts hidden to the players; the GM **reveals** areas by hand (painting
  cells, revealing a rectangle or a whole **room**: the area enclosed by the walls and doors around a clicked cell), and can hide them again. What is hidden is never sent to a
  player's device. *(P-28)*
- **B-108** — **Remote play**: each player opens the map on his own device and **moves his own token**;
  every screen — GM, table display, other players — updates within a second or two, with no reload. A player moves
  only tokens that belong to him. Where the GM has switched remote play off (E-20), the players still follow live but only the GM moves tokens. *(P-29 « Play remotely »)*
- **B-109** — The state of a table (tokens, fog, view) is **kept between sessions**: the GM resumes the map where
  he left it, and can reset it. A lost connection never loses the state and the screen says so. *(P-28, P-29 « Play remotely »)*
- **B-110** — The tool follows the registry: the GM enables it per universe (E-20), sets who sees it (hiding the library from a role hides its entry and panel, not the maps, which stay readable by whoever sees them), the assistant tools
  disappear when it is disabled, and « Supprimer les données de l'outil… » counts what it will erase. *(P-26, P-21)*

### P-26 — Fill a library in the universe's style (Antor, GM, Sunday evening, office)
*« Éneria » is dark science-fiction, painted, worn metal; he wants a library for his ship interiors.*
1. **E-26**: he writes the art direction (or asks the assistant — « Demander à l'assistant » opens E-12 with the request —
   which writes a text from the universe's sheets; E-26 shows « Texte modifié par l'assistant » with « Annuler », he corrects
   the text or cancels it) and adds three reference images from the media library.
2. **E-25**: he drops fifteen images he already owns (Dungeonfog assets he bought, if any): each lands with the category
   of the drop, he fixes footprints in a selection (« 2×1 » for the bunks).
3. For what is missing he opens **E-27**: twelve lines (« Couchette », « Console de commande »…), « Lancer » — twelve drafts
   arrive one by one, each shown on a neutral grid; he accepts nine, regenerates two with a remark (« plus usé »), discards one.
4. The next day the assistant, asked for « dix décors de station abandonnée », drafts the list through the dedicated skill: the
   answer carries « Lot préparé : 10 assets » and « Ouvrir »; in E-27 the batch waits as « Préparé », he starts it there.
5. Léa (player) opens **E-25** and finds the assets Antor left visible; nothing to write, no art direction. If the library loads badly she reads « Impossible de charger la bibliothèque. » and « Réessayer »; if it is empty, « La bibliothèque est vide. ».
*Highlight*: step 3, the drafts that appear one by one in his style.
*Failure*: no image engine — the generation entry is absent, steps 1 and 2 stand; a batch is already prepared or running — the assistant answers « Un lot est déjà préparé ou en cours. Ouvrez-le dans la génération. »; « Annuler » after a hand edit elsewhere — « Ce texte a changé depuis que vous l'avez ouvert. » and « Recharger »; offline — « Annuler » is disabled; the cancellation fails — « L'annulation a échoué. Réessayez. »; the assistant is unavailable (no token) — the button « Demander à l'assistant » is absent, steps 1 to 3 stand by hand; one asset fails — its line says « Échec »
with « Réessayer », the others go on; the batch is interrupted by a restart — the running line is marked
« Interrompu » and « Reprendre » restarts it; a file that is not an image — refused with its name; removing an asset says on how many maps it is placed; the art direction was changed elsewhere — « Ce texte a changé… » and « Recharger »; a ninth reference — refused; the library holds 5 000 assets — « Bibliothèque pleine ».

### P-27 — Compose a map (Antor, GM; the assistant)
1. In **E-10** he chooses « Nouvelle carte » ▸ « Carte composée » (the tool enabled): the dialog asks a name and a size (30 × 20 cells); **E-28** opens.
2. He paints a floor, draws the walls of two rooms with a door, drops consoles and bunks from the library panel, puts the
   consoles on an « Objets » layer, a hidden trap room on a GM-only layer; he undoes a wrong wall.
3. Another map: in the assistant (E-12) « Compose une cantine de 20×14 avec une cuisine et une réserve » — the assistant
   answers with a link; **E-28** shows the map, he moves two tables and replaces a floor.
   *Detail of `kanevas-battlemap-editeur` (steps 1, 2 and 4).* Step 1: the dialog's « Créer » opens E-28 on a map with the layers « Sol », « Murs », « Objets », the Sol tool armed and the hint of the empty map. Step 2: Antor chooses a floor card in the Bibliothèque tab, paints a rectangle (shift-drag), picks Mur and drags the outline of the first room, then the second, Porte and clicks one segment; he picks two console cards, places them (the editor moved the active layer to « Objets »); « Nouveau calque » ▸ « Réservé au MJ » (type Objet, « MJ seul » on) takes the trap room's elements; a wrong wall is undone with Ctrl+Z; the saving indicator reads « Enregistré » a second after each gesture. Step 4: he selects a console, « Lier une fiche… », types « Terminal », picks the sheet; « Ouvrir la fiche » opens it. He closes the tab and reopens the map from E-10: everything is there (a floor, six walls and a door, two objects, the GM-only layer). Failure paths: a second tab writing first — « Cette carte a changé » + « Recharger »; a network cut — « Enregistrement impossible, nouvelle tentative… » and the work kept; a resize that leaves an element out — « Des éléments sont hors des nouvelles limites. ».
4. On the console **element** (E-28, Properties) he links the sheet « Terminal de la passerelle »; at the table a player will open it from the map (E-29). A token is linked in E-29.
*Highlight*: step 3, the assistant's map that he keeps by hand.
*Failure*: a player asks the assistant for a map — it answers that this is the GM's, nothing is written; the library lacks a kitchen asset — the answer names it and builds the rest; the assistant is unavailable — no panel, the map is made by hand (step 1); two writes at once — the second says
« Cette carte a changé » and « Recharger »; the map is full (limits of AD-163) — « Carte pleine »; an asset removed meanwhile — a
placeholder « Asset retiré » for the GM, absent for players. Removed assets are counted on confirmation (« Utilisé sur 3 cartes »).

### P-28 — Play at the table (Antor, GM; the table display; Léa and Roxane at the table)
1. **E-29**: he opens the map in play mode; on the TV, **E-30** (opened once on a member account of the universe, the table account) shows « En attente du MJ ».
2. He shows the map: the display follows his zoom and the layers he chose; the fog hides everything but the entrance; with « Ajouter un pion » he places three tokens (Léa's
   Mira from her sheet, Roxane's Vox, a guard as a plain disc), gives two of them their owner.
3. The party opens the door: he reveals the room by painting it; the guard token is shown; he moves it.
4. At the break he leaves; the next Saturday he reopens the map: tokens and fog are as he left them.
*Highlight*: step 3, the room that appears on the TV.
   *Detail of `kanevas-battlemap-table`.* Step 1: « Jouer » in the editor opens E-29 and creates the table; « Écran joueurs » opens E-30 in another window (or the TV's browser), whose account is an ordinary member of the universe. Step 2: with « Vue partagée » on, his zoom is the display's; « Ajouter un pion » ▸ Fiche (« Mira »), Asset, Disque (« Garde »), and « Propriétaire… » on two; the fog is the black ground at the display. Step 3: « Révéler » ▸ Pièce, a click in the room: it appears on the display within two seconds; the guard, in it, is seen; he drags it. Step 4: next Saturday « Jouer » finds the tokens and the fog as left; « Réinitialiser la table… » empties them. A player opening the map from E-10 reads the same revealed map on E-29, and « Suivre le MJ » is on.
*Failure*: the display is closed — the GM sees « Aucun écran joueur connecté » (not an error); connection lost — the GM's
screen keeps the map, actions disabled, « Connexion perdue. », and the state resumes on reconnection.
   *Also in step 3 and 4*: « Masquer » paints the fog back, « Effacer la vue » returns the display to « En attente du MJ », « Ouvrir la fiche » on Mira's token opens her sheet in a side panel, « Lier une fiche… » / « Délier » and « Retirer le pion » edit a token. Other failures: « La partie n'a pas commencé. » (a player or the display before the GM's first « Jouer »), « Cette table a changé » ▸ « Recharger », « Table pleine » at 200 tokens.

### P-29 — Play remotely (Antor, GM; Léa and Roxane, each at home)
1. Each player opens the map (E-29, player mode) on her phone or computer; she sees what has been revealed and her token.
2. Léa drags Mira: Roxane and Antor see it move; Léa cannot move the guard.
3. Antor reveals the corridor: both screens uncover it; he scrolls the shared view and chooses « Suivre le MJ » or not (per
   player, kept in her browser).
4. Roxane loses her connection: her screen says so and rejoins by itself, with the current state.
5. Antor switches « Jeu à distance » off (E-20, the card of `battlemap/cartes`): the players keep following live, their rings and drag go, the line « Seul le MJ déplace les pions. » appears; switched on again, they come back.
*Failure*: a player who owns no token (or the table account) sees the map and moves nothing, with no hint (remote play on; with it off she sees the line « Seul le MJ déplace les pions. » like everyone); a player moves a token that is not hers — refused, the token goes back, « Ce pion n’est pas à vous. »; a stale
version — silently refetched; the GM hides the map (E-10) — « Page introuvable. » for the players.

## Out of scope

- *(`kanevas-synchro`)* **A list of the keys deleted since the import**, as such: refused — a script
  sees a deleted sheet by its absence from the list (B-105), and the history keeps the deletion 90 days
  (B-102; B-40 amended by Monsieur, 2026-11-01). **Removal by omission** (« this list of sections is
  complete »): refused, a removal is targeted (B-111). **A mark on the relations the import created**:
  refused (2026-11-01). ~~The import writing a section born in Kanevas~~: every section has a key since the extension (B-104).
  **Importing map tokens and graph maps**; **one map per image** is the script's choice.
  **Free fields per sheet**: refused — positions of systems belong to the galaxy tool (`kanevas-outils`),
  sources go in a GM-only section keyed `sources` (2026-11-01). **A batch of proposals reviewed in
  Kanevas, and an all-or-nothing grouped write**: refused — the tool reviews with Monsieur and writes
  one by one (2026-11-01). **A read-only token scope**: none; a token's level is chosen per universe
  (B-94). **OAuth through Authelia for the MCP** (claude.ai connectors): deferred. **Restoring a
  deleted sheet** by a gesture: out.

- **Tools in `kanevas-outils`** *(Monsieur's decisions, 2026-10-15 and 16)*: the **faction turn manager** (epic `kanevas-factions`, with
  per-turn faction overlays on the map), the **shared journal and dice** (next epic), **printing** (a core feature, later),
  user **JSON export or import of a design**, **podcasts**, **offline maps**, **hot-loading** third-party code, a
  **generic tool engine**, and the **campaign link** (timeline, public part) deferred to faction turns. A player does not create a sheet
  (existing rule): the GM creates the ship sheet, the player designs as the section author.
- *(kanevas-taille-images)* **A free size in pixels, cropping, a caption and a gallery** for the images of a
  text: three standard sizes and three placements cover the need; reopened if a GM asks for more.
- **Live play**: no initiative or animated combat; the table remains physical. *(Amended by
  `kanevas-battlemap`: a hand-driven fog of war and a table display are now in, B-105…B-108.)*
- *(kanevas-scenarios)* **A calendar of sessions** (dates, who was there) and a **play log per
  scenario** (« joué le 12 octobre avec Léa et Mira ») — the status says where an adventure
  stands, not when; reopened if the GM asks for the history of a campaign.
- *(kanevas-fiches-liees)* **The attitude of a relation** (Kanka: −100..+100 and a colour), the
  **hierarchical superior** of a member and the **pin** of a relation; the **status** of a
  membership (current, former) goes through the qualifier or the removal of the link — decisions of
  Monsieur of 25/10; **a date or cause of death**: the text; an assistant tool that
  links or searches by link; two-way relations created in mirror (the reverse direction is read, it
  is not stored).
- *(kanevas-scenarios)* **Status automation** — no status moves by itself (a CR written, a date
  passed): the GM sets it.
- **Structured characteristics** (combat sheet, statistics): an attachment in V1; dedicated
  sheet types later.
- **Deleting** a campaign, scenario, report, map, task, system: none of these can be deleted, except an
  attachment, section, relation, member, and a map token or node
  (removed from the map; its sheet remains). *(scoping choice, to revisit with use)*
  Since `kanevas-scenarios`, a campaign and a scenario are sheets: they are deleted like them (B-40, E-9), the confirmation
  counting their tasks, their scenarios and their reports (AD-119); disabling the « Aventure » type (E-14, P-13) hides no
  adventure, only the sidebar entry and creation disappear.
  Since `kanevas-import`, a **sheet**, **universe** and **media library file** can be deleted (B-40, B-41, B-54); a report, being
  a sheet, is deleted with the universe and, by a GM, as a sheet.
- **Creating a sheet as a player**: the GM creates every sheet, including a PC's, and opens a
  section to its player.
- **Inviting an account that has never signed in**, invitation link.
- ~~Search across all types at once~~: enters the product with `kanevas-import` (B-37, E-17).
- **Reading a Kanka export**: Kanevas does not know the Kanka format. The script reading it lives on
  Monsieur's Mac, outside the product and its repositories; Kanevas offers a generic import API (B-47,
  AD-104) that any script can consume. *(Monsieur's decision, 2026-10-11)*
- **User-created sheet types**: the list belongs to the product, extended by a
  release (B-42). *(Monsieur's decision, 2026-10-11)*
- **Choosing types per campaign**: the choice lives at system and universe level. *(Monsieur's decision,
  2026-10-11)*
- **Structured creatures and ships** (characteristics in fields per system): another epic;
  here, their imported sheets are Markdown sections, including tables. *(Monsieur's decision of 2026-10-11)*
- *(`kanevas-synchro`: illustrated maps enter the import API, B-112; their tokens and graph maps stay out)* **Maps in the import API**: another, “more advanced” epic; here, a Kanka map is imported
  as an ordinary sheet with its image. *(Monsieur's decision of 2026-10-11)*
- **Timeline as a separate type** (a visual timeline): a more advanced epic, like maps; here, a
  timeline is a « Savoir » sheet. *(Monsieur's decision of 2026-10-11)*
- **Per-player secret blocks** in text: the GM block has a single audience, the GM; a secret
  for one player remains an authored section (AD-19).
- **Import history, undoing a batch**: a batch can be replayed, not undone; delete
  the trial universe.
- **Export to Kanka or another tool**: untriaged. *(`kanevas-synchro`: the token read of the import API, B-105 and B-106, lets a script read back what it imports; a whole-universe export by token, B-92; no export screen.)*
- **Calendar or timeline, dice roller, offline use (PWA)**: untriaged.
  Since `kanevas-icones` (AD-135), Kanevas is installable (manifest, icons) but ships **no service worker and no offline cache**: the installed app needs the network, and offline use stays untriaged.
- **Edit history, export, public sharing.** *(`kanevas-synchro`: a history of writes enters, 90 days of lines and 30 of previous values, B-102, B-103; a whole-universe export by token, B-92; public sharing stays out.)*
- *(kanevas-battlemap)* **A whole map generated as one image**: the image engine makes assets only (Monsieur, 2026-11-11);
  **door states (open / closed) and doors that block sight**; **importing Dungeonfog maps** (Monsieur has none; their assets enter the library like any dropped image); **automatic
  fog** (line of sight, light sources, dynamic lighting): the GM reveals by hand; **initiative, dice, combat rules,
  measuring and automatic movement ranges**; **maps larger than 200 × 200 cells**; **animated assets and sound**; **exporting
  or printing** a composed map (the print feature, later); **cross-universe or cross-account libraries**; **voice or video**.

### P-26 — Hide a system and its elements (Antor, GM; Léa, Player)

On E-21 Antor selects the drawn system (3, −5), where the Hollow Fleet hides, and turns on « Secret (MJ seul) » (the dialogue says that hiding **defines** the system, B-93). *Moment fort:* Léa reloads the galaxy: the hexagon
is an empty cell, and the two routes that led to it are gone; the system's address answers « Page introuvable. ». On another, visible system, Antor sets a station « Réservé au MJ » (E-23): Léa still sees all the bodies,
and not the station. Antor can cancel the hiding dialogue (nothing is written), turn the switch off to give the system back, and see what Léa sees in Player mode; the exit that led to a hidden system disappears from the E-23 of its neighbours. He then moves the station onto a planet (« Poser sur un astre »), and removes the planet: the dialog says « Son élément (1) sera retiré. », and removing an element alone asks « Retirer <nom> ? ». *Failure path:* a write by a non-GM is not offered; an element on a system that no longer exists → « Ce système n'existe plus. »; an astre or an element removed by another GM meanwhile → « Cet astre n'existe plus. » / « Cet élément n'existe plus. »; an element changed meanwhile → « Cet élément a changé depuis que vous l'avez ouvert. » + « Recharger ».

### Out of scope of `kanevas-carte-spatiale`

- The skill `creation-systeme` and its agents: they stay in Éneria and move to MCP (a task of Éneria).
- The 3D surface of a body and the placement of bases or cities **on that surface**: a future epic (a city or base is in scope as an element of the system map, placed by orbit and hour or on a body, B-96). The generator keeps apart what it decides (parameters, relief and colour fields) from the drawing, so that it can reuse them (AD-140).
- The overlay of factions (`kanevas-factions`).
- Real-time movement of bodies, orbital mechanics, or a scale-true system map: the map is by orbit and hour, as Éneria's.
- Editing the generator's algorithm from the interface: its settings change, not its code (AD-148).

### Out of scope of `kanevas-carte-rendu`

- The **Factions** menu and overlay (control, bases, assets, turn by turn): `kanevas-factions`.
- Editing the generator's algorithm, a 3D surface, real-time movement or a scale-true map: unchanged (see above).
- A route-finding calculation of Éneria's « off-route » trip: Kanevas keeps its own trip calculation.

### Decided by Monsieur (2026-11-23, review of the framing)

- **Modes** (B-121): consult (default), travel, create / edit (GM); « factions » stays with `kanevas-factions`.
- **Reach of a jump**: Kanevas's, 5 + 5 × engine; the reference panel (5 × engine) is corrected on its side.
- **Zones**: a switch per zone, « Affichée à l'ouverture de la carte » (`affichage_defaut`), with the reference's values (belt and pirates shown, Vael'Korr and the Ancients hidden) (B-118).
- **A defined system**: a star class and a continuous size, a drawn star of that class; with no class, drawn from its key and its size; an optional free colour (data) over the class; Vortexis = its class and colour (B-117). Replaces « one colour of six, three sizes ».
- **Night side**: Kanevas draws cities and glow with `force_lueur` (B-124); the earlier « lights of the night side stay out » is lifted.
- **Proposed-out lines**: dropped are CS-8 (sites in orbit, now sent as bodies), CG-18 (Factions), CG-19 (travellers off route), CG-28 (a fixed halo, no setting) — since reversed by Monsieur (2026-12-17, `kanevas-carte-halo-fixe`): the halo is fixed at two rings and its setting is gone. **Kept against the proposal**: the portraits of systems (the reference's painted thumbnail, composed on the guarded read) and the illustrations of zones in the zone panel (B-119), with every illustration setting.
- **Written rules the parity contradicts**: sky colours as tokens only (E-23), regular rings (AD-carte-3), zoom 0.5×–4×, T-4 (no colour per route type), T-10 (controls outside the map; the rule of the `mj` level is kept), AD-etoiles-6: the cadrage amends each by name, in the tranche that needs it (table of `ARCHITECTURE.md`).

## Cross-check of the `kanevas-import` scoping

Done on 2026-10-11 on the proposal (`cadrage` skill, step 6), repeated after review 1, then
after Monsieur's decisions of 2026-10-11 (Knowledge, subtype, media library, no tombstone,
maps outside the API, assistant token included), and after AD-111 (all files in the media library).

| Cross-check | Result |
|---|---|
| Each need has a journey | B-32 P-12, P-14 · B-33 P-12, P-14 · B-34 P-12, P-14 · B-35 P-12, P-14 · B-36 P-12 · B-37 P-12 · B-38 P-12, P-14 · B-39 P-14 · B-40 P-14 · B-41 P-10 · B-42 P-13, P-10 · B-43 P-10, P-14 · B-44 P-12, P-16 · B-45 P-11, P-10 · B-46 P-11 · B-47 P-10 · B-48 P-10, P-14 · B-49 P-10 · B-50 P-10 · B-51 P-15 · B-52 P-12, P-14 · B-53 P-16, P-10 · B-54 P-16 · B-55 P-16 · B-56 P-10 — **holds**. |
| Each human action in a journey has a screen | P-10: E-1, E-2, E-14, E-18, E-8, E-9, E-17, E-13, E-19; step 4 is not an action in Kanevas (the script, outside the product, Monsieur's decision), its result is read on E-18 and E-19 · P-11: E-18 · P-12: E-8, E-9, E-17, E-12 · P-13: E-15, E-14, bar · P-14: E-9 · P-15: E-5 · P-16: E-19, E-9 — **holds**. |
| Each screen has its data | E-17: sheets, aliases, labels, subtype, index (title, aliases, subtype, `contenu_public`) · E-18: API tokens, import batches · E-14 / E-15: type settings · E-9: links, parent, subtype, aliases, labels, origin key, file references (text, attachments), illustration (an image file) · E-8: subtype, illustration · E-19: files (images and documents), file references, illustrations · E-13: `cree_le` (original date) · E-5: a volume file, not an entity (B-51) — **holds**. |
| Each entity serves a journey | link P-12, P-14 · alias and label P-12, P-14 · type setting P-13 · API token P-11 · import batch P-10 · file and file reference P-16, P-12, P-10, P-7 (the player uploading a portrait takes the first addition path) — **holds**. |
| Gaps filled by a written choice | import has no trigger screen (the script): Monsieur's decision; “empty a trial universe” replaced by “delete the universe” (AD-105); a deleted sheet returns on replay if the export sends it (Monsieur's decision); maps outside the API, a Kanka map is a sheet (Monsieur's decision); E-17 gets the mode switch; scenario and system entry links resolved (AD-97); the assistant-generated image enters the media library (AD-44 amended); setting an illustration goes through the two addition paths (E-9); attachments and media library: all files in the media library (AD-111, Monsieur's decision), both addition paths explicit on E-9 and E-19. No `[TO DECIDE]` remains. |

## Cross-check of the `kanevas-outils` scoping

Done on 2026-10-16 on the proposal (`cadrage` skill, step 6).

| Cross-check | Result |
|---|---|
| Each need has a journey | B-57 P-17 · B-58 P-17, P-21 · B-59 P-17, P-18 · B-60 P-17 · B-61 P-17 · B-62 P-17, P-19 · B-63 P-21 · B-64 P-18, P-19 · B-65 P-20 · B-66 P-19 · B-67 P-19 · B-68 P-18, P-19 · B-69 P-18, P-19 · B-70 P-18, P-19 · B-71 P-18 · B-72 P-18 · B-73 P-18 · B-74 P-18 · B-75 P-19 · B-76 P-19 · B-77 P-19 · B-78 P-18, P-19, P-20 · B-79 P-20 · B-80 P-19, P-20 · B-81 P-18, P-20 · B-82 P-19, P-20 · B-83 P-19, P-20 · B-84 P-18, P-20 · B-85 P-19, P-20 · B-86 P-19, P-20 · B-87 P-19, P-20 · B-88 P-19, P-22 · B-89 P-19, P-22 · B-90 P-19 · B-91 P-19 · B-92 P-19 · B-93 P-19, P-22 · B-94 P-19, P-22 · B-95 P-22 — **holds**. |
| Each human action in a journey has a screen | P-17: E-15, E-20, E-14 · P-18: E-10, E-21, E-9 (GM document) · P-19: E-8/E-9, E-22, and E-20 for the settings changed in step 6 (`diviseur_prix`, `cadence_chantier`, `solde_jour`, `vivres_jour`) · P-20: the script (outside the product, like Kanka import); its result is read on E-18; real tests are in the private repository · P-21: E-20 · P-22: step 1 is the script (outside the product), steps 2-3 on E-22 — **holds**, with one action without a screen: conversion and replay (Monsieur's decision). |
| Each screen has its data | E-20: `outils_systeme`, `outils_univers`, owner, catalogues (version, counts), the concepteur settings (`diviseur_prix`, `cadence_chantier`, `solde_jour`, `vivres_jour`) · E-21: `swn_systemes`, `swn_routes`, `swn_zones`, generated blocks (not stored), seed · E-22: `swn_conceptions` (with the per-installation `cibles`, `pj`, `robots`, `integre`), catalogues, `sections.gere_par` · E-9: `gere_par`, `source_version` — **holds**. |
| Each entity serves a journey | tool setting P-17, P-21 · owner P-17 · managed section P-19 · token scope P-20 · catalogues P-17, P-19 · placed systems, routes, zones P-18 · design P-19 — **holds**. |
| Gaps filled by a written choice | one `swn` module with two tools (AD-121); the galaxy map is a module table (`swn_galaxies`) that E-10 adds to its list, `cartes` does not change (AD-122); owner of a system created before the epic: any attached GM, since the creator is not stored; no real dependency between the two tools (the mechanism is exercised with a trial module); the GM document: a sheet chosen or created from E-21; a player sees all non-secret systems (no per-player “known systems”); the engine for a journey is chosen in the tool; who creates a ship (the GM creates the sheet, the player designs if they are its author: “a player does not create a sheet” rule retained); E-22 in two states (list, workshop); caching a block according to reading level ([TO VERIFY], AD-132). Tests on real data run in pods, never in CI (Monsieur's decision, 2026-10-16). |

### The battle map by token (`kanevas-battlemap-api`)

- **B-battlemap-api-1** — A script with a token does **everything the battle map screens do**, with the rights of the token's owner: the asset library (drop one image at a time or take files of the media library, set category, footprint, tags and visibility, list, search, retire after reading how many maps use the asset), the art direction (read it, write it, undo one step, its reference images), generation batches (the lines, start, stop, resume; accept, regenerate with a remark, discard, retry a line; absent without an image engine, as on screen), composed maps (create, list, read, apply commands, rename, resize, delete) and game tables (create, read the state, commands: pawns, owners, fog, shared view; reset). *(P-battlemap-api-1)*
- **B-battlemap-api-2** — The three tools of the battle map (**Library**, **Generation**, **Maps**) are chosen among a token's permissions like the galaxy and the ship designer. A token without the tool is refused; a tool the owner cannot use at this moment (disabled, hidden from their role, no image engine) answers like an unknown path. *(P-battlemap-api-1)*
- **B-battlemap-api-3** — A **player's** token does only what a player does on screen: it reads the visible assets, the maps the GM showed, moves what a player moves at a table; it never receives what the GM-only layer or the fog hide, and a read-only token writes nothing. *(P-battlemap-api-1)*

**P-battlemap-api-1 — A script plays the battle map without a screen.** (1) The GM creates a token with the three tools (E-23, unchanged). (2) The script drops images into the library and sets their category and tags, or takes files already in the media library. (3) It writes the art direction and its reference images. (4) It lists the assets to make, starts the batch, reads its progress, accepts, regenerates with a remark or discards each draft (or stops the batch). (5) It creates a map, applies commands (place assets, layers, walls, text), renames or resizes it. (6) It starts the table, adds pawns, gives one to a player, moves them, reveals the fog, shares the view, then resets. (7) A player's token reads the same table and moves its own pawn, nothing more. *Failure paths*: no tool: refused; read-only token: refused on every write; generation without an engine: absent; a map that changed under the script (`version`): the screen's conflict answer.

## Cross-check of the `kanevas-battlemap` framing

- Each need has a journey: B-96, B-97, B-98, B-99, B-100 → P-26; B-101…B-104 → P-27; B-105…B-107, B-109 → P-28; B-108, B-109 → P-29 « Play remotely »; B-119 → P-29 « Share a place »; B-110 → P-21 (tool removal), P-26.
- Each human gesture has a screen: library E-25; art direction E-26; batch E-27; editor E-28; GM play E-29 (and player play); table display E-30; the creation entry is E-10; tool enabling is E-20; the assistant (B-98, B-100, B-103) is E-12.
- Each role has its column: GM everything; player reads the library, plays the tokens that are his (E-29 player mode) and reads E-30; the instance admin and a non-member see nothing.
## Cross-check of the `kanevas-carte-spatiale` scoping

| Check | Result |
|---|---|
| Each need has a journey | B-86 P-22, P-25 · B-87 P-22 · B-88 P-22 · B-89 P-22, P-23 · B-90 P-23 · B-91 P-22, P-24 · B-92 P-22, P-24 · B-93 P-22, P-24, P-25, P-26 · B-94 P-24 · B-95 P-25 · B-96 P-22, P-26 · B-97 P-26 — **holds**. |
| Each human gesture has a screen | open, move, name, link, illustrate, anchor, place an element: E-23 · hide a system: E-21 · tune: E-24 · take over: no screen, the import script and its batch report (E-18 reports, P-20) · agent gestures: no screen, the catalogue — chosen. |
| Each screen has its data | E-23: `swn_astres`, `swn_formations`, `swn_elements`, `swn_systemes`, `swn_routes` (the exits) · E-24: `swn_reglages`, `swn_aspects`, `swn_galaxies` (seed, default density), `swn_zones` (density per zone, read) · E-9: the block of the sheet reads `swn_astres`, `swn_formations`, `swn_elements` — **holds**. |
| Each entity serves a journey | `swn_astres` P-22, P-24, P-25 · `swn_formations` P-22, P-24, P-25 · `swn_elements` P-22, P-26 · `swn_reglages`, `swn_aspects` P-23 — **holds**. |

## Framing of `kanevas-systemes-jeu` (2026-11-22)

The elements of a game system (rules, creatures, objects: today the « gabarits » of E-15, raw Markdown without
sections, search, relations or API) become **real sheets**, written once in the system and seen from every universe
attached to it. Owner's decisions (22/11): no existing Markdown content is kept (nothing to migrate); a system has its
own list of people allowed to edit it; every player or GM of an attached universe always reads it; the right to edit
is never deduced from a role in a universe, the admin grants it explicitly.

- **B-113** — An element of a game system is a **sheet** with sections, a type, links and a title, like a universe's
  sheet; it exists **once**, in the system, and an attached universe reads it without a copy. *(P-27)*
- **B-114** — A game system has **its own GMs**: the instance admin adds or removes them, one account at a time. Being a
  GM or a player of an attached universe gives the **read** right only, never the right to edit; a system with no GM
  can be edited by nobody. *(P-27)*
- **B-115** — In a universe, a GM can **customise** a system element: the universe then holds its own copy of the
  sheet (same type, with the sections the players of the universe read), which he edits or completes; the system and the other universes keep the original.
  He can **go back** to the system's element, which deletes only the copy. *(P-27)*
- **B-116** — Within a universe, an element and its customisation are **one** entry: lists, search, links and the
  sheet show the customised one, marked as such; the system's element is never listed twice. *(P-27)*
- **B-117** — Search (E-17) and lists carry a **pictogram** on every element that comes from a system, and a filter
  « Masquer les éléments du système » (off by default); a customised element counts as the universe's own. *(P-27)*
- **B-118** — The import API, the MCP door and the internal assistant **read and write a system's elements**, within the
  account's right on the system (B-114) and, for a token, its level on that system; a player's or a foreign GM's token or
  assistant reads, never writes. The API addresses the system on its own (`/systemes/<id>`); the MCP door and the assistant
  act from a universe and see the elements of **its** system (the one attached), with the same gestures as the API:
  search, read, create, edit, write a section, delete, customise a copy and go back to the original. *(P-28)*
- **B-119** — An element's sections follow the universe rules (AD-18, AD-19): the system's GMs read all of them; a
  reader of an attached universe reads only those the system marks readable by players. *(P-27)*

- **B-120** — Deleting a system's element, detaching a universe from its system or moving it to another one, **keeps every customisation**: the copy
  becomes an ordinary sheet of its universe (no longer marked « Personnalisé », no pictogram, listed on its own); nothing is deleted
  in a universe by a gesture on a system. *(P-27)*

### `kanevas-suggestion-comptes` — suggesting accounts where one is added by identifier

- **B-156** — In each of the three forms that add an account by its identifier (E-4 Members, E-5 Administration's member list,
  E-15's « MJ du système » tab), the field offers the **existing accounts whose identifier starts with what is typed**, in a list
  under the field, chosen with the keyboard or the mouse; choosing one fills the field, and « Ajouter » adds that account as it does
  for a typed identifier. The entry stays free: an identifier no suggestion matches is typed and submitted as before, with the same
  refusals. Nothing is suggested for an empty field, a reader who may not add gets no suggestion (E-4: the GM of the universe;
  E-5 and the E-15 tab: the instance admin), and the list names nobody who is already a member of the target. *(P-42)*

### P-27 — One pistol, four universes (Antor, GM of four universes on Stars Without Number; the admin once)
1. The admin opens « Administration » (E-5), then the system in its list, then the tab « MJ du système » of E-15, and adds Antor (B-114). — E-5, E-15.
2. Antor opens « Systèmes de jeu » (E-16: the system is listed since he is its GM, even with no universe), opens the system and presses « Nouvel élément » (E-15 form: name, type), then opens « Laser pistol » (type object) and writes its sections. — E-15, then E-9.
3. In universe 1, he searches « pistol »: one hit with the system pictogram; he opens it, read-only, under a banner « Élément de
   <système> ». — E-17, E-9. *(Slice split: `kanevas-systemes-jeu-elements` carries steps 1, 2, 7 and 9 and, for step 3, the hit in the universe's list and the reading under the banner, without the pictogram; `recherche` adds the pictogram and the filter, `surcharge` carries steps 4 to 6 and 8, and the confirmation naming the universes in step 7.)*
4. He presses « Personnaliser pour cet univers », changes the damage, saves: universe 1 now lists his version marked
   « Personnalisé »; universes 2 to 4 still show the original. — E-9.
5. In universe 2, he turns on « Masquer les éléments du système »: the pistol disappears from the search, his own sheets stay. — E-17.
   *Same on a list*: on the « Objet » list (grid, list or tree) the box is in the filter bar; ticked, the tree gives way to the flat list, « Effacer les filtres » unticks it. — E-8.
   *Failure path*: searching « laser » with the box ticked finds nothing but the element: « Aucun résultat sans les éléments du système. » and the button « Afficher les éléments du système » brings the pistol back. — E-17.
6. Back in universe 1 he presses « Revenir à l'élément du système »: the copy goes after a confirmation. — E-9.
7. Later Antor deletes « Laser pistol » from the system (a window giving the **number** of universes that customised it; the confirmation naming the account's own universes comes with slice `surcharge`): universe 1's copy stays,
   now an ordinary sheet of universe 1, no longer marked « Personnalisé » (B-120). — E-9, E-15.
8. Antor detaches universe 4 from the system in its settings (confirmation: « the customised sheets stay in the universe »), or moves it to
   another system: its copies stay as ordinary sheets (B-120). — E-14.
9. The admin removes Antor from the GMs of the system (« Retirer », B-114): nobody can edit the system any more, even if he was the last. — E-15.
Léa (player of universe 3) reads the same original, only its player-readable sections, and sees no button to edit.
*Failure paths:* the admin types an unknown identifier or an account already GM → the message below the field, nothing added; Antor opens an element another GM deleted meanwhile → « Page introuvable. » when he was reading, « Cet élément n'existe plus. » when he was editing, back to the list; his GM right is removed while he edits → « Vous ne pouvez plus modifier ce système. » on the next write, his text kept. *Moment of strength (slice `elements`):* step 3, the element read under its banner from a universe's list, after step 2 — the same pistol, found in four universes, edited once.

### P-28 — A key reads and writes a system (Monsieur, with his agent)
He creates a token (« Mes jetons d'API », E-23 of `kanevas-synchro`), gives it « Écriture » on the system (choice described in E-23's « Systèmes de jeu » block), and the agent
lists and writes elements at `/api/v1/systemes/<id>/…`; the same token still opens his universes. — token screen, API.
On the screen, the block shows only the systems the account reads, « Écriture » only where he is a GM of the system (Teo, who reads none, sees no block; Léa, a player of « Lame d'Ébène » attached to the system, sees « Lecture » only); when the list fails to load, the form stays usable and « Modifier les accès » touches no row; the admin opening Antor's token on E-5 sees Antor's systems, not his own. — token screen (E-23 « Mes jetons d'API », E-5 administration).
His agent, connected to the MCP door of one of his universes with that token, lists and edits the same elements with the `systeme_*`
tools; the assistant of the universe does the same for a GM of the system (a mere GM of the universe reads the system's elements only, and customises them for his universe with `personnaliser_fiche` / `revenir_au_systeme`). — MCP door, assistant.

*The steps of the key (`kanevas-systemes-jeu-api`, the agent half is `kanevas-systemes-jeu-mcp-assistant`):*
1. In « Mes jetons d'API » (E-23) Antor presses « Créer un jeton », names it, keeps « Tous mes univers », and in the block « Systèmes de jeu » sets « Stars Without Number »
   (where the admin made him a GM, P-27 step 1) to « Écriture »; the value is shown once. — E-23.
2. The agent calls `GET /api/v1/systemes/<id>/fiches` (the system's elements, all sections, because the account is a GM of the system), `POST …/fiches`
   (« Pistolet laser », type `objet`) and `PUT …/fiches/<fid>/sections/<clé>` for its text; each answer carries the fingerprint of the next write (AD-140). — API.
3. The same token reads, in universe 1, `GET /api/v1/univers/<clé>/fiches/id/<fid>` of that element: the player-readable sections only, with `origine`
   and the system (the universe's door, whatever the token's rows on systems). — API.
4. Later Antor opens « Modifier les accès » of the token and lowers the system to « Lecture »: the agent's next write answers 403 `lecture_seule`, its reads still work. If instead
   the admin removes Antor from the GMs of the system (B-114), the token keeps « Écriture » on the list but the write answers 403 (the account's right wins, AD-144); the reads stay
   if he still belongs to an attached universe, else the whole address answers 404. — E-23, API.
   *Where the screen fails:* the admin, in E-5, opens Antor's token and sees Antor's systems, not his own, and changes one line the same way — E-5. When the list of systems does not load (creation or change), the block says « Impossible de charger les systèmes. » with « Réessayer », the rest of the form stays usable, and a creation made anyway gives a token without access to a system — E-23. If Antor was removed from the GMs between opening the box and saving, the save is refused with « Vous n'êtes plus MJ de ce système. » under the line, the box reloads the real choices and keeps what he typed — E-23 (400).
5. A script whose token has no row on the system gets 404 on `/api/v1/systemes/<id>/…`, like an unknown system; it still reads the element from the universe's door at player level. — API.

**Out of scope of `kanevas-systemes-jeu`:** importing a rules reference; typed relations between a universe's sheet and a
system element (plain `[[…]]` links are resolved); propagating a later change of the system's element into its
customisations (the copy is independent, and it outlives its original, B-120; a notice « the system's element changed since » is a later idea); deleting a system;
several systems per universe; MCP tools or assistant tools beyond the sheet gestures of B-118 (types and tools of a system, catalogue, members).

## Framing of `kanevas-sons` (2026-11-27)

A **sound library**: music, long backgrounds and one-shot effects, kept once in the instance and seen through three
libraries (a universe's, a game system's, the global one), played at the table by the GM, linked to sheet sections
(one section per scene of a scenario) and to texts. Owner's brief of 22/11 (kept in the epic's discussion) is the source;
this framing turns it into journeys, screens, data and decisions. Nothing of Éneria enters this repository: examples are
neutral (AD-131).

**Audience.** The GM writes and plays; the system's GMs (B-114) write the system's library; a player browses and hears
what is opened to him; the instance admin keeps the generic tags and purges; an agent or a script (API, MCP) searches,
deposits and places sounds. Circumstances: the GM at his computer, in Chrome, mid-session, who opens an NPC sheet,
the map or a rule **without the music stopping**.

### Needs

*Libraries and the sound itself*

- **B-121** — Each universe has a **sound library** written by its GMs; each game system has one, written by the GMs of the
  system (B-114); a universe reads the sounds of its own library and of its system's. *(P-30)*
- **B-122** — A sound is **one** sound in the instance: a **common part** (name, key, description, type, generic tags,
  source, author, licence, address and origin reference, « seamless loop », « listened », « private » (hidden from the GMs of libraries that do not hold it, B-128), and the **file with its measures**, which he can replace: the sound keeps its name, key, tags and places in sections, the former file goes to the purge when nothing uses it any more) that **any GM who sees the sound**
  edits, and a **part per library** (visibility to players, the library's own tags, Notes in Markdown with GM blocks) that only that
  library's GMs write. Importing never copies. *(P-31)*
- **B-123** — A sound's file exists **once on the disk**, however many libraries hold it; two deposits of identical bytes
  take one place; when the first is visible to the depositor, Kanevas says so and offers to import it instead of creating a
  duplicate. The file is erased only by the purge (B-134). *(P-30, P-35)*
- **B-124** — A sound has a **type**, fixed (`musique`, `fond`, `bruitage`), that says how it plays by default (B-137);
  the type is edited with the common part. *(P-30)*
- **B-125** — **Generic tags** are a list of categories and values kept by the admin (starting with *Genre* and
  *Émotion*); a sound takes several values of one category; they are the only tags visible in the global library. A
  library's **own tags** are free, written by its GMs, read only there. Neither is the sheets' labels (AD-118). *(P-30, P-35)*
- **B-126** — On deposit Kanevas **measures** the file (duration, format, bit rate, sample rate, channels, size, integrated
  loudness, true peak, loudness range) and derives a **playback gain** per type; none of it is typed. *(P-30)*
- **B-127** — **Search**: free text (name, description, Notes, author), type, generic tags (values of a category add up,
  categories cumulate), own tags, « no tag in category X » (to classify), duration range, source, seamless loop,
  listened or not, since a date; every sound is **heard in one click** before being imported, classified or placed. *(P-30, P-31, P-34)*
- **B-128** — The **global library** gathers every sound of every universe and system; any GM (of a universe or of a
  system) searches, hears and **imports** into a library he writes; players never see it. A sound is **never deposited
  into it**: it enters through a universe or a system. *(P-31)*
- **B-129** — A sound deposited **private** appears in the global library only to the GMs of libraries that already hold
  it; any of them may make it public or private again; there is no owner. *(P-31)*
- **B-130** — In a universe each sound is « for the players » or « GM only »; players browse and hear what it opens to them,
  in their universe and its system; a system sound carries its visibility in every universe of the system. **A GM of a universe hears, in the library of his universe (E-31), every sound of the system, « GM only » ones included**, and may place them in his scenes; a player never. *(P-34)*
- **B-131** — A sound held by **no** universe and no system stays in the instance, in the global library, and can be
  imported again, until the purge. Removing a sound from a library first shows the sections that carry it. *(P-30, P-35)*

*Links*

- **B-132** — A section of any sheet carries an **ordered list of sounds** (a sound or a **missing sound** with its
  description and where to find it; a label; the playing mode; a gain; a loop; an instruction). A scenario has **one
  section per scene**. A player sees an entry only if he reads the section **and** the sound (two guards). A sound removed
  from the universe leaves a missing sound under its name, never a hole. *(P-32, P-34)*
- **B-133** — A text can hold a sound (`son:cle:K`), shown as a play button; a reader without the right sees what a hidden
  file link shows. A sound lists « Used in » for the sections the reader reads, never a count of the others. *(P-32)*

*Administration*

- **B-134** — The admin **adds, renames and removes** generic categories and values (the screen says how many sounds a
  removal touches); and **purges**: the sounds in no library and the files no sound uses any more, listed with their size, **each with a box**,
  only the ticked ones erased, file included — never « all at once ». The same through the API (the list is read, then the route erases the ids it
  names) and the MCP door, for an administrator. *(P-35, P-36)*
- **B-135** — **One size limit for every file** of the instance (sounds, media library, map backgrounds), set by the
  admin in « Limites ». *(P-35)*

*Playing*

- **B-136** — A sheet opens as a **table**: each section carrying sounds is a group of buttons, in the order of the
  sections; a general volume, one per type, one per sound, the list of what plays, « Tout couper ». *(P-33)*
- **B-137** — Playing rules by type: **fond** loops, several at once; **musique** one at a time, the next replaces the
  previous in a crossfade, loops if « boucle » is on; **bruitage** once, over the rest. A click starts, a second stops,
  with a 1.5 s fade; the entry's playing mode can override the sound's type. *(P-33)*
- **B-138** — **The sound does not stop when the GM navigates**: the player lives above the pages, with an always-visible
  bar of what plays. Outside the table any sound found in a library plays with its type's rule, and every entry of E-36 on a sheet carries its own play button, for a player as for the GM, with the same rules. *(P-33)*
- **B-139** — A sound **starts at once**: the section's sounds are preloaded, a 30-minute file plays by ranges without
  waiting for the whole file, at its real type; a background and a track from another source come out at a similar level
  without touching a volume. *(P-33)*

*Doors*

- **B-140** — **Whatever the screen does on sounds, the API and the MCP door do too**, within the right of the token (its level on a universe
  or a system, AD-155; the lesser of it and the account's right, AD-144): search (the global library included), read, hear, deposit, **replace the
  file**, import, edit the common part (from a library or from the global one) and the library part, remove from a library, place in sections —
  a sound the universe does not hold is imported on the way (rule 9). The categories and values are readable by any token; adding, renaming and
  removing them, and the purge (a list, then the ids named), need a **token of level « administrateur »**, a level above `lecture` and `ecriture`
  that gives `ecriture` on everything the account reads plus the instance routes (tags, purge), never an access to a universe the account does not read, and that only an administrator account creates, for an « all universes » token. *(P-36)*

### P-30 — The GM builds and classifies a library (GM, system's GM)

1. In the sound library of the universe (E-31) he deposits a file (« Ajouter un son »): the file is measured, a
   duplicate he can see is announced with « Importer celui-là ». *Failure*: file over the limit (B-135), unreadable
   format. A better recording of the same sound: on E-32 « Remplacer le fichier » keeps everything else and measures again, and « Écouté » goes back to off (the sound comes up again under « Non écouté »). *Failure* of the replacement: interrupted upload (« Envoi interrompu »), stale `version` (`son_modifie`).
2. On the sound (E-32) he sets type, generic tags, description, source and licence, ticks « Écouté » after hearing it. His own tags and Notes (with GM blocks) are those of this library only: another library holding the sound never sees them. *Failure*: the key he types is taken (`cle_prise`); another GM saved the common part first (`son_modifie`: « Recharger »).
3. He finds the sounds still to classify: in E-31 the tags menu offers « sans étiquette » per category (« sans étiquette » in Émotion), the chip « Non écouté » keeps the ones he has not heard; he ticks the values, hears the next one and goes on. The filters are in the address, so the list can be bookmarked or shared with a co-GM. A player who reads a sound (E-32) sees the Notes without GM blocks and the tags as text.
4. The system's GM does the same in the system's library (the entry « Sons » of the system's sidebar: E-31 and E-32 of the system, both parts of a sound). The GMs of the system's universes then hear its sounds in their own E-31 (pill « Système », « MJ seul » ones marked), correct their common part (description, tags, type, replacement of the file) but see its library part read-only. *Failure*: a GM of a universe who tries to write that part by the API is refused (`bibliotheque_systeme`) and nothing is written. *On screen*: a sound that left the system's library while its E-32 is open reads « Ce son n'est plus disponible. » with a link back to the list; a system's GM whose role was removed meanwhile gets « Page introuvable. » at the next request, and no entry « Sons » in his bar.
   The system's GM also places its sounds in the sections of the system's space (E-36 on the system's elements) and imports into the
   system's library (« Importer dans… »); a script that places a sound foreign to the system is refused (`section_systeme`).
5. Removing a sound from the library first shows the sections that carry it (from `kanevas-sons-sections`; before it, the dialog names the sound only).

### P-31 — The GM imports from the global library (GM)

1. In E-33 he searches (generic tags and text), hears a sound; a private sound of another library is not there.
2. « Importer dans… » picks a library he writes: the sound is in it, same file; he adds his own tags and Notes (E-32).
3. He corrects the description: every library holding the sound sees it. He makes it private or public again.

   Details (`kanevas-sons-globale`): the global library is read, under the name « Sonothèque » (home bar and universe/system selector menu), by any GM of a universe or system (a player has no entry); the list shows generic tags and the libraries he writes that already hold the sound (« Déjà dans… »), never the others; « Importer dans… » takes a universe he writes (a system's library comes with `-systeme`), « MJ seul » by default, and answers « Déjà dans cette bibliothèque » for a library that holds it. A sound held by no library stays there, public ones importable; a private one nobody holds is seen by nobody until the purge. Only a GM of a library holding the sound switches « Privé »; the other common-part fields are open to any GM who sees it.

   *Steps in screens*: 1 — Inès, GM of « Éclats d'Hermès » and of another universe, opens « Sonothèque » (E-33) and searches by a generic tag; 2 — she plays the sound before anything (the bar of E-34), then « Importer dans… » (the dialog), picks « Éclats d'Hermès », and « Ouvrir » in the toast leads to E-32 of her universe, where she writes her Notes; 3 — from E-33 she opens the sound (`/sons/:cle`, E-32 from the global library), corrects the description, replaces the file if it is wrong (B-122: the same sound everywhere) and switches « Privé » if one of her libraries holds it.
   *Failure*: the import fails (« Importation impossible », the choice kept, « Réessayer »); the sound turned private or was removed meanwhile (« Ce son n'est plus disponible. » in the dialog, « Son introuvable » on its page); a player has no entry and « Page introuvable. ».

### P-32 — The GM prepares a scene (GM, agent)

*Example: Claire, GM, prepares Saturday's scene in the evening.*

1. In the sheet (E-9) a section's « Sons » list (E-36): he adds a library sound or a missing sound, sets label, mode,
   gain, loop, instruction, order; for a scenario each scene is a section.
   A sound she does not have yet is added as a **missing sound** (name, description, where to find it) and placed later
   with « Placer le son »; a global sound « GM only » is imported into the universe on the way. *Failure*: the sound left
   the library between the choice and the save → « Le son n'est plus disponible. », the choice list reloaded; a save that
   fails keeps the form as typed.
2. In the text of a section he writes `son:cle:K` where a button is wanted (the key K is read on the sound's sheet).
3. The agent does the same through the MCP door (P-36).

### P-33 — The GM plays the session (GM)

1. He opens the scenario as a **table** (E-35): one group per scene; he starts a background, a music, an effect with the
   rules of B-137.
2. He opens an NPC sheet, the map, a rule: the bar of the player (E-34) keeps playing and stays reachable; he stops one
   sound, changes a volume, « Tout couper ».
3. Outside a table he plays a sound found in E-31 or on a sheet. *Failure*: a missing sound is shown as such, plays
   nothing; the browser blocks sound before a first gesture: the table asks for one click.

**Marc's path** (GM of a scenario of two scenes, before the evening, on his laptop):

1. He opens the scenario sheet (E-9), presses « Table » in its header and reads one group per scene (E-35).
2. He clicks a background, then a music: a click on a 40-minute file shows « Démarrage… » beside the button until he hears it, and a
   second click meanwhile changes nothing.
3. He opens an NPC sheet, then the map: the bar keeps his sounds; he lowers one sound's volume, then « Tout couper » (E-34).
4. *Failures*: a scenario with no sound says « Aucun son sur cette fiche. » and links to E-36 to add some; a sound removed from the
   library shows « Son manquant : <nom> » and « Placer le son »; if the browser blocks sound, the bar asks for one click; a sound whose file does not
   answer, or a ranged stream that fails, says « Fichier introuvable », plays nothing and tries again at the next click; a table that
   cannot be read, offline included, says « Impossible de charger la table. » with « Réessayer ».

### P-34 — A player hears what is opened to him (player)

He browses the library of his universe (E-31): only sounds « for the players » and the system's, hears them, hears the
effect on the sheet of his weapon. The system's sounds are in the same list, marked « Système ». He sees neither the global library, nor GM-only sounds (the system's included), nor the entries of sections he
does not read. A section he reads with no sound he may hear shows no « Sons » block at all, and the GM in player mode
sees the same. *Failure*: a sound turned « GM only » or removed while it plays leaves the bar with « <nom> n'est plus disponible »; a blocked audio asks for one click. The bar (E-34) is his too: he stops each sound and sets his volumes.

### P-35 — The admin keeps tags and purges (instance admin)

1. In « Administration » (E-5), « Tags de sons » (E-37): adds, renames, removes categories and values, seeing the count.
2. « Purge des sons » (E-38): the orphan sounds with size, ticks what he erases (every box starts unticked), erases the ticked ones.
3. In « Limites » he sets the one file limit.

### P-36 — An agent or a script deposits and places sounds (token, MCP)

The script deposits a library through `PUT /sons/:son`, files and parts, and replaces a file; the agent searches (`chercher_sons`, the
global library too), imports, edits the common part and the library's, and writes the sounds of each scene's section (a sound seen in the
global library is imported by placing it). With a token of level « administrateur » the same script adds, renames and removes the generic
tags and purges the orphans it names, after reading the list; any other token only reads the tags.

### Out of scope of `kanevas-sons`

- The players' screen (scene images on a second screen); producing a sound inside Kanevas; random variants of an effect
  (later: an entry carrying several sounds); sound on the players' devices (a player listening to the library from his own device is not that: see the last line); online services (Spotify, YouTube).
- Copying the key `son:cle:K` from the section's entry (the key is read on the sound's sheet); a count of sounds on a scene's title.
- Playing from a phone or tablet is not a target for the GM: the table aims at the GM's computer, in Chrome. A player listening from a phone is supported (E-31 and E-34 at 390 px, no deposit there).
- The media library (AD-117) is untouched except for the shared size limit (B-135).

#### P-35 in detail (`kanevas-sons-administration`)

*Protagonist*: Élodie, who runs the instance and has just seen three universes deleted; the strong moment is step 3, the confirmation that names what leaves.

1. The admin opens « Administration » (E-5), reaches « Tags de sons » (E-37). She adds « Ambiance » as a category and « Taverne » as a
   value; she renames « Épique » to « Héroïque » (the sounds keep it, the filters show the new name).
2. She removes « Taverne »: the dialog says « 14 sons la portent »; she confirms; those sounds lose that tag and nothing else.
   *Failure*: the count moved between the dialog and the click (the dialog asks again); the name is taken; the value was removed by another session.
3. In « Purge des sons » (E-38) she reads the sounds in no library and the unused files with their size; she ticks two sounds and one file (every box starts unticked),
   reads the confirmation (the sections that will show a missing sound), erases. *Failure*: bytes shared with a sound that stays free
   nothing and the line says so; one erasure fails (« 2 effacés, 1 n'a pas pu l'être. », the line stays ticked); a line was erased meanwhile
   (« 1 déjà effacé »); nothing is orphan (« Aucun son à purger »).
4. In « Limites » (E-5) she may also set the one size limit shared by every file of the instance (B-135, `-bibliotheque`).
   *Failure*: an empty or out-of-range value is refused (« Entre 1 et 500 Mo. »); the save fails (« L'action n'a pas abouti. Réessayez. », the entry kept).
5. For a script, in E-23 she chooses « Tous mes univers », then the level « Administrateur » (third segment, hers alone), creates the token
   and copies it (B-140). *Failure*: she unticks « Tous mes univers » (the level falls back to « Écriture » and says so); her account stops being the admin's while the form is open (« Ce niveau est réservé à l'administrateur. », the segment removed); the creation fails (the entries are kept).
6. *API/script* (P-36): with a token of level « Administrateur » (E-23, offered to her alone, for « Tous mes univers » only) the same steps through
   `/api/v1/instance/sons/…`: the script reads the list, then names the ids it erases; a token of another level gets 403 `niveau_insuffisant`;
   if the account stops being admin the token falls back to « Écriture » and the instance routes answer 403.

### `kanevas-systemes-jeu-surcharge` — the steps of P-27 it builds (2026-11-22)

Steps 4, 6, 7 and 8 of P-27 (the rest belongs to `elements`, `recherche`). What the journey adds to them:

- **Step 4** — pressing « Personnaliser pour cet univers » creates the copy and opens it in the same screen, with the mark « Personnalisé » and the editors a GM has on any sheet. Pressing it twice (two tabs, a second GM) opens the same copy, no second one (201 then 200). In the list, the search and every `[[…]]` of the universe, the entry is the copy; the system's element is never listed beside it. A link written before the customisation to the element's identifier opens the copy.
- **Step 6** — « Revenir à l'élément du système » asks for a confirmation (« La version de cet univers … sera supprimée ») and deletes the copy: the entry is the system's element again, read-only, the line of the sheet saying so (no banner). The links written to the **copy's** identifier while it existed read as those of a deleted sheet, like any deleted sheet (AD-116); the confirmation says so.
- **Step 7** — a GM of the system deletes the element: the window says how many universes hold a copy, names those the account belongs to (never the others), and says the copies stay; afterwards each copy is an ordinary sheet, its history reads « devenue fiche ordinaire », and the universe loses nothing.
- **Step 8** — detaching the universe from its system, or choosing another system for it, asks for a confirmation **when the universe holds copies** (it states how many); with none, the gesture is the one of today, no window. Attaching an unattached universe to a system never touches a copy (a copy only exists under a system).
- **Failure paths.** A player: no button, and 403 by the route. A GM in player mode: no button, 403 `mode_joueur` by the route. The original deleted while the GM was reading it: « Page introuvable. » on the next read; pressing « Personnaliser » on an element deleted meanwhile: « Cet élément n'existe plus. » (nothing created). The copy already gone (another GM reverted): « Cette fiche n'est plus personnalisée. » and the screen shows the system's element. The E-14 and E-15 windows fail as their screens say (unreadable counts: nothing is sent; right lost: « Vous ne pouvez plus modifier cet univers. »).

## `kanevas-agentique` — the library of agentic elements (framing, 2026-11-28)

**Who.** The instance administrator (`parents` group, AD-86) curates a library of agentic elements; the assistant of every member of every universe (E-12) uses the ones that are active there. A GM or a player never edits the library and never sees it as a screen: they see its effect in the assistant's answers.

**Vocabulary.** *Element* (« élément agentique »), of one of three *kinds*: **instruction** (a text added to the assistant's system prompt), **skill** (a named procedure the assistant reads when a request matches its description), **agent** (a named specialist the assistant hands a request to, with a list of tools it may use). *Global* = active everywhere. *Imported* = active only where the administrator imported it: a universe, or a game system (then in every universe attached to it). *Delivered* = shipped with the product, never editable; *added* = put in the library by the administrator.

- **B-141** — One library holds every agentic element of the assistant, of three kinds: instruction, skill, agent. Each has a name (unique per kind, case-insensitive), a one-sentence description (optional for an instruction), a Markdown body, and — for an agent — the list of tools it may use. *(P-37, P-38, P-39)*
- **B-142** — An element is active in a universe when it is global, **or** provided by a tool that is activated in that universe, **or** imported in that universe, **or** imported in the game system the universe is attached to. An import is made **« pour tous »** or **« MJ uniquement »** (into a system: for every universe attached to it): a global element and one a tool brings are for everyone; an element imported « MJ uniquement » is active for the GMs of the universe only; an element reached both ways (imported « MJ uniquement » in a universe and « pour tous » in its system, or the reverse) is active for everyone, the wider import winning. An added element that is not global and has no import is active nowhere. A global element cannot be imported; to keep an element from the players it is imported « MJ uniquement », not made global. *(P-37, P-38)*
- **B-143** — An element has an origin: **delivered** (the product ships it: the global instructions, and the elements a tool brings, active wherever that tool is activated with no separate import) or **added**. A delivered element is never modified, imported, withdrawn or made non-global: every attempt is refused. *(P-39)*
- **B-144** — Adding, modifying, importing into a universe or a game system, withdrawing an import, and withdrawing an element are done **by the API or the MCP only, and only by the instance administrator**; nobody else, a GM included, can do any of them, and there is no editing from a screen. Reading the library is the administrator's too. *(P-37, P-39)*
- **B-145** — The assistant of a member uses the elements active in the universe it serves **for him** (an element « MJ uniquement » is never listed, readable or callable by a player's assistant, as if it did not exist): instructions shape its answers; it reads a skill when the request matches the skill's description; it hands a request to an agent when it fits. A skill or an agent **never widens the rights** of the member: the tools and the rights of the member's own assistant bound them. *(P-38)*
- **B-146** — A library screen (E-39), for the administrator, lists every element with its kind, its origin, what it does (description and body) and **where it is active** (everywhere, with which tool, or the universes and game systems it is imported in). *(P-37, P-39)*
- **B-147** — The administrator's access is the one access of the instance level: the administrator's session, or an API token of level `administrateur` **as `kanevas-sons` defines it** (AD-sons-6, AD-sons-8: in a universe the right is the lesser of the token and the account's role, so an administrator who is a player stays a player and a token gives no GM access); this epic builds no level and adds no other access. *(P-37)*
- **B-148** — Withdrawing an added element removes its imports with it; deleting a universe or a game system removes the imports that target it. Neither touches any sheet, section or other element. *(P-37)*

### P-37 — Add a skill from eneria and open it to two universes (administrator, on a laptop, with Claude Code and the MCP door)
> *Built so far (`kanevas-agentique-ajout`):* the administrator's **session** routes `/api/instance/agentique/elements…` (add, modify, withdraw, import into a **universe**, withdraw an import; recipe in the README, « Library writes in stub mode »). `kanevas-agentique-systeme` adds the import into a **game system** by the same session (`…/imports/systemes/:sid`, the E-39 chip): steps 6 and 8 are playable by the route. The MCP tools, the `administrateur` token level and the `/api/v1/instance/…` routes come with `kanevas-agentique-portes`: step 1 and the token refusals below are not playable yet.

1. Antor, instance administrator, has created in the token form (E-23, the level `administrateur` of `kanevas-sons`, offered to him alone) an API token of that level and plugged it into his Claude Code, on the MCP door where that level's tools are served. He asks it to add eneria's « Préparation de séance » skill (`SKILL.md` of the `AntorFr/eneria` repository) to the library, not global — by the MCP tool `ajouter_element_agentique`.
2. He opens the library (E-39): the skill is listed, kind « Skill », origin « Ajouté », « Nulle part ».
3. A GM of « Lame d'Ébène » asks her assistant (E-12) to prepare Saturday: nothing changes, the skill is inactive.
4. Antor imports the skill into « Lame d'Ébène » and « Les Landes grises » (`importer_element`, once per target, « pour tous » or « MJ uniquement » at each import — here « pour tous »). E-39 now lists the two universes under « Actif dans ».
5. **Moment fort** — the GM of « Lame d'Ébène » asks again: her assistant reads the skill and follows its procedure; the GM of « Les Landes grises » likewise; the GM of « Brume », a third universe, does not see it: her assistant never lists it.
6. Later he imports the skill into a game system instead (« Stars Without Number »): every universe attached to it gets the skill (« Lame d'Ébène » is; « Les Landes grises », which plays another system, is not, so its import stays the only way it has the skill).
7. He re-imports it into « Les Landes grises » « MJ uniquement » (the same call changes the audience): her players' assistants no longer list it, her GM's still does. (Were the universe attached to a system holding a « pour tous » import, the wider import would win and the players would still see it, B-142.)
8. He has the skill corrected (`modifier_element_agentique`, with the version he read): the next request of the two GMs uses the new body. He withdraws the import of « Les Landes grises » (`retirer_import_element`): her assistant no longer lists it. He then withdraws the element (`retirer_element_agentique`): E-39 no longer lists it, its remaining imports went with it (B-148), no sheet or section changed. When a game system that held an import is deleted, the import is gone and E-39 shows no stale chip (no gesture deletes a system yet: proved by removing the `systemes_jeu` row, see the README).
- **Failure paths.** On the routes `/api/v1/instance/agentique/…`, a token of another level (even `ecriture`): 403 `niveau_insuffisant`; on the MCP door, the same token has no library tool, like an unregistered one (AD-agentique-7). An import with no audience, or any other than `tous` / `mj`: `invalide`. A GM calling the route: « Page introuvable. » (hidden, like `/api/instance`). A name already taken in the kind: refused `nom_pris`. A `SKILL.md` with no name or description: refused `contenu_invalide`. Importing into a universe that does not exist: `introuvable`. Importing a global element: `element_global`; making global an element that has imports: `imports_existants`; modifying with an outdated version: `element_modifie`. The skill modified by the administrator while the model reads it: the next request uses the new body.

### P-38 — The assistant uses what is active (GM, Friday evening, at a desk)
1. Mira, GM of « Lame d'Ébène », opens the assistant (E-12) and writes « prépare la séance de samedi ».
2. The server builds the assistant's prompt from the elements active in her universe (B-142): the global instructions, the instructions imported there, then one line (name and description) per active skill and agent.
3. The assistant calls `lire_skill` on « Préparation de séance », then works as it says, with the tools Mira's own assistant has.
4. **Moment fort** — for the faction round, it calls `demander_a_agent` on « Chef de faction » and shows its answer; the agent used only tools Mira can use.
5. A player of the same universe asks the same: he sees the skills and agents imported « pour tous » (and the global ones), **never** one imported « MJ uniquement » — not in the list, and `lire_skill` / `demander_a_agent` on its name answer « Introuvable. »; an agent he may use has its tools narrowed to the player's catalogue, so a GM-only tool is simply absent.
- **Failure paths.** A skill withdrawn between the list and the read: the tool answers « Introuvable. » and the assistant says so. An agent that fails or times out: the fixed message « L'agent n'a pas répondu. », no cause shown and no event returned; the failure itself writes nothing (what the agent had already written before failing stays, as in any assistant turn that fails). No element active: the assistant behaves as before, with its delivered base instruction only.

### P-39 — Read the library and meet a delivered element (administrator)
1. Antor opens « Administration » (E-5), then « Bibliothèque agentique » (E-39).
2. He sees « Instruction de base » (delivered, global: « Partout ») and the skill « Trajet dans la galaxie » (delivered by the tool « Galaxie », `swn/galaxie`, which already offers the assistant `swn_galaxie_trajet`: « Là où l'outil Galaxie est activé »), with their text: the tester sees on screen the two rows with « Livré », the base's full text in the panel with « Livré avec le produit », and the skill's body rendered as Markdown (readable in the light and dark themes and at 390 px). The slice that builds the mechanism delivers this one skill, no other.
3. **Moment fort** (out of screen: Claude Code through the API or MCP; the screen tester only sees, on E-39 afterwards, the base instruction unchanged) — he asks Claude Code to modify the base instruction: refused `element_livre`; the library is unchanged.
4. He filters on « Ajouté » and opens an element to see where it is active, and for whom (« pour tous » / « MJ uniquement »).
- **Failure paths.** Library unreadable: « Impossible de charger la bibliothèque. » with « Réessayer ». A GM or a player typing the address: « Page introuvable. ».

### `kanevas-agentique` — out of scope
- Editing, adding, importing or withdrawing **from a screen** (E-39 is read-only; B-144).
- Any writer other than the instance administrator: a GM's own elements per universe, a player's.
- Seeing the library or the active elements from a universe's settings (E-14), as a GM (Monsieur kept it out, 2026-11-29): the effect shows in the assistant, the list is the administrator's.
- Porting what eneria's skills depend on: Python scripts, ElevenLabs, Codex. A skill is one Markdown text; auxiliary files of a skill directory are not imported.
- Offering skills and agents through the MCP door to an external client (it has its own): they feed Kanevas's assistant only.
- Any audience other than « pour tous » and « MJ uniquement » (a skill for one member), history or versions of an element, export.

### P-42 — Add someone without remembering their identifier (Antor, GM; the admin; the system's GM)

*Built so far: steps 1, 2, 4 and 5 on E-4 and E-5; step 3 (E-15) is the next slice of the epic.*

1. Antor opens E-4, types « te » in « Identifiant du compte »: under the field, `teo` appears (« le » would offer nothing: `lea` is already a member of Lame d'Ébène).
   He moves down with the arrow keys, presses Enter: the field reads `teo`. « Ajouter » adds Téo with the role chosen. — E-4.
2. On E-5, once a universe is selected, the admin does the same in the member list (Antor's Lame d'Ébène selected: `teo` is offered, Enter picks it, « Ajouter » adds Téo); without a selected universe there is no field. — E-5.
3. On E-15's « MJ du système » tab, the admin types the first letters of the future GM (« le »): `lea` is offered, never `mira`, already a GM; the admin clicks the suggestion, the field reads `lea`, « Ajouter » makes Léa a GM of the system. — E-15. The suggestion is the admin's alone: a GM of the system who is not admin has no « MJ du système » tab, hence no field (they do not designate GMs).
4. Someone who has never signed in is typed in full and refused as today (« Ce compte ne s'est jamais connecté. » / « Aucun compte ne porte cet identifiant. »): no account is created, nobody is invited. — E-4, E-5, E-15.
5. If the suggestion call alone fails (a server error, not a lost connection — which disables « Ajouter » as on every write), nothing shows under the field: the identifier is typed in full and « Ajouter » works as in step 4. — E-4, E-5, E-15.

Strong moment: the pick — the field takes the identifier at once, the admin or GM sees exactly what « Ajouter » will send.

**Out of scope of `kanevas-suggestion-comptes`:** creating accounts; inviting someone who has no account; the suggestion anywhere else
than these three forms (sheet links, relations, search); listing all accounts on a screen.

## Framing of `kanevas-espace-systeme` (2026-11-29, reopened 2026-12-02)

The page of a game system (`/systemes/:sid`, E-15) is a row of tabs (« Types de fiche », « Éléments », « Outils », « MJ du système ») inside the
sidebar « outside a universe », under a header with chips « Dans vos univers ». It becomes a **space walked like a universe**: the sidebar shows the
system's own entries, the sheet of an element keeps it, and what the tabs and the header carried moves to its entries. Nothing is added to what a role
may do on the elements (who writes, who manages the GMs stay as `kanevas-systemes-jeu` fixed them, B-114/B-119); the epic changes where things are, and
who sees « Paramètres ».

The bar, top to bottom: the two outside links (« Mes univers », « Systèmes de jeu »), the **fixed top group** (« Vos univers », then « Sons » when the
account may use it), the **types activated for the system**, then the section **« Système de jeu »** in the order of a universe's section: « Membres »,
« Paramètres », « Accès par API ». An entry the role does not carry is **absent**, never greyed, and a hidden thing is never counted.

- **B-149** — On a system, the sidebar lists the **sheet types activated for the system** (one entry per type, like the Lore of a universe), then a
  section **« Système de jeu »** holding, in this order, « Membres », « Paramètres » and « Accès par API »; the tabs disappear. A reader sees every entry
  it may use and **none it may not**. *(P-40)*
- **B-150** — The sheet of an element of the system (`/systemes/:sid/fiches/:fid`) keeps the same sidebar, its type entry marked current. It carries
  **no chip** of universes (the header of today disappears). *(P-40)*
- **B-151** — « **Vos univers** » (fixed top group) opens a page with **one card per universe attached to the system in which the account has a role**
  (GM or player), each leading to the universe. A universe in which the account has no role is never named, on this page or in any response (AD-84, AD-94). The entry is
  absent for an account with no role in an attached universe (the admin alone, a GM of the system with no universe of their own). *(P-40)*
- **B-152** — « **Membres** » is the former tab « MJ du système », unchanged, for the instance admin only; the form that adds a GM is the one
  `kanevas-suggestion-comptes` changes (the suggestion of accounts), which lands under this entry whichever epic enters `main` first. *(P-40)*
- **B-153** — « **Paramètres** » carries what the tabs « Types de fiche » and « Outils » carried, **and « Transférer la responsabilité »** (beside the
  Outils, with the « Responsable » line it belongs to). It shows **only to a GM of the system and to a GM of an attached universe who is not on `?mode=joueur`**; a
  player has no such entry. Rights inside, unchanged: the type switches are written by the GM of the system and read-only for a GM of an attached universe
  (« Lecture seule »); the « Outils » block shows to a GM of an attached universe not on `?mode=joueur` (and the responsible acts there, as today); a GM of the system with no such role has the type switches only. *(P-40)*
- **B-154** — « **Accès par API** » shows the system's **script activity**: the address of the system's import API and the writes scripts made on its
  elements (when, which account, which token, which element, what), newest first. It does not set tokens (they stay in « Mes jetons d'API », E-23) and opens no
  batch. For the GM of the system only. *(P-41)*
- **B-155** — The address of a system stays readable from the old ones: `/systemes/:sid?type=…` and `/univers/:id/systeme` land on the matching entry. *(P-40)*

### P-40 — Walk a game system (GM of the system, reader, admin)

Cast of the steps: Mira, GM of the system « CoF Mini » and of the universe « Éneria » that uses it; Léa, a player of « Éneria »; Antor, instance admin with no role on the system. « Accès par API » (step 2) is built by `kanevas-espace-systeme-acces-api` (E-40) and « Vos univers » (step 4) by `kanevas-espace-systeme-univers`; the first slice's bar had neither, both are built now.

- **Step 1** — From « Systèmes de jeu » (outside link of the sidebar, unchanged), the account opens a system. It lands on the first activated type of the bar; with
  none, on the first entry it carries among « Paramètres », « Vos univers », « Membres » (E-15). The old addresses land by the same rule.
- **Step 2** — The GM of the system goes from a type to another, to « Paramètres », to « Accès par API », by the sidebar, with no tab. The list of a type is
  today's « Éléments » list restricted to that type, with « Nouvel élément » for the GM; the sheet of an element opens with the bar kept and no chip.
- **Step 3** — A reader walks the types read-only. A player of an attached universe has **no « Paramètres »**; a GM of an attached universe (not the
  system's) sees « Paramètres » with the types read-only and the « Outils » block; neither has « Accès par API » or « Membres ».
- **Step 4** — « Vos univers »: any account with a role in an attached universe opens the page and takes one of its cards to the universe.
- **Step 5** — The admin sees « Membres » (add and remove GMs as today); an admin with no other right sees that entry alone and lands on it.
- **Step 5 bis** — Mira activates a type in « Paramètres »: the bar gains its entry without a reload. She sees there « Outils » and « Responsable » with « Transférer la responsabilité » (as a GM of « Éneria »; on `?mode=joueur` she loses those two and keeps the type switches). Léa has no « Paramètres » and, by its address, reads « Page introuvable. ». A bookmark `/systemes/:sid?type=elements` or `/univers/:id/systeme` lands by the rule of step 1, `?type=outils` on « Paramètres » for an account that has it (Mira, Antor) and by the rule of step 1 for the others, `?type=mj` on « Membres » for Antor and « Page introuvable. » for anyone else.
- **Step 6** — « Sons » (`kanevas-sons`, the system's library) is **an entry of the fixed top group, for the GM of the system only** (`/systemes/:sid/sons`), not a tab: no `?onglet=sons` address exists and nothing redirects. The global library is « Sonothèque » (home bar and the universe/system selector menu, `kanevas-sons-globale`); a universe's own library keeps « Sons ».
- **Failure paths.** The sheet of an element whose type has since been deactivated stays readable (the bar then has no current type). A type deactivated or unknown, a system the account cannot read, an entry the role does not carry: « Page introuvable. », as an unregistered address. A player of an attached universe on a system with no activated type has no entry and reads « Page introuvable. » until « Vos univers » lands. A right lost while on the page: the next read answers as today (« Vous ne pouvez plus modifier ce système. »).

### P-41 — Follow what scripts wrote on a system (GM of the system)

The GM opens « Accès par API » and reads, newest first, the last writes scripts made on the system's elements, as the lines of a universe's history read (date, account, element, what
changed) with the token's name. A system with no script write says « Aucune écriture de script ces 90 derniers jours. » and still shows the address. Closing the question left to the
design: scripts on a system leave **no batch** today (`lotId = null`, `src/routes/import-systemes.ts`), so the page reads the history lines of origin `import` and `mcp` (every write by a token)
(AD-147); opening a batch for them is **out of scope** (it widens the import contract: batches belong to a universe).

- **Step 1** — Claire opens « Système de jeu ▸ Accès par API ». The address `…/api/v1/systemes/<id>` shows at once, ready to copy for her next script.
- **Step 2** *(the strong moment)* — Under « Écritures de scripts » she reads, newest first, the last writes scripts made on the system's elements (date, the account, « via » the token, the element, what changed, as the history of a universe reads), and sees the lines of her script. A system with no script write says « Aucune écriture de script ces 90 derniers jours. » and still shows the address.
- **Failure paths.** A load error says « Impossible de charger les écritures de scripts. » with « Réessayer », the address staying copyable; offline, the banner « Connexion perdue. » (with no line read yet, the error text); a GM who lost the role meanwhile gets « Page introuvable. » in place of the page at the next read; a reader, a foreign account or the admin with no role who opens the address gets « Page introuvable. » and has no entry.

### Out of scope of `kanevas-espace-systeme`

Changing who has which right on a system; setting tokens from a system; the sounds themselves (`kanevas-sons`, whose entry's place is P-40 step 6); a landing page of a system
(overview); opening batches for system writes; a list of the universes attached to a system **beyond the ones the account has a role in** (« Vos univers »).

## Framing of `kanevas-navigation-univers` (2026-12-10)

Today a universe has **one flat sidebar** that mixes what a reader browses, what a GM builds and what a table plays, and every new tool adds a line to it. Monsieur designed the replacement in
session (2026-12-10); the epic builds it **on the existing screens**. Four natures of screen, set by the tool and not by the moment of the game: **documents** (jump from sheet to sheet:
the knowledge base), **surface** (stay in a space that wants the whole screen: galaxy and system maps, battle map, ship designer), **object** (stay on one thing and act on it: a ship's board
sheet, tomorrow a character's play sheet), **broadcast** (a screen with no navigation: the table display). The role never changes the frame; it decides which tools one has and what one sees there.
Two floors: **one global way to go from tool to tool**, the same everywhere (the universe menu, opened by the universe's name), and **gestures shared by tools of the same nature**.

Prior art: `origin/epic/kanevas-navigation` (2026-12-09, mockups only, no card in the store) proposed a rail of four « domains »; it is **not taken up** (Monsieur's model replaces it); only its study of comparable tools
(`docs/etude-navigation.md` there: the table and the library are two places; a role-blind structure; keep addresses; teach a regrouping once) informs this framing.

**Accepted by Monsieur on 2026-12-11** (branch at `398f4f31`), with nine decisions that this text now carries: the mockups' look is accepted as the look of the navigation's concepts, not as a detailed vision of each screen; the tree shows the types only; the galaxy's modes are « Explorer | Éditer » with « Voyage » as a command of Explorer; `kanevas-carte-rendu`'s panel of a system stays as it builds it, without the sheet (no annex consultation on its maps for now); on a surface a click selects and the sheet opens by a « Fiche » button in every mode; the sounds' player bar is admitted at the foot of the surfaces temporarily; each line of the instance block keeps today's condition of display; the quick opening reaches tools, sheets and the menu's functions; the object frame is not built in this epic.

### Needs

- **B-157** — Inside a universe there is **no sidebar**. The universe's name (its seal, its name, an arrow) is a button on every screen and opens **the universe menu**, a large menu **identical on every
  screen** of the universe and for every role; only its lines vary with the role. Outside a universe (« Mes univers », « Systèmes de jeu », the admin screens, the system spaces of `kanevas-espace-systeme`) the
  frame is unchanged, and the account stays at the top right.
- **B-158** — **Left of the menu, the tools.** First **the universe's tools**, each a line with a sentence saying what it does: « Base de connaissance » (overview, sheets by type, adventures, reports), « Cartes », « Concepteur de
  vaisseaux » when enabled, « Sons » when `kanevas-sons` is built and the account is a GM, and any later tool; then **the other tools of the system** (generators, game aids; none today). A tool the role cannot use, a
  disabled tool and a tool without a screen are **absent**, never greyed (the rule of today's sidebar); a group with no line is absent.
- **B-159** — **Right of the menu, the rarely used functions**, in three blocks. *For the universe*: « Médiathèque » (E-19), « Bibliothèque d'images » (the asset library, E-25 to E-27, when its tool is enabled and visible),
  « Membres », « Paramètres » and « Accès par API » (the GM, E-4, E-14, E-18), « Historique » (the GM, outside Player mode, E-24), « Changer d'univers » (the account's universes, then « Mes univers »). *For the
  instance*: « Banque de sons » (`kanevas-sons`), « Systèmes de jeu » (E-16), « Administration » (E-5) and the agentic library (`kanevas-agentique`): each line keeps **today's condition of display** (an administrator sees
  the block whole; an account that reaches « Systèmes de jeu » today still reaches it, the block then holds that line alone under the title « Systèmes »). *The account*: the name, the theme (Clair / Sombre / Système),
  « Mes jetons d'API » (E-23), « Se déconnecter ». The account has **no other place inside a universe**.
- **B-160** — The menu has **no list of recent sheets**, and neither has the quick opening (B-166) when opened empty.
- **B-161** — **Each screen declares its nature** when it registers (`documents`, `surface`, `diffuser` in this epic; the fourth nature, `objet`, is described in the model and registered with its first screen, B-164, AD-navigation-univers-1), in the same place as its address (AD-16): the frame follows, and **no shell file is edited** for a new screen
  or a new tool (AD-121 still holds). A tool declares its menu line (name, sentence, group, roles) in the same place as its icon and visibility; a tool with no declared line is not in the menu.
- **B-162** — **Documents**: a **top bar** — the universe ▾ · the tool · the breadcrumb · the search —, on the left **the knowledge base's tree** (the enabled types — **the types only, as today's sidebar: no sheet under its type**; the open sheet lights its type —, « Comptes-rendus », the
  adventures), the reading column. Moving through sheets stays as close to today as possible: same breadcrumb, same lists, same sheet. The tree belongs to the knowledge base: another tool's documents
  (« Cartes » gallery, « Médiathèque », « Membres », « Paramètres »…) show the top bar and no tree.
- **B-163** — **Surface**: the whole viewport belongs to the surface. Top left, a **floating pill** holding the top bar's content (the universe ▾ · the tool · the search); top right, **the tool's commands**
  (and, for a GM, the Mode MJ / Mode Joueur toggle, the assistant button); the tool's panels **float above** the surface and never push it. Nothing else is drawn but the tool's panels, its banners and the sounds' player bar (B-174; **admitted temporarily** by Monsieur on 2026-12-11: the bar belongs to some screens and is reworked later, outside this epic): no breadcrumb, no sidebar, no margin.
- **B-164** — **Object**: the same top bar as documents, **no tree**; the page is one thing and its actions. **Described in the model, not built in this epic** (Monsieur, 2026-12-11): no existing screen is an object (the ship's board sheet and the
  character's play sheet are not built: out of scope), so the frame is built with its first screen, by the epic that brings it; this epic registers no `objet` nature.
- **B-165** — **Broadcast**: the table display (E-30) has **no navigation, no pill, no assistant**, exactly as today.
- **B-166** — **Quick opening**: the `/` key (outside a field, as today) and a **button** (always present: a tablet has no keyboard) open a search that leads to **a tool, a function of the menu's right column (those the account reaches) or a sheet** (decided by Monsieur, 2026-12-11), from every screen of
  a universe. It lists the menu's lines by name and sheets by title, alias and readable section (the existing search, AD-63; the guards unchanged). On documents the choice **navigates**; on a surface a sheet opens
  **beside**, in the annex panel E-43 (B-167), and a tool or a function navigates. A last line, `Chercher « … » dans tout l’univers`, leads to the full search E-17, which stays as it is.
- **B-167** — **Annex consultation**: on a surface, **a click selects** an element, in every mode and for every role, as it does today for the GM (on the maps of E-11 a player's touch, which opened the sheet, now selects too; and the GM's selection panel there trades its « Ouvrir la fiche » for « Fiche », the whole sheet being « Ouvrir la fiche » inside the panel: one way to a sheet, not two); when the selected element has a readable sheet (a token or element of the battle map, whose existing sheet panel becomes E-43, a pin or a graph node of a map of E-11), the selection carries a **« Fiche » button** that opens that sheet **in a panel** (E-43), without leaving the surface (Monsieur, 2026-12-11: this replaces « clicking an element opens its sheet » of the mandate's letter). Links inside the sheet navigate **within the panel** (with a back arrow of its own); « Ouvrir la fiche » leads to the whole sheet (E-9). An element with no readable sheet has no « Fiche » button and does what it does today.
  **Not on `kanevas-carte-rendu`'s maps for now** (the galaxy E-21 and the system map E-23): its panel of a system or a body stays as it builds it (portrait, « Entrer dans le système »; the double click enters the system), with no sheet and no « Fiche » button (Monsieur, 2026-12-11, for the galaxy; the system map follows, its panels being carte-rendu's too). On those maps a sheet is still consulted beside through the quick opening (B-166).
- **B-168** — **Return**: after « Ouvrir la fiche » from a panel (E-43, opened by the « Fiche » button or by the quick opening on a surface), a visible **« Retour à … »** control in the top bar of the whole sheet — and the browser's back — bring back **the surface the account came from,
  in the state it was left** (view position and zoom, selection, mode, open panels). Content is never kept for that, only the view's state. It works with no keyboard and no swipe gesture (the iPad app wraps the page
  with none, `kanevas-ios`).
- **B-169** — **Prepare / play**: a tool with two uses switches **on the spot**, from one control, and names its two modes: the battle map « Préparer » / « Jouer » (E-28, E-29), the galaxy and system maps
  « Éditer » / « Explorer » (E-21, E-23; the GM; a player has the second only; **reconciled with `kanevas-carte-rendu`'s modes (B-121)**, option chosen by Monsieur on 2026-12-11: « Explorer » is its Consult mode, with its « Voyage » (travel) as a toggle among Explorer's commands; « Éditer » is its Create / edit mode; the switch sits top right with the commands, the pill keeps the top left; the address keeps `?mode=` with the values `consulter`, `voyage`, `edition`, and a player opening `?mode=edition` gets `consulter`); the maps of E-11 have **no pair of modes**: they keep their GM mode / Player mode toggle, which changes what a role sees, not the use (no « Voir » mode that would duplicate it). This epic adds no value to `?mode=`: the galaxy's values are `kanevas-carte-rendu-modes`'s, which also says how they sit beside a GM's `?mode=joueur` on its maps; any other tool's two modes are two addresses (`chemin`, E-28 / E-29). The mode is part of the view's state (B-168). The ship designer has one mode today; the second
  (« À bord », the board sheet) comes with the object frame's first user, outside this epic.
- **B-170** — **Nothing is lost**: every entry the sidebar had (and the account menu, and the universe selector's links) is reachable from the menu, from the knowledge base's tree or from the screen it opened (cross-check in
  `docs/ecrans.md`, « Framing of `kanevas-navigation-univers` »); **no address changes** (shareable links, `[[…]]` links and bookmarks still work) and **every tool and every sheet
  keeps its own address**, so a GM may open several in several tabs.
- **B-171** — **The assistant** (E-12) keeps its panel and its behaviour; its **button moves** from the floating bottom-right corner to **the last control of the top bar (documents) or of the tool's commands
  (surface)**, the same place on every screen of a nature, so that it never covers a surface's panels.
- **B-172** — **Phone and tablet.** Below 760 px: the top bar is the universe ▾ and the tool; the universe menu opens as **one column over the whole screen**; the tree opens as a drawer from a button of the bar; on a
  surface the pill shrinks to the seal and the tool name, the tool's commands fold into one menu, and the panels become **sheets from the bottom**. From 760 px up, on the iPad in both orientations, the frame
  is the desktop's with 44 px targets on a coarse pointer (`@media (pointer: coarse)`, not a width: no new breakpoint, AD-navigation-univers-7), no behaviour that needs hovering, and the safe areas respected (`kanevas-ios` draws the page edge to edge). Dark and light themes everywhere.
- **B-173** — **Room for the trajectory**, built none of it: the GM's session screen, a remote player's seat, a wall or table screen, the play sheet on a phone each take place as **one more tool line**, a screen of
  nature `diffuser`, and the same pill — without editing the shell (B-161).
- **B-174** — The entries that neighbouring epics add find their place **by registration** (B-161): `kanevas-sons` (« Sons », « Banque de sons », its player bar, which stays at the foot of every frame including the
  surfaces), `kanevas-agentique` (the agentic library, the assistant tools), `kanevas-carte-rendu` (its « Plein écran » stays the last of the galaxy's commands but the assistant's button, B-171).

### Journeys

### P-43 — Go from one tool to another (a GM, a player)

Antor, GM, is reading a faction's sheet in the knowledge base and wants the galaxy map; Léa, a player, wants her ship.

- **Step 1** — Antor clicks the universe's name in the top bar (E-42): the menu opens, with the tools on the left (« Base de connaissance » current), the rare functions on the right.
- **Step 2** *(the strong moment)* — He picks « Cartes »; the gallery opens (documents frame, no tree); he opens the galaxy: the screen is now a surface, the pill top left says « Univers ▾ · Cartes ». *(Until slice 3, `-surfaces`, the galaxy opens in the documents frame without the tree: the bar says « Cartes ».)*
- **Step 2 bis** — The assistant's button is the last control of the bar on the gallery and the last of the commands on the galaxy: the same place on every screen of a nature (B-171).
- **Step 3** — Léa's menu holds the tools her role has: « Base de connaissance », « Cartes », and « Concepteur de vaisseaux » while the GM leaves it visible to players (its default; the server lists it, AD-navigation-univers-2); no « Membres », no « Paramètres », no « Historique ». Same menu, fewer lines.
- **Failure paths.** A tool disabled meanwhile: its address answers « Page introuvable. » as today, the menu no longer lists it; tool entries failing to load: the menu shows its fixed lines only (« Base de connaissance », « Cartes », the right column), no tool line and no message — the tools come from the server (slice `-menu`, E-42 states); the universes failing to load: the list in « Changer d'univers » says « Impossible de charger vos univers. » with « Réessayer ».

### P-44 — Read a sheet beside the map, during play (the GM)

Antor plays on the battle map. A player asks about an NPC.

- **Step 1** — He clicks the NPC's token: it is selected, as today; he presses « Fiche » in the selection: its sheet opens in a panel (E-43), the map stays where it is.
- **Step 2** *(the strong moment)* — A link in the sheet to a place navigates inside the panel; the back arrow of the panel returns to the NPC.
- **Step 3** — « Ouvrir la fiche » takes him to the whole sheet (documents, with the tree); « Retour à la battle map » brings the map back, same zoom, same tokens selected, panel closed.
- **Failure paths.** The token has no readable sheet: no « Fiche » button. The sheet was deleted: the panel says « Introuvable. ». A player: only readable sheets, GM blocks removed as on E-9.

### P-45 — Open anything with the keyboard or a tap (a GM, a player)

Antor, GM of « Essai Kanka », reads the sheet « Anse-aux-Sels » while preparing a session and wants the « Cartes » tool, or another sheet, without going through the menu; Léa, a player, does the same on her phone between two turns.

- **Step 1** — On any screen of the universe Antor presses `/` (Léa taps the search button): the quick opening (E-44) appears over the screen, empty: the tools and the menu's functions the account reaches, no recent list.
- **Step 2** *(the strong moment)* — Typing « a » lists the matching tools, menu functions and sheets; Enter on a sheet opens it — beside on a surface, as a page on documents.
- **Step 3** — `Chercher « a » dans tout l’univers` leads to E-17.
- **Failure paths.** No result: « Aucun résultat. » with the full-search line; slow answer: the tools and functions are there at once, the sheets' group shows a waiting bar, Enter already opens the active line; the search fails: « La recherche a échoué. » in place of the sheets, the tools, functions and full-search line still there; a hidden sheet is never listed or counted.
  *(Slice 2, `-ouverture-rapide`: every screen of a universe is in the documents frame until slice 3, so Enter on a sheet opens its page everywhere; « beside » comes with slice 4. Detail: `docs/ecrans.md`, « Screen details for `kanevas-navigation-univers-ouverture-rapide` ».)*

### P-46 — Work in a surface and change mode (the GM, a player)

- **Step 1** — On the battle map editor the whole screen is the map; the pill holds the universe, « Cartes » and the search; the tool's commands sit top right, with the mode control « Préparer | Jouer ».
- **Step 2** *(the strong moment)* — « Jouer » switches on the spot: the commands change, the panels float over the map, the view does not jump. The galaxy and the system map do the same with « Éditer | Explorer » (B-169); the maps of E-11 keep their GM / Player toggle and have no pair of modes.
- **Step 3** — The table display, opened on a second screen, shows nothing but the map (E-30).
- **Failure paths.** A player has no « Préparer »; a map hidden from her answers « Page introuvable. ».

### P-47 — Use Kanevas on a phone or an iPad (any account)

- **Step 1** — On a phone, the top bar shows the universe and the tool; a tap opens the menu on the whole screen, one column: tools, then functions, then the account.
- **Step 2** *(the strong moment)* — On the iPad app (full-bleed page), the pill and the panels stay clear of the notch and the home bar, every target is at least 44 px, nothing needs a hover, and « Retour à … » is a button.
- **Step 3** — A sheet's tree opens as a drawer; a surface's panel rises from the bottom.
- **Failure paths.** A landscape/portrait turn keeps the view's state; the keyboard open on a phone does not hide the quick opening's field.

### P-48 — Reach a rare function and the account (a GM, an administrator)

- **Step 1** — From the menu's right side the GM opens « Membres », « Paramètres », « Accès par API » or « Historique »; the screen opens in the documents frame.
- **Step 2** — Everyone sees « Systèmes de jeu » in the instance block (headed « Systèmes » when it is alone); the administrator (group `parents`) sees « Administration » under it as well. (« Banque de sons » enters this block by registration when `kanevas-sons` is in `main`, B-174; the tester does not look for it before.)
- **Step 3** — The account block: theme, « Mes jetons d'API », « Se déconnecter »; outside a universe the account is at the top right as before.
- **Step 4** — Antor goes back to « Mes univers » (« Changer d'univers »): the home has no universe menu; he opens his account from the button at the top right, switches to « Clair », and comes back into his universe.
- **Failure paths.** Léa opens a link to « Membres »: « Page introuvable. » in the documents frame, her menu still there, without « Membres ». The administrator who has no role in a universe opens its address: the outside frame, « Page introuvable. », no menu; he manages its members from « Administration ». Teo, who has no role in « Lame d'Ébène » and is not an administrator, opens one of its addresses: the same outside frame, « Page introuvable. », no menu, his account at the top right. The universes fail to load in « Changer d'univers »: « Impossible de charger vos univers. » and « Réessayer », the rest of the menu works.

### P-49 — Work in several tabs, and receive a tool that did not exist (a GM; the product)

- **Step 1** — Antor opens the galaxy in one tab and the knowledge base in another: each tool and each sheet has its own address, the menu is the same in both (B-170).
- **Step 2** *(the strong moment)* — A later epic registers a tool (a line, a nature, its modes): it shows in the menu's left column and in the quick opening, with no edit of the shell (B-161, B-173, B-174); the sounds' player bar stays at the foot of every frame.
- **Failure paths.** A tool registered with no screen answering its address: absent from the menu (B-158).

### Out of scope of `kanevas-navigation-univers`

The tools to come (the GM's session screen, a remote player's seat, dice and the play sheet, a table screen beyond today's display): the frame leaves room, none is built. **A list of recent sheets** (decided). A
**board sheet for ships** and **the object frame** itself (described, built with its first screen). **The annex consultation on `kanevas-carte-rendu`'s maps** (the galaxy, the system map: their panels stay as carte-rendu builds them, for now). **Reworking the sounds' player bar** on the surfaces (admitted temporarily). A **command palette** beyond tools, functions and sheets (no actions: « create a sheet » is not in the quick opening). A change to the system spaces' bar.
Changing a screen's own content: the screens keep what they show, only their frame changes.

## Journeys of `kanevas-personnages`

*(Roles are those of B-195, decided by Monsieur on 2026-12-11: « the player » is the account linked to the character, « the GM » a GM of the universe outside Player mode; any other account never meets the character.)*

### P-50 — Play a character at the table (the player; the GM beside)

Léa, a child, plays Marta, an invented Adventurer (Expert / partial Psychic) pilot, on the table's iPad (tablet first, B-189); the GM sits beside her.

- **Step 1** — She opens the character from the universe menu (tool line « Personnages », E-45: her list holds her characters only): the sheet opens on the « Fiche » tab (attributes and saves; health and skills; combat and weapons; psychic powers and Effort; charges).
- **Step 2** *(the strong moment)* — She taps the name of a skill (there is no dice button): the roll panel asks the attribute and the talents' options, rolls, and the result lands in the « derniers jets » panel at the bottom right, **local to her open page** (nothing stored, nothing sent, AD-personnages-8: it empties on reload and nobody else sees it); as an Expert she may re-roll; she taps a weapon's name: attack, then damage; « si c'est raté » offers the talents that apply; she taps the box of a save, then the initiative's.
- **Step 3** — She takes 6 hit points (types 18 in the box, or − / + under it; « sur 24 » recalls the maximum), adds 1 system strain, commits one Effort for the scene (« + scène »), uses a charge of an object (taps a full token); at 0 hit points a red line appears, the rule in its tooltip.
- **Step 4** — « Fin de scène » frees the scene's Effort in one tap; the state is saved as she goes (current hit points, strain, Effort, charges), each write a line of the character's journal (B-192).
- **Failure paths.** A write refused (the character was reassigned meanwhile): the value springs back and « Vous ne pouvez pas modifier ce personnage. » says so; a lost connection: the value goes back to the last one saved and « Connexion perdue — rien n'a été enregistré. » says so, with « Réessayer » (nothing is kept to be sent later: no play without a connection, R-7); the sheet changed meanwhile (version): « Cette fiche a changé » with « Recharger ». *(B-175, B-176, B-178, B-189, B-190)*

*P-50 in reading — what `kanevas-personnages-socle` builds* (no gesture yet: steps 2 to 4 come with `jouer`). **Léa** opens « Personnages » from the universe menu's tool line (E-42 → E-45): her list holds Marta Venn alone; she opens her on « Fiche », reads her attributes and modifiers, her skills (tapping a « ? » unfolds a description), her weapons, then « Journal » (the creation line). **Mira, the GM**, opens the same entry: the list holds Marta (Léa) and Orlan Pike (« Sans joueur »); she reads Orlan's page; in Player mode her list holds none. **Failure paths of reading**: Roxane, linked to nothing, sees « Aucun personnage pour l'instant. », and Marta's address answers her « Page introuvable. »; the list failing: « Impossible de charger les personnages. » + « Réessayer »; the page failing: « Impossible de calculer ce personnage. » + « Réessayer »; no connection at the opening: « Connexion perdue. » + « Réessayer »; the journal failing: its own error, the other tabs readable; the tool disabled: « Page introuvable. ». The states and roles: E-45, « E-45 in reading ».

### P-51 — Level up in the sheet (the player, with the GM)

- **Step 1** — The GM gives experience (E-45, GM's menu); the header shows « Passer au niveau 3 » (before, « encore 2 XP pour le niveau 3 »; at once, whatever the experience, while the GM has set « modification libre »); Léa presses it: the sticky banner shows the points by kind, each in its box (free, Expert, psychic, set by a talent), and the steps to tick.
- **Step 2** *(the strong moment)* — She presses « +1 · 3 pts » beside a skill: what changes turns yellow with the value before; the tooltip says « passer au niveau 2 : 3 pts (1 Expert + 2 libres) » — the module spends the specialised points first; a skill she cannot take shows greyed with its reason; beside an attribute, « +1 » says whether the modifier changes (« 13 → 14 : modificateur +0 → +1 »).
- **Step 3** — In Health she presses « Lancer pour moi » for the level's dice (or types each die, or the maximum): the calculation is written, and the dice are kept so that a talent taken afterwards recomputes the hit points; the button is then gone for her — the dice fields stay hers to correct with the table's real dice, each change a line of the journal —, while the GM beside her has « Relancer » (B-196); in Talents she takes a card from the filtered list (Tous / Monter un talent / Combat / Hors combat), which gives 3 points in its bonus skill; the talent taken then shows alone (« choisir un autre talent »).
- **Step 4** — She undoes a purchase at its place, takes another, then presses « C'est fini »: the banner closes; the level is an entry of the history, and its choices stay open (« changer les choix du niveau 3 ») until the next level; the points she did not spend are kept.
- **Failure paths.** A step left (a die not rolled, a free technique, the talent): never a fault, never in red, it hides no option — the step stays unticked and « C'est fini » waits; undoing a purchase another one depends on: « annuler » is greyed with « d'abord annuler … »; « Annuler le passage au niveau 3 » asks a confirmation, erases its hit points and purchases and enters the journal — repeated, it goes back level by level; a purchase that the module refuses never shows as available (B-177). *(B-177, B-179, B-196)*

### P-52 — Create a character (any member, or the GM)

- **Step 1** — From the characters' list (E-45) « Nouveau personnage » opens the sheet's page in creation mode (E-46): the five steps in a bar, the « Création » tab open; **Attributes**: spread 14, 12, 11, 10, 9, 7 (each value once) or 3d6 in order then one set to 14 — « Lancer pour moi » rolls the 3d6 once, then the dice stay editable fields (B-196).
- **Step 2** — **Background**: the species first (« Humain », the only one in this epic); then 20 cards, 1d20 or « Personnalisé » (a name and three skills agreed with the GM); then two Learning picks, three rolls — the table chosen before each one, helped by « Comment choisir la table ? » (« 4 chances sur 6 d'un bonus d'attribut », « CON 12 → 14, modificateur +0 → +1 ») —, or the quick skills.
- **Step 3** *(the strong moment)* — **Class** (four cards; two partial classes for the Adventurer; the psychic power chosen at once, « Ton pouvoir psychique », each discipline card showing its base power) and **Talents** (the free slot, plus Expert's and/or Warrior's): only the cards the module allows; the « Fiche » tab fills live.
- **Step 4** — **Finishing**: hobby (skills already at level 1 greyed), hit points (1d6 + CON modifier, at least 1, + 2 for Warrior and for Die Hard), kit or 2d6 × 100 credits, the name; « Créer » makes the character, linked to Léa who created it (a GM chooses a member or « Personne » in « Qui joue ce personnage ? »), creates no sheet of the base, and opens P-50.
- **Step 5** — Two sessions later, Léa and the GM change her background in the « Création » tab, still open: accepted, every level still holds; a change of class that would break her level 3 is refused with « Le niveau 3 achète Tir-1, qui n'est plus possible. » and nothing is written — she undoes her levels down to the third and plays them again (B-194).
- **Failure paths.** A step with an error: « Pour finir cette étape » lists what is missing; a bonus above 18 is carried over by the universe's house rule; the creation left half-way is kept as a draft of the account (not a character), each of its writes a line of the journal, which its account and the GMs read (B-192). *(B-180, B-194, B-196)*

### P-53 — Equip a character (the player, or the GM)

- **Step 1** — In the « Équipement » tab Léa sets a pistol « prêt », the rations « rangé », renames an object, adds a mod.
- **Step 2** *(the strong moment)* — She adds a rifle from the catalogue by paying: the credits are debited, the rifle goes « prêt » if there is room, « rangé » otherwise; an object she cannot afford is greyed with the amount missing; each write is a line of the journal.
- **Failure paths.** Over the carrying limit: the object goes to « rangé » and says why. *(B-181)*

### P-54 — Print the sheet (the player, or the GM)

- **Step 1** — Whoever reads the character — its player or a GM (R-6), no other right — presses « Imprimer… »: it opens the browser's print dialog on an A4 landscape layout; only the blocks with content are drawn, with no homeworld, employer nor player; the back lists the detail of talents, powers and special objects.
- **Failure paths.** A sheet with nothing on the back still prints an even page count (a blank back). *(B-182)*

### P-55 — Run the GM's menu (the GM)

- **Step 1** — The GM gives 3 XP to a character; the sheet of its player shows the level available (P-51).
- **Step 2** — In « Qui joue ce personnage ? » he gives Orso, a character « sans joueur » since its player left the universe, to Hugo: Orso enters Hugo's list. He links Marta to the sheet « Marta Venn » of the base (type `personnage`): the link shows to Léa and the GMs only.
- **Step 3** — He sets « modification libre » on Marta: Léa may pass her next level without the experience; nothing else changes.
- **Step 4** — He sets the universe's **house rule** on E-20 (the surplus of an attribute bonus above 18): the next creation (P-52) and the sheets recomputed at their next save follow it. *(B-185)*
- **Step 5** *(the strong moment)* — He lays an imported base: a character copied from a paper sheet, at level 4, whose attributes, skills and talents are entered as they are; only the levels after 4 are checked by the module.
- **Step 6** — At Léa's level 3 he presses « Relancer » on the hit-point dice: new dice, a line « relancé par le MJ » in the journal (B-196).
- **Failure paths.** A base the module cannot read (a skill unknown to the catalogue): refused with the line named; « Qui joue ce personnage ? » offers the members of the universe and « Personne » only; nobody but the GM outside Player mode sees the menu or « Relancer » (R-4). *(B-183, B-184, B-196)*

*P-55 managed — what `kanevas-personnages-gerer` builds* (steps 1 to 3; steps 4 and 5 are `creer`'s, step 6 `monter`'s). **Mira, the GM**, opens Orlan Pike (« Sans joueur ») and, in « Menu du MJ », gives him to Léa (« Qui joue ce personnage ? »); she gives 3 XP to Marta (« Donner de l'XP… »), links her to the sheet « Marta Venn » of the base (« Relier à une fiche de la base… ») — Léa then sees « Ouvrir le personnage » on that sheet (P-57 step 1), Roxane reading it sees nothing — and sets then lifts « Modification libre ». **Léa** opens « ⋯ › Modifier l'identité… » on Marta, changes her notes and adds a portrait (an image of her tablet, « Visible des joueurs »). **Mira** deletes a character after its confirmation, then finds it in « Historique » (E-24) with « supprimé » and reads it as it was. When Mira removes a member from the universe (E-4), that member's characters become « Sans joueur » in her list. **Failure paths**: a player never sees « Menu du MJ »; the former player of a reassigned character meets « Page introuvable. »; a sheet already linked to another character: « Cette fiche est déjà reliée à un autre personnage. »; a file that is not an image: « Ce fichier n'est pas une image. »; the sheet changed meanwhile: « Cette fiche a changé » + « Recharger »; a lost connection: « Connexion perdue — rien n'a été enregistré. ». The states and roles: E-45, « E-45 managed ».

### P-56 — Bring Éneria's data in and prove it (the GM, from a script; the product)

- **Step 1** — The Éneria script sends, with a GM's token of the tool, the system's catalogue then the campaign's objects; the preview counts what would change (K-6).
- **Step 2** *(the strong moment)* — It sends the two reference characters, experience included, with no player and no sheet (the GM links them, P-55); in the pods their computed figures equal the prototype's frozen ones.
- **Failure paths.** A catalogue missing an entry the character uses: the character is refused with the entry named, nothing is written; a player's token is refused (the import is the GM's). *(B-185, B-186, B-188)*

### P-57 — Reach the character from the base and ask the assistant (the player, or the GM)

- **Step 1** — On the sheet « Marta Venn » of the base (E-9, type `personnage`), linked to her character, Léa sees « Ouvrir le personnage », which opens E-45; another player reading the same sheet sees it as before, with no link (B-184).
- **Step 2** *(the strong moment)* — In the assistant, Léa asks « Que vaut le jet de Pilotage de Marta ? », « Calcule un Expert de niveau 2 avec ces choix » and « Enlève 4 PV à Marta »: the assistant reads, computes and writes the hit points under her account's rights, and the journal says « assistant » (B-187, B-192).
- **Failure paths.** A character she cannot read answers « Introuvable. », the same as an unknown id; a gesture she has no right to (« Donne 3 XP à Marta ») is refused by the tool with the screen's words. *(B-184, B-187)*

### Out of scope of `kanevas-personnages`

« Utiliser » on a psychic power (waits for the Effort cost of each technique); an **ammunition counter** (a table rule); a phone layout (B-173 holds its place); any text of the book shipped by Kanevas (AD-131); a **shared dice journal** (the next epic of the roadmap — the roll panel of P-50 shows the sheet's own last rolls only; the dice of a choice are in the character's journal, B-192); **the effects of a species** (bonuses, traits) and **creating other species** (a later feature; a species will be created through the import, as any catalogue entry — this epic ships « Humain » alone, without effect); **a repair mode** for a creation change that breaks a level (accept it, highlight what no longer holds, choose again: later — this epic refuses the change, B-194); **play without a connection** (the iOS app's, B-189); opening a character file without saving it (choice 18, withdrawn, B-191).
