# AD-pellicule-2 — Rendering stays in `rendreMarkdown`

## Status

In force.

## Context

There is one Markdown renderer (AD-95).

## Decision

(AD-95): the container exists in `mdSection` and `mdScenario` only (the engines that resolve `fichier:`, like `:::mj` in the first one); `mdTexte` leaves the lines as text. Its HTML is `<div class="pellicule">` … `</div>` around the content as the engine renders it — the images decided by the `fichiers` rule (AD-117), unchanged; the size-and-placement classes (AD-taille-2) are left on the `<img>` and the CSS ignores them inside `.pellicule`. With `formeLiens: 'markdown'` (the assistant's form) the fences come back as their text lines `+++pellicule` and `+++`, so a round trip through the assistant keeps the block. `contenuPublic`, `texteBrut`, `extraireReferencesFichier`, `extraireClesFichier`, `extraireLiens` and the import's rewritings read tokens and need nothing: a test proves each on a source holding a film strip (inside and around a `:::mj` block).

## Consequences

No data, migration or route.
