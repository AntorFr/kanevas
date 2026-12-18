# AD-138 — Kanevas is the source of truth; the import keeps its own memory

Status: in force.

## Context

Two memories of an import — Kanevas's and the script's — contradict each other; a replay that silently keeps a stale value is a defect.

## Decision

Kanevas does not record what an import wrote nor what changed since. It gives a **fingerprint** (AD-139) and **targeted writes** (AD-141) guarded by a **precondition** (AD-140). A full `PUT` writes every field it carries. Nothing is removed by omission (AD-104).

## Rejected options

- A protection of what a human changed since the last import: two memories.
- « Complete sections » / « complete relations » options: removal by omission, refused.
- Tombstones of deleted keys: a deleted sheet is found by comparing ids with the fingerprint list.

## Consequences

The script remembers what it sent and compares fingerprints; it reads what moved and writes only what it must. See `docs/systemes/api/synchro.md`.
