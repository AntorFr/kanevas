# AD-156 — The server filters; the browser filters nothing

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/cadre.md`; this record keeps the detail and the options that were rejected.

## Decision

Every read for a player (map document, table state, pushed update) runs the core's `vue_joueur(document, etat, lecteur)`: GM-only layers, elements and assets, hidden tokens, fog-covered content and sheet titles of unreadable sheets are removed; no count of what was removed; fog is applied to **content**, the revealed bitmap being the only shape sent. A GM in player mode gets the player view (as AD-47 elsewhere). Test: a fixture map with every kind of secret, the response of a player is searched for each secret string.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
