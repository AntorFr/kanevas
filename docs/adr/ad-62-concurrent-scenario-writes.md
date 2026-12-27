# AD-62 — Concurrent scenario writes carry a version

Status: retired by AD-122.

## Context

Two GMs could write the same scenario.

## Decision

A scenario carried an integer `version`, sent on write; a write against a stale version was refused with 409 `scenario_modifie`.

## Rejected options

None recorded.

## Consequences

A scenario's text is a section of a sheet and has the sections' own `version`: the dedicated mechanism is not needed.
