# AD-79 — A proposal is one row, belonging only to its requester

## Status

In force.

## Context

A proposal must survive the request that made it and stay private to the GM who asked.

## Decision

A proposal is one row of `propositions`: proposed content, section, source session report, and the `version` the section had when read (the scope's fingerprint, with no second mechanism). It can only be read, applied and abandoned by its requester, still a GM of the universe; for any other account it answers like an unknown address (AD-22). One pending proposal per (requester, section): a new one replaces the old one in a transaction. Abandoning deletes it; once applied it stays, marked, and cannot be applied again.

## Rejected options

A content fingerprint (a version suffices); keeping abandoned proposals; a « my proposals » list.

## Consequences

A proposal made unreachable by reloading the thread stays in the database until a new one replaces it.
