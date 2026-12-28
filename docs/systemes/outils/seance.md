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
| `paquet.ts` | the package the app takes away and its published schema `kanevas:table/seance/paquet/1`, the lease, the upload and its answer, the refusals of taking away, the entry filed in place of one that could not be read, and how a row of the journal says that the server set it aside (never folded, or unreadable) |
| `portes.ts` | the bodies and the answers of the doors: sessions, composition, elements in batch, preparation, journal and its side journals, batches of commands, the players' view; the names of the assistant's tools |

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
| `compter.ts` | what counts in a journal; the rows of `seance_annulations` and `seance_remises` (`projections`); whether an entry may be undone (`refusAnnulable`); what the button « Annuler » aims at (`dernierGeste`) |
| `plier.ts` | the fold of a space, from its base |
| `appliquer.ts` | the cycle of a command: `appliquer`, `appliquerLot` (all or nothing), `recevoir` (files an entry already played elsewhere, never refuses), `lireJournal` |
| `frontiere.ts` | the rules a session plays by (`assemblerRegles`) and the border a decision crosses; a breach throws `FauteModule`, it is never a refusal of play |
| `joueur.ts` | the references a player sends, translated; what one reader receives of a public part (`partsRecues`) |
| `hasard.ts` | the counted chance and the chance of a control replay |
| `empreinte.ts` | the canonical JSON and the fingerprint, without any function of Node or of the browser |

A document whose `etat` is `null` does not exist: its creation was undone. Its row stays, because redoing the creation folds it again. `monde-noyau.ts` is an invented world for the tests of the core; the product does not load it.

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
| `donnees/contrat.ts` | the bridge between the page and the app, version 1: the local scheme `kanevas-local://localhost` and what it serves, the envelope, the refusals, a strict schema per message, per reply and per event |
| `modules.ts` | the registry of the page per session module: the GM's panel, the drawing on the players' screen, the sentences of the journal; per tool, the pure rules the page runs in the app |
| `modes.ts` | the four addresses and the two modes |

`src/outils/table/seance/exemples/` holds the example session, invented from end to end (`seance-exemple.ts`, completed by `src/outils/swn/seance/exemples/seance-exemple.ts` for what a game system brings, and filed whole as `paquet.json`), and one JSON example per message, reply and event of the bridge (`pont/`), generated from it. The states of the entities and of the episodes of the game system in that example are provisional until their modules are written.

Outside `donnees/`, no source of the session names the API, the network nor the bridge (`donnees/source.test.ts`): AD-seance-3, [ad-seance-3](../../adr/ad-seance-3-in-the-app-a-session-is-played-without-a-connection.md). In the app the page runs the pure rules itself: AD-seance-4, [ad-seance-4](../../adr/ad-seance-4-the-page-runs-the-pure-rules-of-the-session.md).

## Decisions

| ID | Decision | ADR |
|---|---|---|
| AD-seance-1 | **A tool declares what it brings to the session of play, and that link has its own activation rule** — refines AD-137 | [ad-seance-1](../../adr/ad-seance-1-a-tool-declares-what-it-brings-to-the-session.md) |
| AD-seance-2 | **The rolls of a session are kept in its journal, die by die** — amends AD-personnages-jouer-2 for the session only | [ad-seance-2](../../adr/ad-seance-2-the-rolls-of-a-session-are-kept-in-its-journal.md) |
| AD-seance-3 | **In the app, a session is played without a connection, behind one access** — amends R-7 of the characters for the session in the app only | [ad-seance-3](../../adr/ad-seance-3-in-the-app-a-session-is-played-without-a-connection.md) |
| AD-seance-4 | **The page runs the pure rules of the session, the same files as the server** — amends « The browser carries no rule » for the session only | [ad-seance-4](../../adr/ad-seance-4-the-page-runs-the-pure-rules-of-the-session.md) |

## To be written with their slices

The preparation and its doors; the lease, the package and the upload; the players' screen; the rights of a GM and of a player; the entities and the episodes of the game system; the screens.
