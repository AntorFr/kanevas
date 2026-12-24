# AD-pellicule-4 — The viewer's logic is pure and tested without a browser

## Status

In force.

## Context

The viewer must be provable without a browser.

## Decision

`frontend/src/ui/pellicule-logique.ts` holds the slide index rules (next/previous without wrap, Home/End, the swipe decision from a start and an end point — 40 px, more horizontal than vertical), the count and the live sentence, the stage height by width (480/420/300) and the slide list read from a DOM tree. The component (`ui/pellicule.tsx`, its CSS `ui/pellicule.css`, tokens only, `docs/charte.md`) only wires them.

## Consequences

No data, migration or route.
