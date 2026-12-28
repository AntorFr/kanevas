# AD-taille-3 — Import and export carry the setting verbatim

## Status

In force.

## Context

The import and export of sheets (`kanevas-synchro`) carry the content as text.

## Decision

Nothing changes there. The replay comparison compares the content as written, so a size or placement setting is a content change like any other. The notation is documented in `docs/` for script authors.

## Consequences

A script can write and read the setting without a new field.
