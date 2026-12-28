# The session of play

Preparing a session and running it at the table: a journal of entries, state documents folded from it, a players' screen, play without a connection on the tablet. Two tools: the core `table/seance` (module `table`) and the rules of a game system, `swn/seance` (module `swn`). Code: `src/outils/table/` (declaration, activation rule, and the pure folder `seance/`), `src/outils/swn/seance/` (the rules side), `src/routes/import-table.ts` (the token door), `src/db/migrations/0070-seance.sql` (the tables `seance_*`).

Stub mode sows an invented universe, « Les Confins d'essai » (`src/bouchon/semis/seance.ts`): a session ready to open, with three scenes, both kinds of fight and a race, and a second one still to be prepared.

## The two tools

| | `table/seance` | `swn/seance` |
|---|---|---|
| Role | the core: sessions, journal, states, lease, package, upload, preparation, players' screen, displays | the rules: entities, episodes, the combat profile of an NPC, the combat sheet of a ship, the report |
| Declaration | `src/outils/table/index.ts`; type `aide`, every game system, no dependency, open to a token (`parJeton`) | `src/outils/swn/seance/index.ts`; type `aide`, depends on `swn/personnages` and `swn/vaisseaux`, declares `seance` |
| Registered | the module `table`, last in `src/outils/modules.ts` | among the tools of the module `swn` |
| Routes | `src/outils/table/routes.ts` (one body, both doors), `src/outils/table/routes-hors-ligne.ts` (package, lease, upload), `src/routes/import-table.ts` (the token door) | `src/outils/swn/seance/routes.ts` (both scopes), `src/routes/import-seance-swn.ts` (token scope) |

Both are off by default, like every tool. The name « seance » is in every identifier: « table » already names the sounds table and the battle map table.

## The frontier between the core and a game system

The core knows that there are participants of a kind someone declared, how to fold a delta, that a roll has dice and a total, that an episode has a module, a state and participants. It does not know what a character, a hit point, a skill or a round is.

Held by a source test (`src/outils/table/seance/source.test.ts`):

- the pure folder `src/outils/table/seance/` imports its own files and zod, nothing else;
- no file under `src/outils/table/` imports anything of the module `swn`, nor writes one of the notions of a game system in its code;
- neither pure folder (`src/outils/table/seance/`, `src/outils/swn/seance/` but its declaration) reaches chance, the clock, the process, the file system or the database.

A session module is pure for a reason of its own: the same file runs on the server and in the page of the app, which plays without a connection.

## The contracts

Every schema is a strict zod: an unknown field is refused. A default the model states is an exported constant, never a zod default, so that what is stored is what was sent.

| File (under `src/outils/table/seance/`) | What it freezes |
|---|---|
| `ecarts.ts` | the three kinds of delta (`nombre`, `valeur`, `ensemble`), the bounds of a number, why an entry no longer counts |
| `entree.ts` | the envelope of a journal entry and its published schema `kanevas:table/seance/entree/1`; a roll and its dice; the sentence data (`dit`); measures, durable actions, orders; the public part of an entry, as filed and as a player receives it; the names of the commands of the core and of the thread, and when each can be undone; the patterns of a drawn name and of a participant key; the kind reserved for an entry that could not be read |
| `contrat.ts` | `ModuleSeance`, the contract of a pure session module, with `Lecture`, `Hasard`, `Commande`, `Decision`; `refParticipant()`; the faults of code and the refusals; the durable actions an entity module declares; the command as the app sends it and as a player sends it; the six kinds that change what counts; the creation of an episode and the length of the keys it lays; the shapes of the report; `verifierModuleSeance` |
| `types-socle.ts` | the data of the nineteen commands of the core (`schemasCommandesSocle`) |
| `types-fil.ts` | the state of the thread (what the GM shows: view, layers, asked sound, counters, marks, finds, notes, displays; and the cited rolls that wait for their total), its eighteen commands, and the view built for the players' screen |
| `elements.ts` | the twelve genres of element of preparation the core owns, an approach and its roll, the seven effects of an action, the setting-up of a scene |
| `manifeste.ts` | the manifest of a display, what it keeps from the table, the messages between the page and its isolated frame |
| `paquet.ts` | the package the app takes away and its published schema `kanevas:table/seance/paquet/1` (with `fichiers`, the pictures by key, a portrait no scene lists included), the lease, the upload and its answer, the refusals of taking away, the entry filed in place of one that could not be read, and how a row of the journal says that the server set it aside (never folded, or unreadable) |
| `portes.ts` | the bodies and the answers of the doors: sessions, composition, elements in batch, preparation (with the sheet of a scene, who holds a participant, the reserve), journal and its side journals (a line set aside says why; the orphans of unknown sessions are listed for the universe), the states read, what changed (`versions`), what opens the game screen (`jeu`), batches of commands, the players' view; EVERY route named once (`ROUTES_SEANCE`), which the page's `http.ts` is held to; the names of the assistant's tools |

| File (under `src/outils/swn/seance/`) | What it freezes |
|---|---|
| `types-profil.ts` | the combat profile of an NPC (catalogue nature `profils`) and its published schema `kanevas:swn/seance/profil/1`: resources, actions by kind, effects, triggers, the link to a sheet (`fiche`) and to what it belongs to (`appartient`) |
| `types-combat.ts` | the combat sheet of a ship (catalogue nature `vaisseaux_combat`): a hull taken from a design or typed in, a crew set as a whole (the players, or NPCs), the four classes of ship, the resolved sheet, how an encounter or a race names a ship, the race bonus |

The states of the entities and of the episodes of the game system are not frozen here: each is written with its module.

## The journal and its fold

The state of a space is the fold, from its base (`pli`, `pli_rang`), of the deltas that count. An entry is never changed nor erased: undoing, redoing, replacing and resetting are entries that change WHAT COUNTS.

