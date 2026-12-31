# AD-gestes-ecran-1 — The census of the screen's write routes is documentation that a test reads

## Status

In force. Same form as AD-inventaire-1.

## Context

Whatever a GM does on the screen, a script holding the GM's token must be able to do. Which gestures lack a token door has to be readable by a person, and a new write route must not slip past. A list in the documentation and a second one in the code would drift apart.

## Decision

- The census is the Markdown tables `docs/guides/gestes-api/lot-*.md`, one line per write route of the screens; the test reads them and holds no copy of the doors.
- The routes are those the application really registers: `src/app.ts` exports its parts (`PARTIES`), and the test mounts them with an `onRoute` hook. The tools are those the MCP door really lists.
- The lots are not common docs (their folder is not in `fichiers_communs` of `.sdlc.yaml`), so whoever adds a route writes its line in the same commit; `lus_par_le_produit` names the folder, so a change to a lot plays the tests.
- The rules and the form of a line are in `docs/systemes/api/gestes-ecran.md`.

## Rejected options

- **A field on each route (`config.jeton: …`)**: the closest to the code, but some 230 registrations to edit, and nothing a person reads as a whole.
- **Deducing the door from the address**: the token API addresses sheets by key and writes them whole; the addresses rarely match.
- **A page under `docs/systemes/`**: those pages are common docs, written at assembly only; the developer who adds a route could not write its line.
- **Reading the routes from the source**: many are registered from a constant or in a loop.

## Consequences

- A branch that added write routes before this guard turns red when it takes `main` in: it writes its lines then.
- Two tasks that write the same lot may conflict; there is one lot per subsystem or tool.
