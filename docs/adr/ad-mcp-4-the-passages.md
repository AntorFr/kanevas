# AD-mcp-4 — The passages

## Status

In force.

## Context

An agent needs the words around a match, without reading content it may not.

## Decision

`listerFiches` takes `extraits: true` (still the only search function, AD-63, AD-101): each returned sheet carries `passages: [{section, titre, extrait}]`, one per matching readable section, cut by the FTS5 `snippet` from the text the account already reads (`contenu_public` for a player and for a GM in player mode, `contenu` for a GM), the matched words bracketed `**…**`, about 24 words around. A section the account cannot read yields no passage and no candidate: the candidate set is the one of the search already filtered by the two guards, the snippet only formats. `chercher` returns one passage per sheet, `chercher_texte` all of them.