| File (under `src/outils/table/seance/`) | What it does |
|---|---|
| `ecarts.ts` | what one delta does to one document, or why it means nothing there; a bound is read in the document when folding |
| `compter.ts` | what counts in a journal; the rows of `seance_annulations` and `seance_remises` (`projections`); whether an entry may be undone (`refusAnnulable`); whether an undo may be undone (`refusRetablir`); what the button « Annuler » aims at (`dernierGeste`) |
| `plier.ts` | the fold of a space, from its base |
| `appliquer.ts` | the cycle of a command: `appliquer`, `appliquerLot` (all or nothing), `recevoir` (files an entry already played elsewhere, never refuses), `lireJournal` |
| `frontiere.ts` | the rules a session plays by (`assemblerRegles`) and the border a decision crosses; a breach throws `FauteModule`, it is never a refusal of play |
| `joueur.ts` | the references a player sends, translated; what one reader receives of a public part (`partsRecues`); which received parts no longer hold (`refsMortes`); what an entry takes back (`refsAReprendre`) |
| `hasard.ts` | the counted chance and the chance of a control replay |
| `empreinte.ts` | the canonical JSON and the fingerprint, without any function of Node or of the browser |

What a player still sees is exactly what counts. An entry that changes what counts (undo, redo, change, reset) says in its own public part, by a list `annule`, which earlier parts no longer hold; a part that is itself taken back takes nothing back any more. The core computes the list; a module never writes it. An undo is not undone when another entry that counts wrote the same field while the one it would give back did not count: the refusal is `ecrit_depuis`.

A document whose `etat` is `null` does not exist: its creation was undone. Its row stays, because redoing the creation folds it again. `monde-noyau.ts` is an invented world for the tests of the core; the product does not load it.

## The thread and the players' screen

| File (under `src/outils/table/seance/`) | What it does |
|---|---|
| `effets.ts` | the effects, pure: a button of the preparation and a gesture of the GM write the same thing. Alone, an effect that means nothing is refused; in a list it is skipped and the entry says so |
| `fil.ts` | the module `table/fil`, made for one session from its preparation (`moduleFil`) |
| `socle.ts` | the eleven kinds of the core decided on the thread; what only the caller can read comes in `apport` |
| `liens.ts` | the addresses `jet:<key>:<threshold>` and `action:<key>`; one that does not read is refused, never guessed. The one Markdown reader (`src/services/markdown.ts`) admits them and renders them inert and marked (`<span class="lien-seance" data-lien="jet" data-cle data-seuil>`, `data-lien="action"`): the page makes keys of them. The list of what is missing judges those of the texts of the scenes (`verifierLien`): `jet`, `action`, or `lien` for an address that does not read |
| `autour.ts` | what the callers of the core share, written once for the server and for the page: the status a journal gives (`statutDuJournal`), the refusal a status gives a batch (`refusDuStatut`; away from the site, what needs the site is refused first), the names a journal cites (`nomsDuJournal`, `nomsCites`) |
| `dire.ts` | the sentences of the journal, made when reading; an entry carries the titles it needs |
| `vue.ts` | what the players' screen receives, BUILT (`construireVue`); a piece that holds a hidden name is dropped whole and reported to the GM |

Four things a tool or a caller relies on:

- **The piece of an episode has a schema.** An episode module publishes the schema of what `vue` returns (`ModuleSeance.schemaVue`). `construireVue` parses the piece with it: a piece that is not `null` and has no schema, or does not hold it, is dropped and reported to the GM, like a piece that holds a hidden name.
- **Whose side a participant is on.** The mark of its kind (`joueurs: true`) holds unless its tool says it of the participant itself: `joueurs({ cle, genre, etat })` answers from the state of the entity, and `undefined` leaves the mark (`coteJoueurs` in `effets.ts`). A ship is the players' while its state says so.
- **A sheet read again.** `table/socle:rafraichir` receives deltas in `apport`. The caller reads the sheet of each participant named (`amorcer`), and the tool turns it into deltas (`rafraichir(participant, contexte)`); `ecartsRafraichir` in `socle.ts` calls it and leaves out what changes nothing. On the server `apportRafraichir` (`src/services/table/jouer.ts`) does the reading; a sheet that no longer reads refuses with `fiche_illisible`.
- **An entry followed by a drawn name.** A command may follow an entry it names by a drawn name instead of an entry id (`DefCommande.suit`): the core finds the last entry of the kinds given whose names hold it, and hands its id as `cause`. `table/fil:jet_completer` completes a roll that way.

A choice of the report says the version of its shape (`v: 1`, `VERSION_CHOIX_REPORT`).

Counters, marks and displays exist from the opening (a counter starts at 0): undoing a gesture, in any order, takes away nothing of what the others wrote. What is added to the preparation afterwards is created by its first gesture, undone only as the last one. Sounds are ASKED in the state (music, backgrounds) or leave as an order (one-shot): nothing plays here.

## The preparation

| File | What it does |
|---|---|
| `src/services/table/gardes.ts` | who may prepare, the guards of the version and of the lease, the tools that contribute, what the play already touched; writes nothing |
| `src/services/table/seances.ts` | the sessions, their scenarios, scenes and expected participants; handing a participant to a member |
| `src/services/table/elements.ts` | the elements of a scenario or of a session, by batch, and what an element cites (`citations`) |
| `src/services/table/manques.ts` | what would keep from playing, and where it is cited |
| `src/services/table/preparation.ts` | everything at once for the page, written so that a list read may be written back as it is (the source of each participant, the bare key of the section of a scene), and the reserve of passing characters, read apart |
| `src/services/table/portraits.ts` | whose picture is which file: the state of the participant, else the start its tool reads, else what that tool brings under its source |

- The preparation exists for a GM outside player mode. A player, a GM of another universe and an unknown key get the same `introuvable`.
- A batch of elements is all or nothing. One stale `version_lue` is counted in the report and the others are written; a stale print of the whole refuses the batch. The elements of a scenario are also a nature of import (`elements`), applied to the scenario's sheet.
- Under a lease the session and its own elements are closed; handing a participant over stays open, and so do the elements of the scenarios.
- What the play touched does not leave: a scene cited, an element used, the scenario that carries it. A counter at 0 and an empty mark are the start the opening lays, not a use.
- The sections of an annex scenario carry its prefix when the session is read whole, and none when the scenario is read alone. The scenes of `GET …/preparation` say the bare key, as `PUT …/scenes` takes it; `sectionEnSeance` (`portes.ts`) gives the name the elements use, which the package and the screens keep.
- A missing thing never refuses a write: it is said by `manques`.
- A list is replaced as a whole and raises the version of the session only when something changed.

## The journal and the states on the server

