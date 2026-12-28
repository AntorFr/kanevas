# AD-ajout-2 — The front matter, exactly

## Status

In force.

## Context

The front matter of a skill must be read the same way everywhere.

## Decision

Only a source whose first line is `---` and that has a closing `---` line has a front matter. Between them each line `clé: valeur` is read (`name` and `description` only; the value trimmed, one pair of surrounding quotes removed; any other line ignored; a multi-line value is not supported and its first line is taken). A request value wins. The block is removed from the stored `contenu` whether or not its values were used. A skill with no name or no description after that is `contenu_invalide`. An opening `---` without a closing line is plain body text. Length limits apply to the result, and a violation is `contenu_invalide`, never a truncation.
