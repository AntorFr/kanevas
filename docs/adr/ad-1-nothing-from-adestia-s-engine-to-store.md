# AD-1 — Nothing from Adestia's engine stores or serves data

## Status

In force.

## Context

Kanevas reuses ideas from a neighbouring engine, but that engine has no per-resource access control; every sheet, section and file of Kanevas has its own audience.

## Decision

Nothing of Adestia's engine stores or serves data in Kanevas. Storage, permissions and serving are written in this repository.

## Consequences

Every read of content goes through the permission model of `services/` (AD-2).
