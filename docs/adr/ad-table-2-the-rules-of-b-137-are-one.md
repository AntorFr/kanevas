# AD-table-2 — The rules of B-137 are one pure function, the entry's mode first

## Status

In force.

## Context

Concerns B-137, B-139; AD-sons-5.

Where it lives: `frontend/src/sons/regles.ts` (`decider(enCours, demande) → actions`, the function that decides by the sound's type, here by the demanded mode).

## Decision

`demande = {cle, mode, boucle, gainDb}` where `mode = entree.lecture ?? son.type` — **the entry's mode overrides the sound's type**, the function takes the mode, never the type. A sound is identified by its `cle`: a demand for one that plays is an `arreter` (second click). Else: `fond` → `demarrer` (loops, joins the other backgrounds); `musique` → `arreter` for each music playing (fade 1.5 s) then `demarrer` (fade 1.5 s, loops only if the entry says `boucle`); `bruitage` → `demarrer` once (never loops, whatever `boucle` says; leaves the list on its own end). Every `demarrer` and `arreter` carries `fondu: 1.5` (seconds, linear on the gain node); the effective gain is the measure's gain of the sound (`gainMesure`, 0 while unmeasured) plus the entry's `gainDb`, times the type volume and the general volume.

## Rejected options

A type test in the audio graph (untestable without audio); an entry that can force a loop on an effect (a looped effect is a background — the entry says `lecture: fond`); one `<audio>` element per entry.

## Consequences

Proof: a test of `decider` per rule — the entry overrides the type (a bruitage set to `fond` loops; a fond set to `bruitage` plays once), the second click stops, a music replaces a music in a crossfade, two backgrounds superpose, an effect plays over everything, `boucle` on a music, `boucle` ignored on an effect.
