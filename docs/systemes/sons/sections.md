# Sounds of a section: E-36 and `son:cle:K`

The ordered list of sounds a section carries, its block in E-9, the play button in a text and « Utilisé dans ». Needs B-132 and B-133 are in [`../sons.md`](../sons.md); the library is in [bibliotheque.md](bibliotheque.md), playing in [table.md](table.md).

## P-32 — The GM prepares a scene (GM, agent)

Claire, GM, prepares Saturday's scene in the evening.

1. In the sheet (E-9) a section's « Sons » list (E-36): she adds a library sound or a missing sound, sets label, mode, gain, loop, instruction, order; for a scenario each scene is a section. A sound she does not have yet is added as a **missing sound** (name, description, where to find it) and placed later with « Placer le son »; a global sound « GM only » is imported into the universe on the way. *Failure*: the sound left the library between the choice and the save → « Le son n'est plus disponible. », the choice list reloaded; a save that fails keeps the form as typed.
2. In the text of a section she writes `son:cle:K` where a button is wanted (the key K is read on the sound's sheet, field « Clé » of E-32).
3. The agent does the same through the MCP door (`placer_son`, P-36).

## E-36 — The « Sons » block

The block sits in each section of E-9, **after the text and the attached files**; it is the same block in a scenario's scene and in any sheet. Its title carries no count of sounds (a count would tell a player how many entries he does not read).

**An entry** (a row): the play button (its own, outside the table, with the rule of the type or of the entry's mode, B-138), the sound's name — or the entry's label when it has one —, a line « mode · boucle · gain · consigne » that shows only what is set, and the pill « MJ seul » for a GM when the sound is closed to players. GM only: ↑ ↓ (order; ↑ absent on the first entry, ↓ on the last), « Modifier » (on every entry, the missing and removed ones included), « Retirer ». The button is ▶ and becomes ■ (`aria-pressed`) while the entry plays; a file the browser cannot read leaves the entry silent with « Le son n'est pas lisible. » under the row; a browser audio block shows « Cliquer pour activer le son » as in E-34. A long name or label is cut on one line with the full text in the title attribute; the instruction wraps under the row.

**« Ajouter un son »** (GM) opens a form in the block: a search field and the choice list in three groups — the universe's library, the system's library (pill « Système », « GM only » sounds shown to the universe's GM and marked), the global library (the line says « sera importé dans l'univers, MJ seul ») — every row with its play button and « Choisir <nom> ». Under the list: label (120 characters), mode (« Selon le type du son », fond, musique, bruitage), gain in dB (−24 to +12, 0 by default), loop (« Selon le mode », oui, non), instruction (500 characters). Choosing then « Ajouter » saves the list; a global sound is imported in that same save (invariant 9). Loading: « Chargement… » under the search field; a group with no row is not shown; no result at all → « Aucun son ne correspond. » with the search kept; the row of a global sound being imported is disabled until the save answers. A section of a system's space offers the system's library only.

**« Ajouter un son manquant »** (GM): name, description (1,000 characters) and « où le trouver » (a free line, 500); the entry plays nothing, shows the pill « Son manquant », then « Description : <text> » and « À trouver : <text> » (each only when filled), and carries « Placer le son », which opens the choice list and replaces the entry by the chosen sound, keeping label, mode, gain, loop, instruction and position. A removed or purged sound shows, to the GM only, the single pill « Son retiré de la bibliothèque : <nom> » on a missing entry (the name read at once from the row, kept by the purge); to a player nothing.

**Player.** Only the entries whose section and sound he reads, each with its play button, no control; no entry readable → no block at all. Player mode shows exactly that. Never a missing sound, never the name of a sound he cannot read.

**Empty list** (GM): « Aucun son sur cette section. » and the two add buttons; the block is not shown to players.

**Bounds and errors.** At most 50 entries per section (« Cette section a déjà 50 sons. »); a gain outside −24 to +12 or an instruction over 500 characters is refused in the form, under the field, before any save (« Le gain va de −24 à +12 dB. », « 500 caractères au plus. »). A save that fails (network or server) keeps the form as typed and shows « Impossible d'enregistrer la liste. Réessayez. » next to the buttons, which are disabled while the save runs; the list on screen is the last saved one. An import of a global sound that fails shows « Le son global n'a pas pu être importé. » and saves nothing. A refused import (the choice or « Placer le son » on a global sound) shows the refusal's words in the form and changes nothing. A system sound's library part in E-32 is read-only.

**System's space.** On a section of a system's space (`/systemes/:sid/fiches/:fid`) the block's choice list offers the system's library only; a sound foreign to the system is refused `section_systeme` (`invalide`, `champ: son`), so the refusal is for a script; a GM of a universe who is not a GM of the system sees the entries read-only (no « Modifier », « Retirer », « Ajouter »; the play buttons stay); a player or member cannot read the system's elements, so no E-36 there.

## Writing and reading the list

`poserSonsDeSection` replaces the whole ordered list in one `ecrire`, under the right of writing the section; order changes and edits are one save of the whole list and leave no history line. An entry carries a `son_id` or, if null, a missing sound. A reader sees an entry only if he reads the section **and** the sound (invariants 1 and 4); for a GM of the section's universe a sound he does not read is a missing sound under its name, computed at read — no write on removal, the purge alone stores `manquant_nom`. `sections_sons` is written only by `services/sons.ts`: `poserSonsDeSection`, the purge, and the deletion of a section's rows by `supprimerFiche`, `supprimerUnivers` and the deletion of a single section.

**Placing a sound the universe does not hold** (`placer_son`, `PUT …/sections/:sid/sons`): a sound the universe holds, in its own library or its system's, is placed by reference with the visibility it has there; a sound the GM sees in the global library that neither holds is **imported into the universe's library in the same transaction**, « GM only », no own tag, empty Notes — nothing opens to players without a gesture; a sound he does not see and an unknown key are the same `introuvable`, a script's entry included, so a script deposits (`PUT /sons/:cle`) **before** it places. On the token door the request refuses the **whole** list with the first such key and writes nothing; the import is counted in the batch. On a section of a system's space the import goes into the system's library and needs a GM of the system, else `section_systeme`.

## `son:cle:K` in a text

A text can hold a sound: `son:cle:K`, read from the Markdown tokens (never by pattern, as `[[…]]`) and rendered by `rendreMarkdown` with a resolver in `options.sons` as a button « ▶ <name> » in the line, played with the rule of the sound's type. A reader who does not read the sound sees what a hidden file link shows; a key that matches no sound shows nothing as a button, the text stays as written, never an error; without the resolver the text stays as written.

## « Utilisé dans »

On E-32 ([bibliotheque.md](bibliotheque.md)): a read of `sections_sons` per reader, sheet and section title of each section the reader reads, 50 per page, never a count of the sections he does not read. A GM's removal of a placed sound first shows these sections and warns that they will keep a missing sound.
