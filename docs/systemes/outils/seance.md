# The session of play

Preparing a session and running it at the table: a journal of entries, state documents folded from it, a players' screen, play without a connection on the tablet. Two tools: the core `table/seance` (module `table`) and the rules of a game system, `swn/seance` (module `swn`). Code: `src/outils/table/` (declaration, activation rule, and the pure folder `seance/`), `src/outils/swn/seance/` (the rules side), `src/routes/import-table.ts` (the token door), `src/db/migrations/0070-seance.sql` (the tables `seance_*`). The screens, the access and the engine of the page: [seance-ecrans.md](seance-ecrans.md).

Stub mode sows an invented universe, « Les Confins d'essai » (`src/bouchon/semis/seance.ts`): a session ready to open, with three scenes, both kinds of fight and a race, and a second one still to be prepared.

## The two tools

| | `table/seance` | `swn/seance` |
|---|---|---|
| Role | the core: sessions, journal, states, lease, package, upload, preparation, players' screen, displays | the rules: entities, episodes, the combat profile of an NPC, the combat sheet of a ship, the report |
| Declaration | `src/outils/table/index.ts`; type `aide`, every universe, with or without a game system, no dependency, open to a token (`parJeton`) | `src/outils/swn/seance/index.ts`; type `aide`, needs a game system, depends on `swn/personnages` and `swn/vaisseaux`, declares `seance` |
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
| `types-fil.ts` | the state of the thread (what the GM shows: view, layers, asked sound, counters, marks, finds, notes, displays; and the cited rolls that wait for their total, how the GM tidied the list of the episodes (`rangement`)), its twenty commands, and the view built for the players' screen |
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
| `rangement.ts` | how the GM tidies the list of the episodes: another title, out of the list; filed under the element of preparation, so that a fight played anew keeps the title given |
| `dire.ts` | the sentences of the journal, made when reading; an entry carries the titles it needs |
| `vue.ts` | what the players' screen receives, BUILT (`construireVue`); a piece that holds a hidden name is dropped whole and reported to the GM |

Six things a tool or a caller relies on:

- **The piece of an episode has a schema.** An episode module publishes the schema of what `vue` returns (`ModuleSeance.schemaVue`). `construireVue` parses the piece with it: a piece that is not `null` and has no schema, or does not hold it, is dropped and reported to the GM, like a piece that holds a hidden name.
- **The pictures of an episode.** `ModuleSeance.images(etat, l)` names the pictures its drawing needs: a participant, a sheet, a file, or the picture the setting of a scene shows. `construireVue` opens the first that exists and hands a token under that name (`images`). Someone hidden or in silhouette gives none; a surprise gives none until it was shown.
- **The waiting screen.** `PreparationFil.attente` gives the name of the universe and the title of the session. The words leave when a layer other than an alert is laid; a name that holds a hidden one is dropped and reported. The picture is the first element `image` marked `attente`, never a surprise.
- **Whose side a participant is on.** The mark of its kind (`joueurs: true`) holds unless its tool says it of the participant itself: `joueurs({ cle, genre, etat })` answers from the state of the entity, and `undefined` leaves the mark (`coteJoueurs` in `effets.ts`). A ship is the players' while its state says so.
- **A sheet read again.** `table/socle:rafraichir` receives deltas in `apport`. The caller reads the sheet of each participant named (`amorcer`), and the tool turns it into deltas (`rafraichir(participant, contexte)`); `ecartsRafraichir` in `socle.ts` calls it and leaves out what changes nothing. On the server `apportRafraichir` (`src/services/table/jouer.ts`) does the reading; a sheet that no longer reads refuses with `fiche_illisible`.
- **An entry followed by a drawn name.** A command may follow an entry it names by a drawn name instead of an entry id (`DefCommande.suit`): the core finds the last entry of the kinds given whose names hold it, and hands its id as `cause`. `table/fil:jet_completer` completes a roll that way.

The end of an episode (`table/socle:episode_clore`) takes its order off the players' screen, and off the screen kept, in the same entry: undoing it gives both back. An episode shown as the whole view stays, it is its result.

A choice of the report says the version of its shape (`v: 1`, `VERSION_CHOIX_REPORT`).

