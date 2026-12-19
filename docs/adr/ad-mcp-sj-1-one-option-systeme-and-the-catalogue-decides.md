# AD-mcp-sj-1 — One option, `systeme`, and the catalogue decides

## Status

In force.

## Context

The agent doors must list the system tools only for who may use them (AD-159).

## Decision

`OptionsCatalogue` gains `systeme?: {niveau: 'lecture' | 'ecriture'} | null`. The assistant door passes nothing; the MCP door passes the token's level on the universe's attached system (`niveauSysteme`, `aucun` mapped to `null`), resolved through the universe's own read, never from a request parameter. The list is built from three facts re-read at each request: an attached system, the account's right on the space, and for MCP the token's level. Writes need GM of the space **and** (`ecriture` token **or** assistant door). `personnaliser_fiche` and `revenir_au_systeme` need the account GM of the universe and the door's ordinary level, and no right on the system.

## Rejected options

A second `catalogueDe`-like function for systems (a second door).

## Consequences

Prevents a tool listed for a right the account lost since the token was made.
