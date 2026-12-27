# AD-26 — The agent's tool catalogue is selected by the server, never by the client

## Status

In force.

## Context

The assistant and the MCP door offer tools whose reach depends on the caller's role in a universe.

## Decision

The server picks the catalogue from the role read in `membres` at each request (`catalogueDe`). The client never names the tools it may use. An account with no role has no catalogue and gets the refusal of an unknown universe (`introuvable`).

## Consequences

A tool the role does not carry is absent, not refused. The role is read at every request, never taken from the session or from Authelia (AD-9).
