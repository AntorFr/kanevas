# AD-table-1 — The table reads once, as the GM, through the sections' door

## Status

In force.

## Context

Concerns B-136; E-35.

Where it lives: `services/sons.ts` (`tableDeFiche(db, acteur, universId, ficheId)`, no second reader of `sections_sons`: it composes `sonsDeSection` per section, AD-sons-7), `routes/sons.ts` (`GET /api/univers/:id/fiches/:fid/table`, guarded scope of the session, AD-15), `frontend/src/ecrans/table.tsx`.

## Decision

The read answers the sections **that carry at least one entry**, in the order of the sheet, each with its entries `{position, libelle, lecture, boucle, gainDb, consigne, son: {cle, nom, type, duree, octets, gainMesure}} or {manquant: {nom, description, ou}}`; it is for a GM outside player mode only — a player, a GM in player mode, an unknown or unreadable sheet get the same `introuvable` (404, no body that tells them apart), as the other routes of the library. It carries no count of what it leaves out and no source text of a section. The sound's file is read by the route of AD-sons-4, never by this one.

## Rejected options

One read per section by the browser (n requests before the first click); a table route in the import scope (the table is a screen, not a gesture of a token: B-140 asks for what the screen *does* on data, and the sections' own reads already give the entries to a token).

## Consequences

Proof: by `inject`, order, absent empty sections, the missing sound, and the same 404 for a player, a GM in player mode and a foreign sheet.
