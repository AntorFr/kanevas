# The session of play

Preparing a session and running it at the table: a journal of entries, state documents folded from it, a players' screen, play without a connection on the tablet. Two tools: the core `table/seance` (module `table`) and the rules of a game system, `swn/seance` (module `swn`). Code: `src/outils/table/` (declaration, activation rule, and the pure folder `seance/`), `src/outils/swn/seance/` (the rules side), `src/routes/import-table.ts` (the token door), `src/db/migrations/0070-seance.sql` (the tables `seance_*`).

This page is a skeleton: it states what is frozen today — the two tools, the frontier between them, the contracts of the server and of the page, the pure core that folds the journal, and the four decisions. The services, the doors and the screens are written into it as they land.

## The two tools

| | `table/seance` | `swn/seance` |
|---|---|---|
| Role | the core: sessions, journal, states, lease, package, upload, preparation, players' screen, displays | the rules: entities, episodes, the combat profile of an NPC, the combat sheet of a ship, the report |
| Declaration | `src/outils/table/index.ts`; type `aide`, every game system, no dependency, open to a token (`parJeton`) | `src/outils/swn/seance/index.ts`; type `aide`, depends on `swn/personnages` and `swn/vaisseaux`, declares `seance` |
| Registered | the module `table`, last in `src/outils/modules.ts` | among the tools of the module `swn` |
| Routes | `src/outils/table/routes.ts` (session scope), `src/routes/import-table.ts` (token scope); both empty today | none of its own |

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
| `src/services/table/preparation.ts` | everything at once for the page, and the reserve of passing characters, read apart |

- The preparation exists for a GM outside player mode. A player, a GM of another universe and an unknown key get the same `introuvable`.
- A batch of elements is all or nothing. One stale `version_lue` is counted in the report and the others are written; a stale print of the whole refuses the batch. The elements of a scenario are also a nature of import (`elements`), applied to the scenario's sheet.
- Under a lease the session and its own elements are closed; handing a participant over stays open, and so do the elements of the scenarios.
- What the play touched does not leave: a scene cited, an element used, the scenario that carries it. A counter at 0 and an empty mark are the start the opening lays, not a use.
- The sections of an annex scenario carry its prefix when the session is read whole, and none when the scenario is read alone.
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

One hull, one place: the card of a ship, the notes and the space fight read and write the document `entite:<ship>`; the race keeps its own copies. The combat sheet is frozen RESOLVED at the start. The figures in play come from three layers, the last that speaks wins: the sheet and its variant, what the encounter adjusts, what the GM sets. Those aboard hold the ship. The durable state (`swn_vaisseaux_etat`) is written by the report only, over the version read; no row means intact, and only what differs is stored.

### The combat sheets of ships

Nature `vaisseaux_combat`, two levels. The hull is either taken from a design (never typed again: an extra figure is refused) or typed in. A sheet of the system level has a typed-in hull. One combat sheet at most per lore sheet and per level, held by the storage; the universe's wins over the system's. The figures of a design are read at each read, never stored. A players' ship carries no crew figure: command points, skills and bonuses are computed from the characters' sheets. An NPC crew is set as a whole; default bonus to hit: skill + 2.

## How the core finds the rules

A tool that brings rules declares `seance` in its declaration; the core reads the contributions of the tools active in the universe. The field, what is checked at registration and the four refusals of the activation rule are stated in AD-seance-1: [ad-seance-1](../../adr/ad-seance-1-a-tool-declares-what-it-brings-to-the-session.md). The rule itself is the pure function `refusActivationSeance` (`src/outils/table/activation.ts`), called by `poserActivation`, at the level written and, for a write at the level of the game system, in every universe that follows it.

## Rolls

In a session every roll is written in the entry it decided, die by die, and is never rolled again: AD-seance-2, [ad-seance-2](../../adr/ad-seance-2-the-rolls-of-a-session-are-kept-in-its-journal.md). A roll made from a character sheet outside a session keeps the rule of the characters ([personnages-tranches.md](personnages-tranches.md), AD-personnages-jouer-2).

## The page

The screens of the session are the site's, online and in the app. Code: `frontend/src/outils/table/seance/` (the core), `frontend/src/outils/swn/seance/` (the game system), `frontend/src/ecrans/seance-jeu.tsx` and `seance-affichage.tsx`.