| File | What it does |
|---|---|
| `src/services/table/jouer.ts` | the cycle of a command: one batch, one transaction, all or nothing; the followers are told after it. `rangerJeu` is the only way in for the states |
| `src/services/table/journal.ts` | the only writer of the entries, what counts, the durable actions; the journal as a GM reads it and as a player does; the annex journals |
| `src/services/table/etats.ts` | the documents and their versions; what follows the journal (status, participants); who reads and whom they hold (`tenusParmi`, one rule for the preparation and for the play) |
| `src/services/table/donnees.ts` | what the session keeps in a universe: counted, erased; the delegations of a member who leaves |

- An entry is never changed, never deleted alone: erasing is deleting its row of `seance_journaux`.
- The status and the participants are read back from the journal and the thread: undoing an arrival takes its row away. A status that moves raises the version of the session.
- A gesture sent twice is played once: the second answer names the same entries, with the versions of today.
- An entry that does not read keeps its text, its place and its refusal; it counts for nothing.
- The rules are built with the eyes of a GM, whoever plays.
- Who holds a participant also holds what that participant is aboard of: a kind of participant says who is linked to it (`lies`).

## The routes, the engine of the server and the stream

| File | What it holds |
|---|---|
| `src/services/table/moteur.ts` | THE engine of the server (`moteurSeance`): the thread closed over the preparation of one session, the starts of the opening |
| `src/services/table/lecture-jeu.ts` | what a page opens with, the versions, the view built for one reader, the bytes of a medium while it is shown |
| `src/services/table/flux.ts` | the live streams, in memory, one process |
| `src/services/table/artefacts.ts` | laying a display from an archive of the media library, listing and removing it, reading one of its files for whoever may see it |
| `src/services/table/archive-zip.ts`, `archive-artefact.ts` | reading a ZIP without unpacking it, its limits, the natures of file a display may hold, whether an archive is still the one that was laid |
| `src/outils/table/routes-artefacts.ts` | the routes of the displays, and the open route `/api/affichages/:billet/*` (AD-seance-5) |

- The addresses and their shapes are `ROUTES_SEANCE` (`seance/portes.ts`), under `/api/univers/:id/outils/table/seance` and `/api/v1/univers/:id/outils/table/seance`. The two doors share handlers, body readers and refusals. Tests: `routes.test.ts`, `jeton-routes.test.ts`, `flux-routes.test.ts`, on the world `monde-table.ts`.
- The files of a display are read at an open address, by a signed ticket: the addresses of the contract check who asks, then redirect the frame there. The ticket gives no right: those of its account are read again at each file. Tests: `routes-artefacts.test.ts`, and `artefacts/cadre-dom.test.ts` in a browser.
- What a reader may not see answers as an address nobody laid. A session taken away answers 423 `seance_emportee`. A refused batch gives the rank of its faulty element or command (`index`).
- A player reads the list, the header, `jeu`, `vue` and `journal` of a session open to them, and nothing else. The door of the commands is a GM's, outside player mode; a token never sends one, whatever its level: it prepares and reads back. That address is laid on the session door alone, as the stream is. What the app plays without the server comes back by the upload.
- `?lot=` counts elements in a batch of the import, by token only.
- The stream carries a signal (`maj`, `battement`) and never a datum; it is not laid at the token door, where a script reads `…/versions`. Each stream keeps a print of what its reader may read, and is signalled only when that print moves: a hidden gesture tells a player nothing. Whoever writes a session calls `signaler`; what is written elsewhere is seen at the next heartbeat (20 s). The streams close on `preClose`: `onClose` comes after the wait for open connections, so one open stream would hold the stop of the server.
- A medium is served by the token the view gives it, only while that view cites it, whatever its visibility in the library.

## The agent's tools

`src/outils/table/assistant.ts`, offered to a GM by the assistant and the MCP door (`outilsAssistant` of `table/seance`); a token that only reads gets the six reads. An agent prepares and reads back: no tool sends a command of the play.

| Tool | Does |
|---|---|
| `seance_lister`, `seance_lire` | the sessions; one session as it will be played, or one scene with its text |
| `seance_poser`, `seance_composer` | the header; scenarios, scenes and expected participants, in that order, all or nothing |
| `seance_supprimer` | a session with everything played in it; asks the `version` read, refused under a lease or while a branch is not settled |
| `seance_elements_lire` | the elements of a scenario or of a session; with `genre`, the JSON Schema of its data |
| `seance_element_poser`, `seance_element_retirer` | one element; overwriting or removing one asks the `version` read |
| `seance_manques` | what would keep from playing |
| `seance_journal_lire` | the journal with its sentences, and the branches and orphans brought back |
| `seance_branche_regler` | marks what was played apart as settled, or takes the mark back; never folded into the session |
| `seance_artefact_poser` | lays a display from an archive of the media library; offered once its routes are laid (`brancherDepotArtefact`) |
| `seance_artefacts_lister`, `seance_artefact_retirer` | the displays; removing one asks the `version` read, its archive stays in the library |

Handing a participant to an account is not a tool: it gives a right. A write that changed something calls `signaler`, as the routes do.

## The lease, the package and the upload

| File | What it holds |
|---|---|
| `src/services/table/paquet.ts` | the package of ONE moment, its print, the media with the address of an existing door; writes nothing |
| `src/services/table/baux.ts` | taking, giving back and breaking the lease; whether the sheets the session copied changed |
| `src/services/table/remontee.ts` | the upload: filing, folding, control replay, branches and orphans |
| `src/outils/table/routes-hors-ligne.ts` | the five routes, on both doors, laid by `enregistrerTable` |

- Only an open session is taken away. The lease is refused (409) when the page or the package is out of date, and (423) while any device holds it, the asking one included: after a lost answer a device reads its lease in the session and adopts it.
- Breaking a lease is a gesture of the site: a token is refused.
- An upload is never refused, but for a body that is not JSON. Entries follow the journal while the lease holds, or when nothing was written since it ended; otherwise they go to a branch, and what comes later under that lease joins it. An unknown lease, an unknown session, an entry that differs from the one already filed, a body that does not read: an orphan.
- Each entry is filed in its own savepoint. One that cannot be read or folded is kept as it came, and the next ones go on.
- The deltas of the device are folded as they are. The replay by the modules is a control: it warns, and corrects nothing. It is skipped, and says so, when the rules, the shapes, the elements, the scenes or the share of a tool changed.
- The pictures of a package follow one convention: a field `portrait` (the key or the id of a file) or `fiche` (the key of a sheet, whose illustration is taken), at any depth of what a tool brings.

## The report

