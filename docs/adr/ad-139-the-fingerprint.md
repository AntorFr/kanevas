# AD-139 — The fingerprint

Status: in force.

## Context

The import reads must tell a script that something moved, without a signal that lies because one write path forgot it, and without moving when nobody changed anything.

## Decision

A fingerprint is the SHA-256 (hex, first 32 characters) of the canonical JSON (keys sorted, no spaces) of what the read returns, computed at read time; never `modifie_le`, which moves on every write. It exists per:

- **section**: key, title, content in import form, audience, joined file keys, order, managed or not;
- **relation**: section, target, nature, qualifier;
- **sheet**: the header fields (typed columns, parent, aliases and labels as sorted sets, PJ, `cree_le`, and the `charge` fields its type declares, such as an adventure's `statut` and the mark `disparu`), then the section and relation fingerprints in order; the **header fingerprint** (`empreinteEnTete`) covers the header alone;
- **map**: title, form, visible, attached sheet, text, background SHA-256;
- **file**: name, visibility, SHA-256.

« Import form »: a link or file reference whose target has an origin key is written with that key, so a waiting link that resolves does not move the fingerprint; a target without a key keeps its id.

## Rejected options

- A stored version counter: every writer would have to bump it, and one forgotten path lies.
- `modifie_le`: it moves on an import too.
- An ETag over the stored text: a link resolution would move it.

## Consequences

The core is `services/empreintes.ts`, pure functions over what the services read. See `docs/systemes/api/synchro.md`.