Counters, marks and displays exist from the opening (a counter starts at 0): undoing a gesture, in any order, takes away nothing of what the others wrote. What is added to the preparation afterwards is created by its first gesture, undone only as the last one. Sounds are ASKED in the state (music, backgrounds) or leave as an order (one-shot): nothing plays here.

## The preparation

| File | What it does |
|---|---|
| `src/services/table/gardes.ts` | who may prepare, the guards of the version and of the lease, the tools that contribute, what the play already touched; writes nothing |
| `src/services/table/seances.ts` | the sessions, their scenarios, scenes and expected participants; handing a participant to a member |
| `src/services/table/elements.ts` | the elements of a scenario or of a session, by batch, and what an element cites (`citations`) |
| `src/services/table/manques.ts` | what would keep from playing, and where it is cited |
| `src/services/table/preparation.ts` | everything at once for the page, written so that a list read may be written back as it is (the source of each participant, the bare key of the section of a scene), the portraits that the reserve and the elements name by the key of a file, and the reserve of passing characters, read apart |
| `src/services/table/couvertures.ts` | what the list of sessions shows of each to the GM: its picture (never a surprise, the scenario's by default) and the scene it stopped at |
| `src/services/table/portraits.ts` | whose picture is which file: the state of the participant, else, before the play, the start its tool reads, else what that tool brings under its source (two kinds may share a source key: a kind that reserves a field of the share, `genresParticipant.images`, `pj` for `swn/pj`, reads what that field holds and nothing else, and no other kind reads it; for a character, what the tool brings is its portrait of today, else the illustration of its linked sheet when the players may see it, AD-import-portrait-3; a portrait its state holds goes on showing, even changed or taken off since, until `table/socle:rafraichir` reads the sheet again) |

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

`src/outils/table/assistant.ts`, offered to a GM by the assistant and the MCP door (`outilsAssistant` of `table/seance`); a token that only reads gets the seven reads. An agent prepares and reads back: no tool sends a command of the play; one writes an entry, `seance_report_ecrire`, on a closed session.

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
| `seance_confier` | hands a participant to a member of the universe, by the name `seance_lire` gives in `membres`, or takes it back |
| `seance_report_lire`, `seance_report_ecrire` | what a session proposes to give back to the sheets; the lines the GM named, for one participant of a CLOSED session (`seance_non_close` otherwise) |

A write that changed something calls `signaler`, as the routes do.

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

`GET` and `PUT …/seances/:cle/report` (`src/outils/table/seance/report.ts`, `src/outils/table/routes-report.ts`), over `services/table/report.ts`. The GM only, online, on a session no device holds, open or closed. By token, or by the tool of an agent, only closed: 409 `seance_non_close`; the read is always allowed. Reporting writes sheets after the game, it does not play; the journal keeps the author. Closing a session reports nothing.

- One write is for ONE participant: its sheet, the fate of its durable actions and the entry `table/socle:reporter` are one transaction. A gesture sent again is answered again and writes nothing.
- `empreinte` is the print of the lines that were read. A sheet or a session that moved since answers 409 `report_perime`.
- The core knows no sheet: the tool proposes the lines and writes them. It must answer exactly the actions chosen.
- The inventory of a character is reported by its durable actions, played in their order (`src/services/swn/report-personnages.ts`). An object under a free name is in no catalogue: its line is `jouable: false`, and the GM writes it on the sheet by hand.
- A line marked `attend` is never chosen in advance: the GM ticks it. A ship has it on everything its report would write.
- The figures and weapons of a ship are compared with its COMBAT SHEET (`src/outils/swn/seance/report-vaisseau.ts`) and written there (`src/services/swn/ecriture-combat.ts`, laid by `brancherFichesCombat` when the routes are registered); its wounds go to its durable state. A hull taken from a design keeps it: what differs goes to `coque.ajustements`. An improvised ship that was kept (`creer_fiche`) makes its sheet, one only.
- A written report is not undone from the journal: the sheet is corrected, or brought back to its design.
- A race reports nothing: its competitors are copies.
- On the page, the panel `report/` is its only screen. What one side alone changed is already chosen, but on a line marked `attend`; a conflict and what is done by hand wait for the GM. « Plus tard » is not sent.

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

A ship has one set of figures. What the GM changes at the table (AC, armour, speed, hull at most, weapons, crew figures) is compared with the combat sheet at the report and leaves no durable action: each change is a line of its own, and the ticked ones are written into the sheet. A design is never modified: on a hull taken from one, the change is an adjustment of the sheet. A weapon to dodge belongs to an installation, never to a ship.

### The combat sheets of ships

Nature `vaisseaux_combat`, two levels. The hull is either taken from a design (never typed again: an extra figure is refused) or typed in. A sheet of the system level has a typed-in hull. One combat sheet at most per lore sheet and per level, held by the storage; the universe's wins over the system's. The figures of a design are read at each read, never stored. A players' ship carries no crew figure: command points, skills and bonuses are computed from the characters' sheets. An NPC crew is set as a whole; default bonus to hit: skill + 2.

## The episodes of the game system

Three episode modules, each born of an element of its own genre; `swn/seance` declares the six modules and the three genres. The share the tool brings down (`descendre`) carries `vaisseaux`, the start of every combat sheet that has its figures, by its key: the fight in space is born of them and the race copies their figures.

### The fight on the ground (`swn/sol`)

An episode module (`src/outils/swn/seance/sol.ts`), born of an element `swn/rencontre` (`elements-sol.ts`). Its state holds the order, the turn, the shots to settle, what waits for a choice, the states laid and the smoke; hit points, Effort and resources stay in the entities. The app rolls and adds; the GM settles each shot, chooses who is in an area and reads morale. A squad throws one die per member standing; a blow goes to the first one standing and its excess is lost. A member taken out of a squad no longer counts in it. Morale is proposed at the first loss and when half of the group is down, once each; the GM may test it at any time, and nobody runs by themselves. A character who was hit is offered what their techniques, talents and class answer a blow with: throw the shot again, cancel it, absorb some of it (the catalogue mark `defense`, `schemaDefense`). An answer (`reaction`) is a delta on the settlement it answers and its daughter, and carries what it cost; the GM then settles again in place of the first one, which pays that cost again. A use « once per scene » is written by `swn/pj:usage`, a consequence of the answer: undone with it. The players' screen gets the order and the turn under drawn names, and no figure.

### The space fight (`swn/espace`)

The rules are pure functions (`espace-regles.ts`); the episode module (`espace.ts`) turns them into entries, born of an element `swn/engagement` (`elements-espace.ts`). The app compares two totals and applies what follows; it stops and hands over to the GM at a tie, when a system must be chosen, for a roll of the players against all, and always for a shot: it never compares a roll with an AC. A conclusion is an entry of its own, daughter of the total; « change » is the same command with `remplace`. The fields of a turn are laid by value when it begins: undoing an action of a turn already over gives nothing back to the present one. A ship with a lore sheet, or whose combat sheet is that of a ship expected in the session, is one hull with it; any other lives as long as the fight, as does a second line that names the same combat sheet. The crew of the players' ship is worth what the real sheets say; any other crew is one, set as a whole, and the app rolls for it. An installation is not a participant: it has no hull, no command points, and the players' screen does not show it.

### The race (`swn/course`)

An episode module (`course.ts`, its pure readers in `course-regles.ts`) and an element of the same genre (`elements-course.ts`). The element holds everything that makes ONE race: stages with their flags and routes, cards with a closed effect code, points per place. The rules read the codes, never a name. A competitor is engaged by COPY: its figures are frozen in the episode, the shots are simulated on them, and no entity, no durable action and no report ever comes out of a race. Race roll: 2d6 + pilot + speed + `bonus_course`; the total said by the players holds the base, the module adds what the stage changes. An aimed shot does half its damage, rounded up, before the armour. Whatever can be changed alone is an entry of its own, and what follows it names the name it drew (`suit`), so that undoing it takes the rest away. Starting a stage again is the `remettre` of the core on the mark `etape-<n>`. The table sees the stage, the turn and the ranking; hit points, rolls and cards are only for those aboard. The GM chooses what the players' screen shows, the stage or its results, at the end the podium or the ranking (`voir`, undone like any gesture); without a choice it follows the race, and leaving for a stage forgets the choice. The block that does it is in the right-hand column (`course/bloc-etape.tsx`, member `moment` of the shell registry), with the announcements, which stay until the GM takes them off. When the players are looking at the race, leaving for a stage with a scene of its own does not replace it.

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

The page of the two catalogues is `frontend/src/outils/swn/seance/catalogues/`, a page of documents in the theme of the reader: `?onglet=profils|vaisseaux`, then `&element=<key>`, or `&nouveau=1` (`&copie=<key>`, `&base=<key>`). It writes the universe only; editing an element of the game system makes the universe's own. The form is drawn from the schemas the server checks (`champs.ts`); a field or a value without a French word fails a test. After the saving of a new element the page reads the catalogues again, then opens it; whoever left in the meantime stays where they went. Leaving asks « Quitter sans enregistrer ? » only for what the last saving did not write. The figures of a hull taken from a design are read, never typed. The block « Combat » of a lore sheet (`src/outils/swn/seance/blocs-fiche.ts`) lists the profile and the combat sheet that ARE this sheet, then those that belong to it: profiles for the GM alone, ships as the service gives them to the reader.

Deleting and going back to the original erase for good (`src/services/swn/suppression-catalogue.ts`). Both take the version that was read, and both answer 409 `element_utilise`, naming who uses the element, until the caller confirms. A closed session does not count. Nothing already in play changes. As the rest of the tidying, they answer while the tool is off.

## How the core finds the rules

A tool that brings rules declares `seance` in its declaration; the core reads the contributions of the tools active in the universe. The field, what is checked at registration and the four refusals of the activation rule are stated in AD-seance-1: [ad-seance-1](../../adr/ad-seance-1-a-tool-declares-what-it-brings-to-the-session.md). The rule itself is the pure function `refusActivationSeance` (`src/outils/table/activation.ts`), called by `poserActivation`, at the level written and, for a write at the level of the game system, in every universe that follows it.

## Rolls

In a session every roll is written in the entry it decided, die by die, and is never rolled again: AD-seance-2, [ad-seance-2](../../adr/ad-seance-2-the-rolls-of-a-session-are-kept-in-its-journal.md). A roll made from a character sheet outside a session keeps the rule of the characters ([personnages-tranches.md](personnages-tranches.md), AD-personnages-jouer-2).

A roll cited in a text (`jet:<key>:<threshold>`) is prepared by the game system. For `swn/seance` (`src/outils/swn/seance/jets.ts`) the key is the key of a skill of the catalogue loaded: none is written in the code, and a key the catalogue does not have is refused (`jet_inconnu`) and listed among what the preparation lacks. Only the characters roll, the strongest first; a character who has not learnt a psychic skill is left out. What is rolled is 2d6 (more dice, two kept, with a talent that always applies) and the level, −1 without training. The attribute of a cited roll is chosen before the dice (`choix` of `table/fil:jet_cite`, refused for a roll made at the table); a roll of the sheet still receives it afterwards (`swn/pj:jet_completer`), another choice carrying `remplace`. The threshold is shown, never a verdict. On the page, « Qui lance ? » reads who may roll through `candidats` of the tool's line (`modules.ts`), online as in the app.

## Decisions

| ID | Decision | ADR |
|---|---|---|
| AD-seance-1 | **A tool declares what it brings to the session of play, and that link has its own activation rule** — refines AD-137 | [ad-seance-1](../../adr/ad-seance-1-a-tool-declares-what-it-brings-to-the-session.md) |
| AD-seance-2 | **The rolls of a session are kept in its journal, die by die** — amends AD-personnages-jouer-2 for the session only | [ad-seance-2](../../adr/ad-seance-2-the-rolls-of-a-session-are-kept-in-its-journal.md) |
| AD-seance-3 | **In the app, a session is played without a connection, behind one access** — amends R-7 of the characters for the session in the app only | [ad-seance-3](../../adr/ad-seance-3-in-the-app-a-session-is-played-without-a-connection.md) |
| AD-seance-4 | **The page runs the pure rules of the session, the same files as the server** — amends « The browser carries no rule » for the session only | [ad-seance-4](../../adr/ad-seance-4-the-page-runs-the-pure-rules-of-the-session.md) |
| AD-seance-5 | **An animated display is an archive served in an isolated frame, at an open address that carries a ticket** — amends AD-15, AD-37, AD-66, AD-111 and AD-seance-4 | [ad-seance-5](../../adr/ad-seance-5-a-display-runs-in-an-isolated-frame.md) |
