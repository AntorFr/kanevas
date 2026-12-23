# AD-45 — Image generation behind a port

## Status

In force.

## Context

The image engine may change or be absent; the product must run and be tested without it.

## Decision

Generation sits behind a port (`GenerateurImage`, AD-88). The adapter is chosen by configuration: `codex`, or `bouchon` under the stub (AD-55). Without an adapter (`aucun`), the `generer_image` tool is absent from the catalogue.

## Consequences

There is never a silent stub fallback: an instance without an engine says so, and the tool does not exist for the assistant.