`GET` and `PUT …/seances/:cle/report` (`src/outils/table/seance/report.ts`, `src/outils/table/routes-report.ts`), over `services/table/report.ts`. The GM only, online, on a session no device holds, open or closed. Closing a session reports nothing. A token may report too, and the agent has a tool for it: reporting writes sheets after the game, it does not play; the journal keeps the author.

- One write is for ONE participant: its sheet, the fate of its durable actions and the entry `table/socle:reporter` are one transaction. A gesture sent again is answered again and writes nothing.
- `empreinte` is the print of the lines that were read. A sheet or a session that moved since answers 409 `report_perime`.
- The core knows no sheet: the tool proposes the lines and writes them. It must answer exactly the actions chosen.
- The inventory of a character is reported by its durable actions, played in their order (`src/services/swn/report-personnages.ts`). An object under a free name is in no catalogue: its line is `jouable: false`, and the GM writes it on the sheet by hand.
- A race reports nothing: its competitors are copies.
- On the page, the panel `report/` is its only screen. What one side alone changed is already chosen; a conflict and what is done by hand wait for the GM. « Plus tard » is not sent.

## The entities of the game system

The tool `swn/seance` brings three entities (`swn/pj`, `swn/pnj`, `swn/vaisseau`), their measures and their kinds of participant, and a catalogue of two natures (`profils`, `vaisseaux_combat`): `src/outils/swn/seance/index.ts`. A kind of participant marked `joueurs` is the players' side. The reader of the combat sheets reaches the lore sheets, which the declaration cannot import: the module lays it when its routes are registered (`brancherLectureCombats`).

### A player character (`swn/pj`)

`src/outils/swn/seance/pj.ts` is the entity `swn/pj`. Its state holds the history of the character, frozen at the opening, and what the session changes: hit points, strain, Effort, places, charges, differences of stock, credits. The sheet shown in session is COMPUTED from them by the Characters tool (`ficheDeSeance`); there is no second formula of an AC, a bonus to hit or hit points.

- `derive` holds only the numbers the fold reads as bounds. They are laid when the history changes.
- `stock` holds a difference for a line of the sheet, a whole quantity for a line born in session (`s-…`).
- Only an episode writes in this state from outside, by the paths of `modulePj.chemins`; the game master corrects the numbers.
- What changes the possessions carries a durable action, for the report. The durable sheet never moves during the game.

`src/services/swn/table-personnages.ts` reads the durable sheet through the functions of the Characters tool, with its rights.

### The NPCs (`swn/pnj`)

One participant for a whole squad, each member with its own hit points (`membres.m1`…); the chief is a participant of its own. The profile is resolved when the NPC comes in and never changes afterwards: what the GM sets is beside it (`reglages`, `armes`), and `profilEnJeu` reads the figures of now (profile, then triggers played, then settings). A blow goes to the reserves that absorb, then to the first member standing; what is beyond its hit points is lost. A trigger is proposed, never played alone.

A NAMED NPC (its profile states `fiche`, and it is alone) keeps hit points, resources and objects from one session to the next (`swn_pnj_etats`). Only the report writes them.

### The combat profiles

Nature `profils`, two levels. A profile inherits from a `base`: figures it does not state, lists merged by key, `sans` to take away; four profiles at most in the chain. The import refuses an unknown base, an unknown weapon or object when the equipment catalogue is not empty, and a second profile on the same `fiche`. A sheet that does not exist is ignored and reported (`signalements`). `profilsDeFiche` gives the profiles of a sheet; a reader who cannot read one of the linked sheets gets nothing, not even a count.

### The ships (`swn/vaisseau`)

One hull, one place: the card of a ship, the notes and the space fight read and write the document `entite:<ship>`; the race keeps its own copies. The combat sheet is frozen RESOLVED at the start. The figures in play come from three layers, the last that speaks wins: the sheet, what the encounter adjusts, what the GM sets. Those aboard hold the ship. The durable state (`swn_vaisseaux_etat`) is written by the report only, over the version read; no row means intact, and only what differs is stored.

A ship has one set of figures. What the GM changes at the table (AC, armour, speed, hull at most, weapons, crew figures) and that differs from the sheet is a durable action, `regler_fiche` or `armer_fiche`: the report offers each change as a line of its own and writes the ticked ones into the combat sheet. A design is never modified: on a hull taken from one, the change is an adjustment of the sheet. A weapon to dodge belongs to an installation, never to a ship.

### The combat sheets of ships

Nature `vaisseaux_combat`, two levels. The hull is either taken from a design (never typed again: an extra figure is refused) or typed in. A sheet of the system level has a typed-in hull. One combat sheet at most per lore sheet and per level, held by the storage; the universe's wins over the system's. The figures of a design are read at each read, never stored. A players' ship carries no crew figure: command points, skills and bonuses are computed from the characters' sheets. An NPC crew is set as a whole; default bonus to hit: skill + 2.

## The episodes of the game system

Three episode modules, each born of an element of its own genre; `swn/seance` declares the six modules and the three genres. The share the tool brings down (`descendre`) carries `vaisseaux`, the start of every combat sheet that has its figures, by its key: the fight in space is born of them and the race copies their figures.

### The fight on the ground (`swn/sol`)

An episode module (`src/outils/swn/seance/sol.ts`), born of an element `swn/rencontre` (`elements-sol.ts`). Its state holds the order, the turn, the shots to settle, what waits for a choice, the states laid and the smoke; hit points, Effort and resources stay in the entities. The app rolls and adds; the GM settles each shot, chooses who is in an area and reads morale. A squad throws one die per member standing; a blow goes to the first one standing and its excess is lost. A member taken out of a squad no longer counts in it. Morale is proposed at the first loss and when half of the group is down, once each; the GM may test it at any time, and nobody runs by themselves. A character who was hit is offered what their techniques, talents and class answer a blow with: throw the shot again, cancel it, absorb some of it (the catalogue mark `defense`, `schemaDefense`). An answer (`reaction`) is a delta on the settlement it answers and its daughter, and carries what it cost; the GM then settles again in place of the first one, which pays that cost again. A use « once per scene » is written by `swn/pj:usage`, a consequence of the answer: undone with it. The players' screen gets the order and the turn under drawn names, and no figure.

### The space fight (`swn/espace`)

