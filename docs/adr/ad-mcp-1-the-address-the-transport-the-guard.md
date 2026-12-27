# AD-mcp-1 — The address, the transport, the guard

## Status

In force.

## Context

The MCP door must have the same guard as `/api/v1`, no session and no universe in a parameter.

## Decision

`POST /mcp` and `POST /mcp/:univers` (the universe key, AD-146), beside the session guard like `/api/v1` (the cookie is ignored). Streamable HTTP through the official `@modelcontextprotocol/sdk`, stateless: each request builds its own server and transport (no session id, JSON answers, no SSE stream); `GET` and `DELETE` answer 405. Bare `/mcp` offers `lister_univers`, which cites the universe addresses to configure; `/mcp/:univers` offers that universe's catalogue. The guard is the one of `/api/v1`: Bearer `kvs_…` (hash, expiry, revocation), the token's access to the universe (unknown and unreached universes give the same 404), the account's current role from `membres`. A token without the `contenu` permission is refused like on every content route. Refusal is the same 401 `jeton_invalide`. A request carrying an `Origin` header is refused 403 (an agent is not a browser). Body cap 1 MiB. The effective level is the lesser of the token's and the account's role (AD-144).

## Rejected options

A second guard; a universe chosen by a tool parameter; a session kept in memory.
