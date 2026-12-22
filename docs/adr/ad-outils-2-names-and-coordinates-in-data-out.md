# AD-outils-2 — Names and coordinates in, data out; the version of what was read comes back as the precondition

## Status

In force.

## Context

Binds: AD-146, AD-141, AD-143, B-91, `a_change`.

Prevents: a tool that needs an internal id, an agent overwriting what the GM changed meanwhile, pixels in a model's context.

## Decision

a system is addressed by `galaxie` (name, optional when the actor reads exactly one, as G-9 with the same two messages) and its hexagon `q`, `r`; a body, formation or element by its `cle` (the identity of AD-systeme-3), a link to a sheet by the sheet's `id` as the actor reads it (`fiche_inconnue` otherwise, never a distinction between unreadable and unknown). Interior coordinates are `orbite` (≥ 0) and `heure` ([0, 12)); `lire_systeme` returns **both systems for every body and element**: galactic `{q, r}` of the system and interior `{orbite, heure}`, plus the plane position computed by the core (`orbite_heure_vers_plan`, AD-143) and, for an element on a body, `sur` (the body's `cle`). It returns `etat` (`tire`/`defini`), `transition`, `version_generateur`, the `version` of the system and of each body, formation and element, the link (`{id, titre}`, only when readable, AD-144), the aspect as stored; no image, no URL of an illustration, no id of a row. `lire_systeme` also returns `version_systeme` (as `versionSysteme` of AD-edition-2: the row's `version` for a defined system, the galaxy row's `version` for a drawn one). Every write tool takes two preconditions, both read: `version_lue`, the `version` of the body, formation or element it touches (required except for a creation; a drawn body reads `1`), and `version_systeme`, required whenever the system is drawn (anchoring included, whatever it touches) and ignored once it is defined. Either one moved → `a_change`, nothing written. So P-24 reads the drawn system, then completes a body with `version_lue` 1 and `version_systeme`, then anchors with the same `version_systeme` (or the new one the answer returned). A success returns the system as `lire_systeme` would, plus its `evenement` (AD-76); a refusal returns `{ok: false, erreur}` with the interface's words and no event: out-of-bounds place → `orbite_invalide` (« Orbite ou heure hors bornes. », code also in `detail`), unknown `cle` → `astre_inconnu`, unknown or hidden system → « Introuvable. » identical for both.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
