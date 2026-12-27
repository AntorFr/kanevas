# AD-agentique-3 — The prompt is composed once per request

## Status

In force.

## Context

Each transport adapter could compose the system text differently.

## Decision

`repondre` asks `compositionAssistant(db, universId, audience)` for the system text: the delivered base instruction first, verbatim and under no heading, then the other delivered global instructions, the added global ones, then the imported or tool-provided ones, each under the heading « Instructions » with one line `- nom : contenu` per element, in the order `(portée, nom)`; then a block « Skills disponibles » and a block « Agents disponibles », one line `nom — description` each. Only the descriptions of skills and agents enter the prompt; their bodies are read on demand (AD-agentique-5). The transport receives one string. A universe with nothing else gets exactly the base instruction.

## Rejected options

Loading skill bodies in the prompt (twenty skills of 20,000 characters would fill the context before the question); the Claude Code native skill and subagent mechanisms (`settingSources`), which read a directory of the pod and the token's own configuration and know no universe.
