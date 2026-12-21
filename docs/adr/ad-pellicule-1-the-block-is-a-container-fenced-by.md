# AD-pellicule-1 — The block is a container fenced by `+`

## Status

In force.

## Context

A block of images must be written in the text, and the engine's `:::` containers do not nest under one marker.

## Decision

`+++pellicule` … `+++`, registered with `markdown-it-container` (`marker: '+'`, `validate`: markup exactly `+++` and params exactly `pellicule`; closing: three or more `+`, the library's rule).

## Rejected options

**`:::pellicule`** — the engine's containers do not nest under one marker: inside a `:::mj` block, the film strip's closing `:::` would close the GM block, and the GM's following lines would read outside it (on screen and in `contenuPublic`, which pairs fences by their colons, AD-114); a `+` fence is never a `:::` fence, so a film strip inside a GM block, or a GM block inside a film strip, closes where its author wrote. **A fenced code block** (```` ```pellicule ````) — its content is not parsed, so its images would escape `extraireReferencesFichier`, the links (AD-116), the import's `fichier:cle:` rewriting and B-55. **A gallery made of consecutive image lines with no marker** — it would change every existing text with stacked images, which this design leaves alone. A `+++` line outside an opened film strip is a paragraph, as it is today.

## Consequences

No data, migration or route.
