# AD-codex-4 — Disconnecting

## Status

In force.

## Context

A screen must never say « connecté » for an absent file.

## Decision

`codex logout` runs with the same environment and a 15 s deadline, output ignored; then `auth.json` is removed if still there. The result is the state read afterwards. Under the stub only the removal happens. An open session is cancelled first. Disconnecting an absent engine is not an error.

## Consequences

The state shown is always the one read from the file.
