# AD-160 — The table display is a member's screen

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

`…/affichage` is a chrome-less client route under the session guard; the server answers it with the player view whatever the session's mode (the route forces it, no session state changes); it reads the same filtered state and the GM's shared view. No capability link, no anonymous access.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
