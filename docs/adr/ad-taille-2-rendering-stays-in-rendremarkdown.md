# AD-taille-2 — Rendering stays in `rendreMarkdown`

## Status

In force.

## Context

There is one Markdown renderer (AD-95).

## Decision

The `fichiers` rule of `rendreMarkdown` adds the two classes to the `<img>` (`img-<size> img-<placement>`). CSS is in `ui/markdown.css`: widths as a share of the column with a cap at the natural width, floats off under 760 px. The `markdown` form for the assistant re-emits the title, so a round trip through the assistant keeps the setting.

## Consequences

No second renderer; the preview resolves the setting like the reading does.
