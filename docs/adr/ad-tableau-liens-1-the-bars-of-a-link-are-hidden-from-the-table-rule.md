# AD-tableau-liens-1 — The bars of a link are hidden from the engine's table rule

## Status

In force.

## Context

A sheet link is written `[[<id>|<texte>]]` (AD-97, AD-116). `markdown-it` cuts a table row into cells on `|` while it reads blocks, before any inline rule sees a link: `| [[12|Jonas]] | Pilote | Pont |` gives the cells `[[12`, `Jonas]]`, `Pilote`, and the last one is lost. With the escaped bar `[[12\|Jonas]]` the cell is right, but its text no longer matches the source, so a search for that text does not locate the link: no mention, no rewriting, and the filtered text of the API keeps the id.

## Decision

- In the engines that know the links (sections, reports, scenarios; not the system entries), the `table` rule is wrapped, never copied. The wrapper gives the engine's rule a source of **the same length** in which the bar of each `[[…|…]]` form is replaced by `U+0000`, then restores the source and the bars in the cells it produced. The engine turns every `U+0000` of its input into `U+FFFD` first, so the mark cannot come from a text.
- The form is the grammar of AD-116, one definition for the mask and for the inline rule, except that a bar preceded by a backslash is not masked: the engine unescapes it itself, and masking it would put the backslash in the key.
- The wrapper covers the silent call too (does a table start here, after a paragraph?), and keeps the rule's place and alternatives.
- The mask is computed once per parse, not once per line.
- The place of a cell in the source comes from its row and its rank in the row, cut with the same mask. `extraireLiens` gives the offsets of the source as written: `[[12\|Jonas]]` is covered from its first `[` to its last `]`, backslash included. Two identical texts in one row, one of them in inline code, are two distinct places.
- If the wrapped rule is not found when the engine is built, building fails: never a silent return to cut rows.
- What rewrites a link (`reecrireLiens`) writes the plain bar (AD-97). A link that nothing rewrites is stored as written, escaped bar included.

## Rejected options

- Escaping the bar when saving or when the editor inserts a link: the tables already saved stay broken, an import writes the plain bar, and the text of one link depends on where it stands.
- Another separator than `|` for links: every stored text and every import script changes.
- A copy of the engine's table rule with our own cutting: two hundred lines to follow at each update of `markdown-it`.
- Replacing the bars before the whole parse: the mark has to be taken back out of code blocks, addresses and titles.
- Leaving the form cut when it stands in inline code: it needs a reading of the code spans before the blocks, to keep a broken row.

## Consequences

The fingerprint (AD-139) of a section whose table holds links by id moves once, when this rule arrives: its import form now carries the keys, as in a paragraph. `modifie_le` and `version` do not move.

Binds AD-95, AD-97, AD-100, AD-113, AD-116, AD-139. An update of `markdown-it` replays the tests of tables with links.
