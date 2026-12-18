# AD-164 — Security

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/cadre.md`; this record keeps the detail and the options that were rejected.

## Decision

Bytes only through `stockage.ts`; assets served by `fichierLisible`; no HTML anywhere in a document (names are text); sheet titles in a token are resolved at read under the reader's guards; the stream and commands carry the session and the universe role read at each request (AD-9); a token owner must be a member (checked on write and on read).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
