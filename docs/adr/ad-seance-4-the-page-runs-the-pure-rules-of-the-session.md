# AD-seance-4 — The page runs the pure rules of the session, the same files as the server

## Status

In force. Amends the invariant « The browser carries no rule: it displays what the server returns » ([vaisseaux.md](../systemes/vaisseaux.md), invariant 1) **for the session of play only**. Amended by AD-seance-5 for the animated displays of the session.

## Context

The invariant protects one thing: a rule written twice, once in a screen and once on the server, drifts. The characters already state it in its exact form (AD-personnages-1, one pure module computes and nothing else knows a rule), and their dice are a pure part of that module which the page imports (AD-personnages-jouer-1).

A session played without a connection (AD-seance-3) has no server to return anything. A command must still be decided, its dice rolled, its deltas folded, its sentence worded, its view for the players built — on the tablet, during the evening.

## Decision

**In the app, the page runs the cycle of a command itself**, with the pure files the server runs: the core of the session (`src/outils/table/seance/`) and the session modules of the game system (`src/outils/swn/seance/`), imported by the page as they are. Nothing of a rule is written a second time: a file of the page under `frontend/` holds screens, and a screen holds no rule.

**A session module is pure so that this is possible.** It imports its own folder and zod, and reaches neither chance, the clock, the process, the file system nor the database; a source test holds it (`src/outils/table/seance/source.test.ts`). It decides from what it is handed — a reading of the states, a command, a counted chance — and returns entries; it never writes.

**The page finds the rules through a registry, not through the declaration of a tool.** The declaration of a tool on the server reads the database. Its pure share — the modules, the measures, the kinds of participant, the effects, the cited rolls, the context built from its share of a package — is registered for the page in `frontend/src/outils/table/seance/modules.ts`, tool by tool, and loaded only when the page itself plays. The same registry names, per session module, what the page draws for the GM, what it draws on the players' screen, and the function that words a journal line: the `dire` of the module, never a second wording.

**Online, the server still decides.** The page sends commands and reads what the server filed; it does not load the rules. The two realisations sit behind the same access, so a screen cannot tell which one ran.

**The server stays the judge of what was played elsewhere.** A lease is refused when the modules of the page are not those of the server, rules version and shape version alike (`page_perimee`). At the upload the server files every entry, folds their deltas itself, and compares its states with the prints the device sent; a difference is a warning for the GM, never a silent correction, and never a refusal of the game played.

**A roll made in the page is a roll.** The chance of the page is drawn by the browser, counted by the core like the server's, and every die is written in the entry it decided (AD-seance-2). The entry says where the chance came from.

**What the invariant keeps.** Outside the session, nothing changes: the calculation of a ship is still asked of the server and the browser still displays what it returns. A ship in a session carries its resolved combat sheet in its own state, frozen by the server when the ship enters the session, so the package is enough without a connection; the page does not compute a design.

## Rejected options

- **A second engine written for the page.** It is the drift the invariant exists to prevent, on the code where a difference costs most: the fold of a journal.
- **A core compiled to WebAssembly.** The rules call the pure TypeScript of the characters and of the ships; a Rust core would rewrite that calculation or carry it twice.
- **Deciding on the server only, and holding the gestures on the tablet until it answers.** That is a queue of writes, which AD-seance-3 rejects, and an evening that stops with the network.
- **Importing the declaration of a tool in the page.** It would pull the services and the database into the bundle; the pure share is registered apart.

## Consequences

- A rule of the session is tested once and holds on both sides; a module that reaches the clock or chance by itself fails a test before it reaches a tablet.
- The page that plays must be the build the server knows: the versions of the modules are checked when the lease is taken, so a tablet left on an older build is told before the evening, not after.
- The code of the rules is requested by the page only in the app; the site does not grow for a reader who plays online.
- The pure share of a tool is stated twice as a type — in the declaration on the server and in the registry of the page — and once as code; when the two types differ, the server's is right.
