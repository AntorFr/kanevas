# AD-mcp-sj-3 — Origin, events, one source of truth for the names

## Status

In force.

## Context

The writes of the system tools must leave the same traces as the sheet tools.

## Decision

Writes run under the door's origin (`mcp` with the token, `assistant`), set around the call and never by a tool (AD-147); a success returns the `evenement` of its sheet counterpart, a refusal none (AD-76). `OUTILS_ECRITURE_MCP` lists the five writers and the two customising tools. The assistant's `instruction.ts` says in one sentence that the elements are readable by the agent and that a write is for a GM of the system. The stub script is not extended.

## Consequences

The door's `lecture_seule` branch is the one place that knows « a write by name ».
