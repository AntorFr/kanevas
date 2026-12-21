# AD-taille-1 — Size and placement are the image's Markdown title

## Status

In force.

## Context

A GM or a section writer wants an image in a text at a given size and side.

## Decision

The setting is the image's Markdown title, `"<petit|moyen|grand>-<gauche|droite|centre>"`, nothing else: `![alt](fichier:12 "moyen-droite")`. A title that is not exactly such a pair is no setting (rendered as without one, kept as written). The parser is one pure function of `services/markdown.ts`; the editor's twin in `editeur-logique.ts` has the same table, and a test feeds both the same cases. No migration, no new route, no new `liens`/`fichiers` rule.

## Rejected options

A fragment on the address (`fichier:12#moyen-droite`): it breaks the reference pattern, the id extraction, the import's `fichier:cle:` rewriting and every reader of the address; attribute syntax `{.moyen}`: it needs a plugin and is not Markdown anywhere else; a column: a setting is text of a section, versioned and exported with it.

## Consequences

The address stays `fichier:<id>`, so references, import, export and the assistant's form carry the setting as plain text.
