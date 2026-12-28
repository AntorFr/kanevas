# AD-mcp-6 — The history tool

## Status

In force.

## Context

The history is a GM's view.

## Decision

`lire_historique` (`fiche` optional, `curseur`) is offered when the account is a GM in the universe, whatever the token's level, and calls the history read service. A player's token does not list it and a call by name is `introuvable`.
