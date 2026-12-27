# AD-rejeu-3 — one argument is one name

## Status

In force.

## Context

`decouperTests` split every argument on `|` and line ends. Some test titles contain `|`; such a name was cut in two and not found. The chain now passes one argument per name.

## Decision

In `scripts/niveaux-tests.mjs` (`decouperTests`, `resoudre`):

- several name arguments: each one, trimmed, is one name, never split;
- a single name argument (by hand, or an older caller joining names): it is split at line ends; each line is first taken whole, and split on `|` only when, whole, it names no test of any file (this check needs the files, so it lives in `resoudre`; `decouperTests` stays pure).

Options (`--installe`, `--fichiers`, `--rapport <file>`) are not names, as before. Duplicates are dropped. An unknown name is an error (exit 1, named on stderr), and `--fichiers` prints one `name<TAB>file` line per name found.

## Rejected

- Never splitting a single argument: hand use and `src/scripts-tests/installation-declaree-besoin.test.ts` join names with `|`.
- A separator other than `|`: the chain already passes one argument per name.

## Consequences

The fallback of `resoudre` (a joined token not found, retried argument by argument) goes: separate arguments are never joined.
