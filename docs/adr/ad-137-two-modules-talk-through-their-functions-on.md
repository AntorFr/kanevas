# AD-137 — Two modules talk through their functions, on a declared dependency

## Status

In force.

## Context

A tool module may need another module's result (a designer reading a map). Without a rule, a module would read another's tables or call it over HTTP, and the permissions of the second would be bypassed.

## Decision

A dependency is declared in the tool's declaration (`dependances`, AD-121 (module declaration)). The activation screen and the services enforce it: activating a tool at a level requires every dependency effectively active at that level, and turning a tool off while a dependent is active at that level is refused. The call itself goes through the other module's exported function, under the same permissions as any call. A module never reads another module's tables.

No two shipped tools depend on each other: `vaisseaux` reads the jump range configured at the `swn` module level, not the map. The mechanism is proved by the trial module (`essai/b` depends on `essai/a`).

## Rejected options

Reading another module's tables (breaks the ownership of AD-123 and its permissions); calling another module over HTTP (a second door with its own guards); a dependency resolved at run time with no declaration (the activation screen could not explain it).

## Consequences

`verifierDeclaration` rejects a dependency that does not exist in the module or forms a cycle. The refusal texts are « <Outil> demande <autre outil> : activez-le d'abord. » and « <Autre outil> demande <Outil> : désactivez-le d'abord. ».
