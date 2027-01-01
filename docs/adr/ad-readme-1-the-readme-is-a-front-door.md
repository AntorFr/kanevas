# AD-readme-1 — The README is a front door; recipes live with their subsystem

## Status

In force.

## Context

A README read by every agent and every newcomer is paid for at each reading. One that carries every recipe,
measure and abbreviation costs more than the page it leads to, and two features that each add a paragraph to
it conflict.

## Decision

`README.md` holds three things: what Kanevas is, how to start it (stub mode from a fresh clone, prerequisites
included, and the tests in one command each), and an index of the pages. It stays within 12,000 bytes, and
`src/docs-regime/docs-regime-rangement-besoin.test.ts` fails above that.

Everything else has one place:

| Content | Place |
|---|---|
| A recipe played by hand (stub mode, browser or `curl`) | `docs/systemes/<subsystem>/recipes.md` of the subsystem it exercises, one `##` section per recipe, indexed by a row in the page of the subsystem |
| A tour of the demonstration world across several subsystems, the brand, the accounts and the administration | `docs/systemes/socle/recipes.md` |
| Stub mode, its seed data, settings, image, release, web archive | `docs/systemes/socle/exploitation.md` |
| The tree of the repository, file by file | `docs/systemes/socle/code-map.md` |
| The prefixes of the identifiers and the product's vocabulary | `docs/systemes/socle/identifiers.md` |
| Rust / WebAssembly | `docs/systemes/socle/rust.md` |
| Levels of tests and their measures, choice of screens, reach, screen-test harness | `docs/systemes/harnais/` |
| How to work on the repository (local start, containers, Vite, one test file, language check) | `docs/guides/development.md` |

A recipe that already sits in a topic page (`docs/systemes/mediatheque/pellicule.md`, `docs/systemes/outils/cadre.md`) stays there.

## Rejected

- **One guide holding every recipe**: it passes its ceiling at once, and no subsystem owns it.
- **Recipes at the end of each topic page**: several topic pages are close to their ceiling, and a recipe often crosses two topics.
- **A README above the ceiling, by a declaration in `.sdlc.yaml`**: the cost of reading it is the problem.

## Consequences

- A feature adds its recipe to the page of its subsystem; it touches the README only to change the
  presentation, the start or the index.
- A test that checks what the documentation says reads the page that holds it, not the README.
