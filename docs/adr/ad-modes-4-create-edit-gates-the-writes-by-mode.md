# AD-modes-4 — Create / edit gates the writes by mode as well as by role, and every write keeps its own door

## Status

In force.

## Context

Binds: B-121, AD-edition-1, E-21, E-23, the rule « write controls only with `niveau: 'mj'` ».

Prevents: a write button in a Consult or Travel screen, a drag of a body that writes without the GM having chosen to edit, a refusal swallowed by the mode.

## Decision

the write controls of E-21 (« Placer un système », « Tracer une route », « Dessiner une zone », « Modifier », « Retirer ») and of E-23 (« Déplacer », « Modifier… », « Ajouter… », « Ancrer », « Retirer », the drag of a body or an element, the arrow keys on a selected body) exist **only when the mode is `edition`**; in the two other modes the panel is the read panel (a drag of the canvas moves the view, a body is never taken). `edition` itself is offered only to a GM outside Player mode (`modesDe`); the `niveau: 'mj'` test of each control stays as it is (two conditions, neither replaces the other), and the refusal of the server for a forced write is displayed as today (the dialogue's own refusal, `CONFLIT`, « Introuvable. »). The existing dialogues, their fields, their refusals and their `version` tokens are mounted unchanged: this slice moves where a gesture starts, not what it sends. *Drag.* The drag of a body (E-23) writes at the release only (`enregistrer`, existing); **Escape during the drag abandons it** — the body returns to its place, nothing is sent, so no line of `historique` — through the same path as a cancelled pointer; a dialogue open takes Escape first (AD-pleinecran-1). A body dropped where the server refuses is shown as today (the toast of the refusal, the body back). *Undo of a move.* After a move is written (a body by drag, by the arrow keys or by « Déplacer »; an element likewise), the bottom-left place shows « <nom> déplacé. » with the button **« Annuler le déplacement »**, as long as no other move is written, the mode changes or the screen is left (never on a timer). It holds one slot `{ cle, genre, avant: { orbite, heure }, version }` (the position and the `version` the write returned) and **only the last move**. Pressing it sends the position `avant` through the same function as the move (`modifierAstreSysteme`, or `deplacerElementSysteme` for an element) with the `version` the write returned and the same anchoring token: the same route, the same guard, and a line of `historique` of its own (an undo is a write). If the server answers a conflict (someone else changed the body since) the button disappears and the existing conflict wording shows; the position is not forced. The undo of a move is **a view convenience, not a history**: nothing is stored for it beyond the slot, which dies with the page.

## Rejected options

an undo stack (a history of the page, not asked); undo by deleting the history line (the history is append-only, AD-147); a timer on the button (a keyboard reader would lose it); a mode kept by the server.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
