# AD-rejeu-2 — a test title is compared by its value, not its source text

## Status

In force.

## Context

`declare(source, propre)` looked for the requested title written verbatim (or with one kind of quote escaped) in the source. A title written `'… % _ \\ littéraux …'` in `src/routes/suggestion-comptes-systeme-review.test.ts` is worth one backslash at run time, so the script answered « not found ».

## Decision

`declare` (in `scripts/niveaux-tests.mjs`) reads each literal first argument of `it`, `test`, `describe`, `suite` (and their `.only`, `.skip`, `.todo` forms) — a `'…'` or `"…"` string, or a `` `…` `` template without `${` — decodes its escape sequences as JavaScript does (`\\`, `\'`, `\"`, `` \` ``, `\n`, `\r`, `\t`, `\b`, `\f`, `\v`, `\0`, `\xHH`, `\uHHHH`, `\u{H…}`, a line continuation, any other `\c` is `c`), and compares the value to the requested title, exactly. The decoder is a small function of the script, with no dependency: `fichiers:` runs without `npm ci`, so neither the TypeScript parser nor `tsx` is available to it. `trouverFichiers`, `cheminDeclare` and `resoudre` keep calling `declare`, so the replay and `--fichiers` find the same titles. One caller widens it: the inventory guard (`scripts/inventaire-ecrans.mjs`) passes the option `gabarits`, with which a `${` of a template is kept as written, because a door of `docs/guides/tests-ecran/lot-*.md` may name such a title by its source text. The replay never passes it.

## Rejected

- The TypeScript parser (already used by the levels, AD-touches-1): absent where `fichiers:` runs.
- Adding more escaped forms of the title to the pattern: one form per escape, never complete.

## Consequences

Titles built at run time (interpolated templates, concatenations, variables) are still not found: out of scope, the chain reads the file in the report. A name no file declares as a literal title still exits non-zero.
