# AD-76 — What the agent wrote is stated

## Status

In force.

## Context

A person must see what the assistant changed on their behalf.

## Decision

Each successful write tool adds an event `{type, libelle, cible}` to the response: `section_modifiee`, `section_completee`, `proposition_creee` (AD-80), `image_attachee`. The label is written by the server and names only what the person can read. The `cible` (type, ids) lets the client build the link. On screen a block registry (`frontend/src/ecrans/assistant/blocs/registre.ts`) has one row per event type; a feature registers its block without editing an existing one. A refusal returns no event.

## Consequences

The MCP door returns the same event as text in the result (AD-mcp-5).
