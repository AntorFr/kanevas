# AD-5 — All structured data in the single SQLite file

## Status

In force.

## Context

The instance is small and its backup is the volume.

## Decision

All structured data lives in one SQLite file on the volume (`kanevas.db`, WAL), opened through `better-sqlite3` with no ORM. Files are bytes under `attachments/` (AD-65), never rows.

## Rejected options

A database server (one more thing to run and back up); an ORM (a schema written twice).

## Consequences

Backing up the volume backs up everything; the schema is the numbered migrations (AD-14).