The rules are pure functions (`espace-regles.ts`); the episode module (`espace.ts`) turns them into entries, born of an element `swn/engagement` (`elements-espace.ts`). The app compares two totals and applies what follows; it stops and hands over to the GM at a tie, when a system must be chosen, for a roll of the players against all, and always for a shot: it never compares a roll with an AC. A conclusion is an entry of its own, daughter of the total; « change » is the same command with `remplace`. The fields of a turn are laid by value when it begins: undoing an action of a turn already over gives nothing back to the present one. A ship with a lore sheet is one hull and joins the session; any other lives as long as the fight. The crew of the players' ship is worth what the real sheets say; any other crew is one, set as a whole, and the app rolls for it. An installation is not a participant: it has no hull, no command points, and the players' screen does not show it.

### The race (`swn/course`)

An episode module (`course.ts`, its pure readers in `course-regles.ts`) and an element of the same genre (`elements-course.ts`). The element holds everything that makes ONE race: stages with their flags and routes, cards with a closed effect code, points per place. The rules read the codes, never a name. A competitor is engaged by COPY: its figures are frozen in the episode, the shots are simulated on them, and no entity, no durable action and no report ever comes out of a race. Race roll: 2d6 + pilot + speed + `bonus_course`; the total said by the players holds the base, the module adds what the stage changes. An aimed shot does half its damage, rounded up, before the armour. Whatever can be changed alone is an entry of its own, and what follows it names the name it drew (`suit`), so that undoing it takes the rest away. Starting a stage again is the `remettre` of the core on the mark `etape-<n>`. The table sees the stage, the turn and the ranking; hit points, rolls and cards are only for those aboard.

## The doors of the two catalogues

A batch is written by the import of every catalogue (`PUT …/outils/swn/seance/catalogue?niveau=univers|systeme&lot=`): replayed, it changes nothing. What the import does not give is under `…/outils/swn/seance`, the same in session and by token:

| Route | Answers |
|---|---|
| `GET /profils/:cle` | a profile as written (`donnees`) and unfolded (`resolu`); the GM's |
| `GET /vaisseaux_combat/:cle` | a combat sheet with its figures (`combat`, `manques`) |
| `GET /fiches/:fiche/profils` | the profile that IS this sheet, and those that belong to it |
| `GET /fiches/:fiche/vaisseaux_combat` | the same for the combat sheets |
| `GET /catalogue/:nature/:cle/usages` | what uses an element: `seances` still to play (where, in words), `profils` that inherit from it or call it in; the GM's |
| `DELETE /catalogue/:nature/:cle?version=&confirme=true` | deletes an element the universe wrote |
| `PUT /catalogue/:nature/:cle/original` `{version, confirme?}` | erases the universe's version of an element of the game system, which comes back, neither hidden nor withdrawn |

By token only, at the addresses the session has for every tool: `GET /catalogue?niveau=&nature=&curseur=`, `PUT /catalogue/:nature/:cle/masque`, `PUT /catalogue/:nature/:cle/retrait`. As the import, they answer while the tool is off.

Fifteen MCP tools prepare the two catalogues (`src/outils/swn/seance/assistant.ts`); none plays. A write goes through the import, takes the version that was read as soon as the key exists, and writes the universe alone. They are the GM's, even when the tool is open to the players.

The page of the two catalogues is `frontend/src/outils/swn/seance/catalogues/`, a page of documents in the theme of the reader: `?onglet=profils|vaisseaux`, then `&element=<key>`, or `&nouveau=1` (`&copie=<key>`, `&base=<key>`). It writes the universe only; editing an element of the game system makes the universe's own. The form is drawn from the schemas the server checks (`champs.ts`); a field or a value without a French word fails a test. The figures of a hull taken from a design are read, never typed. The block « Combat » of a lore sheet (`src/outils/swn/seance/blocs-fiche.ts`) lists the profile and the combat sheet that ARE this sheet, then those that belong to it: profiles for the GM alone, ships as the service gives them to the reader.

Deleting and going back to the original erase for good (`src/services/swn/suppression-catalogue.ts`). Both take the version that was read, and both answer 409 `element_utilise`, naming who uses the element, until the caller confirms. A closed session does not count. Nothing already in play changes. As the rest of the tidying, they answer while the tool is off.

## How the core finds the rules

A tool that brings rules declares `seance` in its declaration; the core reads the contributions of the tools active in the universe. The field, what is checked at registration and the four refusals of the activation rule are stated in AD-seance-1: [ad-seance-1](../../adr/ad-seance-1-a-tool-declares-what-it-brings-to-the-session.md). The rule itself is the pure function `refusActivationSeance` (`src/outils/table/activation.ts`), called by `poserActivation`, at the level written and, for a write at the level of the game system, in every universe that follows it.

## Rolls

In a session every roll is written in the entry it decided, die by die, and is never rolled again: AD-seance-2, [ad-seance-2](../../adr/ad-seance-2-the-rolls-of-a-session-are-kept-in-its-journal.md). A roll made from a character sheet outside a session keeps the rule of the characters ([personnages-tranches.md](personnages-tranches.md), AD-personnages-jouer-2).

A roll cited in a text (`jet:<key>:<threshold>`) is prepared by the game system. For `swn/seance` (`src/outils/swn/seance/jets.ts`) the key is the key of a skill of the catalogue loaded: none is written in the code, and a key the catalogue does not have is refused (`jet_inconnu`) and listed among what the preparation lacks. Only the characters roll, the strongest first; a character who has not learnt a psychic skill is left out. What is rolled is 2d6 (more dice, two kept, with a talent that always applies) and the level, −1 without training. The attribute comes once the dice are seen, by `table/fil:jet_completer` for a cited roll and by `swn/pj:jet_completer` for a roll of the sheet; another choice carries `remplace`. The threshold is shown, never a verdict. On the page, « Qui lance ? » reads who may roll through `candidats` of the tool's line (`modules.ts`), online as in the app.

## The page

The screens of the session are the site's, online and in the app. Code: `frontend/src/outils/table/seance/` (the core), `frontend/src/outils/swn/seance/` (the game system), `frontend/src/ecrans/seance-jeu.tsx`, `seance-affichage.tsx` and `seance-accueil.tsx`.

| Address | Screen |
|---|---|
| `/univers/:id/outils/table/seance` | the list of sessions: the generic screen of a tool |
| `/univers/:id/outils/table/seance/:cible` | one session in preparation: the generic screen with a target; `:cible` is the key of the session |
| `/univers/:id/outils/table/seance/:cible/jeu` | the game screen, a surface; the two modes « Préparer » and « Jouer » name the session by the same parameter |
| `/univers/:id/outils/table/seance/:cible/affichage` | the players' screen, outside the frame |
| `/table` | the home of the app (`seance-accueil.tsx`), outside the frame and outside any universe; outside the app it answers « Page introuvable. » and reads nothing |

