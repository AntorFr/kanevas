# AD-seance-1 — A tool declares what it brings to the session of play, and that link has its own activation rule

## Status

In force. Refines AD-137 (two modules talk through their functions, on a declared dependency).

## Context

The session of play is a tool of its own module (`table/seance`). It knows no game system: it holds sessions, a journal, state documents, the players' screen. The rules of a game (what a character is, how a fight runs) belong to the module of that game system, which already owns the characters and the ships.

A dependency between tools never leaves a module: `verifierDeclaration` refuses a `dependances` entry that names a tool of another module. So the session cannot depend on the rules, and must not: a second game system would then force a change in the core. The reverse dependency is refused by the same check. Something else has to tell the core which rules exist, and the declaration of a tool is a strict zod: an unknown field stops the server at startup.

## Decision

**A new optional field of the tool declaration, `seance`.** A tool that brings rules to the session declares a `ContributionSeance` (`src/outils/declaration.ts`):

- `modules()` — its pure session modules (the contract `ModuleSeance` of `src/outils/table/seance/contrat.ts`): entities and episodes;
- `mesures` — the only measures its modules may write in the journal;
- `genresParticipant`, `genresElement`, `genresEffet` — the kinds of participant, the genres of element of preparation (a strict schema, a shape version, a migration) and the effects of an action it brings;
- `jets` — for a roll cited in a text: whether its key exists, who may roll it, with which dice;
- `lies`, `amorcer`, `reserve`, `descendre`, `contexte` — the adaptors that read the durable sheets through the owning tool's own functions, with the actor's rights, and hand the pure modules their context;
- `proposerReport`, `reporter` — the report of a session on the durable sheets.

The core reads the contributions of the tools **active in the universe**. It imports no module by name, and no file under `src/outils/table/` imports anything of a game system.

**Checked at registration.** The zod of the field is strict. `verifierDeclaration` then refuses a contribution whose module breaks the contract (a command a player may send without `verifierJoueur`, a command schema that is not strict), a name that is not under the tool's module (`<module>/<name>` for a module, a kind, a genre or an effect; `<module>.<name>` for a measure), a name brought twice, a kind of participant owned by no entity module of the tool, an effect whose schema does not carry its own literal. The genres and effects of the core have no module prefix, so a tool can never take one of their names.

**The activation rule.** The link does not go through `dependances`, so it has its own rule, held by `poserActivation` through the pure function `refusActivationSeance` (`src/outils/table/activation.ts`). Each refusal is a conflict with its own detail:

| Refused | Text shown | Detail |
|---|---|---|
| a contributing tool is turned on while `table/seance` is off | « <Outil> demande la séance de jeu : activez-la d'abord. » | `seance_socle` |
| `table/seance` is turned off while a contributing tool is on | « <Outil> demande Séance : désactivez-le d'abord. » | `seance_contribution` |
| a contributing tool is turned off while an **open** session of the universe holds a space of one of its modules; the refusal names the session | « La séance « <titre> » est ouverte et joue avec <Outil> : fermez-la d'abord. » | `seance_ouverte` |
| two active tools bring the same kind of participant, genre of element or effect; the second is refused | « <Outil> et <autre> apportent le même genre « <genre> » : un seul des deux peut être actif. » | `seance_genre` |

A **closed** session stays readable whatever happens: its journal carries the data of its sentences, and the code of a tool that is turned off stays in the server. Nothing in the rule looks at a closed or a prepared session.

The four refusals are judged universe by universe. A write made in a universe is judged there. A write made at the level of a game system is judged at that level, then in every universe that inherits the value written, with what is active in that universe: cutting `table/seance` for a system is refused while one of its universes keeps a contributing tool on by a value of its own, and the text then starts with « Univers « <nom> » : ». A universe that has its own value for the tool written is left alone: the write does not change what is active there.

## Rejected options

- **A dependency from the core to the rules, or from the rules to the core, across modules.** Refused by the framework, and wrong in the first direction: the core would name a game system.
- **A registry filled at import time** (the rules module calling a function of the core when it loads). This is the option AD-137 rejects: a dependency resolved at run time with no declaration. The activation screen could not explain it, and the order of imports would decide what exists.
- **One tool for the session and its rules.** A second game system would duplicate the core, and the session could not be offered to a universe whose system has no rules yet.
- **Keeping the zod of the declaration open to unknown fields.** The strictness is what turns a misspelt member into a refusal at startup instead of a rule that silently never runs.

## Consequences

- The tools framework changes: `DeclarationOutil` has one more optional field, and `poserActivation` one more check, taken only for `table/seance` and for a tool that declares `seance`.
- `swn/seance` declares its contribution from its first day, empty, so that it is never active without the core; its modules, kinds and measures are added to that one object.
- A second game system is another module with a tool that declares `seance`. Nothing changes in the core, nor in the tables `seance_*`.
- What AD-137 says stays true: a call between modules goes through an exported function, under the permissions of the actor, and a module never reads another module's tables. The contribution **is** a declaration.
