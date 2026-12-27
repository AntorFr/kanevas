# AD-pellicule-3 — The viewer is a React component mounted by `Markdown`

## Status

In force.

## Context

The server's HTML is the one truth of a text; the viewer is React.

## Decision

`Markdown` (`frontend/src/ui/markdown.tsx`, the only place server HTML enters the page) mounts the viewer: after each new `html`, a layout effect finds the `div.pellicule` of its box, reads their `<img>` in document order (`src`, `alt`, and whether it sits in a `.bloc-mj`), the rest of each block's children kept as « not a slide » nodes, then renders one `Pellicule` per block **through a portal** into that `div`, whose original children it moves under the viewer (non-slides) or drops (images, now slides). No second HTML parser, no HTML built in the browser: the slides are the server's `<img>` attributes, already escaped and resolved.

## Rejected options

rewriting the DOM by hand (a second widget system beside React, no `Fenetre`); returning the slides as JSON beside `html` (every reader of a text — sections, comptes-rendus, previews, proposals — would grow a field and the HTML would no longer be the one truth of a text, AD-95).

## Consequences

No data, migration or route.
