# AD-menu-1 — A screen's frame is three fields of its registration

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-menu` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

A screen's frame is three fields of its registration. `Ecran` (`frontend/src/registre.ts`) gains `nature?: 'documents' \| 'diffuser' \| ((p: Params) => 'documents')` (default `documents`; slice 3 adds `'surface'` to both forms), `arbre?: boolean` (the knowledge base's tree) and `outil?: string \| ((p: Params) => string \| undefined)` (the key of the menu line the screen belongs to: the bar's tool name and the line marked current); `sansCadre` is removed. `App.tsx` mounts the screens whose `nature` is the **value** `'diffuser'` outside the frame (as `sansCadre` did); a function form is only for screens inside the frame. `registre.ts` exports `declarationDe(pathname)` (the matched screen, its fields resolved with the route's params), the only reader of these fields. The generic tool screens (`outil*.tsx`) declare functions that read the tool's client (`OutilClient.nature?`, `OutilClient.ligne?`, AD-menu-2), so **a tool's frame is declared with its client**, never by its address nor in the shell. **Binds**: every screen file of `ecrans/`; **Prevents**: a nature table in `Cadre`, a frame derived from a path pattern. **Proof**: `registre-declaration.test.ts`: a fake screen of each nature finds its frame, E-30 is the value `'diffuser'`, no screen declares `sansCadre`, and a `diffuser` screen renders with no bar, menu, tree nor `#assistant-bouton`. *Rejected*: the screen publishing its frame through a hook at mount (the frame would flicker and AD-navigation-univers-1 wants it at registration); a separate map `chemin → outil` (a second registry to keep in step).

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
