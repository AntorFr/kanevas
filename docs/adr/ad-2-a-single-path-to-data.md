# AD-2 — A single path to data

## Status

In force.

## Context

Routes, the assistant and the import all reach the same rows. Two paths would give two permission models and one of them would leak.

## Decision

Only `src/services/` reads or writes the tables. A route is thin: it parses, calls a service function, translates the answer. An assistant tool calls only service functions that a route also calls; it never carries SQL. The one exception is the stub seed (`src/bouchon/`), which reads through `db.prepare` to find the identifiers it has just created.

## Rejected options

SQL in routes or in agent tools (a second permission model); a repository layer per table (the services already are one).

## Consequences

The agent is never a back door (AD-26, AD-27); a guard added to a service protects every door at once.
