# AD-navigation-univers-1 — A screen declares its nature at registration

Status: in force.

## Context

Decided in the framing of `kanevas-navigation-univers` (2026-12-10); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

A screen declares its nature at registration. `Ecran` (`frontend/src/registre.ts`) gains `nature: 'documents' \| 'surface' \| 'diffuser'` (default `documents`); `sansCadre` becomes `nature: 'diffuser'`. `Cadre.tsx` picks one of three frames from it (the fourth nature, `objet`, is described in the model and added to the union with its first screen, by the epic that builds it: Monsieur, 2026-12-11, B-164); the documents frame adds the knowledge base's tree only when the screen declares `arbre: true`. **Binds**: a new screen or tool never edits `Cadre`, `Barre`, `App` (AD-16, AD-121). **Prevents**: a nature table in the shell, a nature derived from the address. **Proof**: a test registers a fake screen of each of the three natures and finds its frame; a source-scan finds no screen address named in the shell. *Rejected*: the nature on the server (it is a presentation fact, not a datum); a frame chosen by the tool only (a tool's gallery is a document, its work space a surface: the frame follows the screen of the tool).

## Rejected options

Rejected as a whole by the epic: the rail of four domains of `epic/kanevas-navigation`, keeping the sidebar on documents, a recents list, storing the nature or the menu on the server (see « Rejected » in the page).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
