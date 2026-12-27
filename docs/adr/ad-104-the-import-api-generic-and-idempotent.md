# AD-104 — The import API, generic and idempotent

Status: in force.

## Context

A script of the GM's (Kanka, Notion, Éneria's base) pushes a collection into Kanevas, repeatedly. Kanevas does not know any source format.

## Decision

- The contract is generic: sheets, media library files, maps and relations addressed by an **origin key** chosen by the script. Every write calls the service functions of the routes' own writes, with the token's actor (AD-2), plus an *ensure* function per object that looks up by key and creates, updates or does nothing.
- A write is `inchangee` when nothing differs: neither `version` nor `modifie_le` moves. A section is compared as the script sent it **after resolving known keys** (`[[cle:k|t]]` → `[[<id>|t]]`, `fichier:cle:K` → `fichier:<id>`); a still-pending reference is compared as sent. Resolving a pending link or file reference when its target arrives is not a content change.
- Nothing is removed by omission: a section, relation or alias absent from a replay stays; removal is a targeted gesture (`DELETE`, AD-141).
- Every write may belong to a **batch** opened by the script. The batch counts by object nature (sheets, files, maps, relations) the created, updated, unchanged and refused objects, plus warnings and, at closure, the pending links and references; it keeps a report of at most 1,000 entries.
- One request is one transaction: a refused sheet writes nothing of itself. An unknown parent or relation target writes the sheet without it and warns; the script replays when the target exists.
- A key is chosen freely by the script, 1 to 200 characters without `|`, `]` or a newline, and holds at least one letter.

## Rejected options

- Delete everything and recreate it at each pass: loses what the group wrote and changes every identifier.
- An archive format sent as a whole: Kanevas would learn a format, and a failure midway is all or nothing.
- Direct database writes by the script: bypass the permissions (AD-2), and the volume is unreachable from a laptop.

## Consequences

An identical replay answers « 0 créée, N inchangées ». What Kanevas holds is the truth (AD-138); a script that wants to protect a human change sends the fingerprint it read (AD-140). See `docs/systemes/api/import.md`.
