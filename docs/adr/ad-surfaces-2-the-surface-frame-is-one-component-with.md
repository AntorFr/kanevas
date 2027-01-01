# AD-surfaces-2 — The surface frame is one component with six places, filled by portals

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-surfaces` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The surface frame is one component with six places, filled by portals. `frontend/src/cadre/CadreSurface.tsx` renders, in DOM order, the pill (`cadre/PastilleCadre.tsx`, `PastilleCadre`: `Pastille` of `ui/` is a status badge), the commands (`.commandes`: the mode control, the Mode toggle, the tool slot, « Commandes », `#assistant-bouton`), the panels layer, the banners, the surface (the screen's component) and `#pied-cadre`. A screen reaches them only through `frontend/src/cadre/surface.tsx`: `<CommandesSurface principales={…} secondaires={[…entries of Menu]} />` and `<PanneauSurface cote="gauche" \| "droite" \| "bas" \| "haut" etiquette>` (portals into the frame's nodes, found by a React context the frame provides — never by `document.getElementById`), and `<BandeauSurface>`. A screen that says the lost connection itself (E-29) calls `useSigneConnexionPropre()`, and the frame draws no band of its own there. Outside a surface frame these render their children in place (the components keep working in tests and in the documents frame). **Binds**: E-11, E-22, E-28, E-29 move their header controls into `CommandesSurface`, their asides into `PanneauSurface`, their alerts into `BandeauSurface`. **Prevents**: a tool drawing its own top bar over the surface; panels ordered after the canvas for the keyboard. **Proof**: a component test that the four layers are in order and that a `PanneauSurface` rendered inside the screen lands in the panels layer. The commands are the exception to portals: `CommandesSurface` declares them to the frame (`declarer`, held by `CadreSurface`), which needs their list to fold them into « Commandes » below 760 px; the declaration is re-sent only when a label or a state shown changes, and each click goes through the screen's latest closure, so the tool's own state stays in the screen. *Rejected*: portalling the commands as free nodes (the frame could not fold them).

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
