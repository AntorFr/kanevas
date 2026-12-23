# AD-16 — A single frontend router

## Status

In force.

## Context

Slices build screens in parallel.

## Decision

The frontend has one router, `react-router`. A screen is one file `frontend/src/ecrans/<nom>.tsx` exporting an `Ecran`, declared in `registre.ts`; a slice adds its screens there without editing the router or the sidebar. Sidebar items live in `frontend/src/items.ts` and show only when a registered screen answers their address.

## Consequences

An item whose screen is not built is not shown; the outside-universe links (« Mes univers », « Systèmes de jeu ») are fixed in `Barre.tsx` and the universe selector menu.
