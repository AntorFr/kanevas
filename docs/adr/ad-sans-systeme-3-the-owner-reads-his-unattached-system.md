# AD-sans-systeme-3 — The owner reads his system while no universe is attached

Status: in force; refines AD-152 (rights of a space).

## Context

A system created from « Systèmes de jeu » is attached to no universe and has no GM (B-114: the instance admin names them). Its creator, who read it neither as a GM nor as a member, would not see what he just created.

## Decision

`lectureSysteme` gives the account stored in `systemes_jeu.responsable_id` the reader's right (`joueur` level) while no universe has this system; `listerSystemes` applies the same clause. Nothing else changes: no write on the elements, no type switch, no « Membres », no right to name a GM. Once a universe is attached, the ordinary rules hold.

## Rejected options

- Making the creator a GM of the system: who writes a system is the instance admin's choice (B-114).
- Showing the system in the list only, with a page that answers « Page introuvable. »: a dead card.
- Leaving it invisible with a toast: he could not tell it exists except through the catalogue of E-14.

## Consequences

The owner of a system whose last universe is detached keeps reading it, instead of losing it. See `docs/systemes/systemes-jeu/systemes.md` (Rights, E-16).
