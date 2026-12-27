# AD-battlemap-generation-4 — Transparency in the batch (AD-158)

## Status

In force.

## Context

Decision of the battlemap tool about batch generation of assets with the image engine. The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

The prompt template (French, fixed, in `construirePrompt`) asks for « l'objet seul, vu de dessus, sur fond transparent » for `objet` / `vaisseau` / `decor`, and for a full seamless texture for `sol` / `mur`; the art direction text (up to 5 000 characters) and the line (name, hint, remark, footprint as « N×M cases ») are quoted as data after the instructions, never before. The background clause is a parameter of `construirePrompt`, `fond: 'transparent' | 'uni'`, default `'transparent'`: with `'uni'` it asks for a flat, unlikely-colour background (the fallback of AD-158) and the keying below is what makes it transparent. The trial of AD-battlemap-generation-5 decides the default: if the real engine returns no transparent pixels but a flat background keys well, the default is `'uni'`; otherwise it stays `'transparent'`. Both modes are tested on fixtures. Art-direction **reference images are not sent** (the engine takes text only; if the trial shows it accepts them, `construirePrompt` alone changes). After the engine: for `objet` / `vaisseau` / `decor`, the core's `alphaPng` is called through `coeur.ts` on the bytes; a PNG that already holds transparent pixels is kept untouched (a draft that is already transparent is never keyed); otherwise `detourerFondUni` runs on the same bytes and its output replaces them **only when it yields transparent pixels** (checked by `alphaPng` again); if it yields none, the asset stays the engine's opaque image and its footprint is made square (the larger side). The same holds for a result that is not a PNG (stored as is) and for a core that throws: opaque, square. `sol` / `mur` are never keyed. The step is a pure function `appliquerTransparence(octets, categorie, coeur)` returning `{octets, detoure, carre}` so the tests give it fixtures without an engine.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
