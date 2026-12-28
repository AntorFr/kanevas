# The session of play

Preparing a session and running it at the table: a journal of entries, state documents folded from it, a players' screen, play without a connection on the tablet. Two tools: the core `table/seance` (module `table`) and the rules of a game system, `swn/seance` (module `swn`). Code: `src/outils/table/` (declaration, activation rule, and the pure folder `seance/`), `src/outils/swn/seance/` (the rules side), `src/routes/import-table.ts` (the token door), `src/db/migrations/0070-seance.sql` (the tables `seance_*`).

This page is a skeleton: it states what is frozen today — the two tools, the frontier between them, the contracts and the two decisions. The services, the doors and the screens are written into it as they land.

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
| `types-fil.ts` | the state of the thread (what the GM shows: view, layers, asked sound, counters, marks, finds, notes, displays), its eighteen commands, and the view built for the players' screen |
| `elements.ts` | the twelve genres of element of preparation the core owns, an approach and its roll, the seven effects of an action, the setting-up of a scene |
| `manifeste.ts` | the manifest of a display, what it keeps from the table, the messages between the page and its isolated frame |
| `paquet.ts` | the package the app takes away and its published schema `kanevas:table/seance/paquet/1`, the lease, the upload and its answer, the refusals of taking away, the entry filed in place of one that could not be read |
| `portes.ts` | the bodies and the answers of the doors: sessions, composition, elements in batch, preparation, journal and its side journals, batches of commands, the players' view; the names of the assistant's tools |

| File (under `src/outils/swn/seance/`) | What it freezes |
|---|---|
| `types-profil.ts` | the combat profile of an NPC (catalogue nature `profils`) and its published schema `kanevas:swn/seance/profil/1`: resources, actions by kind, effects, triggers, the link to a sheet (`fiche`) and to what it belongs to (`appartient`) |
| `types-combat.ts` | the combat sheet of a ship (catalogue nature `vaisseaux_combat`): a hull taken from a design or typed in, a crew set as a whole (the players, or NPCs), the four classes of ship, the resolved sheet, how an encounter or a race names a ship, the race bonus |

The states of the entities and of the episodes of the game system are not frozen here: each is written with its module.

## How the core finds the rules

A tool that brings rules declares `seance` in its declaration; the core reads the contributions of the tools active in the universe. The field, what is checked at registration and the four refusals of the activation rule are stated in AD-seance-1: [ad-seance-1](../../adr/ad-seance-1-a-tool-declares-what-it-brings-to-the-session.md). The rule itself is the pure function `refusActivationSeance` (`src/outils/table/activation.ts`), called by `poserActivation`, at the level written and, for a write at the level of the game system, in every universe that follows it.

## Rolls

In a session every roll is written in the entry it decided, die by die, and is never rolled again: AD-seance-2, [ad-seance-2](../../adr/ad-seance-2-the-rolls-of-a-session-are-kept-in-its-journal.md). A roll made from a character sheet outside a session keeps the rule of the characters ([personnages-tranches.md](personnages-tranches.md), AD-personnages-jouer-2).

## Decisions

| ID | Decision | ADR |
|---|---|---|
| AD-seance-1 | **A tool declares what it brings to the session of play, and that link has its own activation rule** — refines AD-137 | [ad-seance-1](../../adr/ad-seance-1-a-tool-declares-what-it-brings-to-the-session.md) |
| AD-seance-2 | **The rolls of a session are kept in its journal, die by die** — amends AD-personnages-jouer-2 for the session only | [ad-seance-2](../../adr/ad-seance-2-the-rolls-of-a-session-are-kept-in-its-journal.md) |

## To be written with their slices

The journal and its fold (what counts, undo, reset); the preparation and its doors; the lease, the package and the upload; the players' screen; the rights of a GM and of a player; the entities and the episodes of the game system; the screens.
