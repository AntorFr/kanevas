# AD-navigation-univers-5 — The return is the browser's history plus the view's state

Status: in force.

## Context

Decided in the framing of `kanevas-navigation-univers` (2026-12-10); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The return is the browser's history plus the view's state. `ouvrirFiche(fid, {depuis})` (the one helper that leaves a surface) writes into the current `history.state` the **view's state** the surface publishes through a hook (`useEtatDeVue`: viewport, zoom, selection ids, mode, open panels — **never content**), and the next entry carries `retour: {adresse, libelle}`; the « Retour à … » control and the browser's back both restore it (the surface reads `history.state` at mount; a `sessionStorage` copy keyed by entry guards a reload). The visible control exists because the iPad's web view has no swipe-back (`kanevas-ios`). **Prevents**: keeping a surface mounted behind the sheet; storing anything the reader may not read. **Proof**: a screen test per surface reached by « Ouvrir la fiche » (battle map, map of E-11; the galaxy through the quick opening): act, open the sheet, return, the same view; a reload; a state of a map later hidden is not shown (the surface re-reads under the guards, the state only places the view). *Rejected*: an application-level stack of screens (the address is the state, AD-16).

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