| File (under `frontend/src/outils/table/seance/`) | What it freezes |
|---|---|
| `donnees/port.ts` | the access of the screens to a session: the session in play (`AccesSeance`), the players' view (`AccesVue`), the preparation (`AccesPreparation`), the sound output (`SortieSon`); the codes of a failure; where the access stands (the server, or the device under its lease) |
| `donnees/contrat.ts` | the bridge between the page and the app, version 1: the local scheme `kanevas-local://localhost` and what it serves, the envelope, the refusals, a strict schema per message, per reply and per event. `creer_partie` carries `dernier_n`, the last `n` the server holds for the pen (a reinstalled device does not number from 1); `supprimer_paquet` removes a package from the device, once nothing played on it is left to bring back |
| `modules.ts` | the registry of the page per session module: the GM's panel, the drawing on the players' screen, the sentences of the journal; per tool, the pure rules the page runs in the app, who may make a cited roll (`candidats`) and what it adds to the shell of the game screen (`coquille`) |
| `modes.ts` | the five addresses and the two modes |

`src/outils/table/seance/exemples/` holds the example session, invented from end to end (`seance-exemple.ts`, completed by `src/outils/swn/seance/exemples/seance-exemple.ts` for what a game system brings, and filed whole as `paquet.json`), and one JSON example per message, reply and event of the bridge (`pont/`), generated from it. Every state of that example comes from its module.

Outside `donnees/`, no source of the session names the API, the network nor the bridge (`donnees/source.test.ts`): AD-seance-3, [ad-seance-3](../../adr/ad-seance-3-in-the-app-a-session-is-played-without-a-connection.md). In the app the page runs the pure rules itself: AD-seance-4, [ad-seance-4](../../adr/ad-seance-4-the-page-runs-the-pure-rules-of-the-session.md).

## The preparation page

`frontend/src/outils/table/seance/preparer/`, a page of documents in the theme of the reader (not the palette of the table).
GM only, outside player mode: anybody else gets « Page introuvable. ». Everything goes through `AccesPreparation` (`port.ts`)
and `Entourage` (`donnees/entourage.ts`: adventures, members, what was played apart); no screen names an address.

- One reading, `GET …/preparation`, plus the elements the session owns. Every write is followed by a new reading.
- A refusal because somebody else wrote reads the session again under its message. An element changed elsewhere is not overwritten.
- Under a lease the page reads and writes nothing; it offers to take the session back from the device (`emporter/rompre.tsx`).
- The form of an element comes from its schema. An encounter, a space fight and a race have forms of their own: no key to type, no JSON. Another kind with no schema on the page is edited from the shape of its data, or as JSON.
- Each `quoi` of a missing thing has a name, a remedy and a place to go (`REMEDES`, `textes.ts`), held by a test.
- A participant is written back with the source that was read. One that comes from no sheet is named, and nothing is written.
- « Ouvrir la séance » leads to the game screen, which opens the session.

## The engine of the page

The screens speak to one port (`donnees/port.ts`), never to a server nor to the app.

| File (under `frontend/src/outils/table/seance/donnees/`) | What it does |
|---|---|
| `moteur.ts` | the port played by the page itself: one gesture at a time, decided by the core, filed whole or not at all |
| `depot.ts` | what the engine needs of a store: texts to read, one gesture to file, the players' view to show |
| `depot-memoire.ts`, `depot-pont.ts` | the store in memory (tests, screens without an app) and the local base of the app, through its bridge |
| `http.ts` | the same port over the server: session, preparation, players' view |
| `jeu.ts` | the game of a package (`monterJeu`): the rules, the players' view and the words of the journal, from the thread, the core and the pure rules of each tool whose share the package carries |
| `branchement.ts` | the two realisations the game screen opens: on the site the universe the address names (id or key) is read once and only its GM goes on; in the app the session is the one of the device the address names, by the id of its universe |
| `son-web.ts` | the sound that comes out in a browser: it does what it is told and decides nothing |
| `sortie-son.ts` | the sound that comes out in the app, by the `son/*` messages of the bridge: one output per page, which outlives the game screen |
| `echo.ts` | the gestures of this page told to those that must act on them once (a one-shot sound): reading the journal again replays nothing |
| `choix.ts` | whether the page runs in the app: the tag `kanevas-app`, read in one place and loading nothing of the session |
| `appareil.ts` | what the device holds: one line per package, and the party under way of a session, which is the one with a lease |
| `emport.ts` | taking a session away and bringing it back, over the bridge: one gesture at a time |
| `rupture.ts` | breaking a lease, on the site alone |
| `report.ts` | the access of the report, over the server |
| `essai-commun.ts` | one series of gestures and the core's outcome, which every realisation is held to: the engine of the page, and the server (`src/services/table/essai-commun.test.ts`) |

- After a failed write the engine reads the store again: the gesture is there or it is not, never guessed.
- A gesture whose answer is lost keeps its token until the session moves, so that trying again never plays it twice.
- Reading or writing the durable sheets (`rafraichir`, `reporter`) needs the server: refused with `en_ligne_seulement`.
- Every twentieth gesture files the prints of every state, for the upload to compare.
- The players' access asks for the view and nothing else, and tells its screen only when the view has changed.
- For now the game screen is the GM's alone: any other reader gets « Page introuvable. », and the session is not asked.
- `portraits` of the package says whose picture is which file, by the key of a participant or of a lore sheet. Optional in the contract: a package made before it draws people without their picture.
- The pure rules of the game system are `reglesSwn` (`frontend/src/outils/swn/seance/regles.ts`), the same objects as the declaration of the server; `regles.test.ts` holds the two together.

The components of the table are under `frontend/src/outils/table/seance/ui/` and are taken from its `index.ts`, which brings the palette and the three style sheets; `planche.tsx` is their control board.

## The shell and what fills it

The game screen is a shell (`coquille/`): the bar, the tabs, the centre, the right-hand column. Each tab, each panel, the scene of the bar, the column and the place of the brief messages are a line of a registry: `coquille/registre.ts` for the core, `outils/swn/seance/registre.ts` for the game system. Every tab is filled: « Notes » by the core, « Personnages », « Combat », « Vaisseaux », « Course » (shown only when the session has a race) and « Carte » by the game system. The core also brings the scene of the bar, the panels of the notes, « Dés et journal », the enlarged players' screen, the panels of the column, the report on the sheets, the brief messages and the column itself (`regie/`); the game system brings the panel `combat-sol`.

