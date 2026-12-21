# AD-sons-5 — The player lives above the pages

## Status

In force.

## Context

Concerns B-136 to B-139; E-34, E-35.

Where it lives: `frontend/src/Cadre.tsx` (mounts the bar once, beside the router outlet; the only shell file touched), `frontend/src/sons/lecteur.ts` (a module singleton: one `AudioContext`, one gain node per playing sound, one per type, one master), `frontend/src/ecrans/table.tsx`, `ecrans/sons.tsx`.

## Decision

The player is **not** a screen's state: it is a module that outlives route changes, so navigating never stops a sound; it reads no browser storage (the set of playing sounds is memory only, as the assistant's thread, AD-28). The rules of B-137 are pure functions (`regles.ts`: `decider(enCours, demande) → actions`, the demand carrying the mode, AD-table-2) tested without audio; the audio graph executes them. A click starts, a second stops, each with a 1.5 s linear fade on the gain node; music replaces music in a crossfade; a background loops; an effect plays once. Entries with `lecture` override the type. Decoding: a file ≤ the preload limit (8 MB) is fetched and decoded whole; a larger one is played through a media element streamed by ranges (AD-sons-4) so that 30 minutes start at once; the section's sounds of a table are preloaded on opening. The browser's autoplay block is handled by one « Cliquer pour activer le son » on the bar. Colours through `tokens.css` only.

## Rejected options

One `<audio>` per screen (stops at navigation); a Web Worker or a second window (not a target); storing volumes in `localStorage` (nothing goes in browser storage, volumes reset per table).

## Consequences

Proof: a test of `decider` per rule, and one screen test where a sound keeps playing across three pages (the bar still lists it).
