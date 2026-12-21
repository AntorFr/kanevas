# AD-agentique-6 — The administrator is one access

## Status

In force.

## Context

The library is the instance's, not a universe's; a second admin access beside the existing one would be a second guard.

## Decision

Writes and the library's reads go through `/api/instance/agentique/…` (the administrator's session, `parents` group, AD-86) and its twin `/api/v1/instance/agentique/…` (a token of level `administrateur`). The level, its form (E-23) and the proof that the account is an administrator are the token level of AD-jeton-admin-1: a `jetons_api.niveau_tous` value that gives `ecriture` on everything the account reads plus the instance routes. In a universe the effective right is the lesser of the token and the account's current role (AD-144): an administrator who is a player stays a player there, and the token gives no GM access. 403 `niveau_insuffisant` on the instance routes for another level or for a token whose account stopped being an administrator (it falls back to `ecriture`); `introuvable` for a session that is not the administrator's. The administrator's MCP tools are served on bare `/mcp` only (AD-portes-1).

## Rejected options

A token flag « agentique » (a second admin notion); instance routes under `/api/univers/…` (the library is not a universe's).