### The home of the app and the journal

`accueil/` is the first screen of the app. It reads the device only (`donnees/accueil.ts`, over the bridge); the site is asked for one thing, the sessions one may bring down. It never starts nor stops a sound, and never shows an image marked as a surprise. Its address is `/table` (`CHEMIN_ACCUEIL_APP`, `frontend/src/ecrans/seance-accueil.tsx`).

`journal/` holds ONE reading of the journal per open session (`tenue.ts`): the whole of it once, then its tail after each signal. An undone line stays, struck out; the line of the undo carries « Rétablir ». A banner offers the way back for six seconds after a gesture of the GM; it covers no key, and where the journal is in sight its « Annuler » is enough. None of it is in the page while the tablet is shown to the players. The last roll floats over the centre only where no journal is in sight (`jetFlotte`): not in its panel, nor in the tabs « Combat », « Vaisseaux » and « Course ».

### Taking a session away and bringing it back

`emporter/` is a page of documents, in the theme of Kanevas, opened from the home (`?emporter`). It says what the device holds, whether each session is
ready to play and otherwise which of the four things is missing (opened, leased, the rules of the page, every file), and what the site offers.

- Its access is `donnees/emport.ts`, over the bridge: the app speaks to the site, one gesture at a time. The party is laid as soon as the lease is held.
- The device lists one line per package. The party under way is the one with a lease (`donnees/appareil.ts`), never the most recent line.
- A copy leaves the device when it was only downloaded, or once everything went up and its lease is over.
- Breaking a lease is the site's alone (`donnees/rupture.ts`, `emporter/rompre.tsx`).
- In the app the state of the network never makes the page « disconnected »: `frontend/src/api.ts` reads the tag of the app (`donnees/choix.ts`).

### The control column

`regie/` holds what no part of the game screen owns: the right column, its four panels, the way out of the sound, and the
opening of a session.

- The column assembles the components of `ui/` and writes none: the preview of the players' screen with « Images » and
  « Tout masquer », the initiative and the alert, « Ensuite · scène N / Enchaîner », the sounds of the scene, « Tous les sons ».
  The last rolls stay in the panel « Dés et journal ».
- One full key per screen: « Enchaîner » steps back to an outlined key while the centre shows a full key of its own.
- « Enchaîner » keeps its own way back for six seconds, in its block; the banner of the journal stays silent for it
  (`ecrire(…, { tu: true })`). Every other gesture is undone by the one banner of the journal.
- Sound: the state of the session says what is asked; `regie/sons-regles.ts` compares it with what the output plays and
  sends the difference only. The output is `son-web.ts` in a browser, the `son/*` messages of the bridge in the app
  (`donnees/sortie-son.ts`). A one-shot sound is played once, by the device that sent the gesture (`donnees/echo.ts`);
  reading the journal again replays nothing.
- A browser that holds the sound back says so in the column, with a key to enable it. Nothing starts by itself.
- In a browser the sound stops when the game screen leaves; in the app the output belongs to the page, outlives the
  game screen, and the home shows what still plays.
- Volumes belong to the device and are never written in the session. « Tout couper » in the game is a command of the
  session (`table/fil:sons_couper`), undone like any gesture.
- A session that is prepared and never opened has no thread: its GM is offered « Ouvrir la séance », with what the
  preparation still misses. The menu of the bar closes the session and reopens it; closing is not undone, it is reopened. Closing asks first, saying what is still open, and the sounds stop.
- `/table` is the home of the app, outside the frame. Outside the app it answers « Page introuvable. » and reads nothing.
- The gestures every part shares are in `gestes.ts` (`commandeFil`, `commandeSocle`, `direEchec`).

### The notes

`notes/` fills the tab « Notes », the scene of the bar, and three panels: `notes-scenes`, `notes-texte`, `notes-jet`.

- A scene is read place by place (its moments, then its outcomes and asides). Each place has two halves: what the players see and hear, what is the GM's. While the tablet is shown to the players, the GM's half is not in the document.
- The server renders `jet:` and `action:` links as inert marked spans. The page turns them into keys: an action sends `table/fil:agir`; a roll opens « Qui lance ? » and is written with its threshold. A roll asked by a way through carries that way (`sys.facon`): once its total is known, the page marks the way passed (total at least the threshold) or failed (`table/fil:marque`, daughter of what gave the total) and the text of that outcome is shown. « Changer le total », on that way and in the panel of the roll, says the total anew (`table/fil:jet_completer`): the roll stays, and its result follows. A roll cited anywhere else says neither.
- Reading another scene writes nothing. Launching one is a single command, so one undo takes its whole setting back.
- A consequence is offered as a key; a mark applies nothing by itself. Only a way without a roll is marked by hand (« Fait »).
- Where the GM is reading is the memory of the screen (`memoire.ts`), one per access, never the session's.

### The players' screen

`joueurs/` draws what the players see. `VueJoueurs` is the only drawing: the television (`…/table/seance/:cible/affichage`), the preview of the column and the enlarged view of the GM call it with the same built view.

- It draws what `VueTable` carries and nothing more: no hit points, no maximum, no threshold, no reason why a layer steps back.
- Every size is in `cqh`, hundredths of the height of the drawing. No text under 4.5, 5 of margin on the four edges.
- The alert never blinks. `clignote: false` removes its two slow beams.
- A display (artefact) lives in a sandboxed frame: scripts, never the same origin. It receives `kanevas.artefact` (`pour`, `reglages`, `etat`); only the copy of the GM is listened to, for a change of state. Its files come from a ZIP archive: AD-seance-5, [ad-seance-5](../../adr/ad-seance-5-a-display-runs-in-an-isolated-frame.md).
- A field of a display follows a counter shown to the players, or what an episode publishes in its shape (`artefacts/publications.ts`). Its fields are shown in the order of the list `ordre` the deposit writes, never in that of an object.
- The order of a fight is drawn by `OrdreJoueurs`, which knows no rule; the module of a fight calls it from its `vueJoueurs`. One order at a time: the last fight shown replaces the other.
- Its colours are in `ui/palette.css` (`.ts-vue-joueurs`): they do not depend on the theme.

### The characters

