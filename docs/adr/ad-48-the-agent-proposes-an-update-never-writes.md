# AD-48 — The agent proposes an update, never writes it

## Status

In force.

## Context

From a session report, a GM asks the assistant to update a section of the world. An automatic write would overwrite human text on a model's reading.

## Decision

The tool `proposer_mise_a_jour` stores a proposal (AD-79). Applying is a human action in the interface (AD-81). The catalogue has no apply tool.

## Rejected options

Letting the assistant write the update directly.

## Consequences

Nothing changes in a section until the GM applies. The section write goes through `ecrireContenu` with the version read (AD-49).