| Address | Screen |
|---|---|
| `/univers/:id/outils/table/seance` | the list of sessions: the generic screen of a tool |
| `/univers/:id/outils/table/seance/:cible` | one session in preparation: the generic screen with a target; `:cible` is the key of the session |
| `/univers/:id/outils/table/seance/:cible/jeu` | the game screen, a surface; the two modes « Préparer » and « Jouer » name the session by the same parameter |
| `/univers/:id/outils/table/seance/:cible/affichage` | the players' screen, outside the frame |

| File (under `frontend/src/outils/table/seance/`) | What it freezes |
|---|---|
| `donnees/port.ts` | the access of the screens to a session: the session in play (`AccesSeance`), the players' view (`AccesVue`), the preparation (`AccesPreparation`), the sound output (`SortieSon`); the codes of a failure; where the access stands (the server, or the device under its lease) |
| `donnees/contrat.ts` | the bridge between the page and the app, version 1: the local scheme `kanevas-local://localhost` and what it serves, the envelope, the refusals, a strict schema per message, per reply and per event. `creer_partie` carries `dernier_n`, the last `n` the server holds for the pen (a reinstalled device does not number from 1); `supprimer_paquet` removes from the device a package that was only downloaded |
| `modules.ts` | the registry of the page per session module: the GM's panel, the drawing on the players' screen, the sentences of the journal; per tool, the pure rules the page runs in the app and what it adds to the shell of the game screen (`coquille`) |
| `modes.ts` | the four addresses and the two modes |

`src/outils/table/seance/exemples/` holds the example session, invented from end to end (`seance-exemple.ts`, completed by `src/outils/swn/seance/exemples/seance-exemple.ts` for what a game system brings, and filed whole as `paquet.json`), and one JSON example per message, reply and event of the bridge (`pont/`), generated from it. The states of the episodes of the game system in that example are provisional until their modules are written; those of the three entities come from their modules.

Outside `donnees/`, no source of the session names the API, the network nor the bridge (`donnees/source.test.ts`): AD-seance-3, [ad-seance-3](../../adr/ad-seance-3-in-the-app-a-session-is-played-without-a-connection.md). In the app the page runs the pure rules itself: AD-seance-4, [ad-seance-4](../../adr/ad-seance-4-the-page-runs-the-pure-rules-of-the-session.md).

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
| `essai-commun.ts` | one series of gestures and the core's outcome, which every realisation is held to: the engine of the page, and the server (`src/services/table/essai-commun.test.ts`) |

- After a failed write the engine reads the store again: the gesture is there or it is not, never guessed.
- A gesture whose answer is lost keeps its token until the session moves, so that trying again never plays it twice.
- Reading or writing the durable sheets (`rafraichir`, `reporter`) needs the server: refused with `en_ligne_seulement`.
- Every twentieth gesture files the prints of every state, for the upload to compare.
- The players' access asks for the view and nothing else, and tells its screen only when the view has changed.
- For now the game screen is the GM's alone: any other reader gets « Page introuvable. », and the session is not asked.
- The package names the file behind a key, not which key is the portrait of a participant or of a lore sheet: in the app a portrait is drawn without its picture.

The components of the table are under `frontend/src/outils/table/seance/ui/` and are taken from its `index.ts`, which brings the palette and the three style sheets; `planche.tsx` is their control board.

## Decisions

| ID | Decision | ADR |
|---|---|---|
| AD-seance-1 | **A tool declares what it brings to the session of play, and that link has its own activation rule** — refines AD-137 | [ad-seance-1](../../adr/ad-seance-1-a-tool-declares-what-it-brings-to-the-session.md) |
| AD-seance-2 | **The rolls of a session are kept in its journal, die by die** — amends AD-personnages-jouer-2 for the session only | [ad-seance-2](../../adr/ad-seance-2-the-rolls-of-a-session-are-kept-in-its-journal.md) |
| AD-seance-3 | **In the app, a session is played without a connection, behind one access** — amends R-7 of the characters for the session in the app only | [ad-seance-3](../../adr/ad-seance-3-in-the-app-a-session-is-played-without-a-connection.md) |
| AD-seance-4 | **The page runs the pure rules of the session, the same files as the server** — amends « The browser carries no rule » for the session only | [ad-seance-4](../../adr/ad-seance-4-the-page-runs-the-pure-rules-of-the-session.md) |

## To be written with their slices

The doors (routes) of the preparation and of the play; the lease, the package and the upload; the report to the durable sheets; the episodes of the game system; the screens.