`frontend/src/outils/swn/seance/entites/` fills the tab « Personnages » and gives the panels of `swn/pj`, `swn/pnj` and `swn/vaisseau`.

- Hit points are a figure in a box, never a gauge. Every gesture writes a difference, and is undone by one key.
- The figures of a character are computed by the Characters tool on the state of the session. Its catalogue is read by `donnees/part-outil.ts`: from the package in the app, from the server on the site. Without it, the sheet says so and keeps what the state says by itself.
- A roll shows its dice and its total, never a verdict. The attribute of a skill is added after the dice, by a command that completes the roll: the sheet and the journal show the same total.
- Who is in the scene is worked out: the hosts of its section, and whoever one of its episodes names.
- The tablet turned to the players shows every player character with its armour class and its hit points, set by − and +. No NPC, no sheet, no note, no typed box. « No hit points » is a rule of the players' SCREEN (the second display) alone.
- A refusal is shown there only when it is about a player character (`Avis.espace`); any other stays for the GM.
- « Fiche complète », on the panel of a player character, leads to the page of the Characters tool, with « Retour à la séance », which opens the sheet that was left (`useSelectionDeVue`). It is on when the server answers (`EtatAcces.mode === 'serveur'`, link not lost), and off with its reason otherwise.

### The fights on the ground

The tab « Combat » opens both kinds of fight, on the ground and in space. `frontend/src/outils/swn/seance/sol/` draws the first, gives the panel `combat-sol` and draws `swn/sol` on the players' screen.

- The tab lists the fights of the scene under way first, then the others. A prepared fight opens with one key, and plays again under a new key once it is over.
- Nothing goes by itself: the app rolls the dice of the opponents, the GM says whom a shot goes to and how much it takes. What waits stands above the journal.
- A squad is one head in the order and one card, with one die per member who stands.
- The target of a shot is taken in the order of the fight: a ship is never offered.
- « Remettre au départ » goes back to just before the first round. The characters keep what they lost, unless they are ticked.
- Which fight is open and who is looked at belong to the screen, never to the session.
- The players' screen shows who plays and who follows, in pictures: no hit points, no armour class, no name of an NPC. While the tablet is shown to them, nothing of the GM's is in the document.

### The ships and the space fight

`frontend/src/outils/swn/seance/espace/` draws the space fight, listed by the tab « Combat », and `swn/espace` on the
players' screen. The tab « Vaisseaux » shows sheets, like « Personnages »: a gallery, then one ship in full page.

- The ships are those of the session and the combat sheets of the catalogue. The only fight under way in the scene opens
  by itself.
- The FIGHT card (figures of the moment, what weighs on the ship, what each post may do) and the DETAILED sheet
  (`entites/fiche-vaisseau`) are two things; the second is reached from the card and from the list.
- A crew of NPCs is set as a whole, and the app rolls for it. A player's total is typed, or rolled by the app on demand.
- « Changer » sends the settlement again in place of its entry: nothing is applied twice. What came after a crisis
  (`echanger`, `sans_crise`) is taken back by its own line, never replaced.
- A ship comes from the session, from a combat sheet of the catalogue, or is made up on the spot. A made-up one can be kept:
  its state does not change, the report of the session lists the sheet to create.
- The players' screen has the order, the name of who plays and the round; no figure of a ship.

### The race

`frontend/src/outils/swn/seance/course/` fills the tab « Course », and gives the panel and the players' drawing of
`swn/course`. The tab exists only when the session has a race, prepared or opened.

- The list shows the races of the scene in play first, then the others. Opening one creates its episode, then engages
  everyone: a ship that cannot be copied leaves the race open, and is engaged by hand.
- One plain key takes the race further, one step at a time. When the table owes a die or a roll, the head says which one.
- An action closed to the crew keeps its place and says why. What the GM corrects by hand is under « Régler ».
- A stage whose scene shows a surprise picture asks first. « Partir sans l'écran » launches the scene without its picture.
- « Reprendre juste avant cette étape » puts the race back before the start of a stage, and is undone like any gesture.
- The players see the stage, the places and the points, then the podium: no hit point, no roll, no card.

### The star map

`frontend/src/outils/swn/seance/carte/` fills the tab « Carte » of the GM with the standard view of the map, read only.
« Montrer aux joueurs » puts it on their screen, which then follows the GM's gestures; « Pointer » marks a place or a
region. The players only see what is public in Kanevas: no list of hidden things, no choice place by place, no framed
picture.

- It reads one document, `PaquetCarte`: `contributions['swn/seance'].carte` of the package in the app,
  `GET …/outils/swn/seance/carte` on the site. After that nothing is asked of the server.
- The two drawings are those of the galaxy tool. They take their blocks and exits from `ContexteSourceCarte`.
- A touch takes the nearest place within 30 px; when two are as close, the screen asks which one.
- While the tablet is shown to the players, the map is computed again at their level: nothing of the GM is in the document.
  From a hidden system the screen goes back to the galaxy.

## Decisions

| ID | Decision | ADR |
|---|---|---|
| AD-seance-1 | **A tool declares what it brings to the session of play, and that link has its own activation rule** — refines AD-137 | [ad-seance-1](../../adr/ad-seance-1-a-tool-declares-what-it-brings-to-the-session.md) |
| AD-seance-2 | **The rolls of a session are kept in its journal, die by die** — amends AD-personnages-jouer-2 for the session only | [ad-seance-2](../../adr/ad-seance-2-the-rolls-of-a-session-are-kept-in-its-journal.md) |
| AD-seance-3 | **In the app, a session is played without a connection, behind one access** — amends R-7 of the characters for the session in the app only | [ad-seance-3](../../adr/ad-seance-3-in-the-app-a-session-is-played-without-a-connection.md) |
| AD-seance-4 | **The page runs the pure rules of the session, the same files as the server** — amends « The browser carries no rule » for the session only | [ad-seance-4](../../adr/ad-seance-4-the-page-runs-the-pure-rules-of-the-session.md) |
| AD-seance-5 | **An animated display is an archive served in an isolated frame, at an open address that carries a ticket** — amends AD-15, AD-37, AD-66, AD-111 and AD-seance-4 | [ad-seance-5](../../adr/ad-seance-5-a-display-runs-in-an-isolated-frame.md) |

## To be written with their slices

The preview of a display in the preparation; telling the app that a sheet changed on the site while the session is away; the counters and the trackers of the moment in the column; renaming or removing a fight, and an opponent made up without a profile.
