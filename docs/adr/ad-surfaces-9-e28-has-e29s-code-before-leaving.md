# AD-surfaces-9 — E-28 has E-29's code before it leaves for it

Status: in force.

## Context

« Jouer » must stay on « Préparer » when E-29 cannot be opened, and a new press must try again (B-169, P-46). E-29 is a chunk loaded on demand. Chromium keeps a failed `import()` for as long as the page lives, and Vite does not add again a stylesheet that failed to load.

## Decision

The build writes in `index.html` the files E-29 needs beyond what the page already loads (`<meta name="kanevas-code-jeu">`, plugin `codeDuJeu` of `frontend/vite.config.ts`; the build fails if E-29's chunk is not found). Before switching, E-28 fetches each of them and only then imports the code (`chargerCodeDuJeu`, `outils/battlemap/cartes/index.tsx`). A file that fails, answers an error or is redirected keeps E-28 where it is. The dev server writes no list: there the import is tried directly. **Proof**: `src/e2e/battlemap-surface-recette-revue.test.ts` (offline, server error, each listed file missing alone; the list holds every file the first switch asks for).

## Rejected options

- **Reload the page on the second press**: it cuts the sound being played.
- **Import again under another address**: the stylesheet that failed stays missing.

## Consequences

When the server answers but a code file does not come, nothing on screen says why E-28 stayed. After a deployment the old hashed files are gone: « Jouer » stays on « Préparer » until the page is reloaded.
