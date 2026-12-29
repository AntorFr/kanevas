# AD-seance-2 — The rolls of a session are kept in its journal, die by die

## Status

In force. Amends AD-personnages-jouer-2 (a roll of play lives in the open page only) **for the session of play only**.

## Context

AD-personnages-jouer-2 keeps a roll made from a character sheet in the memory of the open page: no route receives it, a reload empties it. That holds for a sheet read alone.

A session needs the opposite. Its state is the fold of a journal of entries: undoing an entry, replaying the journal after a night played without a connection, checking that the tablet and the server fold the same state, writing the report of the evening and its statistics all read what was rolled. A roll that is not written cannot be undone, replayed nor told.

## Decision

**In a session, every roll is written in the entry it decided**, in the field `jets` of the envelope (`schemaEntree`, `src/outils/table/seance/entree.ts`, published as `kanevas:table/seance/entree/1`):

- one line per roll: its key, its formula, its bonus, its total, who rolled (`sujet`), the threshold when there is one, and what the game system adds (`sys`);
- **each die, one by one**, in the order rolled: its faces, its value, and whether it was kept (a die set aside stays written, with `garde: false`);
- where the chance came from (`source`): the server, the page of the app, or dice rolled on the table and dictated — then the total alone is written and the list of dice is `null`.

**The chance is counted.** A session module never reaches a random source: it receives a `Hasard` and the core counts the calls. A die rolled and not written is a fault of code (`hasard_cache`), never a refusal of play.

**A written roll is never rolled again.** At a control replay the chance gives back, for each die written, the value the entry recorded. Folding the journal therefore reads the dice; it never throws them.

**The players' door never shows more than the table saw.** The public part of an entry is built by the module, checked against its own schema, and the public shape of a roll (`schemaJetPublic`) has no threshold and no internal key.

## Rejected options

- **Keeping the total only.** The report could not say which die was set aside, and a replay could not prove the module read the same dice.
- **Rolling again at replay with a stored seed.** One change in the order of the calls of a module, from one rules version to the next, would silently change every past roll.
- **Lifting AD-personnages-jouer-2 everywhere.** A roll made from a sheet outside any session still belongs to its page. The journal kind `libre` (one per account and universe) has its place in the schema, and is not plugged: plugging it is another decision.

## Consequences

- The journal of a session is enough to rebuild its states and its statistics; no table of dice is created, a projection can be rebuilt from the journal the day it is wanted.
- A module of rules writes its dice with their faces: the pure dice functions of the characters return `{ valeur, garde }`, and the module adds the faces.
- The character sheet keeps its panel « Derniers jets » as it is; a roll made there outside a session is still sent nowhere.
- The envelope bounds what one entry may carry: 64 rolls, and 100 dice per roll.
