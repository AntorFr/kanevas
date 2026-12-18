# AD-158 — Transparent assets

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

The generation instructions ask for a **transparent background** from the start (an object, a ship or a prop alone, top-down, on a transparent background); floor and wall textures keep their full picture. A manual **trial on the real engine** (AD-battlemap-generation-5: two assets per category) checks the returned image really carries transparency (an alpha channel with transparent pixels, read from the PNG bytes by the core). Fallback only if the engine does not return it: the prompt then asks for a flat, unlikely-colour background and the core removes it (flood-fill from the edges with a tolerance), producing a PNG with alpha; if the result is poor too, assets stay opaque on a square footprint and the keying is off. The trial also records whether the engine accepts reference images (then the art direction images join the prompt) or text only (then they serve the GM and the assistant, which can describe them). Transparency is asked up front; keying is a safety net only.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
