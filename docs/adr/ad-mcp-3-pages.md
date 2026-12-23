# AD-mcp-3 — Pages

## Status

In force.

## Context

A list or a search must not return everything.

## Decision

Every list or search tool takes an optional `curseur` and returns its list under its own key (`univers`, `fiches`, `passages`, `lignes`) with `curseur`, `null` on the last page. The cursor is the underlying service's, opaque to the agent. A page is 20 sheets for `chercher` and `chercher_texte`, the service's page elsewhere. The cursor replaces the « truncated » flag of `chercher`, for both doors.
